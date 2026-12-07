# Status

Where things stand, as of 2026-12-07. Update this as things change; Linear, git and npm are the primary sources for anything they show.

## This record

- The record moved onto the `edda` branch on 2026-12-06, in EDA-10's PR (#10, merged 2026-12-07 as `a903b29`): its history on `main` (the EDA-2, EDA-4 and EDA-9 commits) plus EDA-10's own changes, each with a `Code: <sha>` trailer. It was committed on `main` with EDA-9 before that. Save changes to it with `edda save`; a checkout without `.edda/` gets it with `edda init`.
- **Until a release ships EDA-10, use this repository's own CLI on the record:** `node bin/edda.js save "<what changed>"` and `node bin/edda.js init`. The pointer block says `npx edda-ai save` and `npx edda-ai init`, which run the published 0.2.0: it has no `save` command, and its `init` doesn't know the branch layout and would create a plain `edda/` in a fresh clone. EDA-10 and EDA-11 are merged; the release that ships them, 0.3.0 (EDA-12, PR #12), is open for Josh's review.
- The `Code:` trailers on the record's EDA-10 commits name commits on the PR branch, which the squash merge leaves off `main`. GitHub keeps them reachable through the PR (`refs/pull/10/head`).

## Releases

- `edda-ai` 0.2.0 is `latest` on npm (published 2026-11-17 by the release workflow, with provenance, `gitHead` `e2ef0ad`). 0.1.0 was published by hand on 2026-11-16 by the npm user `joshtg`.
- GitHub releases `v0.1.0` and `v0.2.0` (Latest) exist. `v0.2.0` needed a rerun of the `github-release` job, which is what EDA-8 fixed.
- **0.3.0 is in review** (EDA-12, In Progress, PR #12, branch `eda-12-release-030`, opened 2026-12-07): it bumps `package.json` and adds the OpenSpec change `release-0-3-0` (`skip_specs: true`). After Josh approves, archive the change in the PR, then merge. It's EDA-8's real test: check that the `release.yml` run publishes to npm and creates `v0.3.0` without a rerun, then drop the `node bin/edda.js` workaround from "This record" above.

## Linear

- Done: EDA-1, EDA-2, EDA-3, EDA-4, EDA-5, EDA-8, EDA-9, EDA-10 (Linear's GitHub integration moved EDA-10 to Done when #10 merged). EDA-11 (relink the record after a pull, #11) is Done. EDA-7 is a duplicate of EDA-3. EDA-6 is "TBD", blank and in Backlog, kept to fill in later (Linear won't allow an empty title).
- On 2026-11-16 the original EDA-4 (write the skill), EDA-5 (install the skill) and EDA-6 (add the pointer) were merged into EDA-4, and EDA-5 was later reused for release automation.
- **Stale in Linear** (Josh's to fix or leave): the Edda v1 project's summary and description still describe the skill as the spec and the record as `edda/README.md`, and the milestone "1.0.0: the Edda skill" (holding EDA-4, EDA-5 and EDA-6) describes the dropped skill plan.

## Loose ends

- Pulling the commit that moved the record off `main` left this checkout with no `edda` link on 2026-12-07. EDA-11 (#11, merged as `883c3ad`) fixed it by installing Edda's hook as `post-merge` too. It only helps checkouts where init has run; one that never did relies on the pointer block's fallback.
- `stash@{0}` in Josh's checkout ("EDA-4 first attempt", commit `6e48877`) holds the abandoned first attempt at EDA-4: a `SKILL.md` draft with reading, writing, tending and asking sections, init code that installs the skill and links it from `.claude/skills/`, and a test preload that makes `symlinkSync` fail. It may be raw material for the later skills. Keep or drop it: Josh's call.
- The merged PR branches `eda-4-…`, `eda-5-…` and `eda-8-…` are still on GitHub and local. Whether to delete them is Josh's call.
- Josh's own follow-ups on settings, from the EDA-5 design:
  - On npm, set "Require two-factor authentication and disallow tokens" for `edda-ai`. Not confirmed done.
  - On GitHub, add a ruleset on `main` requiring a PR and passing `test.yml` checks (`test / Node 18` through `Node 26`). There's no branch protection or ruleset on `main` (checked 2026-11-20).

## Open questions

Not settled. Ask Josh; don't settle them yourself.

- **The principle "Agents keep the record; people decide"** says agents never decide. Josh pointed out on 2026-11-16 that agents make decisions too, and that those should be recorded. One option an agent floated: record who made each decision and why, so a person can tell an agent's call from their own. How to reword it isn't settled.
- **Where to name who decided.** The record attributes decisions to Josh, and the EDA-5 design does too, but the EDA-8 design doesn't. Which place should say who decided hasn't been confirmed with Josh.
- **A migration command (`edda update`)** for 0.1.0 records in `edda/README.md`. Deferred on 2026-11-16.
