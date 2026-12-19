# Design

## Context

See proposal.md for why and what. What the design builds on:

- **`bin/edda.js` dispatches; `lib/` does the work.** `init` and `save` each live in their own module, run git through `lib/git.js` (`execFileSync`, no shell) and report failures by throwing, which the CLI prints as `edda: <message>` with exit 1. The package ships `bin/`, `lib/`, `seed/` and `skills/`, and depends on no other package.
- **What `init` puts in a project.** In git: the record (the `edda` branch, checked out at `.edda/`), the ignore lines, the `post-checkout` hook, the pointer block and the skills, all from the repository's root. Outside git: `.edda/`, the pointer block and the skills, in the current directory. Every version since 0.2.0 has written the pointer block between `<!-- edda:begin` and `<!-- edda:end -->` markers. 0.1.0 wrote only `edda/README.md`, and moving that into the current layout is deferred (decisions.md).
- **How npm behaves** (checked 2026-12-19 with npm 11.20.0, except where dated otherwise):
  - `npx edda-ai` runs a copy installed globally or in the project, even an older one (2026-12-17). `npx edda-ai@latest` gets the latest.
  - `npm install edda-ai@<version>` keeps a dependency in its section, such as `devDependencies`, and updates the lockfile and `node_modules`. It writes the range as `^<version>`, or as `.npmrc` says. `--save-exact` writes `<version>`. `--no-save-exact --save-prefix=~` writes `~<version>`, even with `save-exact=true` in `.npmrc`.
  - `npm exec --yes --package=edda-ai@<version> -- edda init` runs that version's `init`, using the project's copy when it's that version, and otherwise fetching it into npm's cache.
  - **Inside Edda's own repository, that fails when `<version>` is the checkout's version.** npm counts the repository itself as the package, installs nothing, and runs whatever `edda` comes first on `PATH`. On Josh's Linux machine that was a stale 0.1.0 under `/usr/local`; with none on `PATH`, it fails with `edda: not found`. `npx edda-ai@0.5.0` does the same there, while `@0.4.0` and `@latest` get the version asked for.
  - npm prints `***` in place of anything shaped like a secret, such as a UUID, even inside the path `npm root -g` prints. A global prefix under a folder named with a UUID comes back with that segment masked. There's no setting to turn this off.
- **The proposal's open question is assumed settled as recommended:** edited skills are replaced without asking. If Josh decides otherwise, decision 3 changes.

## Goals / Non-Goals

**Goals:**
- After `edda update` succeeds, every copy it covers is on one version: the latest on npm when the command started.
- `init` stays the only code that sets a project up, so whatever a later version's `init` does, including moving an older layout, `update` does too.
- No new dependency. One new module, `lib/update.js`.

**Non-Goals:**
- Updating global installs other than the one that ran, such as a copy under another prefix (like the one under `/usr/local` above), or a `package.json` anywhere but the current directory, such as a workspace root or a parent folder.
- Checking whether a copy is already current before updating it.
- Recognising a 0.1.0 project, which has only `edda/README.md`.

## Decisions

### 1. One version, looked up once, after checking there's something to update

`update` first works out which copies are present (decision 2), without the network. If there are none, it refuses, as the proposal says. If every copy present is one it leaves alone (decisions 4 and 5), it says why for each and exits 0, still without the network. Otherwise it runs `npm view edda-ai@latest version`, checks the answer is a plain `x.y.z` version, and installs exactly that version in every step. A release that lands mid-run can't leave copies on different versions.

*Alternative:* pass `@latest` to each step. Rejected, because each step would look up `latest` again.

### 2. What counts as present, and how each copy is updated

The project's root is where `init` works: the repository's root in git (`findRepository`), and otherwise the current directory.

