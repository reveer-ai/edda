# update Specification

## Purpose
How `edda update` brings edda up to date wherever it's already in use: the global `edda` command that ran it, the project's `edda-ai` dependency and the files edda put in the project, all on the latest version on npm.

## Requirements

### Requirement: Installs one version, the latest on npm
`edda update` SHALL ask npm once which version its `latest` tag names, and install exactly that version in every place it updates. It SHALL use npm, and no other package manager, for every step.

#### Scenario: One version throughout
- **GIVEN** npm's `latest` for `edda-ai` is `0.6.0` when `edda update` starts
- **WHEN** it runs in a project that lists `edda-ai` and is set up with edda
- **THEN** every install it makes, and the `init` it runs, is of `edda-ai@0.6.0`, and npm is asked for the latest version only once

#### Scenario: An answer that isn't a version
- **GIVEN** npm answers the question about `latest` with something other than a version of the form `x.y.z`
- **WHEN** someone runs `edda update`
- **THEN** the exit code is 1, stderr says npm's answer wasn't a version, and nothing is installed or changed

### Requirement: Updates a global edda command that ran it
When the `edda` running `update` is the package npm installed globally, `edda update` SHALL install the new version globally. Otherwise it SHALL install nothing globally.

#### Scenario: Run as a global install
- **GIVEN** the running `edda` is in npm's global `edda-ai` folder
- **WHEN** someone runs `edda update`
- **THEN** npm installs the new version of `edda-ai` globally

#### Scenario: A global folder with a masked path
- **GIVEN** the running `edda` is in npm's global `edda-ai` folder, and npm prints that folder's path with part of one segment replaced by `***`
- **WHEN** someone runs `edda update`
- **THEN** npm installs the new version of `edda-ai` globally

#### Scenario: Run through npx
- **GIVEN** the running `edda` is a copy npx fetched, and isn't in npm's global folder
- **WHEN** someone runs `npx edda-ai update`
- **THEN** nothing is installed globally

### Requirement: Updates the project's dependency
When the current directory's `package.json` lists `edda-ai` in `dependencies`, `devDependencies` or `optionalDependencies`, `edda update` SHALL move it to the new version with npm, updating `package.json` and npm's lockfile, and keep it in the same section.

#### Scenario: A dev dependency
- **GIVEN** `package.json` lists `"edda-ai": "^0.5.0"` in `devDependencies`, and the new version is `0.6.0`
- **WHEN** someone runs `edda update`
- **THEN** `devDependencies` lists `"edda-ai": "^0.6.0"`, and no other section lists `edda-ai`

#### Scenario: No dependency
- **GIVEN** the current directory has no `package.json`, or one that doesn't list `edda-ai`, and the project is set up with edda
- **WHEN** someone runs `edda update`
- **THEN** no `package.json` or lockfile is created or changed

### Requirement: The dependency keeps its range style
A dependency that is a plain version, alone or after `^` or `~`, SHALL keep that form with the new version, whatever the project's npm settings say.

#### Scenario: A tilde range
- **GIVEN** `package.json` lists `"edda-ai": "~0.5.0"`, and the new version is `0.6.0`
- **WHEN** someone runs `edda update`
- **THEN** it lists `"edda-ai": "~0.6.0"`

#### Scenario: An exact version
- **GIVEN** `package.json` lists `"edda-ai": "0.5.0"`, and the new version is `0.6.0`
- **WHEN** someone runs `edda update`
- **THEN** it lists `"edda-ai": "0.6.0"`

#### Scenario: npm set to save exact versions
- **GIVEN** `package.json` lists `"edda-ai": "^0.5.0"`, the project's `.npmrc` sets `save-exact=true`, and the new version is `0.6.0`
- **WHEN** someone runs `edda update`
- **THEN** it lists `"edda-ai": "^0.6.0"`

### Requirement: Leaves any other dependency spec alone
When the dependency's spec isn't a plain version, alone or after `^` or `~`, `edda update` SHALL leave `package.json` and the lockfile unchanged, say on stdout that it left the dependency and that it can be updated by hand, and go on with the other steps.

#### Scenario: A tag
- **GIVEN** `package.json` lists `"edda-ai": "latest"`, and the project is set up with edda
- **WHEN** someone runs `edda update`
- **THEN** `package.json` is unchanged, stdout says the dependency was left as it is, and the project's files are still updated

#### Scenario: Only a dependency it leaves alone
- **GIVEN** `package.json` lists `"edda-ai": "file:../edda"`, the project isn't set up with edda, and the running `edda` isn't a global install
- **WHEN** someone runs `edda update`
- **THEN** stdout says the dependency was left as it is, npm isn't asked for the latest version, nothing changes, and the exit code is 0

