# Spec Delta

## ADDED Requirements

### Requirement: Card values stay on the server until reveal
While an item is in voting, the server MUST NOT send any member another voter's card, in a response or a live update. It MUST send each voter their own card and every member the list of voters who have voted. After reveal it MUST send the revealed cards to every member who can see the room.

#### Scenario: Loading a session during a vote
- **WHEN** Ece, who has not joined, loads a session in which Burak picked 8 and Cem picked 13
- **THEN** the response says Burak and Cem have voted and contains neither 8 nor 13

#### Scenario: Own card
- **WHEN** Burak loads the same session
- **THEN** the response contains his own card 8 and not Cem's 13

#### Scenario: After reveal
- **WHEN** the moderator has revealed the votes and Ece loads the session
- **THEN** the response contains 8 for Burak and 13 for Cem

### Requirement: A voter's card survives a reload
A voter's card on the item in voting MUST be stored on the server, so it is still marked after the voter reloads the page or opens the session on another screen.

#### Scenario: Reload during a vote
- **WHEN** a voter picks 5 and reloads the page while the item is still in voting
- **THEN** 5 is marked as the voter's card and the voter counts as voted

### Requirement: Revealed votes stay visible while the item is revealed
After reveal, the revealed cards MUST stay on the table while the item is revealed, even when a voter leaves the session or becomes an observer.

#### Scenario: Voter leaves after reveal
- **WHEN** votes 5, 5 and 8 are revealed and the voter who picked 8 leaves
- **THEN** the distribution still shows 5 with 2 votes and 8 with 1 vote