| Copy | Present when | Updated with |
|---|---|---|
| The global command | The package that's running, with symlinks resolved, is `<npm root -g>/edda-ai`, where each `***` in npm's answer stands for part of one path segment | `npm install -g edda-ai@<version>` |
| The project's dependency | The current directory's `package.json` lists `edda-ai` in `dependencies`, `devDependencies` or `optionalDependencies` | `npm install edda-ai@<version>`, keeping its style (decision 4) |
| The project's files | The root's `AGENTS.md` or `CLAUDE.md` holds the pointer block's begin marker, or the root has `.edda` | `npm exec --yes --package=edda-ai@<version> -- edda init`, in the current directory |

**The pointer block is the sign of a project set up with Edda.** It's committed with the code, so it's there in a fresh clone that has no `.edda/` yet, and in every layout from 0.2.0 on: `edda/`, the `edda` link and `.edda/`. `.edda` counts too, for a project whose pointer was removed by hand but whose record is still there. Init puts the pointer back in that case.

`npm root -g` runs locally and needs no network. If it fails, as when npm isn't on `PATH`, the command doesn't count as a global install.

*Alternatives:*
- Look for Edda's skills, `.agents/skills/edda-*`. Rejected: only 0.5.0 and later install them, and a project set up by 0.4.0 would read as not set up.
- Look for the `edda` branch. Rejected: it exists only in git, and it needs a fetch to be sure in a fresh clone. The pointer already answers the question.

### 3. Fixed order: global command, then dependency, then files, stopping at the first failure

The files go last. If a step before them fails, the project's files stay as they were, and running `update` again finishes the job.

The files are always set up by the new version's `init`, through `npm exec`, never by the running process, even when it's already that version. That keeps one way of setting a project up. After the dependency step, the version asked for is the project's own copy, so `npm exec` downloads nothing.

Replacing the global install while it runs is safe. Every module `update` uses is loaded before anything is installed, and the old process never sets up the project itself, so it never puts back its own older files.

*Alternative:* call `init` in-process when the running version is the latest. Rejected: a second way to set a project up, to save one `npm exec`.

### 4. The dependency keeps its style

`0.4.0` becomes `0.5.0` (`--save-exact`). `~0.4.0` becomes `~0.5.0`, and `^0.4.0` becomes `^0.5.0` (`--no-save-exact --save-prefix=~` or `^`). The flags are always passed, so a project's `.npmrc` can't change the style.

Any other spec is left alone: a tag such as `latest`, `*`, a range with operators, a URL, a git spec, `file:` or `workspace:`. `update` prints that it left it, and that it can be updated by hand, then goes on with the other steps. Rewriting it would override a choice the project made deliberately.

A dependency already on the version is still installed. That leaves `package.json` unchanged and brings the lockfile back in step if it had drifted. Skipping it would mean reading the lockfile.

*Alternative:* plain `npm install edda-ai@<version>`. Rejected, because it quietly turns a pinned version into a `^` range.

### 5. In Edda's own repository, the files are left alone

When the root's `package.json` is named `edda-ai`, the project's files don't count as a copy to update. `update` says they were left alone, and that `node bin/edda.js init` updates them from the checkout. The global command still updates.

Two reasons. A release's `init` there would set the repository up as that release does, not as the checkout being worked on does. And when the release is the checkout's version, `npm exec` runs whatever `edda` is on `PATH` (see Context), which could be any version, or none.

*Alternative:* run the checkout's own `bin/edda.js init` there. Rejected: `update` would then install from uncommitted work, and it's a second way to set a project up, for one repository.

### 6. Output: a line per step, npm's own output, then the version

Before each step, `update` prints a line to stdout naming the copy and the version, such as `Updating the project's edda-ai dependency to 0.6.0.` npm's output and `init`'s lines pass straight through, so progress and errors show as they happen. On success it ends with `Edda is on 0.6.0.` and exits 0.

A failed step throws, so the CLI prints `edda: ` and which step failed and what was already updated, to stderr, and exits 1. npm's own message above it explains why, so Edda doesn't repeat it. The output of `npm view` and `npm root -g` is captured, because `update` reads it. If `npm view` fails, its message is included, since nothing else would show it.

*Alternative:* capture everything and print a summary. Rejected, because installs can be slow and npm's errors are what the user needs to see.

