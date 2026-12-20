// The record on its own branch: creating, attaching and moving it, removing the links earlier
// versions made, and keeping the code's branches from tracking it.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { clone, commit, edda, env, git, repo, repoState, seed, snapshot, tempDir, writeFiles } from "./helpers.js";

const read = (cwd, path) => readFileSync(join(cwd, path), "utf8");
// The record's copy, and the old directory a record lived in before it moved.
const record = (cwd) => join(cwd, ".edda");
const old = (cwd) => join(cwd, "edda");
const ok = (result) => {
  assert.equal(result.status, 0, result.stderr);
  return result;
};
const init = (cwd) => ok(edda(["init"], cwd));

// The record's branch, as `<commit> <message>` lines, oldest first.
const history = (cwd, ref = "refs/heads/edda") => git(cwd, ["log", "--reverse", "--format=%H", ref, "--"]).split("\n");
const files = (cwd, rev) => git(cwd, ["ls-tree", "-r", "--name-only", rev]).split("\n").filter(Boolean);

// Checks that .edda/ in a worktree (the main one by default) is a copy of the record: a worktree
// of the repository at the edda branch's commit with a detached HEAD, that nothing is at edda
// there, unless `old` says to skip that, and that no worktree has the edda branch itself checked
// out.
function assertCopy(cwd, worktree = cwd, { old = true } = {}) {
  const blocks = git(cwd, ["worktree", "list", "--porcelain"]).split("\n\n");
  const entry = blocks.find((block) => block.startsWith(`worktree ${record(worktree)}\n`));
  assert.ok(entry, `${record(worktree)} is a worktree`);
  assert.match(entry, /^detached$/m);
  assert.match(entry, new RegExp(`^HEAD ${git(cwd, ["rev-parse", "refs/heads/edda"])}$`, "m"));
  assert.doesNotMatch(blocks.join("\n\n"), /^branch refs\/heads\/edda$/m, "no worktree has the edda branch checked out");
  if (old) assert.equal(lstatSync(join(worktree, "edda"), { throwIfNoEntry: false }), undefined, `nothing is at ${worktree}/edda`);
}

// Creating the branch

test("in a fresh git repository, .edda/ is a copy of the edda branch holding the seed index, and nothing is at edda", () => {
  const { cwd } = repo();
  init(cwd);
  assertCopy(cwd);
  assert.equal(read(cwd, ".edda/index.md"), seed);
});

test("a new branch has one commit holding only the seed index, and no history in common with main", () => {
  const { cwd } = repo({ origin: "none" });
  init(cwd);
  const commits = history(cwd);
  assert.equal(commits.length, 1);
  assert.deepEqual(files(cwd, commits[0]), ["index.md"]);
  assert.equal(git(cwd, ["show", `${commits[0]}:index.md`]), seed.replace(/\n+$/, ""));
  assert.equal(git(cwd, ["merge-base", "main", "edda"], { allowFailure: true }), null);
});

test("init leaves main's HEAD and index alone, and leaves its changes for the person to commit", () => {
  const { cwd } = repo({ files: { "README.md": "# Project\n", "AGENTS.md": "# Agents\n" } });
  const head = git(cwd, ["rev-parse", "HEAD"]);
  const index = git(cwd, ["ls-files", "-s"]);
  init(cwd);
  assert.equal(git(cwd, ["rev-parse", "HEAD"]), head);
  assert.equal(git(cwd, ["ls-files", "-s"]), index);
  assert.deepEqual(git(cwd, ["status", "--porcelain"]).split("\n"), [" M AGENTS.md", "?? .agents/", "?? .gitignore", "?? .ignore"]);
});

test("an untracked edda/ becomes the branch's first commit, and its copy holds the same files", () => {
  const { cwd } = repo({ origin: "none" });
  writeFiles(cwd, { "edda/index.md": "# Our index\n", "edda/decisions.md": "# Decisions\n", "edda/.DS_Store": "junk" });
  writeFileSync(join(cwd, ".git", "info", "exclude"), ".DS_Store\n");
  init(cwd);
  const commits = history(cwd);
  assert.equal(commits.length, 1);
  assert.deepEqual(files(cwd, commits[0]), ["decisions.md", "index.md"]);
  assertCopy(cwd);
  assert.equal(read(cwd, ".edda/index.md"), "# Our index\n");
  assert.equal(read(cwd, ".edda/decisions.md"), "# Decisions\n");
  assert.equal(read(cwd, ".edda/.DS_Store"), "junk", "an ignored file is kept in the checkout");
  assert.equal(existsSync(join(cwd, ".git", "edda-replaced")), false);
});

