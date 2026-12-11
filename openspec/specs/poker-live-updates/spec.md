# poker-live-updates Specification

## Purpose

Keeps every member who is watching a poker room or one of its sessions in step with the others: changes appear without a reload, in order, recover after a missed update or a reconnect, and never reveal a hidden vote.

## Requirements

### Requirement: The session list updates live
A member viewing a poker room's session list MUST see, without reloading, a session another member opens or ends and the changes to each active session's summary: participants, the item being voted, how many voters have voted, and estimated item counts.

#### Scenario: Another member opens a session
- **WHEN** Ayşe views the list of a poker room and Burak opens the session "Sprint 42" in that room
- **THEN** "Sprint 42" appears under Active on Ayşe's screen without a reload

#### Scenario: Vote progress on the list
- **WHEN** Ayşe views the list and a voter in an active session casts a vote
- **THEN** that session's entry shows the new number of voters who have voted

#### Scenario: Session ended
- **WHEN** the moderator ends a session while Ayşe views the list
- **THEN** the session moves from Active to Completed on Ayşe's screen

### Requirement: The session screen updates live
A member viewing a session MUST see every change another member makes to it without reloading: joins, leaves, role changes, items added, edited or deleted, votes started, cast or taken back, the reveal, the estimate, skips and the end of the session.

#### Scenario: A member joins
- **WHEN** Kutay joins a session that Ayşe and Burak are viewing
- **THEN** Kutay appears at the table on Ayşe's and Burak's screens

#### Scenario: The moderator starts a vote
- **WHEN** the moderator starts voting an item
- **THEN** every member viewing the session sees that item in voting, and voters see the cards

#### Scenario: The moderator reveals
- **WHEN** the moderator reveals the votes
- **THEN** every member viewing the session sees the cards and the distribution

### Requirement: Live updates carry no hidden vote
While an item is in voting, a live update MUST NOT contain the card of any voter. It MUST only say which voters have voted. Card values MUST be sent only in the update that reveals them and after it.

#### Scenario: A vote is cast
- **WHEN** Burak picks 8 while the item is in voting
- **THEN** the live update every viewer receives says that Burak has voted and does not contain 8

#### Scenario: Reveal
- **WHEN** the moderator reveals votes 8 and 13
- **THEN** the live update contains the votes 8 and 13 with their voters

### Requirement: Live updates reach only members who can see the room
Only signed-in members who can see the poker room MUST receive its live updates. A session's updates MUST be sent only for the room the session belongs to.

#### Scenario: Member of another project
- **WHEN** a user who cannot see the poker room tries to listen to its updates
- **THEN** the user receives none

#### Scenario: Member removed from the project
- **WHEN** a member is removed from the project while viewing a session
- **THEN** the member receives no further updates of that room

### Requirement: Updates are applied in order
Each session update MUST carry the session revision it produces. A member's screen MUST apply an update only when its revision is the next one after the shown state, MUST ignore an update whose revision is not newer, and MUST reload the session from the server when an update skips a revision.

#### Scenario: Next revision
- **WHEN** the screen shows revision 41 and an update with revision 42 arrives
- **THEN** the screen applies it and shows revision 42

#### Scenario: Old update
- **WHEN** the screen shows revision 42 and an update with revision 42 or lower arrives
- **THEN** the screen does not change

#### Scenario: Missed update
- **WHEN** the screen shows revision 41 and an update with revision 43 arrives
- **THEN** the screen reloads the session and shows revision 43 or newer

### Requirement: A member catches up after a reconnect
When a member's live connection to the room or session comes back after a break, the screen MUST reload what it shows from the server, so changes made during the break appear.

#### Scenario: Connection drops during a reveal
- **WHEN** Ece's connection drops, the moderator reveals the votes, and Ece's connection comes back
- **THEN** Ece's screen shows the revealed item and its distribution

### Requirement: A member's own action appears in their other screens
When a member acts on a session, every other screen of the same member viewing that session MUST show the result, including the member's own card while voting.

#### Scenario: Two tabs
- **WHEN** Cem has the session open in two tabs and picks 13 in one of them
- **THEN** the other tab marks 13 as Cem's card

### Requirement: Large changes still reach every member
When a change is too large to send in one live update, members viewing the session MUST still see it: the server MUST send an update with only the new revision, and screens MUST reload the session.

#### Scenario: Large change
- **WHEN** a change does not fit in one live update
- **THEN** every member viewing the session reloads it and shows the change
