# poker-room Specification

## Purpose

Gives plan-poker its own room type, so project admins can place Planning poker rooms in a workspace and members can open them.

## Requirements

### Requirement: The plugin offers the poker room type
While plan-poker is running, the host MUST list the room type `poker` for plugin `plan-poker` among the available room types, so a project admin can create a `PLUGIN` room of that type.

#### Scenario: Running plugin offers the type
- **WHEN** plan-poker is enabled and running and a signed-in user lists the available room types
- **THEN** the list contains `{ pluginId: "plan-poker", type: "poker" }`

#### Scenario: Stopped plugin offers nothing
- **WHEN** plan-poker is disabled or its worker has failed
- **THEN** the available room types contain no item with `pluginId` `plan-poker`

### Requirement: The poker room type has a translated name and an icon
The panel MUST name the `poker` room type "Planning poker" in English and "Planlama pokeri" in Turkish, and MUST show a spade icon for it. A locale without its own text MUST fall back to the English name.

#### Scenario: English name
- **WHEN** the panel locale is `en` and a poker room type or room is shown
- **THEN** its name is "Planning poker" with a spade icon

#### Scenario: Turkish name
- **WHEN** the panel locale is `tr` and a poker room type or room is shown
- **THEN** its name is "Planlama pokeri" with a spade icon

### Requirement: The plugin schema declares no models
The Prisma schema of plan-poker MUST declare no models, enums or relations, so the `PlanPokerEntry` model is removed. This change MUST NOT add a migration and MUST NOT add data SQL or a backfill. The plugin MUST keep its own database schema `p_plan_poker`, `"storage": true` and the migration run at start.

#### Scenario: Schema is empty
- **WHEN** the Prisma schema for this change is generated
- **THEN** it declares the `p_plan_poker` schema and no model, enum or relation

#### Scenario: No migration is added
- **WHEN** the change is complete
- **THEN** `prisma/migrations` holds only `migration_lock.toml` and no migration SQL file is added

#### Scenario: Storage stays enabled
- **WHEN** the plugin manifest is read
- **THEN** `storage` is `true`

### Requirement: A poker room opens empty
When a member opens a poker room that has no sessions, the body below the host header MUST show a spade icon and one line saying that there are no sessions yet: "No sessions yet" in English and "Henüz oturum yok" in Turkish, with an action to open a new session. Opening the room MUST NOT store anything on the server. An archived room MUST show the same body without the action.

#### Scenario: Member opens a new poker room
- **WHEN** a project member opens a poker room with no sessions with the panel locale `en`
- **THEN** the host header shows the room name and the body shows the spade icon, "No sessions yet" and an action to open a new session

#### Scenario: Turkish locale
- **WHEN** a project member opens a poker room with no sessions with the panel locale `tr`
- **THEN** the body shows "Henüz oturum yok"

#### Scenario: Archived poker room
- **WHEN** a project member opens an archived poker room with no sessions
- **THEN** the body shows the same empty state without the action to open a new session

#### Scenario: Switching between poker rooms
- **WHEN** the member switches from one poker room to another
- **THEN** the body shows the other room's sessions or its empty state, with no stale content from the previous room
