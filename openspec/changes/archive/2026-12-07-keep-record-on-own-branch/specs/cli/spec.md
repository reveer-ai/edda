# Spec Delta

## MODIFIED Requirements

### Requirement: Shows help
The `edda` command SHALL print a usage summary listing its commands and options, and exit with status 0, when it is run with no arguments, with `--help`, or with `-h`.

#### Scenario: No arguments
- **WHEN** a user runs `edda` with no arguments
- **THEN** it prints a usage summary that lists `init` and `save`, and exits with status 0

#### Scenario: Help flag
- **WHEN** a user runs `edda --help` or `edda -h`
- **THEN** it prints the same usage summary and exits with status 0
