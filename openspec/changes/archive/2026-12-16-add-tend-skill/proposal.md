# Proposal

## Why

Agents keep the record as they work, but nothing ever checks it as a whole. Over time it drifts: claims go stale, files outgrow their layout, and things the project has established never make it in. A weekly pass, run by an agent with no one watching, keeps the record accurate and complete without anyone having to remember to do it.

## What Changes

- Edda ships its first skill, `edda-tend`. When run, the agent tends the project's record:
  - **Accuracy:** checks the record's claims against every resource it can reach (the work itself, its history, and the trackers and other tools the project uses), and fixes what's false or stale.
  - **Usefulness:** removes what no longer helps a reader, since the record exists to be useful and everything in it costs every agent that reads it.
  - **Shape:** reorganizes the record when its current layout stops fitting.
  - **Gaps:** adds what the evidence shows the project has established but the record doesn't hold.
- The pass is meant to run unattended, so it changes only the record and saves it with `edda save`, with no PR. It reads everything else but changes nothing else.
- What the pass can't settle from evidence, things the user should know, and calls it made that the user should check, it leaves in the record for the user. The agent chooses where in the record they go, and agents raise them with the user in a later session.
- Edda doesn't schedule the pass. The skill has the agent check, with its harness's own tools, whether a scheduled run already exists, and suggest how to set one up only when there isn't one, without repeating the suggestion on every run.
- `edda init` installs Edda's skills: it writes each one to `.agents/skills/<name>/SKILL.md`, replacing it on every run, and when the project has `CLAUDE.md` or a `.claude/` directory, it links it from `.claude/skills/<name>` so Claude Code finds it, copying it instead where a symbolic link can't be made, as on Windows without the permission. The skills are committed with the project's code.

## Capabilities

### New Capabilities
- `tend`: what the `edda-tend` skill has an agent do: tending the record's accuracy, usefulness, shape and gaps, what it may change, how it leaves items for the user, and how it handles scheduling.

### Modified Capabilities
- `init`: `edda init` also installs Edda's skills in `.agents/skills/` and, with `CLAUDE.md` or `.claude/`, links them from `.claude/skills/` (or copies them where links fail). Its "changes nothing else" requirement widens to allow those paths.

## Impact

- New `skills/edda-tend/SKILL.md` in the package, shipped through `package.json`'s `files`.
- `lib/init.js` installs the skills and reports what it did. Tests cover installing, replacing, and linking.
- The README documents the skill and how to run it on a schedule.
- Projects get new files to commit: `.agents/skills/edda-tend/SKILL.md`, and `.claude/skills/edda-tend` where they have `CLAUDE.md` or `.claude/`.
- Possibly the pointer block, if agents need to be told to raise items left for the user (see design).
- The skill's text is agent-facing, so it's written with Josh over several rounds.
