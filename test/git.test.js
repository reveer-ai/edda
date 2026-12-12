// Groundwork: running git, the tests' throwaway repositories, and choosing the layout.
import assert from "node:assert/strict";
import { existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { git as run, gitOrNull } from "../lib/git.js";
import { findRepository } from "../lib/record-branch.js";
import { edda, env, git, repo, seed, tempDir } from "./helpers.js";

test("git() throws with git's own message, and gitOrNull() returns null", () => {
  const cwd = tempDir();
  assert.throws(() => run(["no-such-command"], { cwd, env }), /'no-such-command' is not a git command/);
  assert.equal(gitOrNull(["no-such-command"], { cwd, env }), null);
  assert.equal(run(["--version"], { cwd, env }).endsWith("\n"), false);
});

test("a failing git command's message reaches standard error as edda: <message>", () => {
  const { cwd } = repo({ origin: "none" });
  writeFileSync(join(cwd, ".git", "refs", "heads", "edda.lock"), "");
  const { status, stderr } = edda(["init"], cwd);
  assert.notEqual(status, 0);
  assert.match(stderr, /^edda: fatal: .*cannot lock ref 'refs\/heads\/edda'.*File exists/);
  assert.equal(existsSync(join(cwd, ".edda")), false);
});

test("a test repository commits and pushes with no global git configuration of the machine's", () => {
  const { cwd, origin } = repo();
  assert.equal(git(cwd, ["config", "--global", "user.name"]), "Edda Test");
  assert.equal(git(cwd, ["config", "--show-origin", "--get", "init.defaultBranch"]).startsWith(`file:${env.GIT_CONFIG_GLOBAL}`), true);
  assert.equal(git(origin, ["rev-parse", "main"]), git(cwd, ["rev-parse", "main"]));
});

// Choosing the layout

test("run from a subdirectory of a git repository, init works in the root", () => {
  const { cwd } = repo({ origin: "none", files: { "AGENTS.md": "# Agents\n", "src/index.js": "code\n" } });
  const { status } = edda(["init"], join(cwd, "src"));
  assert.equal(status, 0);
  assert.equal(readFileSync(join(cwd, ".edda", "index.md"), "utf8"), seed);
  assert.match(readFileSync(join(cwd, "AGENTS.md"), "utf8"), /<!-- edda:begin -->/);
  assert.deepEqual(git(cwd, ["status", "--porcelain", "--", "src"]), "");
  assert.equal(existsSync(join(cwd, "src", ".edda")), false);
  assert.equal(existsSync(join(cwd, "src", "AGENTS.md")), false);
});

test("outside git, init works in the current directory", () => {
  const cwd = tempDir();
  mkdirSync(join(cwd, "src"));
  const { status } = edda(["init"], join(cwd, "src"));
  assert.equal(status, 0);
  assert.equal(readFileSync(join(cwd, "src", ".edda", "index.md"), "utf8"), seed);
  assert.equal(existsSync(join(cwd, "src", "AGENTS.md")), true);
});

test("outside git, the record is a plain directory and no repository is created", () => {
  const { status, cwd } = edda(["init"]);
  assert.equal(status, 0);
  assert.ok(lstatSync(join(cwd, ".edda")).isDirectory());
  for (const path of [".git", ".edda/.git", ".gitignore", ".ignore", "edda"]) assert.equal(existsSync(join(cwd, path)), false, path);
});

test("the main worktree is the same from the main worktree, a linked worktree and a subdirectory of each, and each has its own record", () => {
  const { cwd } = repo({ origin: "none", files: { "src/index.js": "code\n" } });
  const linked = join(tempDir(), "linked");
  git(cwd, ["worktree", "add", "-q", linked, "-b", "feature"]);
  for (const dir of [cwd, join(cwd, "src"), linked, join(linked, "src")]) {
    const found = findRepository(dir);
    assert.equal(found.main, cwd, dir);
    assert.equal(found.record, join(dir.startsWith(linked) ? linked : cwd, ".edda"), dir);
    assert.equal(found.linked, dir.startsWith(linked), dir);
  }
});
