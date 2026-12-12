// `edda save`: committing and publishing the record's changes.
import assert from "node:assert/strict";
import { existsSync, lstatSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { clone, commit, edda, git, repo, repoState, snapshot, tempDir } from "./helpers.js";

const ok = (result) => {
  assert.equal(result.status, 0, result.stderr);
  return result;
};
const record = (cwd) => join(cwd, ".edda");
const tip = (cwd) => git(cwd, ["rev-parse", "refs/heads/edda"]);
const message = (cwd, rev = "refs/heads/edda") => git(cwd, ["show", "-s", "--format=%B", rev]);

// A repository where init has run, with a record holding index.md and notes.md.
function setUp(options) {
  const r = repo(options);
  ok(edda(["init"], r.cwd));
  writeFileSync(join(record(r.cwd), "notes.md"), "notes\n");
  ok(edda(["save", "Add notes"], r.cwd));
  return r;
}

test("save commits edited, new and deleted files as one commit with the message", () => {
  const { cwd, origin } = setUp();
  const before = tip(cwd);
  writeFileSync(join(record(cwd), "index.md"), "# Edited\n");
  writeFileSync(join(record(cwd), "new.md"), "new\n");
  rmSync(join(record(cwd), "notes.md"));
  const { stdout } = ok(edda(["save", "Record the decision on X"], cwd));
  assert.match(stdout, /Committed the record's changes/);
  assert.equal(git(cwd, ["rev-parse", "refs/heads/edda^"]), before);
  assert.match(message(cwd), /^Record the decision on X\n/);
  assert.equal(git(cwd, ["diff", "--name-status", before, "refs/heads/edda"]), "M\tindex.md\nA\tnew.md\nD\tnotes.md");
  assert.equal(git(record(cwd), ["status", "--porcelain"]), "");
  assert.equal(git(origin, ["rev-parse", "refs/heads/edda"]), tip(cwd));
});

test("without a message, save uses Update the record", () => {
  const { cwd } = setUp();
  writeFileSync(join(record(cwd), "index.md"), "# Edited\n");
  ok(edda(["save"], cwd));
  assert.match(message(cwd), /^Update the record\n/);
});

test("with nothing to save, save commits nothing and still publishes earlier commits", () => {
  const { cwd, origin } = setUp();
  writeFileSync(join(record(cwd), "index.md"), "# Edited\n");
  git(record(cwd), ["commit", "-q", "-am", "Committed by hand"]);
  const byHand = git(record(cwd), ["rev-parse", "HEAD"]);
  const { stdout } = ok(edda(["save"], cwd));
  assert.match(stdout, /nothing to commit/);
  assert.equal(tip(cwd), byHand);
  assert.equal(git(origin, ["rev-parse", "refs/heads/edda"]), byHand);
});

test("the commit names the commit checked out where save ran", () => {
  const { cwd } = setUp();
  const linked = join(tempDir(), "linked");
  git(cwd, ["worktree", "add", "-q", linked, "-b", "feature"]);
  const code = commit(linked, "Work on a feature", { "feature.js": "f\n" });
  writeFileSync(join(record(linked), "index.md"), "# Edited\n");
  ok(edda(["save", "From the feature"], linked));
  assert.equal(message(cwd), `From the feature\n\nCode: ${code}`);
});

test("when the worktree has no commits, the trailer is left out", () => {
  const cwd = tempDir();
  git(cwd, ["init", "-q"]);
  ok(edda(["init"], cwd));
  writeFileSync(join(record(cwd), "index.md"), "# Edited\n");
  ok(edda(["save", "No code yet"], cwd));
  assert.equal(message(cwd), "No code yet");
});

test("save rebases onto a change someone else saved first, and pushes both", () => {
  const { cwd, origin } = setUp();
  const other = clone(origin);
  ok(edda(["init"], other));
  writeFileSync(join(record(other), "theirs.md"), "theirs\n");
  ok(edda(["save", "Theirs"], other));
  writeFileSync(join(record(cwd), "ours.md"), "ours\n");
  ok(edda(["save", "Ours"], cwd));
  const pushed = git(origin, ["log", "--format=%s", "refs/heads/edda"]).split("\n");
  assert.deepEqual(pushed.slice(0, 2), ["Ours", "Theirs"]);
  assert.equal(tip(cwd), git(origin, ["rev-parse", "refs/heads/edda"]));
});

test("with no remote, save moves the local branch, says nothing was pushed, and succeeds", () => {
  const { cwd } = setUp({ origin: "none" });
  writeFileSync(join(record(cwd), "index.md"), "# Edited\n");
  const { stdout } = ok(edda(["save"], cwd));
  assert.match(stdout, /nothing was pushed/);
  assert.match(message(cwd), /^Update the record/);
});

// A conflict: someone else changed the same line and saved first.
function conflict() {
  const { cwd, origin } = setUp();
  const other = clone(origin);
  ok(edda(["init"], other));
  writeFileSync(join(record(other), "notes.md"), "theirs\n");
  ok(edda(["save", "Theirs"], other));
  writeFileSync(join(record(cwd), "notes.md"), "ours\n");
  return { cwd, origin };
}

test("on a conflict, save stops mid-rebase with the conflict marked, keeps its commit, and pushes nothing", () => {
  const { cwd, origin } = conflict();
  const pushed = git(origin, ["rev-parse", "refs/heads/edda"]);
  const local = tip(cwd);
  const { status, stderr } = edda(["save", "Ours"], cwd);
  assert.notEqual(status, 0);
  assert.match(stderr, /^edda: couldn't rebase the record onto origin\/edda/);
  assert.match(stderr, /run edda save again/);
  assert.match(git(record(cwd), ["status", "--porcelain"]), /^UU notes\.md$/m);
  assert.equal(git(origin, ["rev-parse", "refs/heads/edda"]), pushed);
  assert.equal(tip(cwd), local, "the local branch waits for the rebase");
  assert.equal(git(record(cwd), ["log", "-1", "--format=%s", "REBASE_HEAD"]), "Ours");
});

test("save refuses to run while a rebase is in progress", () => {
  const { cwd } = conflict();
  edda(["save", "Ours"], cwd);
  const { status, stderr } = edda(["save"], cwd);
  assert.notEqual(status, 0);
  assert.match(stderr, /^edda: a rebase is in progress/);
  assert.match(stderr, /rebase --continue/);
});

test("after the conflict is resolved and the rebase continued, save pushes", () => {
  const { cwd, origin } = conflict();
  edda(["save", "Ours"], cwd);
  writeFileSync(join(record(cwd), "notes.md"), "both\n");
  git(record(cwd), ["add", "notes.md"]);
  git(record(cwd), ["-c", "core.editor=true", "rebase", "--continue"]);
  ok(edda(["save"], cwd));
  assert.equal(git(origin, ["show", "refs/heads/edda:notes.md"]), "both");
});

test("save works from a subdirectory of a linked worktree", () => {
  const { cwd, origin } = setUp();
  const linked = join(tempDir(), "linked");
  git(cwd, ["worktree", "add", "-q", linked, "-b", "feature"]);
  mkdirSync(join(linked, "src"));
  writeFileSync(join(record(linked), "index.md"), "# Edited\n");
  ok(edda(["save", "From a subdirectory"], join(linked, "src")));
  assert.equal(git(origin, ["log", "-1", "--format=%s", "refs/heads/edda"]), "From a subdirectory");
});

test("outside git, save says there's nothing to save, succeeds, and changes nothing", () => {
  const cwd = tempDir();
  ok(edda(["init"], cwd));
  writeFileSync(join(record(cwd), "index.md"), "# Edited\n");
  const before = snapshot(cwd);
  const { stdout } = ok(edda(["save"], cwd));
  assert.match(stdout, /isn't kept in git here, so there's nothing to save/);
  assert.deepEqual(snapshot(cwd), before);
});

test("before init has run, save fails, says to run edda init, and changes nothing", () => {
  const { cwd } = repo();
  writeFileSync(join(cwd, "notes.md"), "notes\n");
  const before = repoState(cwd);
  const { status, stderr } = edda(["save"], cwd);
  assert.notEqual(status, 0);
  assert.match(stderr, /^edda: .*run edda init/);
  assert.deepEqual(repoState(cwd), before);
  assert.equal(existsSync(record(cwd)), false);
});

test("save works when run inside the record's copy", () => {
  const { cwd, origin } = setUp();
  writeFileSync(join(record(cwd), "index.md"), "# Edited\n");
  ok(edda(["save", "From inside"], record(cwd)));
  assert.equal(git(origin, ["log", "-1", "--format=%s", "refs/heads/edda"]), "From inside");
});

// Several worktrees, each with its own copy

function withLinked(options) {
  const r = setUp(options);
  const linked = join(tempDir(), "linked");
  git(r.cwd, ["worktree", "add", "-q", linked, "-b", "feature"]);
  return { ...r, linked };
}
const head = (dir) => git(join(dir, ".edda"), ["rev-parse", "HEAD"]);

test("a save brings in what another worktree saved first, and both copies end at the same commit", () => {
  const { cwd, origin, linked } = withLinked();
  writeFileSync(join(record(cwd), "main.md"), "main\n");
  writeFileSync(join(record(linked), "feature.md"), "feature\n");
  ok(edda(["save", "From main"], cwd));
  ok(edda(["save", "From the feature"], linked));
  assert.deepEqual(git(origin, ["log", "--format=%s", "-2", "refs/heads/edda"]).split("\n"), ["From the feature", "From main"]);
  assert.equal(tip(cwd), git(origin, ["rev-parse", "refs/heads/edda"]));
  assert.equal(head(linked), tip(cwd));
  assert.equal(head(cwd), tip(cwd));
  for (const dir of [cwd, linked]) {
    assert.equal(readFileSync(join(record(dir), "main.md"), "utf8"), "main\n");
    assert.equal(readFileSync(join(record(dir), "feature.md"), "utf8"), "feature\n");
  }
});

test("a save brings another copy up to date and keeps its unrelated unsaved changes", () => {
  const { cwd, linked } = withLinked();
  writeFileSync(join(record(linked), "notes.md"), "unsaved\n");
  writeFileSync(join(record(cwd), "decisions.md"), "decided\n");
  ok(edda(["save", "Decide"], cwd));
  assert.equal(head(linked), tip(cwd));
  assert.equal(readFileSync(join(record(linked), "decisions.md"), "utf8"), "decided\n");
  assert.equal(git(join(linked, ".edda"), ["status", "--porcelain"]), " M notes.md");
});

test("a copy whose unsaved changes touch a file that changed is left as it is, and named", () => {
  const { cwd, linked } = withLinked();
  const before = head(linked);
  writeFileSync(join(record(linked), "notes.md"), "theirs, unsaved\n");
  writeFileSync(join(record(cwd), "notes.md"), "ours\n");
  const { stdout } = ok(edda(["save", "Ours"], cwd));
  assert.match(stdout, /linked\/\.edda wasn't brought up to date/);
  assert.equal(head(linked), before);
  assert.equal(readFileSync(join(record(linked), "notes.md"), "utf8"), "theirs, unsaved\n");
});

test("a copy with commits of its own is left for its own save", () => {
  const { cwd, linked } = withLinked();
  writeFileSync(join(record(linked), "feature.md"), "feature\n");
  git(join(linked, ".edda"), ["add", "-A"]);
  git(join(linked, ".edda"), ["commit", "-q", "-m", "Not saved yet"]);
  const own = head(linked);
  writeFileSync(join(record(cwd), "main.md"), "main\n");
  ok(edda(["save", "From main"], cwd));
  assert.equal(head(linked), own);
  ok(edda(["save"], linked));
  assert.deepEqual(git(cwd, ["log", "--format=%s", "-2", "refs/heads/edda"]).split("\n"), ["Not saved yet", "From main"]);
});

test("after a failed push, the local branch keeps the commit and the next save pushes it", () => {
  const { cwd, origin } = setUp();
  git(cwd, ["remote", "set-url", "origin", join(tempDir(), "missing.git")]);
  writeFileSync(join(record(cwd), "index.md"), "# Offline\n");
  const { status, stderr } = edda(["save", "Offline"], cwd);
  assert.notEqual(status, 0);
  assert.match(stderr, /couldn't push the edda branch to origin/);
  assert.match(stderr, /run edda save again/);
  assert.equal(git(cwd, ["log", "-1", "--format=%s", "refs/heads/edda"]), "Offline");
  git(cwd, ["remote", "set-url", "origin", origin]);
  ok(edda(["save"], cwd));
  assert.equal(git(origin, ["log", "-1", "--format=%s", "refs/heads/edda"]), "Offline");
});

// The link earlier versions made

test("with the link an earlier version made, save saves, says to run edda init, and leaves the link", { skip: process.platform === "win32" }, () => {
  const { cwd, origin } = setUp();
  symlinkSync(".edda", join(cwd, "edda"));
  writeFileSync(join(record(cwd), "index.md"), "# Edited\n");
  const { stdout } = ok(edda(["save", "With the old link"], cwd));
  assert.equal(git(origin, ["log", "-1", "--format=%s", "refs/heads/edda"]), "With the old link");
  assert.match(stdout, /earlier version of Edda made\. Run edda init to remove it/);
  assert.ok(lstatSync(join(cwd, "edda")).isSymbolicLink());
});

test("without the old link, save doesn't mention edda init", () => {
  const { cwd } = setUp();
  writeFileSync(join(record(cwd), "index.md"), "# Edited\n");
  const { stdout } = ok(edda(["save"], cwd));
  assert.doesNotMatch(stdout, /edda init/);
});
