# poker-storage Specification

## Purpose

Defines what plan-poker stores for poker sessions in its own database schema: the Prisma enums, models, relations and migration, the session revision, and which votes are kept.

## Requirements

### Requirement: The schema declares the session enums
The Prisma schema MUST declare these enums in the `p_plan_poker` schema: `DeckPreset` with `FIBONACCI`, `TSHIRT`, `CUSTOM`; `SessionStatus` with `OPEN`, `COMPLETED`; `ParticipantRole` with `VOTER`, `OBSERVER`; `ItemStatus` with `PENDING`, `VOTING`, `REVEALED`, `ESTIMATED`, `SKIPPED`.

#### Scenario: Enums exist
- **WHEN** the Prisma schema is generated
- **THEN** it declares the four enums with exactly these values, each in schema `p_plan_poker`

### Requirement: Sessions are stored in the sessions table
The `Session` model, mapped to table `sessions` in `p_plan_poker`, MUST have: `id` String primary key defaulting to `cuid()`; `roomId` String; `title` String; `moderatorId` String; `status` SessionStatus defaulting to `OPEN`; `deckPreset` DeckPreset; `deckCards` String list; `deckQuestion` Boolean; `deckCoffee` Boolean; `revision` Int defaulting to 0; `createdAt` DateTime defaulting to now; `endedAt` DateTime, nullable. All other fields MUST be required.

#### Scenario: New session row
- **WHEN** a member opens the session "Sprint 42" with the Fibonacci deck, "?" on and coffee off
- **THEN** a `sessions` row holds that title, `FIBONACCI`, the cards 0, 1, 2, 3, 5, 8, 13, 21 in order, `deckQuestion` true, `deckCoffee` false, `status` `OPEN`, `revision` 0 and a null `endedAt`

### Requirement: Sessions are indexed by room
The `sessions` table MUST have an index on (`roomId`, `createdAt`). `roomId` MUST NOT be a foreign key, because rooms belong to the host.

#### Scenario: Index exists
- **WHEN** the migration has run
- **THEN** `sessions` has an index on `roomId` then `createdAt`, and no foreign key on `roomId`

### Requirement: Participants are stored per session and user
The `Participant` model, mapped to table `participants` in `p_plan_poker`, MUST have: `sessionId` String; `userId` String; `role` ParticipantRole defaulting to `VOTER`; `joinedAt` DateTime defaulting to now. Its primary key MUST be (`sessionId`, `userId`). `sessionId` MUST reference `Session.id` with delete cascade.

#### Scenario: Joining twice
- **WHEN** a second participant row with the same session and user is inserted
- **THEN** the database rejects it

#### Scenario: Session removed
- **WHEN** a `sessions` row is deleted
- **THEN** its `participants` rows are deleted with it

### Requirement: Items are stored in order per session
The `Item` model, mapped to table `items` in `p_plan_poker`, MUST have: `id` String primary key defaulting to `cuid()`; `sessionId` String; `position` Int; `title` String; `description` String, nullable; `status` ItemStatus defaulting to `PENDING`; `estimate` String, nullable; `beforeStatus` ItemStatus, nullable; `beforeEstimate` String, nullable; `createdAt` DateTime defaulting to now.

#### Scenario: Item under vote
- **WHEN** the moderator starts voting an item estimated 5
- **THEN** its row has `status` `VOTING`, a null `estimate`, `beforeStatus` `ESTIMATED` and `beforeEstimate` "5"

### Requirement: Item order is unique per session
`Item` MUST have a unique constraint on (`sessionId`, `position`). `sessionId` MUST reference `Session.id` with delete cascade. A new item MUST get a position greater than every position in its session.

#### Scenario: Add after a delete
- **WHEN** a session has items at positions 1, 2 and 3, the item at 2 is deleted and a new item is added
- **THEN** the new item has position 4 and is last in the list

### Requirement: Votes are stored per item and user
The `Vote` model, mapped to table `votes` in `p_plan_poker`, MUST have: `itemId` String; `userId` String; `card` String; `createdAt` DateTime defaulting to now. Its primary key MUST be (`itemId`, `userId`). `itemId` MUST reference `Item.id` with delete cascade.

#### Scenario: Changing a card
- **WHEN** a voter picks 5 and then 8 on the same item
- **THEN** one `votes` row exists for that item and voter, with card "8"

#### Scenario: Item removed
- **WHEN** an `items` row is deleted
- **THEN** its `votes` rows are deleted with it

### Requirement: One migration adds the schema
A single new migration under `prisma/migrations` MUST create the four enums, the four tables, their primary keys, foreign keys, unique constraint and index. It MUST NOT add data. No backfill is needed because nothing was stored before. `storage` MUST stay `true` in `plugin.json`, and the plugin MUST keep running its migrations at start.

#### Scenario: Fresh install
- **WHEN** the plugin starts against an empty `p_plan_poker` schema
- **THEN** the migration creates the enums and tables and the plugin serves requests

#### Scenario: No data change
- **WHEN** the migration SQL is read
- **THEN** it holds no `INSERT`, `UPDATE` or `DELETE` statement

### Requirement: Every stored change raises the session revision by one
Each accepted session action MUST increase that session's `revision` by exactly one, in the same transaction as its other writes. A rejected action MUST leave the revision and all rows unchanged. Creating a session MUST store revision 0.

#### Scenario: Accepted action
- **WHEN** a voter casts a vote on a session at revision 41
- **THEN** the session is at revision 42 and the vote row exists

#### Scenario: Rejected action
- **WHEN** a voter tries to reveal a session at revision 41
- **THEN** the session stays at revision 41 and no row changes

### Requirement: Actions on one session are applied one at a time
Concurrent actions on the same session MUST be applied one after the other, each against the state the previous one stored, so that no accepted change is lost. Each MUST get its own revision.

#### Scenario: Votes at the same moment
- **WHEN** two voters cast a vote on the same item at the same moment
- **THEN** both votes are stored and the revision rises by two

### Requirement: Revealed votes stay stored with their item
After an item's votes are revealed, they MUST stay stored with the item when the moderator saves an estimate, skips the item, starts voting another item, or ends the session, and when a voter leaves or becomes an observer.

#### Scenario: Estimate saved
- **WHEN** votes 8 and 13 are revealed and the moderator saves 8
- **THEN** the item is estimated 8 and its two vote rows remain

#### Scenario: Session ended after reveal
- **WHEN** the moderator ends the session while an item is revealed
- **THEN** that item's revealed votes remain

### Requirement: Votes that were never revealed are deleted
When an item leaves voting without a reveal, because it is skipped, another item is picked or the session ends, its votes MUST be deleted. A vote taken back, or removed because its voter left or became an observer during voting, MUST be deleted.

#### Scenario: Skipped during voting
- **WHEN** the moderator skips an item while it is in voting with two votes
- **THEN** the item has no vote rows

#### Scenario: Interrupted by another item
- **WHEN** the moderator picks another item while the active one is in voting
- **THEN** the interrupted item has no vote rows

### Requirement: Voting an item again replaces its stored votes
Starting a vote on an item MUST delete the votes stored for it. Voting a revealed item again MUST delete its votes. If that new vote is then interrupted, the item MUST return to its earlier state without its earlier votes.

#### Scenario: Re-vote an estimated item
- **WHEN** the moderator starts voting an item estimated 5 that has three stored votes
- **THEN** the item has no vote rows while it is in voting

#### Scenario: Interrupted re-vote
- **WHEN** that vote is interrupted by picking another item
- **THEN** the item is estimated 5 again and has no vote rows
