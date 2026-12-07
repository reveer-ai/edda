# record-branch Specification

## Purpose
In a git repository, the record lives on a branch of its own, `edda`. Every worktree, the main one included, has its own copy of the branch at `.edda/`, reached through a link named `edda`. The record is committed and pushed directly, so recording something never needs a pull request. The code's branches never track it, and checking out the code's history never touches it.

## Requirements

### Requirement: Keeps the record on its own branch in git
When `edda init` runs inside a git repository, it SHALL keep the record on a branch named `edda`. It SHALL check the branch's commit out, detached, as a git worktree at `.edda/` in the root of the worktree it runs in, and SHALL make `edda` there a symbolic link to `.edda`. No worktree SHALL have the `edda` branch itself checked out. Outside a git repository, it SHALL NOT use git at all.

#### Scenario: Fresh git repository
- **GIVEN** a git repository with no `edda` branch, locally or on `origin`, and no `edda/` directory
- **WHEN** a user runs `edda init` in its main worktree
- **THEN** `.edda/` is a worktree with the `edda` branch's commit checked out and a detached `HEAD`, `edda` is a symbolic link to `.edda`, and `edda/index.md` holds the seed index

#### Scenario: Not a git repository
- **GIVEN** a directory that isn't inside a git repository
- **WHEN** a user runs `edda init` there
- **THEN** `edda/` is a plain directory, no git repository or branch is created, and no git command changes anything

### Requirement: Starts the branch from the seed
When there's no `edda` branch locally or on `origin` and no tracked record to move, `edda init` SHALL create `edda` as an orphan branch with one commit. The commit SHALL hold the files of an untracked `edda/` directory if there is one, and the seed index as `index.md` if they don't include one. The branch SHALL share no history with any other branch.

#### Scenario: New branch
- **GIVEN** a git repository with commits on `main` and no `edda` branch anywhere
- **WHEN** a user runs `edda init`
- **THEN** the `edda` branch has exactly one commit, holding only `index.md` with the seed index's content, and it has no common ancestor with `main`

#### Scenario: Untracked record
- **GIVEN** a git repository with an `edda/` directory that git doesn't track, holding an edited `index.md` and a `decisions.md`
- **WHEN** a user runs `edda init`
- **THEN** the `edda` branch's one commit holds both files as they were, `.edda/` is a copy of the branch with the same files, and `edda` is a symbolic link to it

### Requirement: Publishes a branch it creates
When `edda init` creates the `edda` branch and the repository has a remote named `origin`, it SHALL push the branch to `origin` and set it as the branch's upstream, so the next clone attaches to it rather than starting a second record. If the push fails, init SHALL warn, keep the local branch, and continue.

#### Scenario: Remote available
- **GIVEN** a git repository with an `origin` remote that has no `edda` branch
- **WHEN** a user runs `edda init`
- **THEN** `origin` has an `edda` branch at the same commit as the local one, and the local branch tracks it

#### Scenario: No remote
- **GIVEN** a git repository with no remotes
- **WHEN** a user runs `edda init`
- **THEN** the `edda` branch exists locally, nothing is pushed, and the command exits with status 0

#### Scenario: Push fails
- **GIVEN** a git repository whose `origin` can't be reached
- **WHEN** a user runs `edda init`
- **THEN** the command warns that the branch wasn't pushed, the local `edda` branch, the copy at `.edda/` and the link are set up, and it exits with status 0

### Requirement: Attaches to an existing branch
When an `edda` branch already exists locally or on `origin`, `edda init` SHALL check a copy of it out at `.edda/` instead of creating one, creating a local branch that tracks `origin/edda` if there's no local one. It SHALL check `origin` for the branch before deciding there isn't one, and continue with what it knows locally if `origin` can't be reached.

#### Scenario: Fresh clone
- **GIVEN** a clone of a repository whose `origin` has an `edda` branch
- **WHEN** a user runs `edda init` in it
- **THEN** there's a local `edda` branch that tracks `origin/edda` and is at the same commit, `.edda/` is a copy of it, `edda` links to it, and no new branch or commit is created

#### Scenario: Branch created after the clone
- **GIVEN** a clone made before `origin` had an `edda` branch, and `origin` has one now
- **WHEN** a user runs `edda init` in it
- **THEN** init attaches to `origin/edda` rather than creating a branch of its own