test("an untracked edda/ without an index gets the seed index in its first commit", () => {
  const { cwd } = repo({ origin: "none" });
  writeFiles(cwd, { "edda/notes.md": "notes\n" });
  init(cwd);
  assert.deepEqual(files(cwd, "refs/heads/edda"), ["index.md", "notes.md"]);
  assert.equal(git(cwd, ["-C", ".edda", "status", "--porcelain"]), "");
});

test("if a step fails after the directory is moved aside, edda/ is put back exactly as it was", () => {
  const { cwd } = repo({ origin: "none" });
  writeFiles(cwd, { "edda/index.md": "# Our index\n", "edda/sub/notes.md": "notes\n" });
  const before = snapshot(old(cwd));
  writeFileSync(join(cwd, ".git", "worktrees"), ""); // makes `git worktree add` fail
  const { status, stderr } = edda(["init"], cwd);
  assert.notEqual(status, 0);
  assert.match(stderr, /^edda: /);
  assert.match(stderr, /put back as it was/);
  assert.match(stderr, /git branch -D edda/);
  assert.ok(lstatSync(old(cwd)).isDirectory());
  assert.deepEqual(snapshot(old(cwd)), before);
  assert.equal(existsSync(record(cwd)), false);
  assert.equal(existsSync(join(cwd, ".git", "edda-replaced")), false);
});

// Publishing a branch init creates

test("a new branch is pushed to origin, and tracks it", () => {
  const { cwd, origin } = repo();
  const { stdout } = init(cwd);
  assert.match(stdout, /Pushed the edda branch to origin/);
  assert.equal(git(origin, ["rev-parse", "refs/heads/edda"]), git(cwd, ["rev-parse", "refs/heads/edda"]));
  assert.equal(git(cwd, ["rev-parse", "--abbrev-ref", "edda@{upstream}"]), "origin/edda");
});

test("with no remote, the branch stays local and init succeeds", () => {
  const { cwd } = repo({ origin: "none" });
  const { stdout } = init(cwd);
  assert.match(stdout, /There's no origin remote, so the edda branch wasn't pushed/);
  assert.equal(history(cwd).length, 1);
});

