# init Specification

## Purpose
`edda init` sets Edda up in a repository: it gives the project a place for its record, and points agents at it from `AGENTS.md` and `CLAUDE.md`. Running it again is always safe.

## Requirements

### Requirement: Seeds the record
`edda init` SHALL create `.edda/index.md` in the project's directory, creating the `.edda/` directory if needed. The file's content SHALL be the seed index that ships with the package: a blank slate that leaves the record's contents and shape to the project's agent.

#### Scenario: Fresh repository
- **GIVEN** a directory outside any git repository, with no `.edda/` or `edda/` directory
- **WHEN** a user runs `edda init` there
- **THEN** `.edda/index.md` exists with the seed index's content, the command reports that it created the file, and it exits with status 0

#### Scenario: Directory exists without a record
- **GIVEN** a directory outside any git repository, with a `.edda/` directory but no `.edda/index.md`
- **WHEN** a user runs `edda init` there
- **THEN** `.edda/index.md` is created with the seed index's content, and nothing else in `.edda/` changes

#### Scenario: Record from 0.1.0
- **GIVEN** a directory outside any git repository, with an `edda/README.md` and no `edda/index.md`
- **WHEN** a user runs `edda init` there
- **THEN** `.edda/index.md` is created with the seed index's content, and `.edda/README.md` holds what `edda/README.md` held

#### Scenario: Record branch without an index
- **GIVEN** a git repository whose `edda` branch has files but no `index.md`
- **WHEN** a user runs `edda init`
- **THEN** `index.md` is created in the record's copy at `.edda/` with the seed index's content, uncommitted, and the branch's other files are unchanged

### Requirement: Never overwrites an existing record
`edda init` SHALL leave an existing `.edda/index.md` unchanged, report that it left the file alone, and continue.

#### Scenario: Running init again
- **GIVEN** a directory whose `.edda/index.md` has been edited since it was created
- **WHEN** a user runs `edda init` there
- **THEN** the file's content is unchanged, the command says it left the file as it is, and it exits with status 0

### Requirement: Reports failures
If any step of `edda init` fails, for example because `.edda` already exists as a file, it SHALL print an error to standard error, exit with a non-zero status, and stop at the failing step. It sets up the record first, so a failure there leaves everything else unchanged. Pushing a new record branch is the one step that only warns (see the `record-branch` spec).

#### Scenario: edda is a file
- **GIVEN** a directory outside any git repository where `.edda` is a regular file
- **WHEN** a user runs `edda init` there
- **THEN** the command prints an error starting with `edda:` to standard error, exits with a non-zero status, leaves the file unchanged, and creates or changes nothing else

### Requirement: Changes nothing else
`edda init` SHALL NOT create, change or delete anything except `.edda/index.md` and its `.edda/` directory, an `edda/` directory it renames to `.edda/` outside git, the pointer block in `AGENTS.md` and `CLAUDE.md`, and `AGENTS.md` when it creates one, its skills in `.agents/skills/` and `.claude/skills/` and the directories that hold them, and, inside a git repository, what the requirement "Changes only the record's setup in git" allows.

#### Scenario: Other files untouched
- **GIVEN** a repository with other files in `.edda/`, an `AGENTS.md` with its own content, and a `.claude/` directory with its own files
- **WHEN** a user runs `edda init` there
- **THEN** the other files in `.edda/` and `.claude/` are unchanged, `.claude/` gains only `skills/edda-tend`, and `AGENTS.md` keeps its own content, followed by the pointer block

#### Scenario: Running init twice
- **GIVEN** a directory where `edda init` has run
- **WHEN** a user runs `edda init` there again
- **THEN** every file is the same as after the first run

### Requirement: Points agents at the record
`edda init` SHALL append a pointer block to the end of each of `AGENTS.md` and `CLAUDE.md` that exists in the project's directory, except a `CLAUDE.md` that imports `AGENTS.md`, leaving the rest of the file unchanged. The block SHALL start with a line `<!-- edda:begin -->` and end with a line `<!-- edda:end -->`. It SHALL tell the agent to start by reading `.edda/index.md`, and SHALL import it with a line `@.edda/index.md`.

#### Scenario: Both files exist
- **GIVEN** a directory with an `AGENTS.md` and a `CLAUDE.md` that doesn't import it
- **WHEN** a user runs `edda init` there
- **THEN** each file keeps its content, followed by a blank line and the pointer block, and the command reports each file it changed

#### Scenario: Only one file exists
- **GIVEN** a directory with a `CLAUDE.md` and no `AGENTS.md`
- **WHEN** a user runs `edda init` there
- **THEN** `CLAUDE.md` ends with the pointer block, and no `AGENTS.md` is created

#### Scenario: Block contents
- **WHEN** init adds the pointer block
- **THEN** the block names `.edda/index.md` and contains the line `@.edda/index.md`, and doesn't name `edda/` without the dot

