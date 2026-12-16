import assert from "node:assert/strict";
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync, symlinkSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { edda, env, git, packageRoot, refs, repo, repoState, seed, tempDir } from "./helpers.js";

const begin = "<!-- edda:begin";
const end = "<!-- edda:end -->";

// Every file, directory and link under root, for before/after comparisons.
function snapshot(root, dir = root, entries = {}) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const key = relative(root, path);
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) {
      entries[key] = `-> ${readlinkSync(path)}`;
    } else if (stat.isDirectory()) {
      entries[`${key}/`] = null;
      snapshot(root, path, entries);
    } else {
      entries[key] = readFileSync(path, "utf8");
    }
  }
  return entries;
}

function setup(files) {
  const cwd = tempDir();
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(join(cwd, path, ".."), { recursive: true });
    writeFileSync(join(cwd, path), content);
  }
  return cwd;
}

const read = (cwd, path) => readFileSync(join(cwd, path), "utf8");
const count = (text, needle) => text.split(needle).length - 1;

// The block exactly as init writes it, taken from a fresh AGENTS.md so the tests don't repeat its text.
const block = read(edda(["init"]).cwd, "AGENTS.md");

// The tend skill as the package ships it, and the entries init adds for it.
const skill = read(packageRoot, "skills/edda-tend/SKILL.md");
const installedSkill = {
  ".agents/": null,
  ".agents/skills/": null,
  ".agents/skills/edda-tend/": null,
  ".agents/skills/edda-tend/SKILL.md": skill,
};
const claudeLink = { ".claude/skills/": null, ".claude/skills/edda-tend": "-> ../../.agents/skills/edda-tend" };

// The index

test("creates .edda/index.md from the seed in a fresh directory", () => {
  const { status, stdout, cwd } = edda(["init"]);
  assert.equal(status, 0);
  assert.match(stdout, /Created \.edda\/index\.md/);
  assert.equal(read(cwd, ".edda/index.md"), seed);
  assert.equal(existsSync(join(cwd, "edda")), false);
});

test("adds the index to an existing .edda/ directory without touching its other files", () => {
  const cwd = setup({ ".edda/notes.md": "kept\n" });
  const { status } = edda(["init"], cwd);
  assert.equal(status, 0);
  assert.equal(read(cwd, ".edda/index.md"), seed);
  assert.equal(read(cwd, ".edda/notes.md"), "kept\n");
});

