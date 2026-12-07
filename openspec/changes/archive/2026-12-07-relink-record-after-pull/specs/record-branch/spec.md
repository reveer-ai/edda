# Spec Delta

## MODIFIED Requirements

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
