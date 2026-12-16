## ADDED Requirements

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

## MODIFIED Requirements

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
