# Proposal

## Why

When a project's record moves onto the `edda` branch, every checkout that pulls the move ends up with no `edda` link, and agents there start without the record until someone runs `edda init`. It happened in Edda's own checkout on 2026-12-07, right after EDA-10 merged:
1. Switching to the old `main`, which still tracked `edda/`, replaced the link with that directory, as designed.
2. `git pull` then deleted the directory.
3. Git runs no `post-checkout` hook on a pull, so nothing relinked it.

It happens in any checkout where `edda init` has already run, so the hook is installed: the one that ran the migration, when it pulls the move onto a stale branch, and any checkout that goes back to a branch from before the move and then merges or pulls past it. A checkout that never ran init has no hooks, since git doesn't version them; there, the pointer block's fallback (`npx edda-ai init` when `edda/index.md` is missing) sets the record up. It's Linear issue EDA-11.

## What Changes

- `edda init` installs Edda's hook as `post-merge` as well as `post-checkout`. Git runs `post-merge` after `git pull`, `git merge` and fast-forwards. Rebases, `git pull --rebase` included, already run `post-checkout` (tested with git 2.54.0).
- A `post-merge` hook the project already has is kept as `post-merge.pre-edda`, and still runs first, the same way as `post-checkout`.
- The hook's script is one file, installed under both names. Its marker changes from `# edda-ai post-checkout hook` to `# edda-ai hook`, and init still recognizes the old marker, so it updates the hook EDA-10 installed rather than chaining it.

## Capabilities

### Modified Capabilities

- `record-branch`: the hook that sets up the record also runs after a merge or a pull.
- `init`: what init may change in git includes the `post-merge` hook.

## Impact

- Code: `lib/record-branch.js` and the hook script, renamed from `lib/post-checkout.sh` to `lib/hook.sh`. Tests in `test/record-branch.test.js` and `test/init.test.js`.
- Docs: the README's description of the hook.
- In git repositories: a `post-merge` hook beside `post-checkout`.
