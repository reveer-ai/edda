# Proposal

## Why

A project's record is tracked with its code, so every change to `edda/` needs a branch and a PR, like a feature does. The common case is having something to record after a PR merges, and that shouldn't need a PR of its own. Changes on an unmerged branch are also invisible to everyone else, parallel sessions in other worktrees included. And some teams don't want project state in their source history at all: Josh Gillette's company keeps OpenSpec artifacts out of its source branch for that reason. This change lets a project keep its record on a branch of its own, committed and pushed directly. It's Linear issue EDA-10.

## What Changes

- **In a git repository, `edda init` keeps the record on its own branch.** There's no flag; outside git, it tracks the record with the project, as now. In git, it works from the repository's root rather than the current directory, and:
  - It creates an orphan branch `edda` that holds only the record, starting from the seed index or from an untracked `edda/` if there is one, and pushes it to `origin` so the next clone attaches to it rather than starting a second record. If `origin/edda` already exists, it uses that.
  - It gives each worktree, the main one included, its own copy of the record: the branch's commit checked out, detached, as a worktree at `.edda/` in that worktree, with `edda` a symbolic link to it, so the record stays at the path the pointer block and `@edda/index.md` already use. No worktree has the branch itself checked out; `edda save` moves it. The copy isn't at `edda/` itself because checking out a commit from before the move would then overwrite it, losing uncommitted changes, and the next `edda save` would push the old files (tested 2026-11-30; see `edda/facts.md`). Against a link, git replaces the link and never writes through it. Each worktree has its own copy, rather than sharing the main worktree's, because agents can't reach a copy outside the worktree they work in: Claude Code doesn't load `@edda/index.md` through a link that leads outside it without an approval, and Codex's sandbox can't write there (tested 2026-12-04; Josh chose this on 2026-12-05).
  - It ignores `/edda` and `/.edda` in `.gitignore` and in `.git/info/exclude`. `info/exclude` is shared by every worktree and doesn't depend on the branch, so branches from before the switch don't pick the record up either.
  - It adds a root `.ignore` with `!/edda`, so ripgrep with `--follow`, and agent tools that run it that way, search the record through the link.
  - It installs a `post-checkout` hook that gives each worktree its copy and link when it has none: every new worktree, and the main worktree after a checkout of old history removed the link. The hook respects `core.hooksPath` and runs alongside a hook the project already has.
- **The same command finishes the setup anywhere.** In a fresh clone it attaches to `origin/edda`, and in a linked worktree from before the hook it adds that worktree's copy, so everyone runs `edda init`.
- **Migrating a tracked record.** When `edda/` is tracked on the current branch, `edda init` moves it to the `edda` branch with its history, and stops tracking it on the current branch. Each commit that changed `edda/` becomes a commit on the branch, holding only the record and keeping its message, author and dates, plus a `Code: <sha>` trailer naming the commit it came from (Josh, 2026-11-30); the branch shares no history with the code. Edda builds these commits itself, because `git subtree split` gets a record that was deleted and re-added wrong (see `edda/facts.md`). Then init deletes the old directory, stages its removal from the current branch (`git rm -r edda`), and checks a copy of the branch out at `.edda/` with the link `edda` in its place (Josh, 2026-11-30). If the directory holds anything its last commit doesn't, such as uncommitted edits or new files, init adds that to the branch as one more commit first, so deleting the directory loses nothing. The person commits the staged removal with the rest of their change. Init does this without asking, since git has only the one layout. Otherwise it never moves a file the project owns; Josh decided on 2026-11-29 and 2026-11-30 that this is the exception.
- **`edda save`** commits the changes in the worktree's copy, rebases them onto the `edda` branch and `origin/edda`, moves the branch and pushes it, then brings the other worktrees' copies up to date. Each commit names the code's current commit in a trailer (`Code: <sha>`), so a record change can be traced to the code it was made beside. Worktrees see each other's changes only once they're saved, and removing a worktree deletes changes in its copy that weren't saved, so agents save right away (Josh, 2026-12-06). It's a command, not a skill; a skill may come later if agents need help with conflicts. Outside git it says there's nothing to save, so one instruction works in both layouts.
- **The pointer block gains a fallback** for when `edda/index.md` is missing, as in a fresh clone or a cloud session: set the record up with `npx edda-ai init` rather than work without it (written with Josh, 2026-12-04). **It also tells agents to save each change to the record as they make it**, with `npx edda-ai save` (Josh, 2026-12-06).
- **Edda's own record moves to the branch** once this change is merged, as the first real test.
- Out of scope:
  - Skills, including an `edda-search` skill (search the record by its path) and committing and pushing record changes automatically.
  - The same layout for `openspec/`.

## Capabilities

### New Capabilities

- `record-branch`: Keeping the record on its own branch: setting it up, linking it into worktrees, keeping the code's branches from tracking it, and moving a tracked record onto it.
- `save`: The `edda save` command, which commits and pushes the record's branch.

### Modified Capabilities

- `init`: In a git repository, `edda init` works from the repository's root, sets up the record's branch or attaches to the one the project already has, and moves a tracked record onto it; outside git it works as now. The requirement that it changes nothing else now also allows `.gitignore`, `.ignore`, `.git/info/exclude`, the hook and the record's copy. The pointer block gains the fallback for a missing record and the instruction to save right away.
- `cli`: The usage summary lists `save`.

## Impact

- Code: `bin/edda.js`, a hook script that ships in the package, and the tests in `test/`. Tests need `git` on the machine running them.
- Package: `files` in `package.json` includes the hook script.
- Docs: the root `README.md` describes the branch layout and `edda save`.
- In git repositories: a new `edda` branch on the remote, a hidden `.edda/` copy and an `edda` link in the root of every worktree (each copy is listed by `git worktree list`), a root `.ignore`, lines in `.gitignore` and `.git/info/exclude`, and a `post-checkout` hook. A branch-protection rule that matches every branch needs an exception for `edda`.
- Edda's own record: it moves to the `edda` branch after the merge. The entry "Project state outside the code's git flow" in `edda/ideas.md` becomes a decision in `edda/decisions.md`.