test("when the push fails, init warns, keeps the branch and its copy, and succeeds", () => {
  const { cwd } = repo({ origin: "unreachable" });
  const { stderr } = init(cwd);
  assert.match(stderr, /Warning: couldn't push the edda branch to origin/);
  assertCopy(cwd);
  assert.equal(history(cwd).length, 1);
});

// Attaching to a branch that exists

test("in a fresh clone, init attaches to origin's edda branch", () => {
  const { cwd, origin } = repo();
  init(cwd);
  const other = clone(origin);
  const { stdout } = init(other);
  assert.match(stdout, /Checked out a copy of the edda branch/);
  assertCopy(other);
  assert.equal(git(other, ["rev-parse", "refs/heads/edda"]), git(origin, ["rev-parse", "refs/heads/edda"]));
  assert.equal(git(other, ["rev-parse", "--abbrev-ref", "edda@{upstream}"]), "origin/edda");
  assert.equal(history(origin).length, 1, "no new commit");
});

test("a clone made before origin had the branch attaches to it", () => {
  const { cwd, origin } = repo();
  const other = clone(origin);
  init(cwd);
  init(other);
  assert.equal(git(other, ["rev-parse", "refs/heads/edda"]), git(cwd, ["rev-parse", "refs/heads/edda"]));
});

test("with origin unreachable, init attaches to a local branch without asking origin", () => {
  const { cwd } = repo({ origin: "unreachable" });
  init(cwd);
  git(cwd, ["worktree", "remove", ".edda"]);
  const { stderr } = init(cwd);
  assert.equal(stderr, "");
  assertCopy(cwd);
});

test("init checks out a copy again when the record's directory was deleted but is still registered", () => {
  const { cwd } = repo({ origin: "none" });
  init(cwd);
  rmSync(record(cwd), { recursive: true });
  init(cwd);
  assertCopy(cwd);
  assert.equal(read(cwd, ".edda/index.md"), seed);
});

test("a record branch without an index gets the seed index in its checkout, uncommitted", () => {
  const { cwd, origin } = repo();
  const tree = git(cwd, ["mktree"], { input: `100644 blob ${git(cwd, ["hash-object", "-w", "--stdin"], { input: "notes\n" })}\tnotes.md\n` });
  const start = git(cwd, ["commit-tree", tree], { input: "Notes\n" });
  git(cwd, ["push", "-q", "origin", `${start}:refs/heads/edda`]);
  const other = clone(origin);
  init(other);
  assert.equal(read(other, ".edda/index.md"), seed);
  assert.equal(read(other, ".edda/notes.md"), "notes\n");
  assert.equal(git(other, ["-C", ".edda", "status", "--porcelain"]), "?? index.md");
});

// Running init again

test("a second run changes nothing, in every state init leaves behind", () => {
  const states = {
    "created and pushed": () => repo().cwd,
    "created without a remote": () => repo({ origin: "none" }).cwd,
    "created, push failed": () => repo({ origin: "unreachable" }).cwd,
    "attached in a clone": () => {
      const { cwd, origin } = repo();
      init(cwd);
      return clone(origin);
    },
    "started from an untracked record": () => {
      const { cwd } = repo();
      writeFiles(cwd, { "edda/notes.md": "notes\n" });
      return cwd;
    },
    "moved from a tracked record": () => {
      const { cwd } = repo();
      commit(cwd, "Add the record", { "edda/index.md": "# Index\n" });
      return cwd;
    },
  };
  for (const [name, setUp] of Object.entries(states)) {
    const cwd = setUp();
    init(cwd);
    const first = repoState(cwd);
    const second = edda(["init"], cwd);
    assert.equal(second.status, 0, `${name}: ${second.stderr}`);
    assert.deepEqual(repoState(cwd), first, name);
  }
});

test("a second run in a linked worktree changes nothing", { skip: process.platform === "win32" }, () => {
  const { cwd } = repo();
  const linked = join(tempDir(), "linked");
  git(cwd, ["worktree", "add", "-q", linked, "-b", "feature"]);
  init(linked);
  const first = [repoState(cwd), snapshot(linked)];
  init(linked);
  assert.deepEqual([repoState(cwd), snapshot(linked)], first);
});

test("init commits nothing on the code's branch", () => {
  const { cwd } = repo();
  const head = git(cwd, ["rev-parse", "HEAD"]);
  init(cwd);
  assert.equal(git(cwd, ["rev-parse", "HEAD"]), head);
  assert.equal(git(cwd, ["diff", "--cached", "--name-only"]), "");
  assert.match(git(cwd, ["status", "--porcelain"]), /^\?\? \.gitignore$/m);
  assert.match(git(cwd, ["status", "--porcelain"]), /^\?\? \.ignore$/m);
});

// Moving a tracked record

function trackedRecord() {
  const { cwd, origin } = repo();
  const shas = [];
  shas.push(commit(cwd, "Start the record\n\nWith a body.\n", { "edda/index.md": "# Index\n", "src/a.js": "a\n" }, { author: "Ada Lovelace <ada@example.com>", date: "2026-01-02T03:04:05+0100" }));
  commit(cwd, "Change only code", { "src/a.js": "b\n" });
  shas.push(commit(cwd, "Record a decision", { "edda/decisions.md": "# Decisions\n" }, { date: "2026-02-03T04:05:06-0500" }));
  shas.push(commit(cwd, "Edit the index\n\nCo-Authored-By: Someone <someone@example.com>\n", { "edda/index.md": "# Index, edited\n" }));
  return { cwd, origin, shas };
}

test("moving a tracked record keeps each commit that changed it, with its message, author and dates, and a Code trailer", () => {
  const { cwd, shas } = trackedRecord();
  init(cwd);
  const moved = history(cwd);
  assert.equal(moved.length, 3);
  const format = "%an <%ae>%n%ad%n%cd";
  for (const [i, sha] of shas.entries()) {
    assert.equal(git(cwd, ["rev-parse", `${moved[i]}^{tree}`]), git(cwd, ["rev-parse", `${sha}:edda`]));
    assert.equal(git(cwd, ["show", "-s", `--format=${format}`, "--date=raw", moved[i]]), git(cwd, ["show", "-s", `--format=${format}`, "--date=raw", sha]));
  }
  const message = (rev) => git(cwd, ["show", "-s", "--format=%B", rev]);
  assert.equal(message(moved[0]), `Start the record\n\nWith a body.\n\nCode: ${shas[0]}`);
  assert.equal(message(moved[1]), `Record a decision\n\nCode: ${shas[1]}`);
  assert.equal(message(moved[2]), `Edit the index\n\nCo-Authored-By: Someone <someone@example.com>\nCode: ${shas[2]}`);
});

test("the moved record shares no history with the current branch", () => {
  const { cwd } = trackedRecord();
  init(cwd);
  assert.equal(git(cwd, ["merge-base", "main", "edda"], { allowFailure: true }), null);
  assert.equal(git(cwd, ["rev-list", "--max-parents=0", "refs/heads/edda"]).split("\n").length, 1);
});

test("a record that was deleted and added again keeps a commit for each, and nothing else", () => {
  const { cwd } = repo({ origin: "none" });
  commit(cwd, "Add the record", { "edda/index.md": "# One\n" });
  git(cwd, ["rm", "-q", "-r", "edda"]);
  commit(cwd, "Remove the record");
  commit(cwd, "Add the record again", { "edda/index.md": "# Two\n" });
  init(cwd);
  const moved = history(cwd);
  assert.equal(moved.length, 3);
  assert.deepEqual(files(cwd, moved[0]), ["index.md"]);
  assert.deepEqual(files(cwd, moved[1]), []);
  assert.deepEqual(files(cwd, moved[2]), ["index.md"]);
  assert.equal(git(cwd, ["show", `${moved[2]}:index.md`]), "# Two");
});

test("uncommitted changes to a tracked record go on top as one more commit", () => {
  const { cwd } = repo({ origin: "none" });
  commit(cwd, "Add the record", { "edda/index.md": "# Index\n", "edda/old.md": "old\n" });
  writeFiles(cwd, { "edda/index.md": "# Index, edited\n", "edda/new.md": "new\n" });
  rmSync(join(cwd, "edda", "old.md"));
  const before = snapshot(old(cwd));
  init(cwd);
  const moved = history(cwd);
  assert.equal(moved.length, 2);
  assert.equal(git(cwd, ["show", "-s", "--format=%s", moved[1]]), "Add the record's uncommitted changes");
  assert.deepEqual(files(cwd, moved[1]), ["index.md", "new.md"]);
  const after = snapshot(record(cwd));
  delete after[".git"];
  assert.deepEqual(after, before);
});

test("the old directory's removal is staged, nothing is committed, .edda/ is a copy of the branch, and nothing is at edda", () => {
  const { cwd } = trackedRecord();
  const head = git(cwd, ["rev-parse", "HEAD"]);
  init(cwd);
  assert.equal(git(cwd, ["rev-parse", "HEAD"]), head);
  assert.equal(git(cwd, ["diff", "--cached", "--name-status"]), "D\tedda/decisions.md\nD\tedda/index.md");
  assertCopy(cwd);
  assert.equal(read(cwd, ".edda/index.md"), "# Index, edited\n");
});

test("running init again after the move, before the removal is committed, changes nothing", () => {
  const { cwd } = trackedRecord();
  init(cwd);
  const first = repoState(cwd);
  init(cwd);
  assert.deepEqual(repoState(cwd), first);
});

// Refusing to move a record it can't place

function assertRefuses(cwd, pattern, others = []) {
  const before = [cwd, ...others].map(repoState);
  const { status, stderr } = edda(["init"], cwd);
  assert.notEqual(status, 0);
  assert.match(stderr, /^edda: /);
  assert.match(stderr, pattern);
  assert.deepEqual([cwd, ...others].map(repoState), before);
}

test("init refuses a tracked record when origin has an edda branch", () => {
  const { cwd, origin } = repo();
  init(clone(origin));
  commit(cwd, "Add a record", { "edda/index.md": "# Index\n" });
  assertRefuses(cwd, /the edda branch already exists/);
});

test("init refuses an untracked record when origin has an edda branch", () => {
  const { cwd, origin } = repo();
  init(clone(origin));
  writeFiles(cwd, { "edda/index.md": "# Index\n" });
  assertRefuses(cwd, /the edda branch already exists/);
});

test("init refuses a tracked record beside a branch left from a failed run, and says to delete it", () => {
  const { cwd } = repo({ origin: "none" });
  commit(cwd, "Add a record", { "edda/index.md": "# Index\n" });
  git(cwd, ["branch", "edda"]);
  assertRefuses(cwd, /git branch -D edda/);
});

test("init in a linked worktree that tracks edda/ says to run it in the main worktree", () => {
  const { cwd } = repo({ origin: "none" });
  commit(cwd, "Add a record", { "edda/index.md": "# Index\n" });
  const linked = join(tempDir(), "linked");
  git(cwd, ["worktree", "add", "-q", linked, "-b", "feature"]);
  const before = snapshot(linked);
  const { status, stderr } = edda(["init"], linked);
  assert.notEqual(status, 0);
  assert.match(stderr, /^edda: .*run edda init in the main worktree/);
  assert.deepEqual(snapshot(linked), before);
  assert.equal(git(cwd, ["rev-parse", "--verify", "-q", "refs/heads/edda"], { allowFailure: true }), null);
});

// Ignore files

test("the record is ignored on a branch from before init, in a linked worktree and in the main one", () => {
  const { cwd } = repo();
  git(cwd, ["branch", "old"]);
  init(cwd);
  const linked = join(tempDir(), "old");
  git(cwd, ["worktree", "add", "-q", linked, "old"]);
  assert.ok(existsSync(record(linked)));
  for (const dir of [cwd, linked]) {
    assert.doesNotMatch(git(dir, ["status", "--porcelain", "--untracked-files=all"]), /^.. \.?edda(\/|$)/m, dir);
  }
});

test("init adds /.edda once after a .gitignore's own lines, even without a final newline", () => {
  const { cwd } = repo({ origin: "none", files: { ".gitignore": "node_modules\n*.log" } });
  init(cwd);
  init(cwd);
  assert.equal(read(cwd, ".gitignore"), "node_modules\n*.log\n/.edda\n");
  assert.equal(read(cwd, ".ignore"), "!/.edda\n");
  const exclude = read(cwd, ".git/info/exclude").split("\n");
  assert.equal(exclude.filter((line) => line === "/.edda").length, 1);
  assert.equal(exclude.filter((line) => line === "/edda").length, 0);
});

test("init replaces the ignore lines an earlier version added, and keeps the project's own", () => {
  const { cwd } = repo({ origin: "none", files: { ".gitignore": "node_modules\n/edda\n/.edda\n*.log\n", ".ignore": "!/vendor\n!/edda\n" } });
  writeFileSync(join(cwd, ".git", "info", "exclude"), "# local\n/edda\n/.edda\n");
  const { stdout } = init(cwd);
  assert.match(stdout, /Removed \/edda from \.gitignore/);
  assert.equal(read(cwd, ".gitignore"), "node_modules\n/.edda\n*.log\n");
  assert.equal(read(cwd, ".ignore"), "!/vendor\n!/.edda\n");
  assert.equal(read(cwd, ".git/info/exclude"), "# local\n/.edda\n");
});

const hasRipgrep = spawnSync("rg", ["--version"]).status === 0;

test("ripgrep finds the record with no options", { skip: !hasRipgrep && "rg isn't installed" }, () => {
  const { cwd } = repo({ origin: "none" });
  init(cwd);
  writeFileSync(join(cwd, ".edda", "index.md"), "xylophonic\n");
  const result = spawnSync("rg", ["-l", "xylophonic"], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, RIPGREP_CONFIG_PATH: "" } });
  assert.equal(result.stdout, ".edda/index.md\n");
});

