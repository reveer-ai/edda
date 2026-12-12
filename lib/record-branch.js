// Keeping the record on its own branch: in a git repository, the record is the `edda` branch.
// Every worktree, the main one included, has its own copy: the branch's commit checked out,
// detached, as a worktree at .edda/. No worktree has the branch itself checked out; edda save
// moves it. No commit tracks .edda/, so checking out the code's history, even from before the
// record moved, never writes into the record. Earlier versions also made edda a symbolic link to
// .edda; init removes those links.
import {
  chmodSync,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { git, gitOrNull } from "./git.js";
import { seedIndex } from "./init.js";
import { hookPath, seedIndexPath } from "./package.js";

export const branch = "edda";
const branchRef = `refs/heads/${branch}`;
const remoteRef = `refs/remotes/origin/${branch}`;
// The marker line in Edda's hook script; the second is the one EDA-10's first version used.
const hookMarkers = ["# edda-ai hook.", "# edda-ai post-checkout hook"];

// Finds the repository init or save runs in, or returns null outside git. `top` is the root
// of the worktree it runs in, `main` the root of the main worktree, `record` that worktree's
// copy of the record, and `old` the path edda in `top`, where a record lived before it moved to
// its own branch, and where earlier versions put a link to the copy. Run inside a copy, it works
// for the worktree the copy belongs to.
export function findRepository(cwd) {
  let top = gitOrNull(["rev-parse", "--show-toplevel"], { cwd });
  if (top === null) {
    if (gitOrNull(["rev-parse", "--git-dir"], { cwd }) !== null) {
      throw new Error("this directory is inside a git repository but not in a worktree; run edda in the project's directory");
    }
    return null;
  }
  if (basename(top) === ".edda") {
    const parent = gitOrNull(["rev-parse", "--show-toplevel"], { cwd: dirname(top) });
    if (parent !== null && samePath(parent, dirname(top))) top = parent;
  }
  const [main] = worktrees(top);
  if (main.bare) throw new Error("the repository is bare, and edda keeps the record in its main worktree");
  const commonDir = resolve(top, git(["rev-parse", "--git-common-dir"], { cwd: top }));
  return {
    top,
    main: main.path,
    record: join(top, ".edda"),
    old: join(top, "edda"),
    commonDir,
    linked: !samePath(top, main.path),
  };
}

// Every worktree of the repository, the main one first, from `git worktree list --porcelain`.
export function worktrees(cwd) {
  return git(["worktree", "list", "--porcelain"], { cwd })
    .split(/\n\n+/)
    .map((block) => {
      const entry = {};
      for (const line of block.split("\n")) {
        const space = line.indexOf(" ");
        const key = space < 0 ? line : line.slice(0, space);
        const value = space < 0 ? true : line.slice(space + 1);
        if (key === "worktree") entry.path = resolve(value);
        else entry[key] = value;
      }
      return entry;
    });
}

export function samePath(a, b) {
  try {
    return realpathSync(a) === realpathSync(b);
  } catch {
    return resolve(a) === resolve(b);
  }
}

// The worktree registered at the record's path, if there is one.
export function recordWorktree(repo) {
  return worktrees(repo.top).find((entry) => samePath(entry.path, repo.record)) ?? null;
}

// True for a copy of the record: a worktree of this repository with a detached HEAD, which it
// keeps during a rebase.
export function isCopy(entry) {
  return entry !== null && entry.detached === true;
}

export function rebaseInProgress(dir) {
  return ["rebase-merge", "rebase-apply"].some((name) =>
    existsSync(resolve(dir, git(["rev-parse", "--git-path", name], { cwd: dir }))),
  );
}

// What .edda is in this worktree: missing (perhaps still registered as a worktree, if its
// directory was deleted), or a copy of the record. Anything else there stops init.
function checkoutState(repo) {
  const stat = lstatSync(repo.record, { throwIfNoEntry: false });
  const registered = recordWorktree(repo);
  if (!stat) return { kind: "missing", registered: registered !== null };
  if (stat.isDirectory() && isCopy(registered)) return { kind: "checkout" };
  throw new Error(
    `${repo.record} exists but isn't a copy of the record (a worktree of this repository with a detached HEAD); move it out of the way, then run edda init again`,
  );
}

// True when path is the link an earlier version of init made to the record's copy beside it: a
// symbolic link whose target reads .edda, even if it's dangling, or that resolves to the copy (a
// Windows junction holds an absolute path).
export function isOldLink(path) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat?.isSymbolicLink()) return false;
  const target = readlinkSync(path);
  return target === ".edda" || samePath(resolve(dirname(path), target), join(dirname(path), ".edda"));
}

