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

### Requirement: The plugin describes itself on the plugins page
The plugin manifest MUST give the plugin a name, a one-sentence description of at most 200 characters and the category `project-management`, and MUST require a host and SDK of 0.2.0 or later. The repository MUST hold a PNG icon and 1 to 8 screenshots that pass the packing check, so the registry can show them on the host's plugins page.

#### Scenario: Plugins page
- **WHEN** an admin opens the plugins page of a host where plan-poker is installed
- **THEN** plan-poker is shown with its name and description, under the Project management category

#### Scenario: Older host
- **WHEN** a host older than 0.2.0 checks a plan-poker release with these fields
- **THEN** it treats the release as incompatible and does not install it

#### Scenario: Packing
- **WHEN** the plugin is packed for release
- **THEN** packing succeeds, and it fails when the icon or the screenshots are missing or invalid