// Linked worktrees

const linkSkip = process.platform === "win32" && "symbolic links need Windows' developer mode";

test("init in a linked worktree gives it its own copy of the record", () => {
  const { cwd } = repo({ origin: "none" });
  init(cwd);
  const linked = join(tempDir(), "linked");
  git(cwd, ["-c", "core.hooksPath=/nonexistent", "worktree", "add", "-q", linked, "-b", "feature"]);
  assert.equal(existsSync(join(linked, "edda")), false);
  const { stdout } = init(linked);
  assert.match(stdout, /Checked out a copy of the edda branch at .*linked\/\.edda/);
  assertCopy(cwd, linked);
  assertCopy(cwd);
  writeFileSync(join(linked, ".edda", "linked-only.md"), "hi\n");
  assert.equal(existsSync(join(cwd, ".edda", "linked-only.md")), false);
});

test("the first run in a linked worktree creates the branch and a copy there, and leaves the main worktree's files alone", () => {
  const { cwd } = repo({ origin: "none" });
  const linked = join(tempDir(), "linked");
  git(cwd, ["worktree", "add", "-q", linked, "-b", "feature"]);
  const before = snapshot(cwd);
  init(linked);
  assertCopy(cwd, linked);
  assert.deepEqual(snapshot(cwd), before);
});

