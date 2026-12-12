# Design

## Context

The archived change `keep-record-on-own-branch` (EDA-10) checks the `edda` branch out at `.edda/` in every worktree, with a link `edda` to it. `relink-record-after-pull` (EDA-11) installs the hook as `post-merge` as well, to put the link back after a pull. This change drops the link and keeps everything else about the branch, the copies and `edda save`.

What this rests on was tested on 2026-12-12, with Claude Code 2.1.337, git 2.53.0 and ripgrep 14.1.1 on Linux, and is in the record's `facts.md`:
- Claude Code loads `@.edda/index.md` from `AGENTS.md`, through a `CLAUDE.md` that imports it, in the main worktree and in a linked worktree with its own copy.
- ripgrep skips `.edda/` as hidden and ignored, unless `.ignore` holds `!/.edda`; then a plain `rg`, without `--hidden`, searches it, and so does Claude Code's Grep with no path. Glob with no path finds `.edda/index.md` either way.
- Claude Code's Write tool, with `acceptEdits`, and its sandboxed Bash both write into `.edda/` without a prompt, in both kinds of worktree.
- Checking out a commit that tracks `edda/` puts its files at `edda/`, beside `.edda/`, and switching back deletes them. The copy at `.edda/` is never touched.
- 0.3.0's hook puts the link back on the next checkout, so the hook has to change when the link goes.

## Goals / Non-Goals

**Goals:**
- One path for the record, `.edda/`, in every layout and every worktree.
- Running the new init in each worktree of a repository set up by 0.3.0 leaves no trace of the old layout. Running it in one worktree doesn't break the others.
- Init stays safe to run again, and never loses record content.

**Non-Goals:**
- Cleaning up other worktrees or clones from one place. Each worktree's link goes when init runs there; `edda save` points it out.
- A way back to the link.

## Decisions

### The record is `.edda/` outside git too

Outside git the record could have stayed at `edda/`, where nothing overwrites it. Using `.edda/` everywhere keeps one path in the pointer block, in the specs and in what agents learn, and the record stays out of sight in both layouts. Init renames an existing `edda/` directory to `.edda/` when there's no `.edda` yet, so a project set up by an earlier version keeps its record; when both exist it stops with an error and changes nothing, since it can't tell which is current. **Considered:** leaving an existing `edda/` where it is and pointing the block at whichever exists. The block is installed text, the same in every project, so it can't name two paths.

### Removing the link, one worktree at a time

Init deletes `edda` in the worktree it runs in when it's a symbolic link to that worktree's `.edda`: its target reads `.edda` (the relative link 0.3.0 made, which counts even when dangling), or resolves to the same directory (a Windows junction holds an absolute path). Anything else at `edda` isn't Edda's, and init leaves it alone.

Other worktrees keep their links. A worktree's branch carries its own pointer block, and one branched before the migration still reads `@edda/index.md` through the link; removing it from under a running session would cut that session off from the record. Init in that worktree updates its pointer block and removes its link together. Until then, `edda save` there says to run init.

`info/exclude` is shared by every worktree, so it keeps `/edda` while any worktree still has the link, and init drops the line once none does. Otherwise a leftover link would show up in `git status`, ready to be committed by mistake. **Considered:** removing the links from every worktree at once. It's tidier, but it breaks the worktrees whose branches still have the old pointer, until an agent there notices the record is missing and runs init.

A directory at `edda` is still a record to move onto the branch, tracked or not, with the same refusals as before. The move works as before, except that nothing is linked afterwards.

### The ignore lines

Init adds `/.edda` to `.gitignore` and `info/exclude`, and `!/.edda` to `.ignore`, as before. It removes the lines earlier versions added, `/edda` from both ignore files and `!/edda` from `.ignore`, matching whole trimmed lines as it does when adding. A project that wrote one of those lines itself loses it; no line that only Edda would write is likely to mean anything else there.

`/edda` leaves the committed `.gitignore`. Another clone still on 0.3.0 that pulls the change keeps its link ignored through its own `info/exclude`, which 0.3.0's init wrote.

### The hook is only `post-checkout`

The hook still adds a worktree's copy when there's none, and nothing else. A pull or merge can't remove `.edda/`, which git ignores and no commit tracks, so `post-merge` has nothing to do. Init removes Edda's `post-merge`, recognized by its marker, and renames `post-merge.pre-edda`, a project hook it had chained, back to `post-merge`. **Considered:** keeping `post-merge` installed. It would be harmless, but it's one more file in the project's hooks for no reason, and a stale copy from 0.3.0 that init stopped updating would keep putting the link back after pulls.

### `edda save` and an old setup

`edda save` runs in every worktree where agents change the record, often from `npx edda-ai`, which fetches the latest version. When `edda` in the worktree is still Edda's link, it saves as usual and then says that the worktree has the link from an earlier version of Edda and to run `edda init`. It doesn't remove the link itself, because the old hook would put it back, and installing hooks is init's job.

### The pointer block

The block's text changes only in its path: `.edda/` in the heading and first sentence, `.edda/index.md` to start from and in the fallback, and the import `@.edda/index.md`. Agent-facing text is written with Josh, so he reviews the wording in the PR.

## Risks / Trade-offs

- **People don't see the record.** That's the point, but a person browsing the repository, or a file manager hiding dot-directories, won't find it. → The pointer block in `AGENTS.md`/`CLAUDE.md` names it, and the README describes it.
- **Other worktrees and clones keep the link** until init runs there. Those on the new pointer read `.edda/index.md` directly, so the stale link does no harm; those on the old pointer keep working through it. → `edda save` tells them to run init.
- **An old branch shows a stale `edda/`.** Checking out a commit from before the move puts that commit's record at `edda/`, beside `.edda/`, and its pointer block reads the old record. That's as before, without a link to break. → The README already says to rebase such branches.
- **Codex wasn't retested.** → Its sandbox resolves the link to `.edda/` and allowed that write on 2026-12-05.

## Migration Plan

Running the new `edda init` in a worktree of a repository set up by 0.3.0 removes that worktree's link, rewrites the hook and removes `post-merge`, replaces the ignore lines and the pointer block, and leaves `.gitignore`, `.ignore` and `AGENTS.md`/`CLAUDE.md` changed for the person to commit. Edda's own checkout is migrated this way in this change's PR.

**Rollback:** 0.3.0's `edda init` puts the link, its ignore lines and both hooks back; the old pointer block replaces the new one.
