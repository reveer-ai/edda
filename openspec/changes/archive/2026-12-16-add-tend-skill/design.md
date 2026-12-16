# Design

## Context

See proposal.md for why. Today `edda init` handles two kinds of files: the seeded index, created once and then the project's, and the installed pointer block, replaced on every run (`lib/init.js`). Edda ships no skills; the decision "Form" in Edda's record deferred them until there was specific work for one, and named tending as an example. jen's `tend` skill is the model: it changes nothing without a reason it can state, surveys before editing, and never decides for the maintainer. But jen's pass ends in a pull request for a person to review, and this one runs with no one watching and saves straight to the record's branch.

Constraints from Edda's record:
- Edda doesn't decide a project's record layout, so the skill can't name files in `.edda/` beyond `index.md`.
- Claude Code finds project skills only in `.claude/skills/<name>/SKILL.md`; Codex, OpenCode and others read `.agents/skills/`.
- Agent-facing text is written with Josh over several rounds, so this design settles what the skill must make an agent do, not its wording.

## Goals / Non-Goals

**Goals:**
- A pass that's safe to run unattended: every change it makes is to the record, is saved as a commit on the `edda` branch, and can be reverted.
- Items for the user that reach a person without a change to Edda's pointer block or a fixed place in the record.
- A general way for `init` to install skills, so the next skill needs no new install code.

**Non-Goals:**
- Scheduling the pass. Edda installs no scheduler, workflow or cron entry.
- Changing anything outside the record: code, specs, trackers, docs, skills or Edda's own installed files. The pass may read them.
- Removing a skill that a later version of Edda stops shipping.
- Updating Edda itself. A pass doesn't run `edda init`.

## Decisions

### The skill ships in the package as `skills/edda-tend/`

The package gets a `skills/` directory, added to `files`, with one directory per skill. `init` installs whatever is there, so a new skill is a new directory. The directory and the frontmatter `name` are both `edda-tend`: the `edda-` prefix keeps Edda's skills apart from a project's own, and it's the prefix that marks a skill directory as Edda's to replace.

Alternatives: a single `SKILL.md` in `seed/` (rejected: seeded files are never updated, and a skill has to stay current); a list of skills in code (rejected: the directory is the list).

### Skills are installed files, committed with the code

On every run, `init` writes each skill to `.agents/skills/<name>/`, replacing the directory's contents, and reports whether it created, updated or left it unchanged, as it does for the pointer block. Unlike `.edda/`, the skills aren't ignored: they're committed on the project's code branches (Josh, 2026-12-15), because harnesses look for skills in the working tree and a fresh clone has them without running `init`. A project that edits an installed skill loses the edit at the next `init`, as with the pointer block.

### Claude Code gets a link, or a copy where links fail

When the project's directory has `CLAUDE.md` or a `.claude/` directory, `init` makes `.claude/skills/<name>` a relative symbolic link to `../../.agents/skills/<name>`, the layout OpenSpec 2.0.0 uses for its own skills. One copy means the two can't drift. If the link can't be made (`EPERM` or `EACCES`, as on Windows without Developer Mode), `init` copies the directory instead and says so. Whatever is at that path is Edda's, because of the prefix, so `init` replaces it: a stale copy, a broken link, or the plain file git writes for a symbolic link when `core.symlinks` is off.

Alternatives: always link (rejected by Josh: a project without Claude Code shouldn't get a `.claude/` directory); only with `CLAUDE.md` (rejected: Claude Code reads skills only from `.claude/skills/`, even in a project that has only `AGENTS.md`); a Windows junction (rejected for a copy, Josh's call: simpler, and no special case in git).

### What the pass does