// The post-checkout hook

test("a new worktree gets its own copy of the record, and nothing at edda", () => {
  const { cwd } = repo({ origin: "none" });
  init(cwd);
  const feature = join(tempDir(), "feature");
  git(cwd, ["worktree", "add", "-q", feature, "-b", "feature"]);
  assertCopy(cwd, feature);
  assert.equal(read(feature, ".edda/index.md"), seed);
});

test("a copy that was deleted but is still registered comes back on the next checkout", () => {
  const { cwd } = repo({ origin: "none" });
  git(cwd, ["branch", "other"]);
  init(cwd);
  rmSync(record(cwd), { recursive: true });
  git(cwd, ["checkout", "-q", "other"]);
  assertCopy(cwd);
  assert.equal(read(cwd, ".edda/index.md"), seed);
});

test("without a local edda branch, the hook sets nothing up", () => {
  const { cwd } = repo({ origin: "none" });
  init(cwd);
  git(cwd, ["branch", "-q", "-D", "edda"]);
  const feature = join(tempDir(), "feature");
  git(cwd, ["worktree", "add", "-q", feature, "-b", "feature"]);
  assert.equal(existsSync(join(feature, ".edda")), false);
  assert.equal(lstatSync(join(feature, "edda"), { throwIfNoEntry: false }), undefined);
});

