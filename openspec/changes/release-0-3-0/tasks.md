# Tasks

## 1. Release

- [x] 1.1 Set `version` in `package.json` to `0.3.0`, and verify that `npm test` passes and that `npm pack --dry-run` lists `bin`, `lib` (with `hook.sh`) and `seed`.

## 2. Integration

- [x] 2.1 Run `openspec validate release-0-3-0 --strict` and verify that it passes.

## Workflow follow-up

- Josh reviews the change, then it's archived in the same PR (`openspec archive release-0-3-0`) before the merge.
- After the merge, check that the `release.yml` run publishes 0.3.0 to npm and creates the `v0.3.0` GitHub release without a rerun (EDA-8's first real test), and that `npx edda-ai@0.3.0 save` runs.
