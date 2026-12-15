# poker-session Specification

## Purpose

Lets members of a poker room run voting sessions: open a session with a deck, join it as a voter or observer, and let the moderator manage the items to estimate until the session ends.

## Requirements

### Requirement: The room lists its sessions
The poker room body MUST list the room's sessions in two groups, Active and Completed, newest first. An active row MUST show the title, the participants and how many items are estimated out of all items. A completed row MUST show the title, the deck name, the item count, the total of the estimates for a numeric deck, and the date it ended. Selecting a row MUST open that session.

#### Scenario: Active and completed sessions
- **WHEN** a member opens a poker room that has one open and one completed session
- **THEN** the open session is listed under Active with its estimated and total item counts, and the completed one under Completed with its item count and end date

#### Scenario: Total for a numeric deck
- **WHEN** a completed Fibonacci session has items estimated 3, 5 and 8 and one skipped item
- **THEN** its row shows 4 items and a total of 16

#### Scenario: No total for a non-numeric deck
- **WHEN** a completed T-shirt session is listed
- **THEN** its row shows the item count and no total

#### Scenario: Opening a session
- **WHEN** the member selects a session row
- **THEN** the body shows that session's screen

### Requirement: An active session shows what is happening
An active session in the list MUST show its moderator and what is happening in it: the item being voted, with how many voters have voted, or the revealed item, or that it is waiting for the next item, that all items are done, or that it has no items. It MUST NOT show any vote value.

#### Scenario: Vote in progress
- **WHEN** a session has an item in voting and 3 of 4 voters have voted
- **THEN** its entry shows the item title, that it is being voted and 3 of 4 voted

#### Scenario: Waiting
- **WHEN** a session has pending items and no active item
- **THEN** its entry shows that it is waiting for the next item

### Requirement: A member opens a session with a title and a deck
A member MUST be able to open a new session from the list by giving a title of 1 to 80 characters and choosing a deck. The member who opens it MUST become its moderator and a voter, and the body MUST show the new session, open and with no items.

#### Scenario: New session
- **WHEN** a member enters the title "Sprint 42", keeps the Fibonacci deck and confirms
- **THEN** the body shows the open session "Sprint 42" with no items, the member as moderator and voter, and the session is listed under Active

#### Scenario: Empty title
- **WHEN** the title is empty or only spaces
- **THEN** the session cannot be opened and the title field says it is required

#### Scenario: Cancel
- **WHEN** the member cancels the form
- **THEN** no session is added and the list is shown

### Requirement: The deck is chosen from presets or made custom
The new session form MUST offer the decks Fibonacci (0, 1, 2, 3, 5, 8, 13, 21), T-shirt (XS, S, M, L, XL) and Custom, with Fibonacci selected. It MUST offer a "?" card and a coffee card as two options, both on by default, that apply to every deck.

#### Scenario: T-shirt with no coffee card
- **WHEN** the member chooses T-shirt and turns off the coffee card
- **THEN** the session's deck is XS, S, M, L, XL and "?"

#### Scenario: Defaults
- **WHEN** the form opens
- **THEN** Fibonacci is selected and both the "?" and coffee cards are on

### Requirement: A custom deck is validated
A custom deck MUST hold 2 to 20 card values, entered one by one. Each value MUST be 1 to 4 characters after trimming spaces, MUST be unique in the deck, and MUST NOT be "?". The session MUST NOT open while the custom deck breaks one of these rules, and the form MUST say which rule.

#### Scenario: Valid custom deck
- **WHEN** the member enters the custom cards 1, 2, 4, 8 and 16
- **THEN** the session can be opened with those cards in the entered order

#### Scenario: Too few cards
- **WHEN** the custom deck holds a single card
- **THEN** the session cannot be opened and the form says at least 2 cards are needed

#### Scenario: Duplicate or too long value
- **WHEN** the member enters a value that is already in the deck or longer than 4 characters
- **THEN** the value is not added and the form says why

### Requirement: The deck is fixed once the session opens
The deck of a session MUST NOT change after the session opens.

#### Scenario: No deck control in the session
- **WHEN** the moderator views an open session
- **THEN** there is no control to change the deck

### Requirement: The session screen is one column
The session screen MUST show a header with a back link to the list and the session title, and below it one column: the active item with its table and voting first, then the items. Following the back link MUST show the list again. Starting a vote from the item list MUST bring the table into view.

#### Scenario: Layout
- **WHEN** a member opens a session
- **THEN** the table and voting are above the items

#### Scenario: Back to the list
- **WHEN** the member follows the back link
- **THEN** the session list is shown

#### Scenario: Start a vote far down the list
- **WHEN** the moderator starts a vote while the table is scrolled out of view
- **THEN** the table is brought into view and has focus

### Requirement: A session is open until the moderator ends it
A session MUST be open from creation until the moderator ends it. Ending MUST ask for confirmation. An ended session MUST be completed: listed under Completed, read-only for everyone, with no join, role, item or voting controls. An item being voted when the session ends MUST return to the state it had before that vote.

#### Scenario: Moderator ends the session
- **WHEN** the moderator ends an open session and confirms
- **THEN** the session is completed, its screen shows no controls, and it is listed under Completed

#### Scenario: Ending during a vote
- **WHEN** the moderator ends the session while a pending item is being voted
- **THEN** that item is pending again in the completed session

