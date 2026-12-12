# Proposal

## Why

Since EDA-10, a git repository's record has two names in every worktree: the copy of the `edda` branch at `.edda/`, and `edda`, a symbolic link to it. The link keeps the record at `edda/`, the path the pointer block used before the record moved to its own branch. It costs more than it gives:
- Josh, after upgrading a repository to 0.3.0 (2026-12-12): "Why do we need both an edda/ directory and .edda/? I would prefer if edda worked behind the scenes, and was just .edda".
- Search tools don't follow the link, so a plain `rg`, and Claude Code's Grep with no path, skip the record. With `.edda/` itself re-included in `.ignore`, both find it (tested 2026-12-12).
- Keeping the link in place took a hook for checkouts (EDA-10), a second one for pulls (EDA-11), and an untested Windows junction.

Research on 2026-12-12 found nothing the link is still needed for. Claude Code loads `@.edda/index.md` in the main checkout and in linked worktrees, and its Write tool and sandboxed Bash write into `.edda/` without a prompt. It's Linear issue EDA-13.

## What Changes

- **The record is at `.edda/`, in every layout.** In git, `.edda/` stays each worktree's copy of the `edda` branch, as now, and init makes no `edda` link. Outside git, the record is a plain `.edda/` directory.
- **The pointer block names `.edda/` and imports `@.edda/index.md`.** Its fallback runs `npx edda-ai init` when `.edda/index.md` is missing. The wording is otherwise unchanged.
- **Search tools see the record by default.** Init adds `!/.edda` to `.ignore` instead of `!/edda`.
- **The hook only adds a worktree's copy.** It no longer links anything, so init installs it only as `post-checkout`. A pull can't remove an ignored `.edda/`, so `post-merge` (EDA-11) has nothing left to do.
- **Init moves an existing setup to the new layout:**
  - In git, it removes the `edda` link from the worktree it runs in, as long as the link points to that worktree's `.edda`. Other worktrees keep theirs until init runs there, since their branches may still have the old pointer block. It removes the lines it used to add: `/edda` from `.gitignore`, and from `info/exclude` once no worktree has the link, and `!/edda` from `.ignore`. It removes its own `post-merge` hook, putting back a project hook it had kept as `post-merge.pre-edda`.
  - A tracked or untracked `edda/` directory still moves onto the `edda` branch, as now, with no link afterwards.
  - Outside git, it renames an `edda/` directory to `.edda/` when there's no `.edda` yet. This moves files the project owns, like moving a tracked record onto the branch does.
- **`edda save` points out an old setup.** When the worktree it saves still has the `edda` link, it says to run `edda init`. Other worktrees and clones keep the link until init runs there, and the new pointer block only asks for init when `.edda/index.md` is missing.
- Out of scope: Codex wasn't tested. Its sandbox wrote to `.edda/` through the link in 2026-12-05's tests, so it writes there directly too.

## Capabilities

### Modified Capabilities

- `record-branch`: the record's copy is reached at `.edda/`, with no link; `.ignore` re-includes `.edda`; the hook is only `post-checkout`; init removes the old link, ignore lines and `post-merge` hook.
- `init`: the record and its index are at `.edda/` in both layouts, and the pointer block names `.edda/index.md`. Outside git, init renames an existing `edda/` to `.edda/`.
- `save`: it says to run `edda init` when the worktree still has the old link.

## Impact

- Code: `lib/init.js`, `lib/record-branch.js`, `lib/save.js` and `lib/hook.sh`, and the tests in `test/`.
- Docs: the README's layout section, its commands table and its limits; the "Search tools" limit goes away.
- Projects: the pointer block changes, so `AGENTS.md` or `CLAUDE.md`, `.gitignore` and `.ignore` change on the next `edda init`, for the person to commit.
- Edda's own record: the decisions "Location: one top-level `edda/` directory" and "Where the record's history lives" change, and `index.md` describes the record as `.edda/`.