test("a hook the project had keeps running, with the same arguments and exit status", () => {
  const { cwd } = repo({ origin: "none" });
  git(cwd, ["branch", "other"]);
  const log = join(tempDir(), "log");
  const hook = join(cwd, ".git", "hooks", "post-checkout");
  writeFileSync(hook, `#!/bin/sh\necho "$@" >> "${log}"\nexit 3\n`);
  chmodSync(hook, 0o755);
  const run = (branch) => spawnSync("git", ["checkout", "-q", branch], { cwd, env }).status;
  const statusBefore = run("other");
  init(cwd);
  const statusAfter = run("main");
  // git reports any failing post-checkout hook as status 1, so the hook's own status is checked
  // by running it directly.
  assert.notEqual(statusBefore, 0);
  assert.equal(statusAfter, statusBefore);
  assert.equal(spawnSync(hook, ["a", "b", "0"], { cwd, env }).status, 3);
  const sha = git(cwd, ["rev-parse", "HEAD"]);
  assert.deepEqual(readFileSync(log, "utf8").trim().split("\n"), [`${sha} ${sha} 1`, `${sha} ${sha} 1`, "a b 0"]);
  assert.ok(existsSync(join(cwd, ".git", "hooks", "post-checkout.pre-edda")));
});

test("switching the main worktree to another branch leaves the record and its changes alone", () => {
  const { cwd } = repo({ origin: "none" });
  git(cwd, ["branch", "other"]);
  init(cwd);
  writeFileSync(join(cwd, ".edda", "index.md"), "# Edited\n");
  git(cwd, ["checkout", "-q", "other"]);
  assertCopy(cwd);
  assert.equal(read(cwd, ".edda/index.md"), "# Edited\n");
  assert.equal(git(cwd, ["-C", ".edda", "status", "--porcelain"]), " M index.md");
});

test("the hook goes where core.hooksPath points", () => {
  const { cwd } = repo({ origin: "none" });
  git(cwd, ["config", "core.hooksPath", ".githooks"]);
  init(cwd);
  assert.ok(existsSync(join(cwd, ".githooks", "post-checkout")));
  assert.equal(existsSync(join(cwd, ".git", "hooks", "post-checkout")), false);
  const feature = join(tempDir(), "feature");
  git(cwd, ["worktree", "add", "-q", feature, "-b", "feature"]);
  assertCopy(cwd, feature);
});

