# Spec Delta

## MODIFIED Requirements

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
