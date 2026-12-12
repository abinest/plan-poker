# Proposal

## Why

Poker sessions only exist in one member's browser tab: nobody else sees them, the members are fake and a reload empties the room. The session UI is built and reviewed, and the local abinest SDKs now offer what a shared backend needs (room-scoped routes, Prisma storage, the signed-in user in the panel, and realtime channels), so the plugin can store sessions on the server and keep every member's screen in sync.

## What Changes

- Sessions, participants, items and votes are stored on the server in the plugin's `p_plan_poker` schema. Every member of a poker room sees the same sessions, and they survive a reload.
- **Database work**: a Prisma migration adds four enums (`DeckPreset`, `SessionStatus`, `ParticipantRole`, `ItemStatus`) and four tables (`sessions`, `participants`, `items`, `votes`) with their relations, cascades, indexes and uniqueness rules. There is no existing data, so there is no backfill. The delta specs enumerate every schema change.
- Each session action has its own plugin route (`/session/create`, `/session/join`, `/vote/cast`, `/vote/reveal`, ...). The server applies the shared session model's `reduce` to the stored session, so the rules the UI follows are the rules the server enforces. A rejected action changes nothing and the member sees why.
- After each stored change the server sends a live event to the members watching: a room-wide summary for the session list, and a named event with a patch for the session screen. Patches carry a revision; a member who misses one, or reconnects, reloads the session from the server. No event carries another member's card before reveal.
- Actions on one session run one at a time, so votes cast at the same moment are all counted.
- Revealed votes stay stored with their item after the estimate is saved, skipped or the session ends. Votes that were never revealed are deleted. Voting an item again replaces its stored votes.
- **BREAKING (behavior)**: leaving a session, or becoming an observer, removes the member's vote only while the item is being voted. After reveal the vote stays in the distribution.
- The current member is the signed-in user, and people are shown with their real names and profile photos.
- The in-panel demo mode is removed: the fixed demo member, the fake voters and the "Add demo sessions" action.
- The Prisma schema stops being empty: the requirement that it declares no models is removed.

## Capabilities

### New Capabilities
- `poker-storage`: what the plugin stores for poker sessions: the Prisma enums, models, fields, relations, indexes and the migration, the session revision, and which votes are kept.
- `poker-live-updates`: how members watching a poker room or a session see other members' changes without reloading: the room and session channels, ordered patches, catching up after a missed update or a reconnect, and keeping hidden votes out of live updates.

### Modified Capabilities
- `poker-room`: the requirement "The plugin schema declares no models" is removed; the schema is now defined by `poker-storage`.
- `poker-session`: sessions move from demo state in the panel to the server (the two demo requirements are removed); the room loads its sessions from the server; the server checks every session action; the current member is the signed-in user; leaving or becoming an observer after reveal keeps the vote.
- `poker-voting`: card values of other members stay on the server until reveal, and the moderator's controls act on the state every member shares.

## Impact

- Server: `src/server/plugin.ts` registers the routes and the two realtime channels; new modules for the session repository (Prisma), the action pipeline (lock, reduce, write, publish), patches and error mapping.
- Shared model: `src/shared/poker-model.ts` changes `leave` and `setRole` so they remove a vote only while the active item is in voting.
- Panel: `src/panel/store/room-store.ts` loads from the plugin API and applies live events instead of keeping demo state; `dispatch` becomes asynchronous; `useMembers` uses `me()` and the user names the server returns; `src/panel/store/demo-data.ts` and the demo action are removed; new i18n keys for loading and error states in `en` and `tr`.
- Storage: `prisma/schema.prisma` gains the models and a new migration under `prisma/migrations`.
- Tests: `test/plugin.spec.ts` follows the new SDK context (channels instead of `embeds.publish`), and new tests cover the action pipeline, patches and vote privacy without a database.
- Dependencies: relies on the unreleased realtime-channel SDK (`registerChannel`, `publish`, `ctx.realtime.channel`, `me()`) linked from the local abitrack checkout. Shipping needs those SDK versions released and `plugin.json` engines raised to match.
- The shipped server entry, panel entry and migrations change, so a changeset is needed.
