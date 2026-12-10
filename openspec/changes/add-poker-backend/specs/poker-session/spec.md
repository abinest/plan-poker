# Spec Delta

## ADDED Requirements

### Requirement: Sessions are shared by the room's members
A poker room's sessions MUST be stored on the server. Every member who can see the room MUST see the same sessions, participants, items and results, and they MUST remain after a page reload.

#### Scenario: Reload
- **WHEN** a member opens a session, adds an item and reloads the page
- **THEN** the room lists the session and the session shows the item

#### Scenario: Another member
- **WHEN** Ayşe opens a session in a poker room
- **THEN** Burak, a member of the same project, sees that session when he opens the room

### Requirement: The room loads its sessions from the server
While the session list or a session is loading, the room body MUST show a loading state. If loading fails, it MUST say that the sessions could not be loaded and offer to try again.

#### Scenario: Loading
- **WHEN** a member opens a poker room and the sessions have not arrived yet
- **THEN** the body shows a loading state and no empty state

#### Scenario: Failure
- **WHEN** loading the sessions fails
- **THEN** the body says the sessions could not be loaded and offers a retry that loads them again

### Requirement: The current member is the signed-in user
The member acting in a poker room MUST be the user signed in to the panel. The member who opens a session MUST be its moderator, and the current member MUST be marked at the table.

#### Scenario: Opening a session
- **WHEN** Ayşe, signed in to the panel, opens a session
- **THEN** Ayşe is its moderator and her place at the table is marked as hers on her screen only

### Requirement: Members are shown with their names
Each participant MUST be shown with their name, or with their email when they have no name. The current member MUST be shown as "You" in English and "Sen" in Turkish.

#### Scenario: Participant with a name
- **WHEN** Burak, whose name is "Burak Yılmaz", joins a session
- **THEN** other members see "Burak Yılmaz" at his place

#### Scenario: Participant without a name
- **WHEN** a participant has no name and the email "cem@example.com"
- **THEN** other members see "cem@example.com" at that place

### Requirement: Members are shown with their profile photo
A participant's avatar, at the table and on the session list, MUST show their profile photo when they have one, and their initials when they have none or the photo cannot be loaded. The avatar MUST keep the color of the participant's role.

#### Scenario: Participant with a photo
- **WHEN** Burak, who has a profile photo, joins a session
- **THEN** other members see his photo on his avatar, in the voter color

#### Scenario: Participant without a photo
- **WHEN** a participant without a profile photo joins a session
- **THEN** other members see that participant's initials on the avatar

### Requirement: The server checks every session action
The server MUST apply the same session rules as the session screens, as the user who sent the request, against the stored session. It MUST reject an action the rules do not allow, change nothing, and tell the member's screen why.

#### Scenario: Voter tries to reveal
- **WHEN** a voter sends a reveal request for a session they do not moderate
- **THEN** the server rejects it as not allowed and the session does not change

#### Scenario: Join an ended session
- **WHEN** a member sends a join just after the moderator ended the session
- **THEN** the server rejects it, the member sees a message, and the screen shows the completed session

### Requirement: A rejected action shows the current state
When the server rejects an action, the member MUST see a short error message and the screen MUST reload the session, so it shows what the server stored.

#### Scenario: Stale screen
- **WHEN** the moderator saves an estimate for an item that another screen of theirs already skipped
- **THEN** an error message is shown and the item is shown as skipped

### Requirement: Session actions stay within their poker room
A session action or read MUST name the poker room it targets, and the server MUST accept it only when the user can see that room, the room is a plan-poker `poker` room, and the session belongs to that room. Otherwise it MUST answer as if the session does not exist.

#### Scenario: Session of another room
- **WHEN** a member sends an action for a session of room A while naming room B, which the member can see
- **THEN** the server answers that the session was not found and nothing changes

#### Scenario: Room of another plugin
- **WHEN** a request to plan-poker names a plugin room that belongs to another plugin
- **THEN** the server rejects it and stores nothing

### Requirement: An archived room rejects changes on the server
The server MUST reject every session action in an archived poker room and MUST still serve its sessions for reading.

#### Scenario: Action in an archived room
- **WHEN** a request to add an item reaches the server for a session in an archived poker room
- **THEN** it is rejected and nothing changes

### Requirement: Controls wait for the server
While an action is being sent, the control that sent it MUST show that it is working and MUST NOT send the action again. The screen MUST show the result once the server answers.

#### Scenario: Double click
- **WHEN** the moderator clicks Reveal twice quickly
- **THEN** one reveal request is sent and the button shows it is working until the answer arrives

## MODIFIED Requirements

### Requirement: A participant can leave a session
A voter or observer who is not the moderator MUST be able to leave an open session. Leaving MUST remove the member from the participants. Leaving while the item is in voting MUST remove the member's vote on it. After reveal the member's vote MUST stay in the revealed votes. The moderator MUST NOT be able to leave.

#### Scenario: Voter leaves during a vote
- **WHEN** a voter who has picked a card leaves the session
- **THEN** the member is no longer listed and the vote is no longer counted

#### Scenario: Voter leaves after reveal
- **WHEN** a voter whose card was revealed leaves the session
- **THEN** the member is no longer listed and their card stays in the revealed distribution

#### Scenario: Moderator
- **WHEN** the moderator views the session
- **THEN** there is no Leave action for the moderator

### Requirement: A participant switches between voter and observer
A participant, the moderator included, MUST be able to switch between voter and observer at any time while the session is open. An observer MUST NOT pick cards and MUST NOT be counted among the voters. Becoming an observer while the item is in voting MUST remove the participant's vote on it. After reveal the vote MUST stay in the revealed votes.

#### Scenario: Voter becomes an observer
- **WHEN** a voter who has picked a card switches to observer during a vote
- **THEN** the participant is shown as an observer, the vote is removed, and the cards are replaced by a line saying they are observing and a way to become a voter

#### Scenario: Voter becomes an observer after reveal
- **WHEN** a voter whose card was revealed switches to observer
- **THEN** the participant is shown as an observer and their card stays in the revealed distribution

#### Scenario: Observer becomes a voter
- **WHEN** an observer switches to voter during a vote
- **THEN** the participant is shown as a voter and can pick a card

#### Scenario: Moderator observes
- **WHEN** the moderator switches to observer
- **THEN** the moderator keeps every moderator control

## REMOVED Requirements

### Requirement: Session state is demo state kept in the panel
**Reason**: Sessions are stored on the server and shared by the room's members.
**Migration**: See "Sessions are shared by the room's members" and the `poker-storage` and `poker-live-updates` capabilities. Demo sessions created in a tab are not migrated; they were never stored.

### Requirement: The empty room offers demo sessions
**Reason**: Members now create real sessions; the fake members and demo sessions are removed.
**Migration**: None. The empty state keeps its action to open a new session.
