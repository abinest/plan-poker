# Spec Delta

## ADDED Requirements

### Requirement: A session has its own link
The room URL MUST name the open session with the query `session=<session id>`, and a room URL without it MUST show the session list. Opening a session from the list, opening a new session and following the back link MUST each add a browser history entry. Other query keys MUST be ignored.

#### Scenario: Opening a session changes the link
- **WHEN** a member selects the session "Sprint 42" in the list
- **THEN** the room URL carries `session=` with that session's id and the body shows the session

#### Scenario: Reload keeps the session
- **WHEN** a member viewing a session reloads the page
- **THEN** the body shows the same session again, not the list

#### Scenario: Shared link
- **WHEN** Ayşe copies the URL of a session and Burak, a member who can see the room, opens it
- **THEN** Burak's body shows that session

#### Scenario: Browser back and forward
- **WHEN** a member opens a session from the list and presses the browser's back button
- **THEN** the body shows the list, and pressing forward shows the session again

#### Scenario: Back link
- **WHEN** the member follows the back link of a session
- **THEN** the room URL has no `session` query and the body shows the list

#### Scenario: New session
- **WHEN** a member opens a new session from the form
- **THEN** the room URL names the new session and the body shows it

#### Scenario: Archived room
- **WHEN** a member opens the link of a session in an archived poker room
- **THEN** the body shows that session read-only

### Requirement: A link to a missing session says it is not found
When the session a room URL names does not exist in that room, the body MUST say "Session not found" in English and "Oturum bulunamadı" in Turkish, with an action back to the session list, and MUST NOT offer a retry. A session of another room MUST be treated as missing and MUST NOT be shown.

#### Scenario: Wrong id
- **WHEN** a member opens a room URL whose `session` value names no session
- **THEN** the body says "Session not found" and offers to go back to the sessions

#### Scenario: Session of another room
- **WHEN** a member opens room A's URL with the id of a session in room B
- **THEN** the body says "Session not found" and shows nothing of the room B session

#### Scenario: Back to the list
- **WHEN** the member follows the action of the not-found state
- **THEN** the room URL has no `session` query and the body shows the room's session list

#### Scenario: Other failures still offer a retry
- **WHEN** loading the session a link names fails for another reason, such as a lost connection
- **THEN** the body says the sessions could not be loaded and offers a retry

## MODIFIED Requirements

### Requirement: The room body resets when the room changes
Switching to another poker room MUST show what that room's URL names: its session list, or the session its `session` query names. Nothing from the previous room MUST be shown.

#### Scenario: Switch rooms from a session
- **WHEN** a member viewing a session switches to another poker room through a URL without a `session` query
- **THEN** the body shows the other room's session list

#### Scenario: Switch rooms to a session link
- **WHEN** a member viewing a session in one poker room opens the link of a session in another poker room
- **THEN** the body shows the linked session, with nothing from the previous room
