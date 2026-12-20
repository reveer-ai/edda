# tend Specification

## Purpose
The `edda-tend` skill has an agent tend a project's record, unattended, usually once a week: keep it accurate and useful, remove what no longer helps, keep its shape fitting, and add what the project has established but the record doesn't hold, changing nothing but the record.

## Requirements

### Requirement: Ships as the edda-tend skill
The `edda-ai` package SHALL include a skill named `edda-tend`, in the Agent Skills format: a `SKILL.md` with `name` and `description` frontmatter. Its description SHALL say that it tends the project's record and is meant to run on a schedule, without naming how often, so an agent asked to tend the record finds it.

#### Scenario: The skill's frontmatter
- **WHEN** an agent reads `edda-tend/SKILL.md` as installed in a project
- **THEN** its frontmatter has `name: edda-tend` and a description that mentions tending the record

### Requirement: Changes only the record
A pass SHALL change nothing but the record in `.edda/`. It SHALL read whatever it can reach (the work, its history, trackers and other tools) as evidence, but SHALL NOT change code, specs, trackers, docs, skills or edda's installed files, and SHALL NOT open a pull request.

#### Scenario: A pass finds a stale claim and a bug
- **GIVEN** a record that describes behavior the code no longer has, and code with an apparent bug
- **WHEN** an agent runs a pass
- **THEN** it corrects the record's description, leaves the code unchanged, and can mention the bug only as an item for the user

### Requirement: Saves with edda save
A pass SHALL save its changes to the record with `npx edda-ai save`, with a message that says what the pass changed. When the save stops on a conflict, the agent SHALL resolve it by keeping what's true from both versions, then save again.

#### Scenario: A pass with changes
- **WHEN** a pass has changed the record
- **THEN** the agent runs `npx edda-ai save` with a message describing the changes, and they're committed on the `edda` branch

### Requirement: Sets up a missing record first
When `.edda/index.md` is missing, as in a fresh cloud session, the pass SHALL run `npx edda-ai init` before anything else, so it works on the project's actual record.

#### Scenario: A fresh clone
- **GIVEN** a fresh clone of a repository whose record is on `origin`'s `edda` branch, with no `.edda/`
- **WHEN** an agent runs a pass
- **THEN** it runs `npx edda-ai init` first, and tends the record it checked out

### Requirement: Works from what changed since the last pass
A pass SHALL find in the record when the last pass ran, focus on what changed since then, and record the date it ran. With no earlier pass recorded, its scope SHALL be the whole project.

#### Scenario: A weekly pass
- **GIVEN** a record noting that the last pass ran on 2026-12-08
- **WHEN** an agent runs a pass on 2026-12-15
- **THEN** it looks at what changed from 2026-12-08 on, and the record afterwards notes a pass on 2026-12-15

#### Scenario: The first pass
- **GIVEN** a record with no note of an earlier pass
- **WHEN** an agent runs a pass
- **THEN** it checks the whole record against the whole project

### Requirement: Changes only what it can justify
A pass SHALL survey the whole record before editing, and SHALL make only changes whose reason it can state: a claim that's false, something no longer useful to a reader, a reader who would be misled or slowed down, or a gap the evidence shows. It SHALL NOT reword for taste or reorganize what still fits. A pass that changes nothing SHALL be acceptable.

#### Scenario: An accurate record
- **GIVEN** a record that's accurate, complete and well shaped
- **WHEN** an agent runs a pass
- **THEN** the pass changes nothing but the date of the last pass

### Requirement: Removes what isn't useful
The record exists to be useful to an agent starting fresh. A pass SHALL remove what the evidence shows will never be useful again, such as what's been superseded, what the work itself now shows, or what no reader needs. That SHALL include a decision only when the project has left behind what it decided, never one that still stands. Where the evidence doesn't show it, the pass SHALL keep the content, and MAY ask the user about it.

#### Scenario: A superseded note
- **GIVEN** a record holding a workaround for a problem the work has since fixed
- **WHEN** an agent runs a pass
- **THEN** the workaround is no longer in the record

#### Scenario: A decision about an abandoned direction
- **GIVEN** a record holding a decision about how to build a feature, and evidence that the project dropped the feature and went another way
- **WHEN** an agent runs a pass
- **THEN** the decision is no longer in the record

#### Scenario: A decision that may still stand
- **GIVEN** a recorded decision that recent work doesn't mention, with nothing showing the project left it behind
- **WHEN** an agent runs a pass
- **THEN** the decision is still in the record

### Requirement: Never decides for the user
A pass SHALL NOT make or change a decision, convention or direction on its own judgment; removing one is governed by "Removes what isn't useful". Where the record contradicts itself or the evidence, and the evidence doesn't settle which is right, it SHALL leave a question for the user instead of choosing.

#### Scenario: A convention the work no longer follows
- **GIVEN** a recorded convention that recent work doesn't follow, with nothing showing the user changed it
- **WHEN** an agent runs a pass
- **THEN** the convention is unchanged, and the record holds a question for the user about it

### Requirement: Leaves items for the user
A pass SHALL leave in the record, for the user, what it couldn't settle, what the user should know, and calls it made that the user should check. Each item SHALL be dated and say which of those it is. The agent SHALL choose where in the record they go, and keep them in one place.

#### Scenario: A pass with a question
- **WHEN** a pass finds something only the user can settle
- **THEN** the record holds a dated item, marked as a question, in the one place the record keeps items for the user

### Requirement: Announces items in the index
While the record holds items for the user, `.edda/index.md` SHALL hold a line saying so, where they are, that agents raise them with the user, and that once the user answers or acknowledges one, the agent records the outcome where it belongs and removes the item. When none are left, the pass SHALL remove the line.

#### Scenario: Items are left
- **WHEN** a pass leaves items for the user
- **THEN** `.edda/index.md` has a line pointing to them and telling agents to raise them, record the outcome and remove each item once it's dealt with

#### Scenario: Every item is dealt with
- **GIVEN** a record with an index line about items for the user, and no items left
- **WHEN** an agent runs a pass
- **THEN** the index no longer has the line

### Requirement: Suggests a schedule once
At the end of a pass, the agent SHALL check with its harness's own tools whether a scheduled task already runs the skill. If none does, or it can't tell, and the record has no note that a schedule was suggested, it SHALL leave an item suggesting how to schedule the pass in that harness, and a note that it did. Otherwise it SHALL NOT suggest one.

#### Scenario: Already scheduled
- **GIVEN** a harness that lists a scheduled task running `edda-tend`
- **WHEN** a pass ends
- **THEN** it suggests no schedule

#### Scenario: A harness that can't list scheduled tasks
- **GIVEN** a harness with no way to list scheduled tasks, and a record noting that a schedule was suggested on an earlier pass
- **WHEN** a pass ends
- **THEN** it suggests no schedule
