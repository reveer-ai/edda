# Proposal

## Why

`npx edda-ai` still runs 0.2.0, which predates the record's own branch (EDA-10) and the `post-merge` hook (EDA-11). 0.2.0 has no `save` command, so the pointer block's `npx edda-ai save` fails, and its `init` doesn't know the branch layout (Linear issue EDA-12).

## What Changes

- Bump `package.json` from `0.2.0` to `0.3.0`. Merging it makes the release workflow publish 0.3.0 to npm and create the `v0.3.0` GitHub release.
- 0.3.0 is a minor release: it adds `edda save` and changes where a git repository keeps its record. `init` moves a tracked `edda/` onto the `edda` branch on its own.
- No change to the CLI's behavior beyond what's already merged, so there are no spec changes (`skip_specs: true`).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None.

## Impact

- `package.json` only.
- It's the first version bump since EDA-8 changed the release workflow, so it's that change's real test.
