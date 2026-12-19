# Status

Where things stand, as of 2026-12-19. Update this as things change; Linear, git and npm are the primary sources for anything they show.

## This record

- The record moved onto the `edda` branch on 2026-12-06, in EDA-10's PR (#10, merged 2026-12-07 as `a903b29`): its history on `main` (the EDA-2, EDA-4 and EDA-9 commits) plus EDA-10's own changes, each with a `Code: <sha>` trailer. It was committed on `main` with EDA-9 before that. Save changes to it with `edda save`; a checkout without `.edda/` gets it with `edda init`.
- 0.3.0 ships EDA-10 and EDA-11, so `npx edda-ai save` and `npx edda-ai init` work on the record. In Josh's checkout, `npx edda-ai` runs his global install (`/opt/homebrew/bin/edda`), even as `npx edda-ai@0.3.0`; outside the repo npx gets the requested version (seen 2026-12-07). It was 0.2.0 and was updated to 0.3.0 the same day, so update it after each release.
- The `Code:` trailers on the record's EDA-10 commits name commits on the PR branch, which the squash merge leaves off `main`. GitHub keeps them reachable through the PR (`refs/pull/10/head`).

## Releases

- 0.2.0 was published 2026-11-17 by the release workflow, with provenance (`gitHead` `e2ef0ad`). 0.1.0 was published by hand on 2026-11-16 by the npm user `joshtg`.
- GitHub releases `v0.1.0` and `v0.2.0` exist too. `v0.2.0` needed a rerun of the `github-release` job, which is what EDA-8 fixed.
- `edda-ai` 0.5.0 is `latest` on npm (published 2026-12-16 by the release workflow, `gitHead` `e6362d1`), with GitHub release `v0.5.0`. 0.4.0 was published 2026-12-12 (`gitHead` `013e33c`), with GitHub release `v0.4.0`. 0.3.0 was published 2026-12-07 (`gitHead` `70ace10`), with GitHub release `v0.3.0`. Its run created the release without a rerun, so EDA-8's fix works.
- On 2026-12-07 `main` was rewritten at Josh's request to fold the 0.3.0 bump into EDA-11's squash commit: `883c3ad` became `70ace10`, same tree plus the bump, same author and dates, with one added sentence in the message. GitHub's signature on the old squash commit didn't carry over. PR #12 (EDA-12, the separate release PR) was closed unmerged; EDA-12 is Done. The record's commit "Record that EDA-11 merged" (`04cb0c0`) has the trailer `Code: 883c3ad`, which is no longer on `main`; it means `70ace10`. Other clones of `main` at `883c3ad` need `git reset --hard origin/main`.

## Linear

- EDA-16 (an `edda update` command) is In Progress: PR #15 holds the OpenSpec change `add-edda-update` and its implementation (`lib/update.js`, tests against a stand-in npm in `test/fixtures/npm/`, the README), all 12 tasks done and checked with real npm on 2026-12-19; the PR description has the results. Josh approved the proposal and design on 2026-12-19, which settled that edited skills are replaced without asking; the specs, tasks and code await his review. After it, archive the change with the bump to 0.6.0. `update` doesn't recognise 0.1.0 projects, so the open question below about migrating them stays open.
- EDA-15 (an `edda-tend` skill that tends the record) is Done: PR #14 was archived and bumped in its last commit, and merged 2026-12-16 as `e6362d1`. Linear's GitHub integration moved it to Done.
- EDA-13 (keep the record only at `.edda/`) is Done: PR #13 was archived and bumped in its last commit, and merged 2026-12-12 as `013e33c`. Linear's GitHub integration moved it to Done. EDA-14 (`edda save` can't push when origin is a relative path) is in Backlog.
- Done: EDA-1, EDA-2, EDA-3, EDA-4, EDA-5, EDA-8, EDA-9, EDA-10 (Linear's GitHub integration moved EDA-10 to Done when #10 merged). EDA-11 (relink the record after a pull, #11) and EDA-12 (release 0.3.0) are Done. EDA-7 is a duplicate of EDA-3. EDA-6 is "TBD", blank and in Backlog, kept to fill in later (Linear won't allow an empty title).
- On 2026-11-16 the original EDA-4 (write the skill), EDA-5 (install the skill) and EDA-6 (add the pointer) were merged into EDA-4, and EDA-5 was later reused for release automation.
- **Stale in Linear** (Josh's to fix or leave): the Edda v1 project's summary and description still describe the skill as the spec and the record as `edda/README.md`, and the milestone "1.0.0: the Edda skill" (holding EDA-4, EDA-5 and EDA-6) describes the dropped skill plan.

## Loose ends

- Pulling the commit that moved the record off `main` left this checkout with no `edda` link on 2026-12-07. EDA-11 (#11, merged as `883c3ad`, now `70ace10`) fixed it by installing edda's hook as `post-merge` too. It only helps checkouts where init has run; one that never did relies on the pointer block's fallback.
- `stash@{0}` in Josh's checkout ("EDA-4 first attempt", commit `6e48877`) holds the abandoned first attempt at EDA-4: a `SKILL.md` draft with reading, writing, tending and asking sections, init code that installs the skill and links it from `.claude/skills/`, and a test preload that makes `symlinkSync` fail. It may be raw material for the later skills. Keep or drop it: Josh's call.
- The merged PR branches `eda-4-…`, `eda-5-…` and `eda-8-…` are still on GitHub and local. Whether to delete them is Josh's call.
- Josh's own follow-ups on settings, from the EDA-5 design:
  - On npm, set "Require two-factor authentication and disallow tokens" for `edda-ai`. Not confirmed done.
  - On GitHub, add a ruleset on `main` requiring a PR and passing `test.yml` checks (`test / Node 18` through `Node 26`). There's no branch protection or ruleset on `main` (checked 2026-11-20).

- `edda-tend` isn't installed in edda's own repository yet: run `edda init` here and commit `.agents/skills/edda-tend/` and its link in `.claude/skills/`, in a PR. No real tend pass has been run on any record, and no schedule is set up.
- After 0.4.0, each of Josh's checkouts and worktrees still has the `edda` link until `npx edda-ai init` runs there; `edda save` says so. This worktree (`.claude/worktrees/bridge-cse_…`) is already migrated.

## Open questions

Not settled. Ask Josh; don't settle them yourself.

- **The principle "Agents keep the record; people decide"** says agents never decide. Josh pointed out on 2026-11-16 that agents make decisions too, and that those should be recorded. One option an agent floated: record who made each decision and why, so a person can tell an agent's call from their own. How to reword it isn't settled.
- **Where to name who decided.** The record attributes decisions to Josh, and the EDA-5 design does too, but the EDA-8 design doesn't. Which place should say who decided hasn't been confirmed with Josh.
- **A migration command (`edda update`)** for 0.1.0 records in `edda/README.md`. Deferred on 2026-11-16.
