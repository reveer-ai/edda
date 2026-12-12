# save Specification

## Purpose
`edda save` commits the changes in a worktree's copy of the record and publishes them, in one step. The changes reach the `edda` branch, `origin`, and the other worktrees' copies on the same machine, without a pull request. With nothing to commit, it still brings the copies up to date, so it's also how a copy catches up.

## Requirements

### Requirement: Commits every change to the record
`edda save` SHALL commit every change in the copy of the record in the worktree it's run in, including edited, new and deleted files, as one commit. The commit message SHALL be the command's argument, `edda save "<message>"`, or `Update the record` when there's no argument.

#### Scenario: Changes to save
- **GIVEN** a record with an edited file, a new file and a deleted file
- **WHEN** a user runs `edda save "Record the decision on X"`
- **THEN** the `edda` branch has one new commit with that message holding all three changes, and the record's copy has nothing left to commit

#### Scenario: No message
- **GIVEN** a record with an edited file
- **WHEN** a user runs `edda save`
- **THEN** the new commit's message starts with `Update the record`

#### Scenario: Nothing to save
- **GIVEN** a record with no changes
- **WHEN** a user runs `edda save`
- **THEN** no commit is created, the command says there was nothing to commit, and it still publishes any earlier commits that aren't on `origin`

### Requirement: Names the code's commit
Each commit `edda save` creates SHALL end with a trailer `Code: <sha>`, naming the commit checked out in the worktree where it was run, so a change to the record can be traced to the code it was made beside. When that worktree has no commits yet, the trailer SHALL be left out.

#### Scenario: Run from a linked worktree
- **GIVEN** a linked worktree with a commit C checked out, and a change in its copy of the record
- **WHEN** a user runs `edda save` there
- **THEN** the new commit's message ends with the trailer `Code: ` followed by C's full SHA

### Requirement: Publishes the record
After committing, `edda save` SHALL rebase the copy's commits onto the local `edda` branch, then onto `origin`'s `edda` branch if there is one, move the local `edda` branch to the result, and push it to `origin`, setting it as the upstream if it isn't yet. When the repository has no `origin` remote, it SHALL only move the local branch, say that nothing was pushed, and exit with status 0.

#### Scenario: Another worktree saved first
- **GIVEN** two worktrees whose copies each have a change to a different file, and `edda save` has run in the first
- **WHEN** a user runs `edda save` in the second
- **THEN** the `edda` branch, locally and on `origin`, holds both changes, and the second worktree's copy is at that commit

#### Scenario: Someone else saved first
- **GIVEN** a clone whose `origin/edda` has a commit this clone doesn't, changing a different file from the local change
- **WHEN** a user runs `edda save`
- **THEN** the local commit is rebased onto `origin/edda`, pushed, and `origin/edda` holds both changes

#### Scenario: No remote
- **GIVEN** a repository with no remotes and a change in the record
- **WHEN** a user runs `edda save`
- **THEN** the local `edda` branch has the change, the command says nothing was pushed, and it exits with status 0

### Requirement: Brings the other copies up to date
After moving the local `edda` branch, `edda save` SHALL check its commit out in every other worktree's copy that has no commits of its own and no rebase in progress, keeping that copy's uncommitted changes. It SHALL leave a copy as it is, and say so, when its uncommitted changes touch files that changed.

#### Scenario: Copy with unrelated edits
- **GIVEN** two worktrees, where the second's copy has an uncommitted change to `ideas.md`, and the first's copy has a change to `decisions.md`
- **WHEN** a user runs `edda save` in the first worktree
- **THEN** the second worktree's copy is at the new commit, with the new `decisions.md` and its uncommitted change to `ideas.md` still there

#### Scenario: Copy with conflicting edits
- **GIVEN** two worktrees whose copies both have uncommitted changes to `index.md`
- **WHEN** a user runs `edda save` in the first worktree
- **THEN** the second worktree's copy is unchanged, uncommitted change included, and the command names it as not brought up to date

### Requirement: Stops on a conflict or a failed push
If a rebase stops on a conflict, or the push fails, `edda save` SHALL leave the record's copy as git left it, print an error starting with `edda:` that says what happened and that rerunning `edda save` after resolving it will finish, and exit with a non-zero status. The commit it made SHALL be kept.

#### Scenario: Conflicting change
- **GIVEN** a clone whose `origin/edda` changed the same lines of a file as the local change
- **WHEN** a user runs `edda save`
- **THEN** the command exits with a non-zero status, the record's copy is in the middle of the rebase with the conflict marked, and nothing is pushed

#### Scenario: Finishing after a conflict
- **GIVEN** a record whose rebase stopped on a conflict that has since been resolved and continued
- **WHEN** a user runs `edda save` again
- **THEN** the `edda` branch is pushed to `origin`, and the command exits with status 0

### Requirement: Works from anywhere in the worktree
`edda save` SHALL work the same when run from any directory of the main worktree or a linked worktree, saving that worktree's copy of the record.

#### Scenario: From a subdirectory of a linked worktree
- **GIVEN** a linked worktree with a change in its copy of the record
- **WHEN** a user runs `edda save` from a subdirectory of the linked worktree
- **THEN** the change is committed on `edda` and pushed

### Requirement: Needs the record set up
Outside a git repository, where the record is a plain directory with no history, `edda save` SHALL say there's nothing to save and exit with status 0, so the same instruction works for agents in both layouts. In a git repository whose worktree has no copy of the record at `.edda/`, it SHALL print an error starting with `edda:` that says to run `edda init`, exit with a non-zero status, and change nothing.

#### Scenario: Outside git
- **GIVEN** a directory that isn't inside a git repository
- **WHEN** a user runs `edda save` there
- **THEN** the command says the record isn't kept in git there, so there's nothing to save, exits with status 0, and changes nothing

#### Scenario: Record not set up
- **GIVEN** a git repository where `edda init` hasn't run
- **WHEN** a user runs `edda save`
- **THEN** the command prints an error starting with `edda:` that says to run `edda init`, exits with a non-zero status, and changes nothing

### Requirement: Points out the link earlier versions made
When the worktree `edda save` runs in still has an `edda` link to its `.edda`, as an earlier version of `edda init` made it, `edda save` SHALL save as usual, then say that the worktree has the link from an earlier version of Edda and that running `edda init` removes it. It SHALL NOT remove the link itself.

#### Scenario: Old link
- **GIVEN** a worktree where `edda` is a symbolic link to `.edda`, with a change in the record
- **WHEN** a user runs `edda save`
- **THEN** the change is committed on `edda` and pushed, the output says to run `edda init`, the link is unchanged, and the command exits with status 0

#### Scenario: No link
- **GIVEN** a worktree set up by `edda init` with no `edda` link
- **WHEN** a user runs `edda save`
- **THEN** the output doesn't mention `edda init`
