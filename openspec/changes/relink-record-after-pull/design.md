# Design

## Context

EDA-10 (the archived change `keep-record-on-own-branch`) installs a `post-checkout` hook that gives a worktree its copy of the record and the `edda` link when they're missing. Git doesn't run `post-checkout` after a pull or a merge, so a pull that deletes a tracked `edda/` leaves no link. Tested with git 2.54.0 on 2026-12-07:

| Command | Hooks git runs |
|---|---|
| `git pull` (fast-forward or merge commit), `git merge` | `post-merge` |
| `git pull --rebase`, `git rebase` | `post-checkout` (checking out the new base), then `post-rewrite` |
| `git checkout`, `git switch`, `git worktree add` | `post-checkout` |
| `git reset --hard` | none |

## Decisions

### The same script under both names

The script already does nothing unless something is missing, ignores its arguments, and chains `"$0.pre-edda"` with the arguments it got, so it works as `post-merge` unchanged. Init installs it as both hooks, each chaining a project hook of the same name. **Considered:** a separate `post-merge` script. It would duplicate the logic for no gain.

### The marker

Init tells its own hook from a project's by a marker line. The marker becomes `# edda-ai hook`, since the file is no longer only `post-checkout`. Init still treats a file with the old marker as its own, so a repository set up by EDA-10's code gets its hook updated instead of moved aside as a project hook. Nothing with the old marker was released, but Edda's own checkout has one.

### Not covered

`git reset --hard` runs no hook. The pointer block's fallback (`npx edda-ai init` when `edda/index.md` is missing) covers it and any other way the link goes missing.
