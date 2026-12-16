# Tasks

## 1. The skill

- [x] 1.1 Add `skills/edda-tend/SKILL.md` to the package, with `name: edda-tend` frontmatter and a description that mentions tending the record, and add `skills` to `package.json`'s `files`. Verify with `npm pack --dry-run` that it's in the tarball.
- [x] 1.2 Draft the skill's text as a first round for Josh, covering each requirement in the `tend` spec: setting up a missing record, scope since the last pass, surveying before editing, changes only with a stated reason, never deciding, saving, items for the user and their index line, and suggesting a schedule once. Verify by checking each `tend` requirement against the text.
- [x] 1.3 Settle the skill's wording with Josh over several rounds. Verify by his approval in the PR.

## 2. Installing skills with init

- [x] 2.1 Have `edda init` install each skill in the package's `skills/` to `.agents/skills/<name>/`, replacing the directory's contents on every run, leaving other skill directories alone, and reporting installed, updated or unchanged. Verify with tests in `test/init.test.js` for a fresh install, an edited skill, a removed file, the project's own skill, and a second run.
- [x] 2.2 Have `edda init` link `.claude/skills/<name>` to `../../.agents/skills/<name>` when the project has `CLAUDE.md` or `.claude/`, replacing whatever is at that path, and never creating `.claude/` otherwise. Verify with tests for `CLAUDE.md` only, `.claude/` only, neither, and a plain file at the link's path.
- [x] 2.3 Fall back to copying the skill's directory when the link fails with a permission error, and say so. Verify with a test that makes creating the link fail.
- [x] 2.4 Update the tests for "Changes nothing else" and the git-repository test so they expect the skills, and check that in git the skills show as untracked, not ignored. Verify with `npm test`.
- [x] 2.5 Document the skill in the README: what `init` installs and where, that the skills are committed, the link and the copy, what `edda-tend` does, and how to run it on a schedule. Verify by reading the README against the specs.

## 3. Integration

- [x] 3.1 Run `edda init` from this branch in a scratch repository with `CLAUDE.md`, and check that headless Claude Code lists `edda-tend` among its skills. Verify from the run's output.

## Workflow follow-up

- After Josh's review: archive the change, and bump `package.json` to 0.5.0 in the archive commit so the merge releases it.
- Run `edda init` in this repository after the release, and commit the installed skill.
