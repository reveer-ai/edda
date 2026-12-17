# Proposal

Implements [EDA-16: Add an `edda update` command](https://linear.app/reveer/issue/EDA-16/add-an-edda-update-command).

## Why

Edda has no command for updating it. The way to do it is to run `npx edda-ai init` again, but nothing about that name says it updates. And when `edda-ai` is installed globally or in the project, npx runs that copy, however old (checked 2026-12-17 with npm 11.20.0). Init then puts old files back and reports success: 0.3.0's init, run in a project set up by 0.5.0, pointed agents at `edda/` again and created an empty record there.

## What Changes

- **Add `edda update`**, run as `npx edda-ai update`. It updates Edda to the latest version on npm, wherever Edda is already in use, using npm only (Josh, 2026-12-17):
  1. **The project's dependency**, when `package.json` lists `edda-ai` with an npm version. npm updates `package.json`, its lockfile and `node_modules`.
  2. **The global install**, when the `edda` that's running was installed with `npm install -g`.
  3. **The files Edda put in the project** (the pointer block, the skills, the ignore lines and the hook), when Edda is set up there, by running the latest version's own `edda init`.
- **It installs the latest version rather than running `npm update`**, which stays within the range in `package.json`: from `^0.4.0` it never reaches `0.5.0`. npm writes the new entry in its default style, so a pinned `0.4.0` becomes `^0.5.0`.
- **It says what it updated and to which version.** With nothing to update, it changes nothing, points to `npx edda-ai init` and exits 1.
- **If npm fails, it stops** with npm's reason and exits 1. The project's files come last, so they stay as they were.
- **`edda init` doesn't change.** The update does to the project what init does today: it replaces edited skills, moves an older layout to the current one, and leaves the changes for the person to commit.
- **Release as `0.6.0`.** Earlier versions don't have the command, so the first update is `npx edda-ai@latest update`. An older global install needs `npm install -g edda-ai@latest` once.

Out of scope: other package managers, checking for updates automatically, and choosing a version. Edda doesn't check which package manager a project uses. If a project that uses another one lists `edda-ai` as a dependency, `edda update` still runs npm there, which can add a `package-lock.json` and leaves the project's own lockfile out of date.

## Capabilities

### New Capabilities

- `update`: what `edda update` updates, which version it gets, what it does when there's nothing to update or npm fails, and what it reports.

### Modified Capabilities

- `cli`: the usage summary also lists `update`.

## Impact

- **Code:** `bin/edda.js` and a new file in `lib/`. It's the first Edda command that runs npm.
- **Tests:** new ones for `update`, run against a stand-in for npm, so they never touch the real registry or the machine's global packages.
- **Docs:** the README gives `npx edda-ai update` as the way to update, and lists the command.

## Open Questions

1. **Should it ask before replacing a skill someone edited?** Recommended: no, the same as `edda init`.
