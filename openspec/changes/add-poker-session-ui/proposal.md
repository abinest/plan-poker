# Proposal

## Why

A poker room only shows "No round yet", so there is nothing to try or review. Before building the server model and realtime events, the team wants the room UI designed and built against the shape of state the backend will later return, so the interaction can be reviewed in the panel and the backend can be built to fit a UI that already works.

## What Changes

- The poker room body becomes a list of voting sessions, split into active and completed, with a button to open a new session. The empty room now says "No sessions yet" instead of "No round yet".
- A member opens a session with a title and a deck: Fibonacci, T-shirt or a custom deck, each with optional "?" and coffee cards. The member who opens it becomes its moderator. The deck cannot change after the session opens.
- A session is open until the moderator ends it, then it is completed and read-only. There is no lobby: members can join, and the moderator can add items, at any time while the session is open.
- Opening a session shows two columns: the items on the left, the active item with its participants and voting on the right. A back link returns to the list.
- People in a session are voters or observers. Joining makes a member a voter. A voter can switch to observer and back. The moderator can make anyone an observer, and that person can switch back. Observers do not vote and are not counted.
- Only the moderator adds, edits and deletes items, picks which item is voted, reveals the cards, sets the final estimate, skips an item and ends the session. Items have a title and an optional description.
- After reveal, everyone sees the vote distribution; numeric decks also show the average. The moderator picks the final estimate, prefilled with the most voted card, or votes again.
- The moderator can put an estimated or skipped item up for voting again.
- An archived poker room shows its sessions read-only.
- **UI only.** All session state lives in the panel, in memory, per room, behind a store that has the shape the backend will later serve. Nothing is stored or sent to the server, other members do not see it, and a reload empties the room again. The current user and other members are fake until the backend and the host provide them. An empty room offers to add demo sessions, so every view (moderator, voter, observer, not joined, revealed, completed) can be reached.
- No database work: no Prisma model, migration or data change.

## Capabilities

### New Capabilities
- `poker-session`: voting sessions in a poker room: the session list, opening a session with a deck, moderator and participant roles (voter, observer), joining and leaving, managing items, ending a session, and the in-panel demo state that backs them in this change.
- `poker-voting`: voting on one item of a session: the moderator picking the item, card selection, reveal, the vote distribution and average, the final estimate, skipping, and voting again.

### Modified Capabilities
- `poker-room`: the requirement "A poker room opens empty" is replaced: the room body shows the session list, and its empty state says "No sessions yet".

## Impact

- Panel only: `src/panel/components/PokerRoom.vue` becomes the session list and navigation root; new Vue components for the list, the session form, the session screen, items, participants, the card deck and the reveal summary; a pure TypeScript session model module and a Vue store around it; new keys in `src/i18n.ts` for `en` and `tr`.
- New server-side tests for the pure model module (state transitions, deck validation, the reveal summary), run by the existing `node --test` setup. No panel test runner is added.
- The source is split into `src/server`, `src/panel` and `src/shared`; `src/index.ts` and `src/ui.ts` stay as the entry files the build expects. The server code moves but does not change, and the Prisma client is generated into `src/server/generated`.
- No change to `plugin.json`, the Prisma models or the migrations.
- The shipped panel entry changes, so a changeset is needed. The demo data is temporary: the backend change that follows replaces the in-memory store with the plugin API and realtime events.
- SDK limits shape the design: the panel SDK exposes no current user, and `UserChip` is not exported from `@abinest/plugin-sdk-panel`, so people are drawn with Naive UI avatars and fake names for now.