The skill makes the agent:
1. **Get the record.** If `.edda/index.md` is missing, as in a fresh cloud session, run `npx edda-ai init`, as the pointer block says.
2. **Find its scope.** Read when the last pass ran from the record, and focus on what changed since: commits, merged work, tracker activity and conversations it can reach. With no earlier pass, the scope is everything.
3. **Survey before editing.** Read the whole record, check its claims against the evidence, and list each change it would make and why. Keep only changes it can justify by naming what's wrong without them: a false claim, something no longer useful, a reader who'd be misled or slowed down, or a gap the evidence shows. Rewording for taste fails that test. A pass that changes nothing is acceptable.
4. **Edit and save.** Make the changes, removing what isn't useful as well as fixing and adding, then `npx edda-ai save` with a message that says what the pass changed. If the save stops on a conflict, merge by keeping what's true from both versions.
5. **Leave items for the user** (below), and record that the pass ran, with the date.

It never makes or changes a decision, convention or direction on its own judgment. Where the evidence doesn't settle something, it asks, through an item.

Removing is held to evidence, not to kind (Josh, 2026-12-16). Anything, a decision included, can go once the evidence shows it will never be useful again, as with a decision about a direction the project left behind. A decision that still stands never qualifies. Since no one reviews the pass, it removes only what it's sure of, and asks about the rest. Alternative: never remove decisions, conventions or direction (rejected by Josh: a decision about something that never happened is as useless as any other stale content).

### Items for the user: in a place the agent chooses, announced in the index

Each item is dated and says what it is: a question the pass couldn't settle, something the user should know, or a call the pass made that the user should check. The agent keeps them in one place in the record, of its choosing, and keeps a line in `.edda/index.md` saying there are items for the user and where. The pointer block imports the index into every session, so every agent sees that line without Edda changing the pointer block. When the user answers or acknowledges an item, the agent in that session records the outcome where it belongs and removes the item; when none are left, it removes the index line.

Alternatives: a seeded file such as `.edda/inbox.md` (rejected: Edda doesn't decide a record's layout, and Josh expects a database-like part of the record later); a sentence in the pointer block telling agents to raise the items (held back: the index line may be enough, and the pointer's wording is Josh's; it's the fallback if agents miss the line); the pass's final reply (rejected: an unattended run's reply may be read by no one).

### Scheduling: suggest once, and only when there's no schedule

At the end of a pass, the agent checks with its harness's own tools whether a scheduled task already runs the skill. If one does, it says nothing. If there's none, or it can't tell, it looks in the record for a note that a schedule was already suggested. Without one, it leaves an item suggesting how to schedule the pass in the harness it's running in, and the note, so later passes stay quiet. The note is what keeps harnesses that can't list scheduled tasks from repeating the suggestion every week.

### Versioning

The skill ships in the package, so the archive commit bumps `package.json` to 0.5.0 and the merge releases it, as Edda's release convention says.

## Risks / Trade-offs

- **An unattended pass saves a wrong change, with no review.** → Each pass is its own commits on the `edda` branch, with `Code:` trailers, so it can be reverted. The skill limits changes to ones with a stated reason, and calls that need a person become items, not edits.
- **The pass removes a decision it wrongly thinks is dead.** → It removes a decision only when the evidence shows the project left it behind, and asks otherwise. The removal is a commit on the `edda` branch, so it can be restored.
- **Agents don't raise the items.** → The index line is always loaded. If that proves not enough, add a sentence to the pointer block.
- **Projects keep an old skill.** Installed files update only when someone runs `init` with a newer Edda. → Same as the pointer block today. A pass could tell the user a newer Edda exists; see Open Questions.
- **Committed links don't work on Windows checkouts** with `core.symlinks` off: git writes a plain file. → Running `init` there replaces it with a copy, which then shows as a change to commit. Acceptable for now.
- **The pass costs a session every week, even when nothing changed.** → The scope is what changed since the last pass, and a pass that finds nothing stops early.
- **Harnesses without skills**, such as Aider, never see it. → The skill is a plain file; a person can point any agent at it.

## Open Questions

- The skill's wording, written with Josh over several rounds.
- Whether a pass should tell the user when a newer Edda is out, as an item, since the pass doesn't run `init` itself.
