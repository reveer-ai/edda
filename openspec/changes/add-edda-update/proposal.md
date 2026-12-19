# Proposal

Implements [EDA-16: Add an `edda update` command](https://linear.app/reveer/issue/EDA-16/add-an-edda-update-command).

## Why

Edda has no command for updating it. The way to do it is to run `npx edda-ai init` again, but nothing about that name says it updates. And when `edda-ai` is installed globally or in the project, npx runs that copy, however old (checked 2026-12-17 with npm 11.20.0). Init then puts old files back and reports success: 0.3.0's init, run in a project set up by 0.5.0, pointed agents at `edda/` again and created an empty record there.

## What Changes

- **Add `edda update`**, run as `npx edda-ai update`. It updates Edda to the latest version on npm, wherever Edda is already in use, using npm only (Josh, 2026-12-17). In this order:
  1. **The global install**, when the `edda` that's running was installed with `npm install -g`.
  2. **The project's dependency**, when `package.json` lists `edda-ai`. npm updates `package.json`, its lockfile and `node_modules`.
  3. **The files Edda put in the project** (the pointer block, the skills, the ignore lines and the hook), when Edda is set up there, by running the new version's own `edda init`.
- **Every step installs the same version.** It asks npm for the latest version once, then installs exactly that version everywhere.
- **It installs that version rather than running `npm update`**, which stays within the range in `package.json`: from `^0.4.0` it never reaches `0.5.0`.
- **The dependency keeps its style.** A pinned version stays pinned, and a `^` or `~` range keeps its prefix: `~0.4.0` becomes `~0.5.0`. Any other spec, such as a tag, a URL or a local path, is left as it is, and `update` says so and goes on.
- **It reports as it goes:** a line before each step, npm's and init's own output, and finally `Edda is on <version>.`
- **With nothing to update, it says so** before contacting npm, points to `npx edda-ai init`, and exits 1.
- **If a step fails, it stops**, names that step and what it had already updated, and exits 1. The project's files come last, so they stay as they were, and running `update` again finishes the job.
- **In Edda's own repository, it leaves the project's files alone.** There they come from the checkout, not from a release, and npm can't run a release's `edda` there anyway when it matches the checkout's version.
- **`edda init` doesn't change.** The update does to the project what init does today: it replaces edited skills, moves an older layout to the current one, and leaves the changes for the person to commit.
- **Release as `0.6.0`.** Earlier versions don't have the command, so the first update is `npx edda-ai@latest update`. An older global install needs `npm install -g edda-ai@latest` once.

Out of scope: other package managers, checking for updates automatically, choosing a version, removing skills a later version renames or drops, and updating other worktrees of the same repository, which each still need `edda init`. Edda doesn't check which package manager a project uses. If a project that uses another one lists `edda-ai` as a dependency, `edda update` still runs npm there, which can add a `package-lock.json` and leaves the project's own lockfile out of date.

## Capabilities

### New Capabilities

- `update`: what `edda update` updates, which version it gets, what it does when there's nothing to update or a step fails, and what it reports.

### Modified Capabilities

- `cli`: the usage summary also lists `update`, and `update` followed by anything is an unknown command.

## Impact

- **Code:** `bin/edda.js` and a new file in `lib/`. It's the first Edda command that runs npm, and the first that needs the network itself.
- **Tests:** new ones for `update`, run against a stand-in for npm, so they never touch the real registry or the machine's global packages.
- **Docs:** the README gives `npx edda-ai update` as the way to update, and lists the command.

## Decided

- **It doesn't ask before replacing a skill someone edited**, the same as `edda init` (Josh, 2026-12-19, approving the proposal and design).