### Requirement: A member joins a session as a voter
A member who is not in an open session MUST see the session read-only and a Join action. Joining MUST make the member a voter. Joining MUST be possible at any time while the session is open, also while an item is being voted.

#### Scenario: Join during a vote
- **WHEN** a member who is not in the session joins while an item is being voted
- **THEN** the member is listed as a voter and can pick a card for that item

#### Scenario: Not joined
- **WHEN** a member who is not in the session opens it
- **THEN** the member sees the items, the participants and any revealed distribution, but no cards to pick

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

### Requirement: The moderator sets another participant's role
The moderator MUST be able to make any voter an observer and any observer a voter. A participant the moderator made an observer MUST be able to switch back to voter on their own.

#### Scenario: Moderator makes a voter an observer
- **WHEN** the moderator makes a voter who has not voted an observer
- **THEN** that participant is shown as an observer and no longer counted as a voter

#### Scenario: Switching back
- **WHEN** a participant the moderator made an observer switches to voter
- **THEN** the participant is a voter again

### Requirement: The participants sit at a table
The session screen MUST show the participants in one row behind a table, each with an avatar and a name, and MUST NOT show a separate participant list or a separate place for observers. The moderator MUST be first, even as an observer, then the voters, then the other observers.

#### Scenario: Observers at the table
- **WHEN** a voter becomes an observer
- **THEN** the participant stays at the table, after the voters, marked as an observer in the warning color

#### Scenario: Moderator observes
- **WHEN** the moderator becomes an observer
- **THEN** the moderator stays first, with both marks and no card

### Requirement: Each place marks who the member is
The moderator MUST be marked with an icon with a text name for screen readers. Every other observer MUST be marked with an eye icon in the warning color, with a text name for screen readers, in place of a card. Avatars MUST be colored by role: the moderator's in the info color, voters' in the primary color, observers' in the warning color. The current member MUST be marked. The moderator MUST be able to change another participant's role from that participant's place.

#### Scenario: Marks
- **WHEN** a member views a session with the moderator and an observer
- **THEN** the moderator has the moderator icon and a blue avatar, and the observer the eye icon in the warning color

### Requirement: The table shows the vote
During a vote each voter's place MUST show an empty slot until they vote and a face-down card once they have, without the value, and the table MUST show how many voters have voted. After reveal each voter who voted MUST show their card, and the table MUST show the most voted cards and, for a numeric deck, the average.

#### Scenario: Vote progress
- **WHEN** three of four voters have picked a card
- **THEN** three places show a face-down card, one shows an empty slot, the table shows 3 of 4 voted, and the observers are not counted

#### Scenario: Cards after reveal
- **WHEN** the votes are revealed
- **THEN** each voter who voted shows their card at their place, and a voter who did not is marked as having no vote

#### Scenario: Everyone agrees
- **WHEN** at least two votes are revealed and all are the same card, other than "?" or coffee
- **THEN** the table says that everyone picked that card

### Requirement: Only the moderator manages items
The moderator MUST be able to add, edit and delete items while the session is open. An item MUST have a title of 1 to 120 characters and an optional description of up to 1000 characters. The item being voted MUST NOT be deleted. Other members MUST NOT see item controls.

#### Scenario: Add an item
- **WHEN** the moderator adds an item titled "Password reset" with a description
- **THEN** the item is at the end of the list and pending

#### Scenario: Delete the item being voted
- **WHEN** an item is being voted
- **THEN** it cannot be deleted

#### Scenario: Voter
- **WHEN** a voter views the item list
- **THEN** there are no add, edit or delete controls

### Requirement: The item list shows each item's state
The item list MUST show each item's title and state: pending, being voted, revealed, estimated with its value, or skipped. It MUST mark the active item and show how many items are estimated out of all items. The description MUST be shown only for the active item, under its title, shortened when long with a way to read it all.

#### Scenario: Mixed states
- **WHEN** a session has one estimated item (5), one being voted, one skipped and one pending
- **THEN** the list shows 5, a being-voted mark on the active item, skipped and pending, and 1 of 4 estimated

### Requirement: Only the moderator sees moderator controls
Picking the item to vote, revealing, voting again, setting the final estimate, skipping, managing items, changing another participant's role and ending the session MUST be available only to the moderator.

#### Scenario: Voter view
- **WHEN** a voter views an open session during a vote
- **THEN** the voter sees the cards and the participants but no reveal, skip, item or end controls

### Requirement: An archived room is read-only
In an archived poker room the list and the sessions MUST be shown, and there MUST be no control to open a session, join, leave, change roles, manage items, vote or end a session.

#### Scenario: Archived room
- **WHEN** a member opens a session in an archived poker room
- **THEN** the session is shown with no controls

### Requirement: The room body resets when the room changes
Switching to another poker room MUST show what that room's URL names: its session list, or the session its `session` query names. Nothing from the previous room MUST be shown.

#### Scenario: Switch rooms from a session
- **WHEN** a member viewing a session switches to another poker room through a URL without a `session` query
- **THEN** the body shows the other room's session list

#### Scenario: Switch rooms to a session link
- **WHEN** a member viewing a session in one poker room opens the link of a session in another poker room
- **THEN** the body shows the linked session, with nothing from the previous room

### Requirement: Session texts are translated
Every text of the session screens MUST be available in English and Turkish, and a locale without its own text MUST fall back to English.

#### Scenario: Turkish locale
- **WHEN** the panel locale is `tr`
- **THEN** the session list, form and session screen show Turkish text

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