### Requirement: Skips a CLAUDE.md that imports AGENTS.md
When `AGENTS.md` exists and `CLAUDE.md` imports it, `edda init` SHALL put the pointer block only in `AGENTS.md`, because Claude Code gets it through the import. It SHALL remove any pointer block an earlier run put in `CLAUDE.md`, and leave the rest of `CLAUDE.md` unchanged. `CLAUDE.md` imports `AGENTS.md` when, outside fenced code blocks, it has a line that, after trimming whitespace, is exactly `@AGENTS.md` or `@./AGENTS.md`.

#### Scenario: CLAUDE.md is only the import
- **GIVEN** a directory with an `AGENTS.md` and a `CLAUDE.md` whose only line is `@AGENTS.md`
- **WHEN** a user runs `edda init` there
- **THEN** `AGENTS.md` ends with the pointer block, and `CLAUDE.md` is unchanged

#### Scenario: Import added after an earlier run
- **GIVEN** a directory where `edda init` put a pointer block in both `AGENTS.md` and `CLAUDE.md`, and a `@AGENTS.md` line has since been added to `CLAUDE.md`
- **WHEN** a user runs `edda init` there again
- **THEN** `CLAUDE.md` no longer has a pointer block and its other content is unchanged, and `AGENTS.md` has exactly one pointer block

#### Scenario: Not a line of its own
- **GIVEN** a directory with an `AGENTS.md` and a `CLAUDE.md` that mentions `@AGENTS.md` only inside a sentence, in a code span, or in a fenced code block
- **WHEN** a user runs `edda init` there
- **THEN** both files end with the pointer block

#### Scenario: Import of a missing file
- **GIVEN** a directory with no `AGENTS.md` and a `CLAUDE.md` with a `@AGENTS.md` line
- **WHEN** a user runs `edda init` there
- **THEN** `CLAUDE.md` ends with the pointer block, and no `AGENTS.md` is created

### Requirement: Creates AGENTS.md when there's neither file
If neither `AGENTS.md` nor `CLAUDE.md` exists, `edda init` SHALL create `AGENTS.md` holding only the pointer block, and report that it created it.

#### Scenario: No agent instructions file
- **GIVEN** a directory with neither `AGENTS.md` nor `CLAUDE.md`
- **WHEN** a user runs `edda init` there
- **THEN** `AGENTS.md` exists and holds only the pointer block, and no `CLAUDE.md` is created

### Requirement: Replaces the pointer in place
When a file already has a pointer block, `edda init` SHALL replace that block where it is with the current one, instead of adding another, and leave the rest of the file unchanged. An end marker SHALL pair with the nearest begin marker before it.

#### Scenario: Running init again
- **GIVEN** a directory where `edda init` has run, and the block in `AGENTS.md` has since been edited and text added after it
- **WHEN** a user runs `edda init` there again
- **THEN** `AGENTS.md` has exactly one pointer block, the current one, in the same place, and the added text is unchanged

#### Scenario: One file linked to the other
- **GIVEN** a directory where `CLAUDE.md` is a symbolic link to `AGENTS.md`
- **WHEN** a user runs `edda init` there
- **THEN** `AGENTS.md` has exactly one pointer block

#### Scenario: Stray begin marker
- **GIVEN** an `AGENTS.md` with a `<!-- edda:begin -->` line and no end marker, followed by other text
- **WHEN** a user runs `edda init` there twice
- **THEN** the other text is unchanged and `AGENTS.md` has exactly one complete pointer block

### Requirement: Changes only the record's setup in git
Inside a git repository, besides what "Changes nothing else" allows, `edda init` SHALL change only: the `edda` branch, locally and on `origin`; this worktree's copy at `.edda/` and the old `edda` link there; its lines for `edda` and `.edda` in `.gitignore`, `info/exclude` and `.ignore`; its `post-checkout` hook, and the `post-merge` hook earlier versions installed, with the project hook kept beside it; and the staged removal of a record it moves. It SHALL NOT commit on the code's branch.

#### Scenario: Nothing committed on the code's branch
- **GIVEN** a git repository on `main`
- **WHEN** a user runs `edda init`
- **THEN** `main` points to the same commit as before, and its changes to `.gitignore` and `.ignore`, and any removal of a moved record, are left for the person to commit

### Requirement: Says how to set up a missing record
The pointer block SHALL tell the agent that if `.edda/index.md` is missing, as in a fresh clone or a cloud session, `npx edda-ai init` sets the record up.

#### Scenario: Block names the setup command
- **WHEN** init adds the pointer block
- **THEN** the block names `npx edda-ai init`

### Requirement: Tells agents to save right away
The pointer block SHALL tell the agent to run `npx edda-ai save` as soon as it changes the record. In git, each worktree has its own copy of the record, and removing a worktree deletes changes that weren't saved.

#### Scenario: Block names the save command
- **WHEN** init adds the pointer block
- **THEN** the block names `npx edda-ai save`

### Requirement: Works from the repository root
`edda init` SHALL work in the project's directory: inside a git repository, the root of the worktree it runs in, wherever in that worktree it's run; outside git, the current working directory. Every path init reads or writes, including `.edda/`, `AGENTS.md` and `CLAUDE.md`, SHALL be in the project's directory.

