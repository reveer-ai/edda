# Decisions

All of these were made by Josh Gillette, on the date each one gives. Decisions about a single change, and the alternatives weighed, are in that change's OpenSpec design (`openspec/changes/archive/`); this file holds the ones that shape edda as a whole.

## Form: a pointer block and a minimal CLI, with skills later

Decided 2026-11-16. edda reaches agents through a pointer block that `edda init` adds to the project's `AGENTS.md`/`CLAUDE.md`, and through a blank `edda/index.md` that the block imports. There's no edda skill for now. The reason is jen (`../jen`), the reveer project edda is based on: its agents keep its `record/` well with only an `AGENTS.md` pointer and an index. Skills will come later, for specific work such as tending and documenting the record.

This supersedes the 2026-11-15 decision that edda ships mainly as a skill that is the spec for its method, along with the plan to install that skill in `.agents/skills/edda/` and link it from `.claude/skills/` only when `.claude/` exists. The answers that depended on the skill went with it: copying the skill where symlinks fail (Windows), and not supporting tools that read skills from neither directory "for now".

There's a CLI for `edda init`, which sets edda up in a repository. Nothing more goes into the CLI until there's a need for it (2026-11-15). In particular, moving a 0.1.0 `edda/README.md` into `index.md` isn't init's job, because init never deletes or moves a file the project owns; a later `edda update` or migration command could do it (2026-11-16, deferred: "disregard for now"). One exception, decided 2026-11-29 for EDA-10: in a git repository, init moves a tracked `edda/` onto the record's own branch, without asking (see "Where the record's history lives" below).

**The first skill, `edda-tend`** (EDA-15, decided 2026-12-15). An agent runs it once a week with no one watching, and it changes only the record: it reads every resource it can reach, fixes what's inaccurate, reshapes the record when its layout stops fitting, and adds what the evidence shows is missing. It saves straight to the `edda` branch with `edda save`, with no PR. What it can't settle from evidence, and calls it made that Josh should check, it leaves in the record as items for the user, rather than as changes. Where in the record those items go is the agent's choice for now. edda ships only the skill, not a scheduler: the skill has the agent check, with its harness's own tools, whether a scheduled run already exists, and suggest how to set one up only if not, without repeating that suggestion every run. Skills are installed files, committed with the project's code: `init` puts them in `.agents/skills/` and, when the project has `CLAUDE.md` or a `.claude/` directory, links them from `.claude/skills/` for Claude Code, copying them where a link fails (Windows). Josh first said only `CLAUDE.md`, and widened it when an agent pointed out that Claude Code reads skills only from `.claude/skills/`, even in a project with only `AGENTS.md`. That brings back the install plan dropped on 2026-11-16, minus the skill being the spec. Josh's framing of the pass is a person organizing their project's files, but he asked that the skill not say so.

## What edda gives a project: a blank index, and no principles

Decided 2026-11-16. The seeded `edda/index.md` holds only a comment saying that the record is the agent's to build. edda doesn't decide what a project's record or index looks like; that's for the project's agent. The principles stopped shipping for two reasons. A seeded file is never updated, so principles kept in one would go stale in every project. And a principles file would decide part of the record's layout for the project.

## Location: one top-level `.edda/` directory

Decided 2026-11-15, as `edda/`. A project's record lives entirely in one top-level directory, so edda doesn't scatter files around the repository. Josh had used the name `record/` before; it was dropped because it's more likely to clash with a directory a project already has.