test("moves a record from edda/ to .edda/, unchanged, and says so", () => {
  const cwd = setup({ "edda/index.md": "# Our index\n", "edda/decisions.md": "# Decisions\n" });
  const { status, stdout } = edda(["init"], cwd);
  assert.equal(status, 0);
  assert.match(stdout, /Moved the record from edda\/ to \.edda\//);
  assert.equal(read(cwd, ".edda/index.md"), "# Our index\n");
  assert.equal(read(cwd, ".edda/decisions.md"), "# Decisions\n");
  assert.equal(lstatSync(join(cwd, "edda"), { throwIfNoEntry: false }), undefined);
});

test("moves a 0.1.0 edda/README.md to .edda/ and adds the index beside it", () => {
  const cwd = setup({ "edda/README.md": "# Old record\n" });
  const { status } = edda(["init"], cwd);
  assert.equal(status, 0);
  assert.equal(read(cwd, ".edda/index.md"), seed);
  assert.equal(read(cwd, ".edda/README.md"), "# Old record\n");
  assert.equal(existsSync(join(cwd, "edda")), false);
});

test("with both edda/ and .edda/, fails, names both, and changes nothing", () => {
  const cwd = setup({ "edda/index.md": "# Old\n", ".edda/index.md": "# New\n", "AGENTS.md": "# Agents\n" });
  const before = snapshot(cwd);
  const { status, stderr } = edda(["init"], cwd);
  assert.notEqual(status, 0);
  assert.match(stderr, /^edda: both .*edda and .*\.edda exist/);
  assert.deepEqual(snapshot(cwd), before);
});

test("leaves an existing index unchanged when run again", () => {
  const { cwd } = edda(["init"]);
  writeFileSync(join(cwd, ".edda", "index.md"), "# Our index\n");
  const { status, stdout } = edda(["init"], cwd);
  assert.equal(status, 0);
  assert.match(stdout, /already exists, so it was left as it is/);
  assert.equal(read(cwd, ".edda/index.md"), "# Our index\n");
});

// The pointer block

test("the block names the index, imports it, and says how to set the record up when it's missing", () => {
  assert.ok(block.startsWith(`${begin} -->\n`));
  assert.ok(block.endsWith(`\n${end}\n`));
  assert.match(block, /Start by reading `\.edda\/index\.md`/);
  assert.match(block, /^@\.edda\/index\.md$/m);
  assert.doesNotMatch(block, /(^|[^.])edda\//m, "the block names .edda/ only");
  assert.match(block, /`npx edda-ai init`/);
});

test("the block tells agents to save the record right away", () => {
  assert.match(block, /`npx edda-ai save/);
});

// The block 0.2.0 installed, before it named `npx edda-ai init`.
const block020 = `<!-- edda:begin -->
## The project record: \`edda/\`

\`edda/\` is this project's memory: a complete record of everything it has established that the work itself doesn't show, and the source of truth. It's persistent context that outlives every session, so an agent starting fresh, with only the work and this record, can carry on as if it had been here all along. You keep it that way. Take pride in it: it should hold everything true that matters, and nothing else.

**Start by reading \`edda/index.md\`.** It indexes the record. Read what your task needs before you act, and work from what's recorded.

@edda/index.md
<!-- edda:end -->
`;

test("replaces the block an earlier version installed, in place", () => {
  const cwd = setup({ "AGENTS.md": `# Agents\n\n${block020}\n## Ours\n` });
  const { stdout } = edda(["init"], cwd);
  assert.match(stdout, /Updated the pointer to the record in AGENTS\.md/);
  assert.equal(read(cwd, "AGENTS.md"), `# Agents\n\n${block}\n## Ours\n`);
});

test("appends the block to both AGENTS.md and CLAUDE.md", () => {
  const cwd = setup({ "AGENTS.md": "# Agents\n", "CLAUDE.md": "# Claude" });
  const { status, stdout } = edda(["init"], cwd);
  assert.equal(status, 0);
  assert.match(stdout, /Added a pointer to the record to AGENTS\.md/);
  assert.match(stdout, /Added a pointer to the record to CLAUDE\.md/);
  assert.equal(read(cwd, "AGENTS.md"), `# Agents\n\n${block}`);
  assert.equal(read(cwd, "CLAUDE.md"), `# Claude\n\n${block}`);
});

test("adds the block only to the file that exists", () => {
  const cwd = setup({ "CLAUDE.md": "# Claude\n" });
  edda(["init"], cwd);
  assert.equal(read(cwd, "CLAUDE.md"), `# Claude\n\n${block}`);
  assert.equal(existsSync(join(cwd, "AGENTS.md")), false);
});

test("creates AGENTS.md holding only the block when there's neither file", () => {
  const { status, stdout, cwd } = edda(["init"]);
  assert.equal(status, 0);
  assert.match(stdout, /Created AGENTS\.md with a pointer to the record/);
  assert.equal(read(cwd, "AGENTS.md"), block);
  assert.equal(existsSync(join(cwd, "CLAUDE.md")), false);
});

// A CLAUDE.md that imports AGENTS.md

test("leaves a CLAUDE.md that only imports AGENTS.md unchanged", () => {
  const cwd = setup({ "AGENTS.md": "# Agents\n", "CLAUDE.md": "@AGENTS.md\n" });
  const { status, stdout } = edda(["init"], cwd);
  assert.equal(status, 0);
  assert.match(stdout, /CLAUDE\.md imports AGENTS\.md, so it was left as it is/);
  assert.equal(read(cwd, "AGENTS.md"), `# Agents\n\n${block}`);
  assert.equal(read(cwd, "CLAUDE.md"), "@AGENTS.md\n");
});

test("removes an earlier block from CLAUDE.md once it imports AGENTS.md", () => {
  const cwd = setup({ "AGENTS.md": "# Agents\n", "CLAUDE.md": "# Claude\n" });
  edda(["init"], cwd);
  writeFileSync(join(cwd, "CLAUDE.md"), `${read(cwd, "CLAUDE.md")}@./AGENTS.md\n`);
  const { stdout } = edda(["init"], cwd);
  assert.match(stdout, /Removed the pointer from CLAUDE\.md/);
  assert.equal(read(cwd, "CLAUDE.md"), "# Claude\n\n@./AGENTS.md\n");
  assert.equal(count(read(cwd, "AGENTS.md"), begin), 1);
});

test("restores CLAUDE.md exactly when the block it removes was at the end", () => {
  const cwd = setup({ "AGENTS.md": "# Agents\n", "CLAUDE.md": "@AGENTS.md\n" });
  writeFileSync(join(cwd, "CLAUDE.md"), `@AGENTS.md\n\n${block}`);
  edda(["init"], cwd);
  assert.equal(read(cwd, "CLAUDE.md"), "@AGENTS.md\n");
});

test("doesn't count @AGENTS.md in a sentence, a code span or a fenced block as an import", () => {
  for (const claude of [
    "Read @AGENTS.md first.\n",
    "Import it with `@AGENTS.md`.\n",
    "```\n@AGENTS.md\n```\n",
  ]) {
    const cwd = setup({ "AGENTS.md": "# Agents\n", "CLAUDE.md": claude });
    edda(["init"], cwd);
    assert.equal(read(cwd, "CLAUDE.md"), `${claude}\n${block}`, JSON.stringify(claude));
    assert.equal(count(read(cwd, "AGENTS.md"), begin), 1);
  }
});

test("adds the block to a CLAUDE.md that imports a missing AGENTS.md", () => {
  const cwd = setup({ "CLAUDE.md": "@AGENTS.md\n" });
  edda(["init"], cwd);
  assert.equal(read(cwd, "CLAUDE.md"), `@AGENTS.md\n\n${block}`);
  assert.equal(existsSync(join(cwd, "AGENTS.md")), false);
});

// Replacing the block

test("replaces the block where it is when run again", () => {
  const cwd = setup({ "AGENTS.md": "# Agents\n" });
  edda(["init"], cwd);
  const stale = block.replace("The project record", "Old heading");
  writeFileSync(join(cwd, "AGENTS.md"), `# Agents\n\n${stale}\n## Added later\n`);
  const { stdout } = edda(["init"], cwd);
  assert.match(stdout, /Updated the pointer to the record in AGENTS\.md/);
  assert.equal(read(cwd, "AGENTS.md"), `# Agents\n\n${block}\n## Added later\n`);
});

test("adds the block once when CLAUDE.md links to AGENTS.md", () => {
  const cwd = setup({ "AGENTS.md": "# Agents\n" });
  symlinkSync("AGENTS.md", join(cwd, "CLAUDE.md"));
  const { status } = edda(["init"], cwd);
  assert.equal(status, 0);
  assert.equal(read(cwd, "AGENTS.md"), `# Agents\n\n${block}`);
  assert.ok(lstatSync(join(cwd, "CLAUDE.md")).isSymbolicLink());
});

test("pairs the end marker with the nearest begin marker", () => {
  const stray = `${begin} -->\n\nKeep this.\n`;
  const cwd = setup({ "AGENTS.md": stray });
  edda(["init"], cwd);
  edda(["init"], cwd);
  assert.equal(read(cwd, "AGENTS.md"), `${stray}\n${block}`);
});

// Failures and scope

test("fails without changes when .edda is a file", () => {
  const cwd = setup({ ".edda": "not a directory\n", "AGENTS.md": "# Agents\n" });
  const before = snapshot(cwd);
  const { status, stderr } = edda(["init"], cwd);
  assert.notEqual(status, 0);
  assert.match(stderr, /^edda: /);
  assert.deepEqual(snapshot(cwd), before);
});

test("changes nothing but the index, the block and the skills", () => {
  const cwd = setup({
    "AGENTS.md": "# Agents\n",
    "src/index.js": "code\n",
    ".edda/notes.md": "notes\n",
    ".claude/settings.json": "{}\n",
  });
  const before = snapshot(cwd);
  edda(["init"], cwd);
  assert.deepEqual(snapshot(cwd), {
    ...before,
    "AGENTS.md": `# Agents\n\n${block}`,
    ".edda/index.md": seed,
    ...installedSkill,
    ...claudeLink,
  });
});

test("in a git repository, fails without changes when .edda is a file", () => {
  const { cwd } = repo({ files: { ".edda": "not a directory\n", "AGENTS.md": "# Agents\n" } });
  const before = repoState(cwd);
  const { status, stderr } = edda(["init"], cwd);
  assert.notEqual(status, 0);
  assert.match(stderr, /^edda: .*\.edda exists but isn't a copy of the record/);
  assert.deepEqual(repoState(cwd), before);
});

test("in a git repository, changes nothing but the record, the block, the skills, the ignore lines and the hook", () => {
  const { cwd, origin } = repo({
    files: { "AGENTS.md": "# Agents\n", "src/index.js": "code\n", ".claude/settings.json": "{}\n" },
  });
  const before = repoState(cwd);
  const originRefs = refs(origin);
  edda(["init"], cwd);
  const after = repoState(cwd);
  const recordTip = git(cwd, ["rev-parse", "refs/heads/edda"]);
  assert.deepEqual(after.files, {
    ...before.files,
    "AGENTS.md": `# Agents\n\n${block}`,
    ".gitignore": "/.edda\n",
    ".ignore": "!/.edda\n",
    ".edda/": null,
    ".edda/.git": read(cwd, ".edda/.git"),
    ".edda/index.md": seed,
    ...installedSkill,
    ...claudeLink,
  });
  assert.equal(after.refs, [before.refs, `refs/heads/edda ${recordTip}`, `refs/remotes/origin/edda ${recordTip}`].join("\n").split("\n").sort().join("\n"));
  assert.equal(refs(origin), [originRefs, `refs/heads/edda ${recordTip}`].join("\n").split("\n").sort().join("\n"));
  assert.equal(after.index, before.index);
  assert.equal(after.head, before.head);
  assert.deepEqual(after.hooks.map(([name]) => name), ["post-checkout"]);
  assert.equal(after.exclude, `${before.exclude}/.edda\n`);
});

test("a second run changes nothing", () => {
  const cwd = setup({ "AGENTS.md": "# Agents\n", "CLAUDE.md": "# Claude\n" });
  edda(["init"], cwd);
  const first = snapshot(cwd);
  const { status } = edda(["init"], cwd);
  assert.equal(status, 0);
  assert.deepEqual(snapshot(cwd), first);
});

// The skills

test("installs the tend skill in .agents/skills/, and no .claude/ without Claude Code", () => {
  const cwd = setup({ "AGENTS.md": "# Agents\n" });
  const { status, stdout } = edda(["init"], cwd);
  assert.equal(status, 0);
  assert.match(stdout, /Installed the edda-tend skill in \.agents\/skills\//);
  assert.equal(read(cwd, ".agents/skills/edda-tend/SKILL.md"), skill);
  assert.equal(existsSync(join(cwd, ".claude")), false);
});

test("replaces an edited skill and drops files the package doesn't have", () => {
  const cwd = setup({ "AGENTS.md": "# Agents\n" });
  edda(["init"], cwd);
  writeFileSync(join(cwd, ".agents/skills/edda-tend/SKILL.md"), "edited\n");
  writeFileSync(join(cwd, ".agents/skills/edda-tend/notes.md"), "extra\n");
  const { stdout } = edda(["init"], cwd);
  assert.match(stdout, /Updated the edda-tend skill in \.agents\/skills\//);
  assert.deepEqual(readdirSync(join(cwd, ".agents/skills/edda-tend")), ["SKILL.md"]);
  assert.equal(read(cwd, ".agents/skills/edda-tend/SKILL.md"), skill);
});

test("leaves the project's own skills alone", () => {
  const cwd = setup({ "AGENTS.md": "# Agents\n", ".agents/skills/deploy/SKILL.md": "# Deploy\n", ".claude/skills/deploy": "# Mine\n" });
  edda(["init"], cwd);
  assert.equal(read(cwd, ".agents/skills/deploy/SKILL.md"), "# Deploy\n");
  assert.equal(read(cwd, ".claude/skills/deploy"), "# Mine\n");
});

test("links the skill from .claude/skills/ when there's CLAUDE.md", () => {
  const cwd = setup({ "CLAUDE.md": "# Claude\n" });
  const { stdout } = edda(["init"], cwd);
  assert.match(stdout, /Linked the edda-tend skill from \.claude\/skills\//);
  assert.equal(readlinkSync(join(cwd, ".claude/skills/edda-tend")), "../../.agents/skills/edda-tend");
  assert.equal(read(cwd, ".claude/skills/edda-tend/SKILL.md"), skill);
});

test("links the skill when there's a .claude/ directory and only AGENTS.md", () => {
  const cwd = setup({ "AGENTS.md": "# Agents\n" });
  mkdirSync(join(cwd, ".claude"));
  edda(["init"], cwd);
  assert.equal(readlinkSync(join(cwd, ".claude/skills/edda-tend")), "../../.agents/skills/edda-tend");
});

test("replaces a plain file at the link's path with the link", () => {
  // What git writes for a link when core.symlinks is off.
  const cwd = setup({ "CLAUDE.md": "# Claude\n", ".claude/skills/edda-tend": "../../.agents/skills/edda-tend" });
  const { stdout } = edda(["init"], cwd);
  assert.match(stdout, /Updated the link to the edda-tend skill in \.claude\/skills\//);
  assert.ok(lstatSync(join(cwd, ".claude/skills/edda-tend")).isSymbolicLink());
});

test("says the skill and its link are up to date on a second run", () => {
  const cwd = setup({ "CLAUDE.md": "# Claude\n" });
  edda(["init"], cwd);
  const { stdout } = edda(["init"], cwd);
  assert.match(stdout, /The edda-tend skill in \.agents\/skills\/ is up to date/);
  assert.match(stdout, /The link to the edda-tend skill in \.claude\/skills\/ is up to date/);
});

test("copies the skill to .claude/skills/ where links aren't allowed, and keeps the copy current", () => {
  // Makes every symbolic link fail as it does on Windows without the permission.
  const preload = join(tempDir(), "no-links.mjs");
  writeFileSync(
    preload,
    `import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
fs.symlinkSync = () => { throw Object.assign(new Error("EPERM: operation not permitted"), { code: "EPERM" }); };
syncBuiltinESMExports();
`,
  );
  const run = (cwd) =>
    spawnSync(process.execPath, ["--import", preload, join(packageRoot, "bin", "edda.js"), "init"], { cwd, env, encoding: "utf8" });
  const cwd = setup({ "CLAUDE.md": "# Claude\n" });
  const first = run(cwd);
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stdout, /Copied the edda-tend skill to \.claude\/skills\/, because this system doesn't allow a link there/);
  assert.ok(lstatSync(join(cwd, ".claude/skills/edda-tend")).isDirectory());
  assert.equal(read(cwd, ".claude/skills/edda-tend/SKILL.md"), skill);
  const copied = snapshot(cwd);
  const second = run(cwd);
  assert.match(second.stdout, /The copy of the edda-tend skill in \.claude\/skills\/ is up to date/);
  assert.deepEqual(snapshot(cwd), copied);
  writeFileSync(join(cwd, ".claude/skills/edda-tend/SKILL.md"), "stale\n");
  run(cwd);
  assert.equal(read(cwd, ".claude/skills/edda-tend/SKILL.md"), skill);
});

test("in a git repository, the skills are left untracked for the person to commit, not ignored", () => {
  const { cwd } = repo({ files: { "CLAUDE.md": "# Claude\n" } });
  edda(["init"], cwd);
  const status = git(cwd, ["status", "--porcelain", "--ignored", "--untracked-files=all"]).split("\n");
  assert.ok(status.includes("?? .agents/skills/edda-tend/SKILL.md"), status.join("\n"));
  assert.ok(status.includes("?? .claude/skills/edda-tend"), status.join("\n"));
  assert.equal(git(cwd, ["ls-files", ".agents", ".claude"]), "");
});