### 7. npm runs from `PATH`, with Edda's environment

`lib/update.js` runs npm with `spawnSync`. On Windows that needs a shell to find `npm.cmd`, so there the arguments are quoted for `cmd.exe`, which matters for `--save-prefix=^`: `^` is `cmd.exe`'s escape character. The arguments are fixed flags, the package name and a version already checked to be `x.y.z`, so nothing from the project reaches the shell. The environment passes through unchanged, so the user's registry, proxy and cache settings apply. Edda doesn't run `sudo`: if the global folder needs it, npm fails with `EACCES`, `update` stops before the dependency and the files, and npm's message says why.

### 8. `edda update` takes no arguments

`edda update` followed by anything is an unknown command, as the `cli` spec describes for other unknown commands: it prints `Unknown command: update <args>` and the usage, writes nothing and exits 1. `init` ignores extra arguments, but `update` installs things, and `edda update 0.4.0` shouldn't quietly install the latest instead.

### 9. Tests use a stand-in npm

`test/update.test.js` puts a small Node script named `npm` first on `PATH`, in `test/fixtures/npm/`, with an `npm.cmd` beside it for Windows. It logs its arguments and acts out each call, as environment variables set by the test say:
- `view`: answers with a chosen version, or fails.
- `root -g`: answers with a temporary folder, optionally with part of a segment masked as `***`.
- `install`: writes the spec into `package.json` the way npm would for the flags given, or fails.
- `install -g`: logs, or fails.
- `exec`: runs this checkout's `bin/edda.js init`.

For the global cases, the test copies the package into the stand-in global folder, as `npm install -g` would, and runs that copy.

Tests cover:
- nothing to update, with npm never asked;
- each copy alone, and all three together, in git and outside it;
- a project set up by an older layout, found by its pointer block;
- each range style, `.npmrc` with `save-exact`, and a spec that's left alone;
- Edda's own repository, with and without a global install;
- a masked global path;
- a failing `view`, and each failing install, which leave the later steps undone and exit 1;
- the order of the steps, and the same version in each;
- `update` with an extra argument, and `update` in the usage.

No test reaches the real registry or the machine's global packages. `test/` isn't shipped.

Checking against real npm happens by hand before the PR: pack 0.6.0, install it globally under a scratch `npm_config_prefix`, and run `update` in a scratch project with an older dependency and older files. The real `latest` is then 0.5.0, so everything moves to 0.5.0, which still exercises every step.

### 10. Docs

- `README.md` gives `npx edda-ai update` as the way to update, says `edda update` works for a global install, lists the command, and covers the order of the steps, npm only, and the first update from a copy before 0.6.0. The "Upgrading from 0.3.0" note points to `update` for the worktree it runs in, and still says other worktrees need `edda init`.
- The usage lists `update`, and `package.json` goes to `0.6.0` in the archive commit.

## Risks / Trade-offs

- [A project that uses another package manager lists `edda-ai`] → npm runs there, may add a `package-lock.json`, and leaves the project's lockfile out of date. The proposal accepts this, and the README says so.
- [An installed copy before 0.6.0 answers `Unknown command: update`] → The README gives `npx edda-ai@latest update`, and `npm install -g edda-ai@latest` for a global install.
- [Someone expects `npm update`'s behavior] → `update` can move a dependency beyond its range, which is the point of the command. The line before that step names the version.
- [A stale global copy under another prefix, like the one under `/usr/local` on Josh's Linux machine] → `update` can't see or replace it, and `npx edda-ai update` may run it. If it's older than 0.6.0 it answers `Unknown command`; otherwise its update leaves it as it is. Removing it is by hand.
- [`init` fails partway, for example on a git error] → npm and the global command are already updated, and the files are partly set up. `update` reports the files step as failed. `init` is safe to run again, so running `update` again finishes it.

## Migration Plan

Ships in 0.6.0 with the README change. Nothing to migrate. To go back to an earlier version, install it with npm and run its `init`.