#### Scenario: Run from a subdirectory
- **GIVEN** a git repository with an `AGENTS.md` at its root and a subdirectory `src/`
- **WHEN** a user runs `edda init` in `src/`
- **THEN** the record is at the root's `.edda/`, the root's `AGENTS.md` has the pointer block, and nothing is created in `src/`

#### Scenario: Outside git
- **GIVEN** a directory that isn't inside a git repository, with a subdirectory `src/`
- **WHEN** a user runs `edda init` in `src/`
- **THEN** `src/.edda/index.md` and `src/AGENTS.md` are created

### Requirement: Moves an edda/ directory to .edda/ outside git
Outside a git repository, when there's an `edda/` directory and nothing at `.edda`, `edda init` SHALL rename `edda/` to `.edda/` before seeding the index, and say so. When both exist, it SHALL stop with an error that names both, exit with a non-zero status, and change nothing.

#### Scenario: Record from an earlier version
- **GIVEN** a directory outside any git repository, with an `edda/` directory holding an `index.md` and a `decisions.md`
- **WHEN** a user runs `edda init` there
- **THEN** `.edda/` holds both files unchanged, there's nothing at `edda`, and the command says it moved the record

#### Scenario: Both directories
- **GIVEN** a directory outside any git repository, with both an `edda/` and a `.edda/` directory
- **WHEN** a user runs `edda init` there
- **THEN** the command prints an error starting with `edda:` that names both, exits with a non-zero status, and changes nothing

### Requirement: Installs Edda's skills
`edda init` SHALL write each skill the package ships to `.agents/skills/<name>/` in the project's directory, creating the directories it needs, and report for each whether it installed, updated or left it unchanged. The skills aren't ignored, so the person commits them with the project's code.

#### Scenario: A fresh directory
- **GIVEN** a directory with no `.agents/`
- **WHEN** a user runs `edda init` there
- **THEN** `.agents/skills/edda-tend/SKILL.md` exists with the package's content, and the output says the skill was installed

#### Scenario: In a git repository
- **GIVEN** a git repository
- **WHEN** a user runs `edda init`
- **THEN** `git status` shows `.agents/skills/edda-tend/` as untracked, not ignored, and nothing about it is committed

### Requirement: Replaces installed skills
Skills are installed, not seeded: on every run, `edda init` SHALL replace the contents of each of its skill directories with the package's, removing files the package no longer has in that skill. It SHALL leave every other directory in `.agents/skills/` unchanged.

#### Scenario: An edited skill
- **GIVEN** a project where `.agents/skills/edda-tend/SKILL.md` was edited after `edda init` installed it
- **WHEN** a user runs `edda init` again
- **THEN** the file is the package's again, and the output says the skill was updated

#### Scenario: The project's own skills
- **GIVEN** a project with its own skill in `.agents/skills/deploy/`
- **WHEN** a user runs `edda init`
- **THEN** `.agents/skills/deploy/` is unchanged

### Requirement: Links the skills for Claude Code
When the project's directory has `CLAUDE.md` or a `.claude/` directory, `edda init` SHALL make `.claude/skills/<name>` a relative symbolic link to `../../.agents/skills/<name>` for each skill, replacing whatever is at that path. Without either, it SHALL NOT create `.claude/`.

#### Scenario: A project with CLAUDE.md
- **GIVEN** a directory with `CLAUDE.md` and no `.claude/`
- **WHEN** a user runs `edda init` there
- **THEN** `.claude/skills/edda-tend` is a symbolic link to `../../.agents/skills/edda-tend`, and `.claude/skills/edda-tend/SKILL.md` reads as the installed skill

#### Scenario: A project with only .claude/
- **GIVEN** a directory with a `.claude/` directory and only `AGENTS.md`
- **WHEN** a user runs `edda init` there
- **THEN** `.claude/skills/edda-tend` is a symbolic link to `../../.agents/skills/edda-tend`

#### Scenario: A project without Claude Code
- **GIVEN** a directory with only `AGENTS.md`, and no `CLAUDE.md` or `.claude/`
- **WHEN** a user runs `edda init` there
- **THEN** there's no `.claude/` directory afterwards

#### Scenario: Something already at the link's path
- **GIVEN** a project where `.claude/skills/edda-tend` is a regular file, such as git writes for a symbolic link when `core.symlinks` is off
- **WHEN** a user runs `edda init` there
- **THEN** `.claude/skills/edda-tend` is the link

### Requirement: Copies the skills where links fail
When the system refuses to create the symbolic link, as on Windows without the permission, `edda init` SHALL copy the skill's directory to `.claude/skills/<name>` instead, and say that it copied it. A later run SHALL replace that copy as it replaces any installed file.

#### Scenario: Links not permitted
- **GIVEN** a project with `CLAUDE.md` on a system where creating a symbolic link fails with a permission error
- **WHEN** a user runs `edda init` there
- **THEN** `.claude/skills/edda-tend/` is a directory with the same files as `.agents/skills/edda-tend/`, and the output says the skill was copied
