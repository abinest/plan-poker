# poker-voting Specification

## Purpose

Lets a session estimate one item at a time: the moderator picks the item, voters pick cards in secret, everyone sees the revealed distribution, and the moderator records the final estimate.

## Requirements

### Requirement: The moderator picks the item to vote
In an open session the moderator MUST be able to start voting on any item that is pending, estimated or skipped, in any order. That item MUST become the active item and be in voting. A session MUST have at most one active item.

#### Scenario: Pick out of order
- **WHEN** the moderator picks the third pending item while no item is active
- **THEN** the third item is the active item and in voting

#### Scenario: Voter cannot pick
- **WHEN** a voter selects an item in the list
- **THEN** no vote starts

### Requirement: The session waits when no item is active
When an open session has no active item, the voting area MUST say that the moderator picks the next item. The moderator MUST instead be asked to pick an item, or to add one when the session has none.

#### Scenario: Voter waits
- **WHEN** a voter opens a session with no active item
- **THEN** the voting area says the moderator will pick an item

#### Scenario: Moderator with no items
- **WHEN** the moderator opens a session with no items
- **THEN** the voting area asks the moderator to add an item

### Requirement: Picking another item interrupts the current vote
When the moderator picks another item while the active item is in voting or revealed, the interrupted item MUST return to the state it had before that vote, its votes MUST be discarded, and the picked item MUST become the active item in voting.

#### Scenario: Interrupt a first vote
- **WHEN** the moderator picks another item while a pending item is in voting
- **THEN** the interrupted item is pending again and the picked item is in voting

#### Scenario: Interrupt a re-vote
- **WHEN** the moderator picks another item while an item estimated 5 is being voted again
- **THEN** the interrupted item is estimated 5 again

### Requirement: A voter picks one card
While the active item is in voting, each voter MUST be able to pick one card of the session's deck, change it, or take it back. The picked card MUST be marked for that voter. Observers and members who have not joined MUST NOT see the cards.

#### Scenario: Change a card
- **WHEN** a voter picks 5 and then 8
- **THEN** only 8 is marked and the voter counts as voted

#### Scenario: Take a card back
- **WHEN** a voter selects the picked card again
- **THEN** no card is marked and the voter no longer counts as voted

### Requirement: Votes stay hidden until reveal
While the active item is in voting, the screen MUST NOT show any card value other than the member's own. It MUST show which voters have voted.

#### Scenario: Another voter's vote
- **WHEN** another voter has picked 13
- **THEN** the member sees that voter marked as voted and does not see 13

### Requirement: The moderator reveals the votes
The moderator MUST be able to reveal the votes of the active item once at least one voter has voted, whether or not every voter has. After reveal the item MUST be revealed and the cards MUST no longer be pickable.

#### Scenario: Reveal before everyone votes
- **WHEN** two of three voters have voted and the moderator reveals
- **THEN** the item is revealed with two votes and the third voter can no longer vote on it

#### Scenario: No votes
- **WHEN** no voter has voted
- **THEN** the moderator cannot reveal

### Requirement: Everyone sees the vote distribution
After reveal, every member viewing the session, observers and members who have not joined included, MUST see on the table each card that got at least one vote, in deck order, with its vote count on the card. The most voted cards MUST stand out in the primary color and the others MUST be faded. Who picked which card is shown by the cards at the members' places.

#### Scenario: Distribution
- **WHEN** votes 5, 5, 8 and "?" are revealed in a Fibonacci session
- **THEN** the table shows 5 with 2 votes highlighted, then 8 and "?" faded with 1 vote each

#### Scenario: Observer
- **WHEN** an observer views a revealed item
- **THEN** the observer sees the same distribution

### Requirement: The reveal summary shows the most voted card and the average
The reveal summary MUST show the most voted card, ignoring "?" and coffee; on a tie it MUST show every tied card. For a numeric deck, one whose regular cards are all numbers, it MUST also show the average of the numeric votes to one decimal. "?" and coffee votes MUST NOT count toward either.

#### Scenario: Numeric deck
- **WHEN** votes 3, 5, 5 and coffee are revealed in a Fibonacci session
- **THEN** the summary shows most voted 5 and average 4.3

#### Scenario: Non-numeric deck
- **WHEN** votes M, M and L are revealed in a T-shirt session
- **THEN** the summary shows most voted M and no average

#### Scenario: Tie
- **WHEN** votes 3, 3, 5 and 5 are revealed
- **THEN** the summary shows 3 and 5 as most voted

#### Scenario: Only special cards
- **WHEN** every revealed vote is "?" or coffee
- **THEN** the summary shows no most voted card and no average

### Requirement: The moderator sets the final estimate
After reveal, the moderator MUST be able to record the final estimate by selecting any voted regular card on the table, which saves it at once; "?", coffee and cards nobody picked cannot be recorded. Saving MUST make the item estimated with that value and leave the session with no active item. When no regular card got a vote, the table MUST say that the item can only be voted again or skipped. The controls to vote again and to skip MUST be on the table, not in a separate panel.

#### Scenario: Save the most voted card
- **WHEN** 5 is most voted and the moderator selects it on the table
- **THEN** the item is estimated 5 and no item is active

#### Scenario: Tie
- **WHEN** 3 and 5 tie
- **THEN** both cards are highlighted and the moderator saves the one they select

#### Scenario: A card with fewer votes
- **WHEN** 5 has two votes, 8 has one and the moderator selects 8
- **THEN** the item is estimated 8

#### Scenario: Only special cards
- **WHEN** every revealed vote is "?" or coffee
- **THEN** there is no card to save and the moderator can vote again or skip

#### Scenario: Voter view
- **WHEN** a voter views a revealed item
- **THEN** the voter sees the cards but cannot select them, and sees no vote again or skip control

### Requirement: The moderator can vote again
After reveal, the moderator MUST be able to vote the active item again. Its votes MUST be discarded and it MUST return to voting.

#### Scenario: Vote again
- **WHEN** the moderator votes a revealed item again
- **THEN** the item is in voting, no card is marked for any voter and no voter counts as voted

### Requirement: The moderator can skip an item
While the active item is in voting or revealed, the moderator MUST be able to skip it. The item MUST become skipped, its votes MUST be discarded, and no item MUST be active.

#### Scenario: Skip
- **WHEN** the moderator skips the active item
- **THEN** the item is skipped and the voting area waits for the next item

### Requirement: An estimated or skipped item can be voted again
When the moderator picks an estimated item for voting, its previous estimate MUST be shown as the previous estimate while it is voted, and MUST be replaced only when a new estimate is saved. Skipping it MUST make it skipped.

#### Scenario: Re-vote an estimated item
- **WHEN** the moderator picks an item estimated 5 and then saves 8
- **THEN** the item showed previous estimate 5 during the vote and is now estimated 8

#### Scenario: Re-vote a skipped item
- **WHEN** the moderator picks a skipped item
- **THEN** it is the active item in voting with no previous estimate shown

### Requirement: A completed session shows results only
In a completed session the voting area MUST show the result: the number of estimated items out of all items and, for a numeric deck, the total of the estimates. It MUST offer no voting.

#### Scenario: Completed numeric session
- **WHEN** a member opens a completed Fibonacci session with items estimated 3 and 5 and one skipped item
- **THEN** the voting area shows 2 of 3 estimated and a total of 8, with no cards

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
