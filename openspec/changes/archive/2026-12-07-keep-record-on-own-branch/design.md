# Design

## Context

See proposal.md for why, and the specs for what each command does. Things that shape how it's built, as of 2026-12-06:

- Before this change, `bin/edda.js` was the whole CLI: about 170 lines, Node 18 or later, no dependencies. `edda init` only touched files and never ran git.
- The tests in `test/` run the real CLI with `spawnSync` in directories under `os.tmpdir()`, which isn't inside a git repository on macOS or on GitHub's `ubuntu-latest` runners. CI runs them on Node 18 to 26.
- Facts this design rests on were tested in scratch repositories from 2026-11-26 to 2026-12-05, with git 2.54.0, and are in `edda/facts.md`:
  - `info/exclude` is shared by every worktree.
  - Git won't check out one branch in two worktrees.
  - ripgrep skips ignored paths unless `.ignore` re-includes them, and follows a symbolic link to a directory only with `--follow`.
  - `git subtree split` gets this repository's record wrong, and building the commits with `git commit-tree` gets it right.
  - Checking out a commit that tracks `edda/` overwrites whatever is at `edda/`, a worktree's files included. When `edda` is a symbolic link, git replaces the link instead, and never writes through it.
  - Codex's workspace-write sandbox can't write anywhere under `.git/`, or outside the worktree it runs in. Claude Code asks before writing outside the worktree, and won't load `@edda/index.md` through a link that leads outside it without a one-time approval, which headless runs can't give. Inside the worktree, both work.
  - A `post-checkout` hook can add a worktree while `git worktree add` is running. `git checkout --detach` carries uncommitted changes along unless they touch files that changed. `git worktree remove` deletes ignored files without asking.

## Goals / Non-Goals

**Goals:**
- No new dependencies. Edda runs the `git` command, as a user would.
- Init never loses record content. Each step that deletes or replaces `edda/` first makes sure what it holds is committed on the `edda` branch.
- Nothing the code's branches do, checking out old history included, can change a copy of the record.
- Agents in any worktree can read and write the record with their tools' default settings.
- Init stays safe to run again in every state it can leave behind, including after a step failed partway.
- Every git behavior in the specs has a test, against real repositories, offline.

**Non-Goals:**
- Supporting git older than what still ships with current operating systems. Edda uses only long-standing commands, and doesn't check the version.
- Repairing every way a project can break its setup, such as a removed hook. Running `edda init` again repairs the common ones (a missing link or copy); the pointer block's fallback tells agents to.
- Keeping copies current without `edda save`. Nothing fetches or syncs in the background.
- A configurable branch or remote name. It's `edda` and `origin`.

## Decisions

### Code moves into `lib/`