// What edda is in the worktree init runs in: a directory that holds a record from before it moved
// to its own branch, tracked by the code's branch or not, or anything else, which isn't a record
// for init to move.
function oldState(repo) {
  const path = repo.old;
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat?.isDirectory()) return { kind: "none" };
  if (repo.linked) {
    throw new Error(
      `${path} in this linked worktree is a directory. ` +
        `If this branch is from before the record moved to its own branch, rebase it onto one that doesn't track edda/. ` +
        `If it holds a record that was never moved, run edda init in the main worktree (${repo.main}) to move it.`,
    );
  }
  if (existsSync(join(path, ".git"))) {
    throw new Error(`${path} is a git repository of its own; move it out of the way, then run edda init again`);
  }
  const tracked = git(["ls-files", "--", "edda"], { cwd: repo.top }) !== "";
  return { kind: tracked ? "tracked" : "untracked" };
}

function hasOrigin(cwd) {
  return git(["remote"], { cwd }).split("\n").includes("origin");
}

// Where the edda branch is: "local", "origin" (on origin, not fetched yet), "remote-tracking"
// (origin/edda from an earlier fetch, when origin can't be reached), or null if nowhere. It asks
// origin only when there's no local branch, and makes do with what it knows locally when origin
// can't be reached. It changes nothing.
function findBranch(repo) {
  const cwd = repo.main;
  if (gitOrNull(["rev-parse", "--verify", "-q", branchRef], { cwd }) !== null) return "local";
  if (!hasOrigin(cwd)) return null;
  const heads = gitOrNull(["ls-remote", "--heads", "origin", branchRef], { cwd });
  if (heads === null) {
    console.error(`Warning: couldn't reach origin to look for an ${branch} branch, so init went on with what it knows locally.`);
    return gitOrNull(["rev-parse", "--verify", "-q", remoteRef], { cwd }) === null ? null : "remote-tracking";
  }
  return heads === "" ? null : "origin";
}

// Git options that keep the project's hooks, which are meant for its code, out of the record.
function noHooks(repo) {
  return ["-c", `core.hooksPath=${join(repo.commonDir, "edda-no-hooks")}`];
}

// Checks the edda branch's commit out, detached, as this worktree's copy. --force covers a copy
// whose directory was deleted while git still has it registered.
function addWorktree(repo, { force = false } = {}) {
  git([...noHooks(repo), "worktree", "add", "-q", ...(force ? ["--force"] : []), "--detach", repo.record, branch], { cwd: repo.top });
}

