# Tasks

## 1. The record at `.edda/`

- [x] 1.1 Outside git, seed the index at `.edda/`, and rename an `edda/` directory to `.edda/` when there's no `.edda`, refusing when both exist. Verify with tests for "Seeds the record", "Moves an edda/ directory to .edda/ outside git", "Reports failures" and "Works from the repository root"
- [x] 1.2 In git, stop linking `edda`: move a tracked or untracked `edda/` onto the branch with no link afterwards, and treat anything at `edda` other than a directory as not Edda's. Verify with the existing tests for creating, attaching and moving the record, updated to expect nothing at `edda`
- [x] 1.3 Remove Edda's `edda` link from the worktree init runs in. Verify with tests for "Links from 0.3.0", "Dangling link" and "Someone else's link"
- [x] 1.4 Change the pointer block to `.edda/` and `@.edda/index.md`. Verify with the block's tests

## 2. Ignore lines and hooks

- [x] 2.1 Add `/.edda` to `.gitignore` and `info/exclude` and `!/.edda` to `.ignore`, and remove `/edda` (from `info/exclude` only once no worktree has the link) and `!/edda`. Verify with tests for "Existing .gitignore", "Ignored everywhere" and "ripgrep finds the record" (plain `rg`)
- [x] 2.2 Drop the link step from `lib/hook.sh`, install it only as `post-checkout`, and remove Edda's `post-merge`, putting back `post-merge.pre-edda`. Verify with tests for "New worktree", "Existing post-merge hook", "Pulling the move" and "Checking out history from before the move"

## 3. `edda save`

- [x] 3.1 After saving, say to run `edda init` when the worktree still has Edda's `edda` link. Verify with tests for "Old link" and "No link"

## 4. Docs and checks

- [x] 4.1 Rewrite the README for `.edda/`: the layout, the commands table, and the limits, dropping "Search tools"
- [x] 4.2 Run `openspec validate keep-record-at-dot-edda --strict` and `npm test`, and verify that both pass
- [x] 4.3 Run the new init in Edda's own checkout, and verify that it removes the link, replaces the ignore lines, the hooks and the pointer block, and leaves `.edda/` as it was
- [ ] 4.4 At archive time, update the `record-branch` spec's Purpose, which still describes the link