test("running init again leaves exactly one chained post-checkout hook, and the project's post-merge hook alone", () => {
  const { cwd } = repo({ origin: "none" });
  const hooks = join(cwd, ".git", "hooks");
  for (const name of ["post-checkout", "post-merge"]) {
    writeFileSync(join(hooks, name), `#!/bin/sh\n# ${name}\nexit 0\n`);
    chmodSync(join(hooks, name), 0o755);
  }
  init(cwd);
  init(cwd);
  assert.deepEqual(readdirSync(hooks).filter((file) => file.startsWith("post-checkout")).sort(), ["post-checkout", "post-checkout.pre-edda"]);
  assert.equal(read(cwd, ".git/hooks/post-checkout.pre-edda"), "#!/bin/sh\n# post-checkout\nexit 0\n");
  assert.match(read(cwd, ".git/hooks/post-checkout"), /^# edda-ai hook\./m);
  assert.deepEqual(readdirSync(hooks).filter((file) => file.startsWith("post-merge")), ["post-merge"]);
  assert.equal(read(cwd, ".git/hooks/post-merge"), "#!/bin/sh\n# post-merge\nexit 0\n");
});

// The post-merge hook 0.3.0 installed: edda's script, chaining the project's own hook.
const oldPostMerge = "#!/bin/sh\n# edda-ai hook. edda init installs this file as post-checkout and post-merge, and rewrites it on\n# every run, so don't edit it.\nexit 0\n";

test("a project's post-merge hook that an earlier version chained is put back, and runs on a pull", () => {
  const { cwd, origin } = repo();
  const log = join(tempDir(), "log");
  const hooks = join(cwd, ".git", "hooks");
  writeFileSync(join(hooks, "post-merge"), oldPostMerge);
  writeFileSync(join(hooks, "post-merge.pre-edda"), `#!/bin/sh\necho "post-merge $@" >> "${log}"\n`);
  for (const name of ["post-merge", "post-merge.pre-edda"]) chmodSync(join(hooks, name), 0o755);
  const { stdout } = init(cwd);
  assert.match(stdout, /Put the project's own post-merge hook back/);
  assert.equal(existsSync(join(hooks, "post-merge.pre-edda")), false);
  assert.doesNotMatch(read(cwd, ".git/hooks/post-merge"), /edda-ai hook/);
  const other = clone(origin);
  commit(other, "More code", { "more.js": "more\n" });
  git(other, ["push", "-q", "origin", "main"]);
  git(cwd, ["pull", "-q", "--no-rebase", "origin", "main"]);
  assert.equal(readFileSync(log, "utf8"), "post-merge 0\n");
});

test("edda's post-merge hook from an earlier version is removed", () => {
  const { cwd } = repo({ origin: "none" });
  const hook = join(cwd, ".git", "hooks", "post-merge");
  writeFileSync(hook, oldPostMerge);
  chmodSync(hook, 0o755);
  const { stdout } = init(cwd);
  assert.match(stdout, /Removed edda's post-merge hook/);
  assert.equal(existsSync(hook), false);
});

test("a hook from EDA-10's first version is updated in place, not chained", () => {
  const { cwd } = repo({ origin: "none" });
  const hook = join(cwd, ".git", "hooks", "post-checkout");
  writeFileSync(hook, "#!/bin/sh\n# edda-ai post-checkout hook. edda init rewrites this file on every run, so don't edit it.\nexit 0\n");
  chmodSync(hook, 0o755);
  init(cwd);
  assert.match(read(cwd, ".git/hooks/post-checkout"), /^# edda-ai hook\./m);
  assert.equal(existsSync(join(cwd, ".git", "hooks", "post-checkout.pre-edda")), false);
});

test("pulling past the commit that moved the record removes the old edda/ and leaves the record alone", () => {
  const { cwd } = repo();
  commit(cwd, "Add the record", { "edda/index.md": "# Old\n" });
  git(cwd, ["push", "-q", "origin", "main"]);
  git(cwd, ["branch", "old"]);
  init(cwd);
  commit(cwd, "Move the record to its own branch");
  git(cwd, ["push", "-q", "origin", "main"]);
  git(cwd, ["checkout", "-q", "old"]);
  assert.ok(lstatSync(join(cwd, "edda")).isDirectory(), "the old branch has its own edda/");
  git(cwd, ["pull", "-q", "--no-rebase", "origin", "main"]);
  assertCopy(cwd);
  assert.equal(read(cwd, ".edda/index.md"), "# Old\n");
});

test("checking out history from before the move leaves the record alone, and its edda/ goes again", () => {
  const { cwd } = repo({ origin: "none" });
  const before = commit(cwd, "Add the record", { "edda/index.md": "# Old\n", "edda/notes.md": "notes\n" });
  init(cwd);
  commit(cwd, "Move the record to its own branch");
  writeFileSync(join(cwd, ".edda", "index.md"), "# Live, uncommitted\n");
  const live = snapshot(record(cwd));
  git(cwd, ["checkout", "-q", before]);
  assert.equal(read(cwd, "edda/index.md"), "# Old\n", "the old commit gets its own edda/");
  assert.deepEqual(snapshot(record(cwd)), live);
  git(cwd, ["checkout", "-q", "main"]);
  assert.deepEqual(snapshot(record(cwd)), live);
  assertCopy(cwd);
  assert.equal(read(cwd, ".edda/index.md"), "# Live, uncommitted\n");
});

test("init refuses something at .edda that isn't a copy of the record", () => {
  const { cwd } = repo({ origin: "none" });
  writeFiles(cwd, { ".edda/notes.md": "not a worktree\n" });
  assertRefuses(cwd, /\.edda exists but isn't a copy of the record/);
});

test("init refuses a worktree at .edda that has a branch checked out", () => {
  const { cwd } = repo({ origin: "none" });
  git(cwd, ["worktree", "add", "-q", ".edda", "-b", "elsewhere"]);
  assertRefuses(cwd, /\.edda exists but isn't a copy of the record/);
});

// Links earlier versions made

test("init removes the link an earlier version made in its own worktree only, and keeps it ignored until none is left", { skip: linkSkip }, () => {
  const { cwd } = repo({ origin: "none" });
  init(cwd);
  const linked = join(tempDir(), "linked");
  git(cwd, ["worktree", "add", "-q", linked, "-b", "feature"]);
  for (const dir of [cwd, linked]) symlinkSync(".edda", join(dir, "edda"));
  writeFileSync(join(cwd, ".git", "info", "exclude"), "/edda\n/.edda\n");
  writeFileSync(join(cwd, ".edda", "index.md"), "# Unsaved\n");
  const copies = [snapshot(record(cwd)), snapshot(record(linked))];
  const { stdout } = init(cwd);
  assert.match(stdout, /Removed .*edda, the link to the record's copy that an earlier version of edda made/);
  assertCopy(cwd);
  assert.ok(lstatSync(join(linked, "edda")).isSymbolicLink(), "the linked worktree keeps its link");
  assert.equal(read(cwd, ".git/info/exclude"), "/edda\n/.edda\n");
  assert.doesNotMatch(git(linked, ["status", "--porcelain", "--untracked-files=all"]), /edda/);
  init(linked);
  assertCopy(cwd, linked);
  assert.equal(read(cwd, ".git/info/exclude"), "/.edda\n");
  assert.deepEqual([snapshot(record(cwd)), snapshot(record(linked))], copies);
});

test("a dangling link an earlier version made is removed, and the copy set up", { skip: linkSkip }, () => {
  const { cwd } = repo({ origin: "none" });
  symlinkSync(".edda", join(cwd, "edda"));
  init(cwd);
  assertCopy(cwd);
});

test("someone else's link or file at edda is left alone", { skip: linkSkip }, () => {
  const { cwd } = repo({ origin: "none" });
  const elsewhere = tempDir();
  mkdirSync(join(elsewhere, "docs"));
  symlinkSync(join(elsewhere, "docs"), join(cwd, "edda"));
  init(cwd);
  assertCopy(cwd, cwd, { old: false });
  assert.equal(readlinkSync(join(cwd, "edda")), join(elsewhere, "docs"));
  const other = repo({ origin: "none", files: { edda: "a file\n" } }).cwd;
  init(other);
  assertCopy(other, other, { old: false });
  assert.equal(read(other, "edda"), "a file\n");
});
