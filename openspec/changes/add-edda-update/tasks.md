# Tasks

## 1. The command and the stand-in npm

- [ ] 1.1 Add `test/fixtures/npm/npm`, a Node script, and `npm.cmd` beside it, that log their arguments and act out `view`, `root -g`, `install`, `install -g` and `exec` as the test's environment variables say (design, decision 9). Add a helper in `test/helpers.js` that runs the CLI with the stand-in first on `PATH`, and one that copies the package into the stand-in global folder. Verify with a test that `npm view` through the helper answers with the chosen version and logs the call.
- [ ] 1.2 Add `update` to `bin/edda.js` and its usage, calling a new `lib/update.js`. Treat `update` followed by anything as an unknown command, writing nothing. Verify with tests in `test/cli.test.js` for the usage listing `update`, and for `edda update 0.4.0` (the `cli` spec).

## 2. Finding what to update

- [ ] 2.1 Find the global command: run `npm root -g`, and check whether the running package, with symlinks resolved, is `<root>/edda-ai`, letting each `***` stand for part of one path segment. Treat a failing `npm root -g` as not global. Verify with tests for a global copy, a masked global path, and a run that isn't global.
- [ ] 2.2 Find the dependency in the current directory's `package.json` (`dependencies`, `devDependencies`, `optionalDependencies`), and sort its spec into plain, `^`, `~` or left alone. Verify with tests for each style and for a tag, a URL and `file:`.
- [ ] 2.3 Find whether the project is set up with Edda: the pointer block's begin marker in the root's `AGENTS.md` or `CLAUDE.md`, or `.edda` at the root, with the root found as `init` finds it. Treat a root `package.json` named `edda-ai` as Edda's own repository. Verify with tests for a fresh clone with only the pointer, an older layout, `.edda` without a pointer, a subdirectory, a project with neither, and Edda's own repository.
- [ ] 2.4 Refuse when nothing is present, pointing to `npx edda-ai init` with exit 1. When everything present is left alone (a dependency it can't update in its style, or Edda's own files), say why for each and exit 0. In both cases, don't ask npm for a version. Verify with tests that check the stand-in's log holds no `view`.

## 3. Updating

- [ ] 3.1 Ask `npm view edda-ai@latest version` once, capturing its output, and check the answer is `x.y.z`. Verify with tests for a good answer, a failing `view` (its message shown, nothing changed) and an answer that isn't a version.
- [ ] 3.2 Run the steps in order (global, dependency, files), each after a line naming it and the version, with npm's and `init`'s output passed through, ending with `Edda is on <version>.`. Install the dependency with `--save-exact` or `--no-save-exact --save-prefix=^|~`. Run the files step as `npm exec --yes --package=edda-ai@<version> -- edda init`, skipping it in Edda's own repository with its note. Run npm with a shell on Windows only, quoting each argument for `cmd.exe`. Verify with tests for each copy alone, all three together, the order and version in the log, `.npmrc` with `save-exact=true`, a left-alone dependency with files still updated, and Edda's own repository as a global install.
- [ ] 3.3 Stop at a failed step, saying which step failed and what was already updated, and exit 1. Verify with tests for a failing global install, dependency install and `init`, each checking that the later steps didn't run.
- [ ] 3.4 Document `update` in the README: `npx edda-ai update` as the way to update, `edda update` for a global install, the command in the commands table, the order of the steps, the range styles, npm only and its lockfile caveat, and `npx edda-ai@latest update` and `npm install -g edda-ai@latest` for a copy before 0.6.0. Point the "Upgrading from 0.3.0" note to `update`, keeping that other worktrees need `edda init`. Verify by reading the README against the specs.

## 4. Integration

- [ ] 4.1 Run `npm test`, and `openspec validate add-edda-update --strict`. Verify both pass.
- [ ] 4.2 Check with real npm: pack the branch as 0.6.0, install it globally under a scratch `npm_config_prefix`, and run `edda update` in a scratch git repository set up by 0.4.0 with `"edda-ai": "~0.4.0"` in `devDependencies` and an edited skill. With the real `latest` at 0.5.0, check that the global prefix, `devDependencies` (`~0.5.0`), the lockfile and the project's files are all on 0.5.0, and that the output ends with `Edda is on 0.5.0.`. Also run it in an empty directory, and in this repository through the checkout. Verify from the runs' output, and note the results in the PR.

## Workflow follow-up

- After Josh's review: archive the change, and bump `package.json` to 0.6.0 in the archive commit so the merge releases it.
- After the release, update the record: the facts about updating Edda, and how to update this repository's own files.
