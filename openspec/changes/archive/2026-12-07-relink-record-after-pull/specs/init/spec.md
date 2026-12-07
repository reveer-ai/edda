# Spec Delta

## MODIFIED Requirements

### Requirement: Changes only the record's setup in git
Inside a git repository, besides what "Changes nothing else" allows, `edda init` SHALL change only: the `edda` branch, locally and on `origin`; the record's copy at `.edda/` and the `edda` link in the worktree it runs in; the `/edda` and `/.edda` lines in `.gitignore` and `info/exclude`; the `!/edda` line in `.ignore`; its `post-checkout` and `post-merge` hooks; and the staged removal of a record it moves. It SHALL NOT commit on the code's branch.

#### Scenario: Nothing committed on the code's branch
- **GIVEN** a git repository on `main`
- **WHEN** a user runs `edda init`
- **THEN** `main` points to the same commit as before, and its changes to `.gitignore` and `.ignore`, and any removal of a moved record, are left for the person to commit