// Makes sure the record is set up in this worktree: a copy of the edda branch at .edda, with an
// index, and no link from an earlier version. Every case that would lose or overwrite a record
// stops before changing anything.
export function setUpRecord(repo) {
  const local = oldState(repo);
  const checkout = checkoutState(repo);
  if (local.kind === "tracked" || local.kind === "untracked") {
    const found = checkout.kind === "checkout" ? "local" : findBranch(repo);
    if (found) {
      throw new Error(
        `${repo.old} holds a record, but the ${branch} branch already exists` +
          `${checkout.kind === "checkout" ? `, with a copy at ${repo.record}` : ""}, so init can't tell which one is current. ` +
          `If ${repo.old} comes from a commit from before the record moved to its own branch, switch to a branch that doesn't track edda/. ` +
          `If the branch is left from a failed run of edda init, delete it (git branch -D ${branch}) and run edda init again. ` +
          `Otherwise, move what ${repo.old} holds onto the ${branch} branch yourself.`,
      );
    }
    if (local.kind === "untracked") {
      const tree = treeFromDirectory(repo, repo.old, null);
      const withIndex = withSeedIndex(repo, tree);
      const commit = commitTree(repo, withIndex, [], "Start the record\n");
      const extra = withIndex === tree ? {} : { "index.md": readFileSync(seedIndexPath) };
      moveDirectory(repo, commit, { tracked: false, extra, force: checkout.registered });
      console.log(`Created the ${branch} branch from the files in ${repo.old}, and checked a copy out at ${repo.record}.`);
    } else {
      const { commit, moved } = moveHistory(repo);
      moveDirectory(repo, commit, { tracked: true, extra: {}, force: checkout.registered });
      console.log(
        `Moved the record onto the ${branch} branch, with its history (${moved} ${moved === 1 ? "commit" : "commits"}), and checked a copy out at ${repo.record}. ` +
          "Its removal from this branch is staged for you to commit.",
      );
    }
    publish(repo);
  } else if (checkout.kind === "checkout") {
    console.log(`The record's copy is at ${repo.record}.`);
  } else {
    const found = findBranch(repo);
    if (found) {
      if (found === "origin") git(["fetch", "-q", "origin", `+${branchRef}:${remoteRef}`], { cwd: repo.main });
      if (found !== "local") git(["branch", "-q", "--track", branch, remoteRef], { cwd: repo.main });
      addWorktree(repo, { force: checkout.registered });
      console.log(`Checked out a copy of the ${branch} branch at ${repo.record}.`);
    } else {
      const commit = commitTree(repo, withSeedIndex(repo, emptyTree(repo)), [], "Start the record\n");
      createBranch(repo, commit);
      addWorktree(repo, { force: checkout.registered });
      console.log(`Created the ${branch} branch for the record, and checked a copy out at ${repo.record}.`);
      publish(repo);
    }
  }
  seedIndex(repo.record, { quiet: true });
  removeOldLink(repo);
}

// --- Building commits without touching the code's checkout

function emptyTree(repo) {
  return git(["hash-object", "-w", "-t", "tree", "--stdin"], { cwd: repo.main, input: "" });
}

// Runs git with a temporary index, so the main worktree's own index is never touched.
function withTemporaryIndex(repo, run) {
  const index = join(repo.commonDir, "edda-index");
  rmSync(index, { force: true });
  try {
    return run({ GIT_INDEX_FILE: index });
  } finally {
    rmSync(index, { force: true });
  }
}

// The tree of a directory's files, as `git add -A` would see them with the directory as the root,
// starting from `base` so files that are tracked there stay tracked even if ignored. That's how
// the branch's checkout will see them.
function treeFromDirectory(repo, dir, base) {
  return withTemporaryIndex(repo, (env) => {
    const options = { cwd: dir, env };
    const gitDir = ["--git-dir", repo.commonDir, "--work-tree", dir];
    if (base) git([...gitDir, "read-tree", base], options);
    git([...gitDir, "add", "-A", "."], options);
    return git([...gitDir, "write-tree"], options);
  });
}

// The tree with the seed index added as index.md, or the same tree if it has an index.
function withSeedIndex(repo, tree) {
  const cwd = repo.main;
  if (gitOrNull(["rev-parse", "--verify", "-q", `${tree}:index.md`], { cwd }) !== null) return tree;
  return withTemporaryIndex(repo, (env) => {
    git(["read-tree", tree], { cwd, env });
    const blob = git(["hash-object", "-w", seedIndexPath], { cwd });
    git(["update-index", "--add", "--cacheinfo", `100644,${blob},index.md`], { cwd, env });
    return git(["write-tree"], { cwd, env });
  });
}