### Requirement: Updates the project's files with the new version's init
When the project is set up with edda, `edda update` SHALL run the new version's `edda init` in the current directory, after the global command and the dependency. The project is set up with edda when the `AGENTS.md` or `CLAUDE.md` at its root holds the pointer block's begin marker, or its root has `.edda`. The root is the repository's root in git, and otherwise the current directory.

#### Scenario: Files from an older version
- **GIVEN** a git repository set up by an older edda, whose skill in `.agents/skills/edda-tend/` was edited
- **WHEN** someone runs `edda update`
- **THEN** the project's files are as the new version's `edda init` sets them up, the skill is the new version's, no question was asked, and nothing is committed

#### Scenario: A fresh clone
- **GIVEN** a clone of a repository whose `AGENTS.md` holds the pointer block, with no `.edda/` yet
- **WHEN** someone runs `edda update` in it
- **THEN** the new version's `edda init` runs there

#### Scenario: Run from a subdirectory
- **GIVEN** a git repository whose root's `CLAUDE.md` holds the pointer block
- **WHEN** someone runs `edda update` in one of its subdirectories
- **THEN** the new version's `edda init` runs

#### Scenario: Not set up
- **GIVEN** a project whose `package.json` lists `edda-ai`, with no pointer block and no `.edda`
- **WHEN** someone runs `edda update`
- **THEN** the dependency is updated, and `edda init` doesn't run

### Requirement: Leaves edda's own repository's files alone
When the `package.json` at the project's root is named `edda-ai`, `edda update` SHALL NOT run `edda init`, and SHALL say on stdout that the project's files were left alone and that `node bin/edda.js init` updates them from the checkout. It SHALL still update a global command that ran it.

#### Scenario: Through npx
- **GIVEN** edda's own repository, set up with edda, and `edda` run through npx
- **WHEN** someone runs `edda update` there
- **THEN** stdout names `node bin/edda.js init`, npm isn't asked for the latest version, nothing changes, and the exit code is 0

#### Scenario: As a global install
- **GIVEN** edda's own repository, and the running `edda` is a global install
- **WHEN** someone runs `edda update` there
- **THEN** npm installs the new version globally, stdout names `node bin/edda.js init`, and `edda init` doesn't run

### Requirement: Refuses when there's nothing to update
When the running `edda` isn't a global install, the current directory's `package.json` doesn't list `edda-ai`, and the project isn't set up with edda, `edda update` SHALL say so on stderr, point to `npx edda-ai init`, and exit 1. It SHALL change nothing and not contact the registry.

#### Scenario: An empty directory
- **GIVEN** a directory with no `package.json`, no `AGENTS.md`, no `CLAUDE.md` and no `.edda`, and `edda` run through npx
- **WHEN** someone runs `edda update` there
- **THEN** stderr names `npx edda-ai init`, the exit code is 1, npm isn't asked for the latest version, and the directory is unchanged

### Requirement: Stops at a failed step
When npm can't say which version is latest, `edda update` SHALL change nothing and exit 1, showing npm's message. When a later step fails, it SHALL stop, say on stderr which step failed and what it had already updated, leave the steps after it undone, and exit 1.

#### Scenario: npm can't be reached
- **GIVEN** a project set up with edda
- **WHEN** someone runs `edda update` and npm fails to say which version is latest
- **THEN** the exit code is 1, stderr includes npm's message, and nothing is installed or changed

#### Scenario: The global install fails
- **GIVEN** the running `edda` is a global install, and the project lists `edda-ai` and is set up with edda
- **WHEN** someone runs `edda update` and npm fails to install globally
- **THEN** the exit code is 1, stderr names the global step and says nothing was updated, and `package.json` and the project's files are unchanged

#### Scenario: The dependency fails to install
- **GIVEN** the project lists `edda-ai` and is set up with edda
- **WHEN** someone runs `edda update` and npm fails to install the dependency
- **THEN** the exit code is 1, stderr names the dependency step, and the project's files are unchanged

#### Scenario: Init fails
- **GIVEN** the project lists `edda-ai` and is set up with edda
- **WHEN** someone runs `edda update` and the new version's `edda init` fails
- **THEN** the exit code is 1, and stderr names the files step and says the dependency was already updated

### Requirement: Reports each step and the version
`edda update` SHALL print to stdout a line before each step, naming what it updates and the new version, and pass npm's and `init`'s own output through. When every step succeeds, it SHALL end with `edda is on <version>.` and exit 0.

#### Scenario: A successful update
- **GIVEN** the project lists `edda-ai` and is set up with edda, and the new version is `0.6.0`
- **WHEN** someone runs `edda update`
- **THEN** stdout has a line naming the dependency and `0.6.0`, then a line naming the project's files and `0.6.0`, then `init`'s lines, and ends with `edda is on 0.6.0.`, and the exit code is 0