On 2026-12-12 Josh decided the directory is `.edda/`, with no `edda` link (EDA-13, PR #13, merged 2026-12-12 as `013e33c` and released as 0.4.0). After upgrading a repository to 0.3.0 he asked why both existed: "I would prefer if edda worked behind the scenes, and was just .edda". Research that day found nothing still needed the link, and that search works better without it (see [facts.md](facts.md)); he said "Let's do it". Josh didn't answer four follow-up questions, so the agent made these calls; Josh approved them with the PR the same day ("Looks good! Approved"):
- Outside git, the record is `.edda/` too, and init renames an existing `edda/` to it.
- Init removes the old link only in the worktree it runs in, because other worktrees' branches may still read the record through it. `info/exclude` keeps `/edda` until no worktree has the link.
- Init removes edda's `post-merge` hook (EDA-11) rather than keeping it.
- `edda save` says to run `edda init` where the old link is left, but doesn't remove it.

The entry file has been `index.md` since 2026-11-16, when it replaced `README.md` (chosen "for now" on 2026-11-15). It's an index for agents, everything edda adds gets indexed there so it can grow, and the pointer block imports it. `AGENTS.md` was considered for the entry file and rejected: a nested `AGENTS.md` reads as instructions for that directory, and would only load when an agent works inside `edda/`.

## Where the record's history lives: its own branch in git

Decided 2026-11-30, for EDA-10 (built in PR #10). In a git repository, `edda init` always keeps the record on a branch of its own, `edda`, committed and pushed directly, with no PR. The branch is checked out at `.edda/` (2026-12-04): a checkout at `edda/` itself got overwritten whenever old history was checked out, and one in `.git/` would be read-only to Codex (details in the design of the OpenSpec change `keep-record-on-own-branch`). Until EDA-13 a link at `edda` led to it. Outside git, it tracks the record with the project, as before. There's no flag to choose. The reason is that the record shouldn't need a PR for each change, and changes on an unmerged branch are invisible to everyone else. edda still doesn't require git: its contract is a directory at `.edda/` (`edda/` before EDA-13), and git only decides where that directory's history lives. Josh first agreed to an opt-in `--branch` flag (2026-11-29), and dropped it the next day.

It started as an idea on 2026-11-22. Even recording an idea needed a branch, a push and a PR, the same flow a feature takes. Josh hits the same problem with OpenSpec at work: his company keeps OpenSpec artifacts out of its source branch because they clutter its history. The distinction he drew: code history is reviewed and tied to a commit, while project state (tasks, decisions, facts, specs) changes often, needs to be visible right away, and describes the project rather than a version of it. Change proposals still belong with their PR. The alternatives weighed then: a separate repository for the record; custom refs or git notes, as git-bug uses, which agents can't read as files; and an external store. The `Code: <sha>` trailer on each record commit (Josh, 2026-11-30) answers the cost that the record isn't tied to a code commit.

On 2026-12-05 Josh chose to give each worktree its own copy of the record (a detached checkout of `edda` at `<worktree>/.edda`, then also linked from `edda`) over sharing the main checkout's. With a shared copy, a linked worktree's `edda` resolves outside it, so Claude Code won't load `@edda/index.md` there without an approval, and Codex can't write it without per-worktree configuration (tested; see [facts.md](facts.md)). The cost is that worktrees see each other's changes only after `edda save`, and that removing a worktree deletes its unsaved record edits. So agents save right away: they run `edda save` as soon as they change the record (Josh, 2026-12-06). `edda save` is a CLI command, not a skill. A skill can come later if agents need help resolving the conflicts it stops on.

Since there's only one layout in git, init moves a record that's still tracked with the code onto the branch without asking, and deletes the old directory (2026-11-30). That's the one case where init moves files the project owns. In git, init also works from the repository's root rather than the current directory, so the record is always at the root's `edda` (2026-11-30; deferred on 2026-11-15 until there was a need).

## Two kinds of files: seeded and installed

Decided 2026-11-15. `edda init` handles two kinds of files, and treats them differently:
- **Seeded:** created once if they're missing, then owned by the project and never touched again. The index (`edda/index.md`) is one. They ship in the package's `seed/` directory.
- **Installed:** owned by edda and replaced on every run, so they stay current. The pointer block is one. Projects shouldn't edit them.

The name `seed/` was chosen over `starter/` (which reads like a starter kit) and over `template/`, `scaffold/` and `skeleton/`, because each of those suggests a structure to fill in, and edda isn't a template.

## Discovery: a pointer in the project's own `AGENTS.md`/`CLAUDE.md`

Decided 2026-11-15. `edda init` adds a pointer block to whichever of `AGENTS.md` and `CLAUDE.md` the checkout already has. Josh first asked for an always-loaded skill instead of editing those files, since every project has its own `AGENTS.md`; no tool supports that (see [facts.md](facts.md)). Two other ways in were rejected because both work only in Claude Code: a file in `.claude/rules/` (which loads at launch) and a `SessionStart` hook (which needs `.claude/settings.json` or a plugin).

Josh settled the block's wording on 2026-11-16, over several rounds; his taste in that wording is in [conventions.md](conventions.md). On 2026-12-04, for EDA-10, he added that if `edda/index.md` is missing, the agent runs `npx edda-ai init` to bring the record into the checkout first, folded into the "Start by reading" sentence rather than a paragraph of its own. On 2026-12-06 he chose the sentence telling agents to save, folded into the same paragraph: "Save each change to it as you make it, with `npx edda-ai save "<what changed>"`." He picked it over a line of its own and over one that gave the reason (unsaved changes are lost when a worktree is removed). The wording is in `lib/init.js` (in `bin/edda.js` before EDA-10), and how init places the block is in the archived OpenSpec change `point-agents-at-record`.

## The name: always lowercase, "edda"

Decided 2026-12-19, while reviewing EDA-16 (PR #15): "\"edda\" should always be presented as lowercase." Write "edda" everywhere, including at the start of a sentence and in the possessive ("edda's"). Josh had the whole repository and this record changed that day, in PR #15; text written before then said "Edda". Left as they were: the archived OpenSpec changes, past commits, code identifiers such as `isEddaHook`, and names in Linear, such as the project "Edda v1".

## The package: `edda-ai` on npm

Decided 2026-11-15. The name `edda` on npm belongs to an unrelated restlang package, last updated in 2022. The package README is product documentation for people, not part of a record. Releases are automated (see [conventions.md](conventions.md)).

## edda is developed with edda

Decided 2026-11-15. Josh wants edda's development to use edda. Until edda could set itself up, the record was kept roughly: first in `edda/README.md` on `main`, then (from EDA-4, PR #6, 2026-11-16) only in Josh's local checkout, plus session notes in a gitignored `buffer/`. On 2026-11-17 Josh decided to keep the record uncommitted until EDA-5 shipped its first release, and then start using edda here. 0.2.0 was released on 2026-11-17, and Josh ran `edda init` here on 2026-11-20, had the buffers folded into this record, and had it committed (EDA-9).