function commitTree(repo, tree, parents, message, env) {
  const args = ["commit-tree", tree, ...parents.flatMap((parent) => ["-p", parent])];
  return git(args, { cwd: repo.main, input: message, env });
}

// Creates the local branch. It fails if the branch exists, rather than overwriting it.
function createBranch(repo, commit) {
  git(["update-ref", "-m", "edda init", branchRef, commit, ""], { cwd: repo.main });
}

// --- Moving a tracked record

// Builds the record's history: one commit for each commit on the current branch's first-parent
// line that changed edda/, holding that commit's edda/ as the root, with its message, author and
// dates, and a `Code: <sha>` trailer. Anything on disk that the last of them doesn't have goes
// on top as one more commit. Nothing is written to a branch yet.
function moveHistory(repo) {
  const cwd = repo.top;
  const shas = (gitOrNull(["rev-list", "--reverse", "--first-parent", "HEAD", "--", "edda"], { cwd }) ?? "")
    .split("\n")
    .filter(Boolean);
  const empty = emptyTree(repo);
  let parent = null;
  let lastTree = null;
  for (const sha of shas) {
    const entry = git(["ls-tree", sha, "--", "edda"], { cwd }).match(/^\d+ tree ([0-9a-f]+)\tedda$/);
    const tree = entry ? entry[1] : empty;
    const [name, email, authorDate, committerDate, body] = git(
      ["show", "-s", "--date=raw", "--format=%an%x00%ae%x00%ad%x00%cd%x00%B", sha],
      { cwd },
    ).split("\0");
    const message = git(["interpret-trailers", "--no-divider", "--trailer", `Code: ${sha}`], {
      cwd,
      input: `${body.replace(/\n+$/, "")}\n`,
    });
    const env = {
      GIT_AUTHOR_NAME: name,
      GIT_AUTHOR_EMAIL: email,
      GIT_AUTHOR_DATE: authorDate,
      GIT_COMMITTER_DATE: committerDate,
    };
    parent = commitTree(repo, tree, parent ? [parent] : [], `${message}\n`, env);
    lastTree = tree;
  }
  const onDisk = treeFromDirectory(repo, repo.old, lastTree);
  let moved = shas.length;
  if (onDisk !== (lastTree ?? empty)) {
    parent = commitTree(repo, onDisk, parent ? [parent] : [], "Add the record's uncommitted changes\n");
  }
  return { commit: parent, moved };
}

// --- Moving a directory onto the branch

// Replaces <top>/edda, a directory holding a record, with a copy of the branch at <top>/.edda.
// The directory is moved into the git directory first, and deleted only once the new checkout
// holds the same files. If anything fails after the move, it's put back.
function moveDirectory(repo, commit, { tracked, extra, force }) {
  const copy = join(repo.commonDir, "edda-replaced");
  if (existsSync(copy)) {
    throw new Error(`${copy} is left from an earlier run of edda init and may hold the only copy of a record; check it, delete it, then run edda init again`);
  }
  createBranch(repo, commit);
  renameSync(repo.old, copy);
  try {
    addWorktree(repo, { force });
    compareCheckout(repo.record, copy, extra);
    if (tracked) git(["rm", "-r", "-q", "--cached", "--", "edda"], { cwd: repo.top });
  } catch (error) {
    gitOrNull(["worktree", "remove", "--force", "--force", repo.record], { cwd: repo.main });
    rmSync(repo.record, { recursive: true, force: true });
    try {
      renameSync(copy, repo.old);
    } catch {
      throw new Error(`${error.message}\nThe record couldn't be put back at ${repo.old}; it's at ${copy}.`);
    }
    throw new Error(
      `${error.message}\n${repo.old} was put back as it was. The ${branch} branch init created was kept; ` +
        `delete it (git branch -D ${branch}) before running edda init again.`,
    );
  }
  rmSync(copy, { recursive: true, force: true });
}