### Requirement: Keeps the code's branches from tracking the record
In a git repository, `edda init` SHALL add the lines `/edda` and `/.edda` to the root `.gitignore`, creating the file if it's missing, and to the repository's shared `info/exclude`, so the record is ignored on every branch and in every worktree, including branches created before the record moved. It SHALL NOT add a line that's already there.

#### Scenario: Ignored everywhere
- **GIVEN** a git repository where `edda init` has run, and a branch created before it ran, without `/edda` in its `.gitignore`
- **WHEN** a user checks that branch out in a linked worktree and runs `git status` there and in the main worktree
- **THEN** neither lists anything under `edda` or `.edda`

#### Scenario: Existing .gitignore
- **GIVEN** a git repository with a `.gitignore` that has its own lines
- **WHEN** a user runs `edda init` twice
- **THEN** `.gitignore` keeps its lines and has exactly one `/edda` line and one `/.edda` line after them

### Requirement: Lets search tools see the record
In a git repository, `edda init` SHALL add the line `!/edda` to a root `.ignore` file, creating the file if it's missing, so that search tools that read `.ignore` and follow symbolic links, such as ripgrep with `--follow`, search the record through the link although git ignores it. It SHALL NOT add a line that's already there.

#### Scenario: ripgrep finds the record
- **GIVEN** a git repository where `edda init` has run, and a word that appears only in `edda/index.md`
- **WHEN** a user runs `rg --follow` for that word in the main worktree's root
- **THEN** ripgrep lists `edda/index.md`

### Requirement: Gives every worktree its own copy
In a git repository, every worktree, the main one included, SHALL get its own copy of the record: a checkout of the `edda` branch's commit at `.edda/` in that worktree, with `edda` linking to it, so the record is inside the worktree agents work in. `edda init` run in a linked worktree SHALL set up that worktree's copy, creating the branch first if there's none.

#### Scenario: Init in a linked worktree
- **GIVEN** a linked worktree with no `edda` or `.edda` in it, in a repository where the main worktree has its copy of the record
- **WHEN** a user runs `edda init` in the linked worktree
- **THEN** the linked worktree's `.edda/` is a copy of the `edda` branch's commit, its `edda` links to it, and a file written through it appears there and not in the main worktree's copy

#### Scenario: First run in a linked worktree
- **GIVEN** a repository with no record anywhere and a linked worktree
- **WHEN** a user runs `edda init` in the linked worktree
- **THEN** the `edda` branch exists, the linked worktree's `.edda/` is a copy of it and its `edda` links to it, and the main worktree's files are unchanged

### Requirement: Sets up the record in every worktree after a checkout
In a git repository, `edda init` SHALL install a hook as both `post-checkout` and `post-merge`, in the hooks directory git uses (respecting `core.hooksPath`). After every checkout, merge or pull in a worktree, when the local `edda` branch exists, the hook SHALL add a copy at `.edda/` if there's none, and link `edda` to it if `edda` is missing. A `post-checkout` or `post-merge` hook the project already has SHALL keep running. The hook SHALL NOT change an existing `edda` or `.edda`.

#### Scenario: New worktree
- **GIVEN** a git repository where `edda init` has run
- **WHEN** a user runs `git worktree add ../feature -b feature`
- **THEN** `../feature/.edda/` is a copy of the `edda` branch's commit, and `../feature/edda` is a symbolic link to it

#### Scenario: Existing hook
- **GIVEN** a git repository with its own `post-checkout` hook
- **WHEN** a user runs `edda init` and then switches branches
- **THEN** the project's hook still runs on the switch, with the same arguments

#### Scenario: Existing post-merge hook
- **GIVEN** a git repository with its own `post-merge` hook
- **WHEN** a user runs `edda init` and then pulls
- **THEN** the project's hook still runs on the pull, with the same arguments

#### Scenario: Switching branches in the main worktree
- **GIVEN** a git repository where `edda init` has run, with uncommitted changes in the record
- **WHEN** a user switches the main worktree to another branch
- **THEN** `.edda/` is unchanged, uncommitted changes included, and `edda` still links to it

