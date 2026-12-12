# Spec Delta

## ADDED Requirements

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