// Every file and symbolic link under dir, by path relative to it, skipping the worktree's .git.
function listFiles(dir, root = dir, files = new Map()) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (dir === root && name === ".git") continue;
    const stat = lstatSync(path);
    const key = relative(root, path).split(sep).join("/");
    if (stat.isSymbolicLink()) files.set(key, { link: readlinkSync(path) });
    else if (stat.isDirectory()) listFiles(path, root, files);
    else files.set(key, { content: readFileSync(path) });
  }
  return files;
}

// Checks that the new checkout holds what the old directory did, plus `extra`. Files git ignores
// aren't committed, so they're copied into the checkout first; any other difference fails.
function compareCheckout(checkout, copy, extra) {
  const expected = listFiles(copy);
  for (const [path, content] of Object.entries(extra)) if (!expected.has(path)) expected.set(path, { content });
  const actual = listFiles(checkout);
  for (const [path, file] of expected) {
    if (actual.has(path)) continue;
    const target = join(checkout, path);
    mkdirSync(dirname(target), { recursive: true });
    if (file.link !== undefined) symlinkSync(file.link, target);
    else copyFileSync(join(copy, path), target);
  }
  const differs = [...expected].filter(([path, file]) => {
    const other = actual.get(path);
    if (!other) return false;
    return file.link !== undefined ? other.link !== file.link : !(other.content && other.content.equals(file.content));
  });
  const unexpected = [...actual.keys()].filter((path) => !expected.has(path));
  const status = git(["status", "--porcelain", "--untracked-files=all"], { cwd: checkout });
  const problems = [...differs.map(([path]) => path), ...unexpected, ...(status ? status.split("\n") : [])];
  if (problems.length) {
    throw new Error(`the record's new checkout doesn't match ${checkout}: ${problems.join(", ")}`);
  }
}

// --- Publishing a branch init created

function publish(repo) {
  if (!hasOrigin(repo.main)) {
    console.log(`There's no origin remote, so the ${branch} branch wasn't pushed.`);
    return;
  }
  try {
    git([...noHooks(repo), "push", "-q", "-u", "origin", branch], { cwd: repo.main });
    console.log(`Pushed the ${branch} branch to origin.`);
  } catch (error) {
    console.error(
      `Warning: couldn't push the ${branch} branch to origin, so it's only local for now. edda save pushes it.\n${error.message}`,
    );
  }
}

// --- Links from earlier versions

// Deletes the edda link an earlier version made in this worktree. Other worktrees keep theirs
// until init runs there: their branches may still have the pointer block that reads the record
// through it.
function removeOldLink(repo) {
  if (!isOldLink(repo.old)) return;
  rmSync(repo.old);
  console.log(`Removed ${repo.old}, the link to the record's copy that an earlier version of Edda made.`);
}

// True when a worktree of the repository other than the record's copies still has the edda
// link an earlier version made.
function oldLinkLeft(repo) {
  return worktrees(repo.top).some(
    (entry) => !entry.bare && basename(entry.path) !== ".edda" && isOldLink(join(entry.path, "edda")),
  );
}

// --- Ignore files

// Adds a line to a file unless a line of it, trimmed, already matches, creating the file if needed.
function addLine(path, line, label) {
  const text = existsSync(path) ? readFileSync(path, "utf8") : null;
  if (text !== null && text.split("\n").some((existing) => existing.trim() === line)) return;
  mkdirSync(dirname(path), { recursive: true });
  const before = text === null || text === "" || text.endsWith("\n") ? text ?? "" : `${text}\n`;
  writeFileSync(path, `${before}${line}\n`);
  console.log(`Added ${line} to ${label}.`);
}

