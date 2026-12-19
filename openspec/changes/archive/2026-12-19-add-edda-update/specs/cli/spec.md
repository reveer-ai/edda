## MODIFIED Requirements

### Requirement: Shows help
The `edda` command SHALL print a usage summary listing its commands and options, and exit with status 0, when it is run with no arguments, with `--help`, or with `-h`.

#### Scenario: No arguments
- **WHEN** a user runs `edda` with no arguments
- **THEN** it prints a usage summary that lists `init`, `save` and `update`, and exits with status 0

#### Scenario: Help flag
- **WHEN** a user runs `edda --help` or `edda -h`
- **THEN** it prints the same usage summary and exits with status 0

### Requirement: Rejects unknown commands
The `edda` command SHALL print an error that names the unknown command, followed by the usage summary, to standard error, and exit with a non-zero status. `update` followed by any argument SHALL be an unknown command, and SHALL change nothing.

#### Scenario: Unknown command
- **WHEN** a user runs `edda bogus`
- **THEN** standard error contains `Unknown command: bogus` and the usage summary, and the exit status is non-zero

#### Scenario: update with an argument
- **WHEN** a user runs `edda update 0.4.0`
- **THEN** standard error contains `Unknown command: update 0.4.0` and the usage summary, the exit status is non-zero, and nothing is installed or changed
