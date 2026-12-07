# Tasks

## 1. Groundwork

- [x] 1.1 Move everything but argument parsing, usage and error reporting from `bin/edda.js` into `lib/init.js`, add `lib` to `files` in `package.json`, and verify that `npm test` passes unchanged and `npm pack --dry-run` lists `lib/`
- [x] 1.2 Add `lib/git.js` with the two helpers from the design (one throws with git's message, one returns `null`), and verify with a test that a failing git command's message reaches standard error as `edda: <message>`
- [x] 1.3 Add a test helper that builds a throwaway repository with isolated git configuration, a bare `origin` in another temporary directory, and an option for an unreachable `origin`, and have `edda()` pass the same environment. Verify with a test that a repository it builds can commit and push with no global git configuration

## 2. Choosing the layout

- [x] 2.1 Decide the layout with `git rev-parse --show-toplevel`, and work from the worktree's root in git and the current directory outside it. Verify with tests for the "Works from the repository root" scenarios and "Not a git repository", and check that every existing test still passes outside git
- [x] 2.2 Find the main worktree from `git worktree list --porcelain`, and verify with a test that it's the same from the main worktree, a linked worktree and a subdirectory of each

## 3. Creating and attaching the branch

- [x] 3.1 Create the orphan `edda` branch from the seed with plumbing, leaving the main worktree's `HEAD`, index and files untouched, then check it out at `.edda/` and link `edda` to it. Verify with tests for "Fresh git repository" and "New branch", and that `HEAD` and `git status` on `main` are unchanged apart from the new ignore lines
- [x] 3.2 Start the branch from an untracked `edda/`, replacing the directory as the design describes (commit, rename into the git directory, `worktree add` at `.edda/`, compare, link, delete the copy, and put it back on failure). Verify with tests for "Untracked record" and for a failure injected after the rename that leaves `edda/` exactly as it was
- [x] 3.3 Push a branch init creates, and warn and continue when the push fails. Verify with tests for "Remote available", "No remote" and "Push fails"
- [x] 3.4 Check `origin` with `ls-remote`, fetch the branch, and attach to it with a tracking branch. Verify with tests for "Fresh clone", "Branch created after the clone" and an unreachable `origin` with a local branch
- [x] 3.5 Seed `index.md` into a record branch that has none, uncommitted, and verify with a test for "Record branch without an index"
- [x] 3.6 Verify with tests that a second run in each state the design's table lists changes nothing, and that "Nothing committed on the code's branch" holds

## 4. Migrating a tracked record

- [x] 4.1 Build the branch's history from `git rev-list --reverse --first-parent HEAD -- edda`, keeping each commit's message, author and dates, and adding `Code: <original sha>` through `git interpret-trailers`. Verify with tests for "History kept" (including the trailer, and a message that already has a `Co-Authored-By` trailer), "No shared history", and "Record deleted and added again"
- [x] 4.2 Commit uncommitted changes on top, then stage the removal and replace the directory with the link to the worktree. Verify with tests for "Uncommitted changes in the record", "Old directory removed" and "Running init again after the move"
- [x] 4.3 Refuse when a branch already exists, init runs in a linked worktree, or `.edda` is something else. Verify with tests for every "Refuses to move a record it can't place" scenario, and for the leftover branch from a failed migration (the error says to delete it)
- [x] 4.4 Run the migration on a clone of this repository and verify that the `edda` branch has the three commits from `edda/facts.md` (EDA-2, EDA-4, EDA-9), each with its `Code:` trailer, and that the files in `.edda/` match what `edda/` held

## 5. Ignore files

- [x] 5.1 Add `/edda` and `/.edda` to `.gitignore` and `info/exclude`, and `!/edda` to `.ignore`, without duplicating lines or breaking a file with no final newline. Verify with tests for "Ignored everywhere", "Existing .gitignore", and "ripgrep finds the record" (with `--follow`; skipped when `rg` isn't installed)

## 6. Linking worktrees

- [x] 6.1 Link `edda` to `<main>/.edda` in every worktree, the main one included, setting up the record's checkout first if needed, with an absolute symbolic link (a junction on Windows). Verify with tests for "Init in a linked worktree" and "First run in a linked worktree"
- [x] 6.2 Write `lib/post-checkout.sh` and install it in `git rev-parse --git-path hooks`, chaining an existing hook through `post-checkout.pre-edda`, and rewriting Edda's own hook on every run. It links `edda` into any worktree that has none, the main one included. Verify with tests for "New worktree", "Existing hook" (same arguments and exit status), "Switching branches in the main worktree", "Checking out history from before the move", a `core.hooksPath` repository, and a second run that leaves exactly one chained hook

## 7. `edda save`

- [x] 7.1 Add `lib/save.js` and the `save` command: find and check the record, refuse during a rebase, commit with the message and `Code:` trailer, rebase onto `origin/edda` and push. Verify with tests for every scenario in the `save` spec
- [x] 7.2 List `save` in the usage summary, and verify with the updated "Shows help" test

## 8. The pointer block

- [x] 8.1 Write the fallback sentence with Josh, over as many rounds as he wants, and put it in the block. Verify with the "Block names the setup command" test, and that a second run of init in a repository with the old block replaces it in place
- [x] 8.2 Update the "Reports failures" and "Changes nothing else" tests to the modified requirements, and verify with `npm test`

## 9. Things to test before relying on them

- [x] 9.1 In a scratch repository after a migration, check out in the main worktree a branch that still tracks `edda/`, and see what happens to the record's checkout. Record the result in `edda/facts.md`. If git overwrites the record or worse, stop and ask Josh before going on. (Done 2026-11-30: it overwrote the record. Josh chose on 2026-12-04 to keep the checkout at `.edda/` and link it from every worktree.)
- [x] 9.2 In the main worktree and a linked worktree, check whether Codex in `workspace-write` mode and Claude Code with its sandbox on can write to the record through the link. Record the results in `edda/facts.md`
- [x] 9.3 In the main worktree and a linked worktree, check whether Claude Code's Grep and Glob find text in the record. Record the result in `edda/facts.md`, and add it to the `edda-search` idea in `edda/ideas.md` if they don't

## 10. Docs and integration

- [x] 10.1 Update the root `README.md`: what init sets up in and outside git, `edda save`, linked worktrees, and any limits found in group 9. Verify each statement against the specs
- [x] 10.2 Pack the package, and in a scratch repository with a bare `origin`, run the whole flow with `npx --package=<tarball>`: init, a second clone and init, `git worktree add`, `edda save` from the linked worktree and from the second clone, and a conflict resolved and saved. Verify that every step behaves as the specs say
- [x] 10.3 Run `openspec validate keep-record-on-own-branch --strict` and `npm test`, and verify that both pass

## 11. One copy of the record per worktree

Josh replaced the shared checkout at `<main>/.edda` with a copy in each worktree on 2026-12-05, after the tests in `edda/facts.md` showed agents in a linked worktree can't load or write a record outside it. These tasks rework what groups 3, 6 and 7 built; the design and specs describe the result.

- [x] 11.1 Give init the per-worktree copy: the record's path is `<worktree>/.edda`, checked out with `worktree add --detach`, a copy is a registered worktree there with a detached `HEAD`, `edda` is the relative link `edda -> .edda`, and init sets up only the worktree it runs in. Verify with updated tests for every `record-branch` scenario, including "Init in a linked worktree", "First run in a linked worktree", "Something else at .edda" (a worktree there with a branch checked out counts), a dangling link whose copy is still registered, and that no worktree has the `edda` branch checked out
- [x] 11.2 Rewrite `lib/post-checkout.sh` to add a missing copy with `worktree add --force --detach` and link `edda`, doing nothing in a copy or without a local `edda` branch. Verify with tests for "New worktree", a copy deleted but still registered, a repository with no `edda` branch, "Existing hook", "Switching branches in the main worktree" and "Checking out history from before the move"
- [x] 11.3 Rewrite `edda save` as the design's eight steps. Verify with tests for every `save` scenario, including "Another worktree saved first", "Copy with unrelated edits", "Copy with conflicting edits", a failed push followed by a save that pushes, a copy with commits of its own left alone, and "Outside git"
- [x] 11.4 Write the sentence telling agents to save right away with Josh, over as many rounds as he wants, and put it in the pointer block. Verify with the "Block names the save command" test
- [x] 11.5 Update `README.md` for copies per worktree, saving right away and the removal risk, and drop the `--add-dir` advice from its limits. Verify each statement against the specs
- [x] 11.6 Repeat 9.2's checks with the new layout, in a scratch repository under `~/Library/Caches`: in a linked worktree, headless Claude Code loads `@edda/index.md` and Codex's `:workspace` profile writes through the link. Record the results in `edda/facts.md`
- [x] 11.7 Repeat 10.2's end-to-end flow with the packed package, adding a second linked worktree that sees a save from the first, and run `openspec validate keep-record-on-own-branch --strict` and `npm test`. Verify that every step behaves as the specs say and both pass

## 12. Moving Edda's own record

- [ ] 12.1 After Josh has reviewed the implementation, fold the `edda/ideas.md` entry "Project state outside the code's git flow" into `edda/decisions.md`, and update `edda/status.md` for EDA-10. Verify by reading both against "Each fact lives in one place"
- [ ] 12.2 Run `node bin/edda.js init` in Josh's main checkout, and verify that the `edda` branch on `origin` has the record's history plus this PR's changes to it, that `.edda/` is a copy of the branch with the same files and `edda` links to it, and that the staged removal and the ignore lines are the only changes to commit to this PR

## Workflow follow-up

- After Josh has reviewed the change, archive it in the same PR, before asking for the merge.
- Releasing the new version is a separate PR that bumps `package.json`'s version.