// Removes every line of a file that, trimmed, matches the line, if the file exists.
function removeLine(path, line, label) {
  if (!existsSync(path)) return;
  const lines = readFileSync(path, "utf8").split("\n");
  const kept = lines.filter((existing) => existing.trim() !== line);
  if (kept.length === lines.length) return;
  writeFileSync(path, kept.join("\n"));
  console.log(`Removed ${line} from ${label}.`);
}

// Keeps the code's branches from tracking the record, on every branch and in every worktree, and
// lets ripgrep search it although git ignores it and its name starts with a dot. The lines for
// the link earlier versions made go, except that info/exclude, which every worktree shares, keeps
// /edda while a worktree still has the link.
export function addIgnoreLines(repo) {
  const exclude = resolve(repo.top, git(["rev-parse", "--git-path", "info/exclude"], { cwd: repo.top }));
  removeLine(join(repo.top, ".gitignore"), "/edda", ".gitignore");
  addLine(join(repo.top, ".gitignore"), "/.edda", ".gitignore");
  if (!oldLinkLeft(repo)) removeLine(exclude, "/edda", "info/exclude");
  addLine(exclude, "/.edda", "info/exclude");
  removeLine(join(repo.top, ".ignore"), "!/edda", ".ignore");
  addLine(join(repo.top, ".ignore"), "!/.edda", ".ignore");
}

// --- The hooks

// The hooks Edda's script is installed as: git runs post-checkout after a checkout, a rebase or
// git worktree add. Earlier versions also installed it as post-merge, to put the link back after
// a pull; init removes that one.
const hookNames = ["post-checkout"];
const oldHookNames = ["post-merge"];

// True for a hook Edda installed, including one from before the script was also post-merge.
function isEddaHook(text) {
  return hookMarkers.some((marker) => text.includes(marker));
}

// Installs the script that gives a worktree its copy of the record, as each of hookNames, in the hooks directory git uses. A hook of the same name the project already has
// moves to <name>.pre-edda, and Edda's hook runs it first. Every hook is checked before any is
// changed, so a conflict changes nothing.
export function installHook(repo) {
  const hooks = resolve(repo.top, git(["rev-parse", "--git-path", "hooks"], { cwd: repo.top }));
  const text = readFileSync(hookPath, "utf8");
  const plans = hookNames.map((name) => {
    const path = join(hooks, name);
    const chained = join(hooks, `${name}.pre-edda`);
    const existing = existsSync(path) ? readFileSync(path, "utf8") : null;
    const foreign = existing !== null && !isEddaHook(existing);
    if (foreign && existsSync(chained)) {
      throw new Error(
        `${path} isn't Edda's hook, and ${chained} already exists; combine them into ${chained}, delete ${path}, then run edda init again`,
      );
    }
    return { name, path, chained, existing, foreign };
  });
  mkdirSync(hooks, { recursive: true });
  for (const { name, path, chained, existing, foreign } of plans) {
    if (existing === text) {
      console.log(`The ${name} hook that sets up the record is up to date.`);
      continue;
    }
    if (foreign) {
      renameSync(path, chained);
      console.log(`Moved the existing ${name} hook to ${chained}; Edda's hook runs it first.`);
    }
    writeFileSync(path, text);
    chmodSync(path, 0o755);
    console.log(`${existing === null || foreign ? "Installed" : "Updated"} the ${name} hook that sets up the record.`);
  }
  for (const name of oldHookNames) removeHook(hooks, name);
}

// Removes a hook an earlier version installed, putting back the project's own hook of the same
// name that it kept as <name>.pre-edda.
function removeHook(hooks, name) {
  const path = join(hooks, name);
  if (!existsSync(path) || !isEddaHook(readFileSync(path, "utf8"))) return;
  const chained = join(hooks, `${name}.pre-edda`);
  if (existsSync(chained)) {
    renameSync(chained, path);
    console.log(`Put the project's own ${name} hook back in place of Edda's, which is no longer needed.`);
  } else {
    rmSync(path);
    console.log(`Removed Edda's ${name} hook, which is no longer needed.`);
  }
}