#### Scenario: Checking out history from before the move
- **GIVEN** a repository where init moved a tracked record, with uncommitted changes in the record, and a commit from before the move that tracks `edda/`
- **WHEN** a user checks that commit out in the main worktree, then switches back to `main`
- **THEN** `.edda/` is unchanged throughout, uncommitted changes included, and after the switch back `edda` links to it again

#### Scenario: Pulling the move
- **GIVEN** a clone where `edda init` has run, checked out at a commit from before the move that tracks `edda/`, and `origin` has the commit that moved the record
- **WHEN** a user pulls that commit
- **THEN** the tracked `edda/` is gone, and `edda` links to `.edda/` again

### Requirement: Moves a tracked record onto the branch
When files under `edda/` are in the main worktree's index and there's no `edda` branch locally or on `origin`, `edda init` SHALL move the record onto a new `edda` branch, without asking, keeping its history. It SHALL then delete the old directory, stage its removal, check a copy of the branch out at `.edda/`, and put the link `edda` in the old directory's place.

#### Scenario: History kept
- **GIVEN** a git repository whose current branch has three commits that changed files in `edda/`, among others that didn't
- **WHEN** a user runs `edda init`
- **THEN** the `edda` branch has three commits, in the same order, each holding the record as it was after the matching commit, with `edda/` as the branch's root, and the same message, author and author and committer dates
- **AND** each commit's message ends with a trailer `Code: ` followed by the full SHA of the commit it was moved from

#### Scenario: No shared history
- **WHEN** init moves a tracked record onto the `edda` branch
- **THEN** the `edda` branch has no common ancestor with the current branch

#### Scenario: Record deleted and added again
- **GIVEN** a branch where a commit deleted every file in `edda/` and a later commit added the record again
- **WHEN** a user runs `edda init`
- **THEN** the `edda` branch has a commit for each, the first leaving the branch empty, and nothing else from the current branch

#### Scenario: Uncommitted changes in the record
- **GIVEN** a tracked `edda/` with an edited file, a new untracked file, and a deleted file, none of them committed
- **WHEN** a user runs `edda init`
- **THEN** the `edda` branch has one more commit after the moved history, making it match what was on disk, and the files in `.edda/` are the same as they were in `edda/` before init ran

#### Scenario: Old directory removed
- **WHEN** init moves a tracked record onto the `edda` branch
- **THEN** the current branch's index stages the removal of every file under `edda/`, nothing is committed on the current branch, `.edda/` is a copy of the `edda` branch, and `edda` is a symbolic link to it

#### Scenario: Running init again after the move
- **GIVEN** a repository where init moved the record, and the person hasn't committed the staged removal yet
- **WHEN** a user runs `edda init` again
- **THEN** nothing changes

### Requirement: Refuses to move a record it can't place
When `edda/` holds a record that isn't a link to `.edda`, tracked or not, `edda init` SHALL stop with an error, exit with a non-zero status and change nothing if an `edda` branch already exists locally or on `origin`, because it can't tell which record is current, or if it's running in a linked worktree, so that a record is only ever moved from the main worktree. It SHALL do the same when `.edda` exists but isn't a copy of the record. The error SHALL say which case applies.

#### Scenario: Both exist
- **GIVEN** a branch that tracks `edda/`, in a clone whose `origin` has an `edda` branch
- **WHEN** a user runs `edda init`
- **THEN** the command prints an error starting with `edda:` that says both exist, exits with a non-zero status, and the tracked `edda/`, the `edda` branch and every other file are unchanged

#### Scenario: Untracked record beside an existing branch
- **GIVEN** a clone whose `origin` has an `edda` branch, with an `edda/` directory that git doesn't track
- **WHEN** a user runs `edda init`
- **THEN** the command prints an error starting with `edda:` that says both exist, exits with a non-zero status, and changes nothing

#### Scenario: Tracked record in a linked worktree
- **GIVEN** a linked worktree whose branch tracks `edda/`, in a repository with no `edda` branch
- **WHEN** a user runs `edda init` in the linked worktree
- **THEN** the command prints an error starting with `edda:` that says to run it in the main worktree, exits with a non-zero status, and changes nothing

#### Scenario: Something else at .edda
- **GIVEN** a git repository with a `.edda` directory that isn't a worktree of the repository with a detached `HEAD`
- **WHEN** a user runs `edda init`
- **THEN** the command prints an error starting with `edda:` that names `.edda`, exits with a non-zero status, and changes nothing