`bin/edda.js` keeps argument parsing, usage and error reporting. The rest moves to `lib/`: `git.js` (running git), `init.js` (the steps of `edda init`, both layouts, and the pointer block), `record-branch.js` (creating, attaching, migrating and linking the record, the ignore lines and the hook), `save.js`, and `package.js` (the package's paths and version). `files` in `package.json` gains `lib`. **Considered:** keeping one file. It would grow to around 600 lines, mixing the file-only path with the git one.

### Running git

One helper runs `git` with `execFileSync`, without a shell, and returns its output without trailing newlines, or throws with git's own error message, so failures read `edda: <git's message>`. A second helper returns `null` instead of throwing, for questions such as "does this branch exist?".

The project's hooks are meant for its code, so the git commands Edda runs on the record itself (`worktree add`, and `commit`, `rebase`, `checkout` and `push` in `edda save`) run with `core.hooksPath` pointed at a directory that doesn't exist. A project's pre-commit or pre-push hook doesn't run on the record.

### Deciding which layout to use

Init asks `git rev-parse --show-toplevel` from the current directory:
- **It succeeds:** git layout. The worktree's root is the project's directory.
- **It fails because the directory isn't in a repository, or git isn't installed:** the plain layout, in the current directory. Inside a git directory or a bare repository it stops with an error instead, since there's no worktree to put the record in.

The repository's main worktree is the first entry of `git worktree list --porcelain`. It matters only for moving a tracked record, which init does only there.

**Considered:** looking for a `.git` directory by hand. It misses `GIT_DIR`, worktrees whose `.git` is a file, and the other cases git already handles.

### Where the record lives

The `edda` branch is the record. Each worktree, the main one included, has its own copy: a git worktree at `<worktree>/.edda` with the branch's commit checked out and a detached `HEAD`. `edda` in the same worktree is a symbolic link to it. The pointer block and `@edda/index.md` read through the link. No worktree has the branch itself checked out, so `edda save` can move it from any copy, and git never refuses a second copy.

**Considered:**
- A copy at `<worktree>/edda` itself. Checking out any commit from before a move, such as an old branch, a release tag or a `git bisect` step, writes that commit's `edda/` over the copy. Uncommitted record changes are lost, switching back deletes the files, and the next `edda save` would commit and push the old record or its deletion. With a link at `edda`, git replaces the link with its own directory and the copy is never touched; the hook puts the link back afterwards.
- One copy at `<main>/.edda`, shared by every worktree through links (built first, and dropped on 2026-12-05). Worktrees saw each other's changes at once, and removing a worktree lost nothing. But from a linked worktree the link leads outside it: Claude Code doesn't load the import without an approval, and asks before writing there, and Codex's sandbox can't write there. Fixing that needed a settings file for Claude Code and, for Codex, a trusted project and a permissions profile in every worktree, which could clash with the user's own sandbox settings.
- One copy at `<main>/.git/edda`. Codex's sandbox can't write anywhere under `.git/`.
- A branch per copy, such as `edda-<worktree>`. It names nothing a detached `HEAD` doesn't, and leaves branches to clean up.

No commit tracks `.edda/`, so no checkout of the code ever writes there. It's ignored like `edda`.

### What init does in a git repository

Init looks at two things in the worktree it runs in: `.edda`, which is either a copy of the record or missing, and `edda`. Then it does exactly one thing:

| `edda` in this worktree is | `.edda` copy | `edda` branch exists (locally or on `origin`) | Init |
|---|---|---|---|
| the link, or missing | there | any | links if needed, so a second run changes nothing |
| the link, or missing | missing | yes | attaches: `git worktree add --detach`, then links |
| the link, or missing | missing | no | creates the branch from the seed, attaches, links |
| a directory git doesn't track | missing | no | creates the branch from the directory's files, then replaces the directory |
| a directory with tracked files | missing | no | migrates, then replaces the directory |
| a directory, tracked or not | there, or missing | yes | stops with an error, changing nothing |

A copy is a worktree of this repository, registered at `.edda`, with a detached `HEAD` (which it keeps during a rebase). Anything else at `.edda`, a link at `edda` that points anywhere but `.edda`, and `edda` as a file all stop init with an error. In a linked worktree, a directory at `edda` stops init with an error telling the person to run it in the main worktree: a record is moved only from the main worktree, whose branch is usually the one the removal belongs on. A dangling link at `edda` (its copy deleted) counts as the link: init adds the copy again, with `--force` when git still has the deleted one registered.

Init sets up only the worktree it runs in. Other worktrees get their copies from the hook on their next checkout, or by running `edda init` there.

After the record, init adds the ignore lines, installs the hook and writes the pointer block, in that order. The record comes first so that a failure there leaves everything else unchanged, as the `init` spec requires.

### Checking `origin`

When the branch isn't local, init runs `git ls-remote --heads origin edda`. If the branch is there and init is attaching, it fetches it into `refs/remotes/origin/edda` and creates a local branch that tracks it; when init is about to refuse, it fetches nothing, so the refusal changes nothing. If `origin` can't be reached, init warns and goes on with what it knows locally, `refs/remotes/origin/edda` included. That's the one network call in the attach path. When the branch is local, init uses it as it is; `edda save` brings it up to date.

### Building commits without touching the code's checkout

Creating the branch and migrating both build commits with plumbing (`hash-object`, a temporary index through `GIT_INDEX_FILE`, `add` with `--work-tree` pointed at the directory, `write-tree`, `commit-tree`, `update-ref`). They never change the main worktree's `HEAD`, index or files. Building a tree from the directory with the directory as the work tree's root means git applies the same ignore rules the copy will.

**Considered:** `git worktree add --orphan`. It needs git 2.42, and can't start from files that already exist.

### Migrating history

For each commit in `git rev-list --reverse --first-parent HEAD -- edda`, init commits that commit's `edda` tree, or the empty tree where `edda/` was missing, with these kept from the original:
- the message
- the author's name, email and date
- the committer's date

Each commit's parent is the previous new commit. `git interpret-trailers` adds `Code: <original sha>`, so the trailer joins any trailers the message already has, such as `Co-Authored-By`, instead of starting a separate paragraph.

`--first-parent` follows the branch's own line, so a merge commit stands for everything it brought in. **Considered:** following every parent. Side branches would interleave, and the record's history would jump between versions of it.

If the files on disk differ from the last moved commit's tree, init commits them on top, with the message `Add the record's uncommitted changes` (chosen by Josh, 2026-12-06). The tree is built from a temporary index that starts from the last moved tree, so untracked and deleted files count too, and files that were tracked though ignored stay tracked. A branch created from the seed or from an untracked directory starts with the message `Start the record`.

### Replacing a directory with the link

To replace an existing `edda/` with the link, init:
1. Commits the directory's contents to the branch, as above, and creates the local branch.
2. Renames the directory to `edda-replaced` inside the repository's git directory.
3. Runs `git worktree add --detach .edda edda`.
4. Compares the new copy with the renamed directory file by file. Files the copy's ignore rules skip, such as `.DS_Store`, aren't committed, so they're copied in first.
5. Runs `git rm -r --cached -q edda` if the files were tracked.
6. Creates the link at `edda`, then deletes the renamed directory.

If any step after the rename fails, or the comparison finds a difference, init removes the new copy, puts the directory back, stops with an error, and leaves the branch for the next run. The renamed directory lives in the git directory so that it never shows up in `git status` or in a search. The index changes only after the comparison, so a failure leaves it alone.

### Linking

`edda` is a relative symbolic link, `edda -> .edda`, so it survives `git worktree move`. On Windows it's a directory junction, which needs no special permission but holds an absolute path.

### The hook

Init installs `post-checkout` in `git rev-parse --git-path hooks`, which respects `core.hooksPath`:
- It's a short POSIX `sh` script, so it doesn't need Node or a network connection and runs on every checkout without slowing it down.
- It does nothing in a copy of the record (a worktree named `.edda`), or when there's no local `edda` branch.
- If the worktree has no `.edda`, it runs `git worktree add --force --detach .edda edda`, with the project's hooks off. `--force` covers a copy that was deleted but is still registered.
- If the worktree has no `edda` and `.edda` is a directory, it creates the link.
- That covers a new worktree, and the main worktree after switching back from a commit that tracked `edda/`. Every other checkout finds both in place and does nothing.
- A marker line identifies Edda's hook. If a `post-checkout` without the marker is already there, init renames it to `post-checkout.pre-edda`, and Edda's hook runs it first, with the same arguments and exit status. If `post-checkout.pre-edda` exists too, init stops with an error rather than overwrite it. A failure in Edda's part prints a warning and doesn't change the exit status.

The hook's text ships as `lib/post-checkout.sh`, and init rewrites it on every run, like the pointer block. On Windows it makes a junction with `mklink /J`; that's untested. **Considered:**
- Calling `npx edda-ai` from the hook: slow, and it needs the network on every checkout.
- Adding a block to the existing hook: an early `exit` in the project's hook would skip it.
- Bringing the worktree's copy up to date in the hook. `edda save` already does it for every copy, and a hook that moves the record on every branch switch could surprise someone mid-edit.

### Ignore files

`.gitignore` and `.ignore` are in the project's directory. `info/exclude` comes from `git rev-parse --git-path info/exclude`. Init adds each line when no line of the file, trimmed, already matches it, and adds a newline first if the file doesn't end with one. `.ignore` gets `!/edda` without a trailing slash, so it matches the link.

### `edda save`

`edda save`, from anywhere in a worktree:
1. Outside git, says the record isn't kept in git here, so there's nothing to save, and exits with status 0. The pointer block tells every agent to save, so the command has to be harmless where it doesn't apply.
2. Finds `<worktree>/.edda` and checks that it's a copy of the record and that the local `edda` branch exists. Otherwise it fails and says to run `edda init`.
3. Stops with an error if a rebase is in progress there, and says to finish it (`git -C <worktree>/.edda rebase --continue`).
4. Runs `git add -A` and commits on the copy's detached `HEAD`, if there's anything to commit. The message goes through `git interpret-trailers --trailer "Code: <sha>"`, where `<sha>` is `HEAD` of the worktree it was run in.
5. Rebases the copy onto the local `edda` branch, to bring in what other worktrees saved. With an `origin` that has an `edda` branch, it fetches it into `refs/remotes/origin/edda` and rebases onto that too; when `origin` can't be reached, it warns and skips this. A conflict stops here, with git's message.
6. Moves the local `edda` branch to the copy's `HEAD` with `git update-ref`, giving the value it rebased onto as the old one. If another save moved the branch in between, the update fails, and save goes back to step 5, up to three times.
7. Brings the other copies up to date. For each worktree of the repository named `.edda` other than this one, whose directory exists, with no rebase in progress and whose `HEAD` is an ancestor of the branch's old value (so it has no commits of its own), it checks out the branch's new commit, detached. Git carries uncommitted changes along, and refuses when they touch files that changed; save names each copy it couldn't bring up to date, and still goes on. This comes before the push, so a failed push doesn't keep the change from the other worktrees.
8. With an `origin` remote, runs `git push -u origin edda`. A failed push leaves the commits on the local branch, where the next save picks them up.

Rebasing onto the local branch before `origin`'s keeps local commits that a failed push left behind. Rebasing onto `origin` can rewrite them, the way `git pull --rebase` does; a copy still on the old commits counts as having commits of its own and is left for its own save.

A conflict or a failed push ends the command with git's message and a note to rerun `edda save` once it's resolved. The command and git can't both be the authority on the state, so save never tries to recover on its own. With nothing to commit, save still runs steps 5 to 8, so it's also how a copy catches up.

### The pointer block

The block says that if `edda/index.md` is missing, `npx edda-ai init` sets the record up (written with Josh, 2026-12-04). It also tells agents to save each change to the record as they make it, with `npx edda-ai save` (wording chosen by Josh, 2026-12-06). The tests check only that the block names `npx edda-ai save`.

### Tests

`test/helpers.js` gains a helper that builds a throwaway repository for each test:
- It isolates git's configuration: `GIT_CONFIG_GLOBAL` points to a temporary file, `GIT_CONFIG_NOSYSTEM=1`, and it fixes the author and committer and sets `init.defaultBranch=main`. `GIT_CEILING_DIRECTORIES` keeps plain directories outside any repository.
- `origin` is a bare repository in another temporary directory, so pushing, fetching and conflicts all work offline.
- An unreachable `origin` is a path that doesn't exist.
- `edda()` passes the same environment to the CLI.

The ripgrep test is skipped when `rg` isn't installed. Tests that need symbolic links are skipped on Windows, which CI doesn't run anyway.

## Risks / Trade-offs

- **Removing a worktree deletes its copy's unsaved changes**, without a warning, even without `--force`: git ignores `.edda`, so it doesn't count as a change (tested 2026-12-05). Tools that clean up worktrees they think are unchanged do the same. → The pointer block tells agents to save as soon as they change the record (Josh, 2026-12-06), and the README warns people.
- **Worktrees see each other's changes only after `edda save`**, and a copy with conflicting uncommitted changes stays behind until its own save. → Agents save right away, and each save brings every other copy up to date. Changes from other clones arrive the same way, on the next save in any worktree.
- **Each copy is a worktree**, so `git worktree list` shows one `.edda` for each worktree, and a removed worktree leaves its copy registered until git prunes it. → It's harmless, and `git worktree prune` clears it.
- **Agents' search tools don't follow the link**: Claude Code's Grep finds nothing in the record unless it's given the path `edda`, and then it does (tested 2026-12-04). → The `edda-search` skill (in `edda/ideas.md`) is the fix.
- **Hook managers such as husky regenerate hooks** and may drop Edda's. → Agents don't depend on the hook alone: running `edda init` sets the worktree up, and the pointer block's fallback tells them to.
- **A commit from before the move, checked out in a linked worktree,** has its own `edda/` directory, so agents there see the old record. → Nothing is lost. Init in that worktree refuses and explains, and the README says to rebase such branches.
- **Two people creating the branch before either pushes** end up with unrelated `edda` branches. Then `edda save` fails, because the two histories can't be rebased onto each other. → It's unlikely, since init pushes a branch it creates right away. The fix is by hand: one person moves their changes onto the other's branch.
- **`git ls-remote`, `git fetch` and `git push` can prompt for credentials** when run from a terminal. → That's what the user's own `git push` would do, and it's acceptable. Tests use a local bare repository, which never prompts.
- **A failed migration leaves an `edda` branch behind.** The next run then sees both the branch and a tracked `edda/`, and refuses. → Init creates the local branch only after every commit is built, and pushes it only after the copy and link are in place. The error message says to delete the local branch to retry.

## Migration Plan

Edda's own record moves in this PR, as its last step before merging:
1. Josh reviews the implementation.
2. The `ideas.md` entry "Project state outside the code's git flow" is folded into `decisions.md`.
3. Edda's own unreleased `bin/edda.js` runs `init` in Josh's main checkout. It builds the `edda` branch from the record's history on this PR's branch, plus anything uncommitted, and pushes it. The staged removal of `edda/`, and the new `.gitignore` and `.ignore` lines, are committed to this PR.
4. The PR is archived and merged as usual.

From then on, record changes go to the `edda` branch with `edda save`, and Edda's other checkouts and worktrees run `edda init` to get their copies.

**Rollback:** check the record back in on `main` from the `edda` branch's files, in a PR, then remove the copies, the links, the hook and the ignore lines. The `edda` branch can stay; nothing reads it once the copies are gone.

Releasing the new version is a separate PR that bumps `package.json`, as in `edda/conventions.md`.
