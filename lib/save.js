// `edda save`: commits the changes in this worktree's copy of the record, moves the edda branch
// to them, brings the other worktrees' copies up to date, and pushes the branch.
import { existsSync } from "node:fs";
import { basename, join } from "node:path";
import { git, gitOrNull } from "./git.js";
import { branch, findRepository, isCopy, isOldLink, rebaseInProgress, recordWorktree, samePath, worktrees } from "./record-branch.js";

const branchRef = `refs/heads/${branch}`;
const remoteRef = `refs/remotes/origin/${branch}`;
const resume = "Once it's resolved, run edda save again to finish.";
// How many times save rebases again when another save moves the branch while it works.
const attempts = 3;

export function save(cwd, message = "Update the record") {
  const repo = findRepository(cwd);
  if (!repo) {
    console.log("The record isn't kept in git here, so there's nothing to save.");
    return;
  }
  const record = repo.record;
  const options = { cwd: record };
  const setUp = isCopy(recordWorktree(repo)) && existsSync(record);
  if (!setUp || gitOrNull(["rev-parse", "--verify", "-q", branchRef], { cwd: repo.top }) === null) {
    throw new Error(`the record isn't set up in this worktree yet (there's no copy of the ${branch} branch at ${record}); run edda init first`);
  }
  if (rebaseInProgress(record)) {
    throw new Error(`a rebase is in progress in the record's copy; finish it (git -C ${record} rebase --continue), then run edda save again`);
  }
  const hooks = ["-c", `core.hooksPath=${join(repo.commonDir, "edda-no-hooks")}`];

  commitChanges(repo, message, hooks);

  const origin = git(["remote"], options).split("\n").includes("origin");
  let old;
  for (let attempt = 1; ; attempt++) {
    old = git(["rev-parse", branchRef], options);
    rebaseOnto(record, hooks, old, branch);
    if (origin && fetchOrigin(record)) rebaseOnto(record, hooks, remoteRef, `origin/${branch}`);
    const head = git(["rev-parse", "HEAD"], options);
    if (gitOrNull(["update-ref", "-m", "edda save", branchRef, head, old], options) !== null) break;
    if (attempt === attempts) {
      throw new Error(`another edda save kept moving the ${branch} branch while this one ran. Run edda save again to finish.`);
    }
  }

  updateCopies(repo, hooks, old);

  if (!origin) {
    console.log("There's no origin remote, so nothing was pushed.");
  } else {
    try {
      git([...hooks, "push", "-q", "-u", "origin", branch], options);
    } catch (error) {
      throw new Error(`couldn't push the ${branch} branch to origin:\n${error.message}\n${resume}`);
    }
    console.log(`Pushed the ${branch} branch to origin.`);
  }
  if (isOldLink(repo.old)) {
    console.log(`${repo.old} is the link to the record that an earlier version of Edda made. Run edda init to remove it and finish setting up this version.`);
  }
}

// Commits everything in the copy, on its detached HEAD, with a trailer naming the code's commit.
function commitChanges(repo, message, hooks) {
  const options = { cwd: repo.record };
  git(["add", "-A"], options);
  if (gitOrNull(["diff", "--cached", "--quiet"], options) !== null) {
    console.log("There was nothing to commit in the record.");
    return;
  }
  const code = gitOrNull(["rev-parse", "--verify", "-q", "HEAD"], { cwd: repo.top });
  const body = `${message.replace(/\n+$/, "")}\n`;
  const full = code ? `${git(["interpret-trailers", "--no-divider", "--trailer", `Code: ${code}`], { ...options, input: body })}\n` : body;
  git([...hooks, "commit", "-q", "--cleanup=verbatim", "-F", "-"], { ...options, input: full });
  console.log("Committed the record's changes.");
}

// Fetches origin's edda branch, if it has one. When origin can't be reached it says so and
// returns false; the push reports the failure.
function fetchOrigin(record) {
  const heads = gitOrNull(["ls-remote", "--heads", "origin", branchRef], { cwd: record });
  if (heads === null) {
    console.error(`Warning: couldn't reach origin, so the record wasn't brought up to date with origin/${branch}.`);
    return false;
  }
  if (heads === "") return false;
  git(["fetch", "-q", "origin", `+${branchRef}:${remoteRef}`], { cwd: record });
  return true;
}

// Rebases the copy's own commits onto a commit, or moves the copy to it when it has none.
function rebaseOnto(record, hooks, onto, name) {
  try {
    git([...hooks, "rebase", "-q", "--no-autostash", onto], { cwd: record });
  } catch (error) {
    throw new Error(
      `couldn't rebase the record onto ${name}:\n${error.message}\nResolve it in ${record}, then finish the rebase (git -C ${record} rebase --continue). ${resume}`,
    );
  }
}

// Checks the branch's new commit out in every other copy that has no commits of its own and no
// rebase in progress. Git keeps their uncommitted changes, and refuses when those touch files that
// changed; those copies are named and left as they are.
function updateCopies(repo, hooks, old) {
  const tip = git(["rev-parse", branchRef], { cwd: repo.record });
  const behind = [];
  for (const entry of worktrees(repo.top)) {
    if (basename(entry.path) !== ".edda" || samePath(entry.path, repo.record) || !isCopy(entry) || !existsSync(entry.path)) continue;
    if (entry.HEAD === tip || rebaseInProgress(entry.path)) continue;
    if (gitOrNull(["merge-base", "--is-ancestor", entry.HEAD, old], { cwd: repo.record }) === null) continue;
    if (gitOrNull([...hooks, "checkout", "-q", "--detach", tip], { cwd: entry.path }) === null) behind.push(entry.path);
  }
  for (const path of behind) {
    console.log(`${path} wasn't brought up to date: its unsaved changes touch files that changed. It catches up when edda save runs in its worktree.`);
  }
}
