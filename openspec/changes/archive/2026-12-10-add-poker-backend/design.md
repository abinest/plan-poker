# Design

## Context

See proposal.md for why. Current state:

- `src/shared/poker-model.ts` holds the whole session rule set as a pure `reduce(state, actorId, action)` and a per-member `viewSession`. The panel store (`src/panel/store/room-store.ts`) runs it in memory with demo data; `dispatch` is synchronous and returns a boolean.
- `src/server/plugin.ts` only runs migrations, creates the Prisma client and registers the `poker` room type. The Prisma schema is empty.
- The local SDKs (`link:` overrides to the abitrack checkout) provide what the backend uses:
  - Server: routes with `scope: "room"` and `roomKinds`, `req.room` (including `archived` and `plugin`), `req.auth.user`, `PluginHttpError` (400, 403, 404, 409, 422), `users.get` (up to 100 ids), and `realtime.registerChannel` / `publish`.
  - Panel: `ctx.api`, `me()`, and `realtime.channel(name, { roomId, key })` with `on`, `onReconnect` and `status`.
- Host behavior the design relies on:
  - Room routes check that the caller can see the room. Non-`GET` requests in archived rooms are rejected with `ROOM_ARCHIVED`.
  - Room routes do not check that a `PLUGIN` room belongs to this plugin; channel subscriptions do.
  - Route paths cannot hold parameters.
  - Publishes go to every subscriber of one channel instance. The host does not store them. Their size is limited (64 KiB, `PLUGIN_EVENT_DATA_MAX_BYTES`).
  - The API can run clustered, with one plugin worker per instance.
- CI has no database. Tests run with `node --test` and must not need Postgres.

## Goals / Non-Goals

**Goals:**
- One place for the session rules: the server runs the same `reduce` the panel was built on.
- Every accepted action is one transaction that raises the session revision by one, and actions on one session are serialized across workers.
- Live updates are small named patches. Clients that miss one recover by reloading.
- The pure parts are testable without a database: diff, patch, privacy and error mapping.

**Non-Goals:**
- A UI for past revealed votes. They are stored and not shown in this change.
- Paging the completed sessions list.
- Cleaning up sessions of deleted rooms. The host sends no room lifecycle event.
- Removing participants who left the project.
- Client-to-server socket messages. The SDK has none; actions use HTTP.

## Decisions

### Component layout

```mermaid
flowchart LR
  subgraph Panel["Panel entry (src/panel)"]
    PR["PokerRoom.vue<br/>room channel handle"]
    SV["SessionView.vue<br/>session channel handle"]
    RS["room-store.ts<br/>list + session state,<br/>revision gate, pending"]
    PR --> RS
    SV --> RS
  end

  subgraph Shared["src/shared"]
    PM["poker-model.ts<br/>reduce, viewSession"]
    PA["poker-api.ts<br/>bodies, views, events, patches"]
  end

  subgraph Server["Server entry (src/server)"]
    RT["routes.ts<br/>16 routes, room guard"]
    AP["session-actions.ts<br/>lock, reduce, write, publish"]
    DF["session-changes.ts<br/>diff -> writes + patch"]
    RP["session-repository.ts<br/>Prisma load / lock / write"]
    LV["live.ts<br/>channels, publish, fallback"]
    ER["errors.ts<br/>ModelError -> PluginHttpError"]
    RT --> AP
    AP --> RP
    AP --> DF
    AP --> LV
    AP --> ER
  end

  DB[("Postgres<br/>p_plan_poker")]
  HOST["abinest host<br/>routes + realtime"]

  RS -- "ctx.api POST/GET" --> HOST
  HOST -- "invoke route" --> RT
  RP --> DB
  LV -- "realtime.publish" --> HOST
  HOST -- "channel events" --> PR
  HOST -- "channel events" --> SV
  AP -.uses.-> PM
  DF -.uses.-> PA
  RS -.uses.-> PA
  RS -.uses.-> PM
```

`src/shared/poker-api.ts` follows the rule of `poker-model.ts`: no imports. Both TypeScript projects compile it. It holds the request bodies, the `SessionView` sent to a member (with `revision` and `users`), the list `SessionSummary`, the event names and the patch shape. The server validates bodies with zod in `src/server/schemas.ts`. The panel does not validate.

### Routes: one per action, ids in the body

Every route uses `auth: "session"`, `scope: "room"` and `roomKinds: ["PLUGIN"]`. A shared guard rejects a room whose `req.room.plugin` is not `{ id: app.pluginId, type: "poker" }` with 404 `ROOM_NOT_POKER`. Paths cannot hold parameters, so `sessionId` and the other ids travel in the body, or in the query for `GET`.

| Route | Action | Body besides `roomId` |
|---|---|---|
| `GET /sessions` | list summaries | — |
| `GET /session` | the caller's `SessionView` | `sessionId` (query) |
| `POST /session/create` | `createSession` | `title`, `deck` |
| `POST /session/end` | `endSession` | `sessionId` |
| `POST /session/join` | `join` | `sessionId` |
| `POST /session/leave` | `leave` | `sessionId` |
| `POST /session/role` | `setRole` | `sessionId`, `userId`, `role` |
| `POST /item/add` | `addItem` | `sessionId`, `title`, `description` |
| `POST /item/edit` | `editItem` | `sessionId`, `itemId`, `title`, `description` |
| `POST /item/delete` | `deleteItem` | `sessionId`, `itemId` |
| `POST /vote/start` | `startVote` | `sessionId`, `itemId` |
| `POST /vote/cast` | `castVote` | `sessionId`, `card` (string or null) |
| `POST /vote/reveal` | `reveal` | `sessionId` |
| `POST /vote/restart` | `revote` | `sessionId` |
| `POST /vote/estimate` | `saveEstimate` | `sessionId`, `card` |
| `POST /vote/skip` | `skip` | `sessionId` |

The server builds the model `Action` itself. It generates the new session and item ids with `crypto.randomUUID()` and takes `now` from its own clock, so clients cannot pick ids or times. Every `POST` answers with the caller's new `SessionView`.

*Alternative considered*: one `POST /actions` endpoint with the `Action` union. It needs less boilerplate, but the user preferred one route per action: clearer logs, a narrow schema per route, and a REST surface that reads like the domain.

### The action pipeline

```mermaid
sequenceDiagram
  autonumber
  participant B as Burak's panel
  participant H as abinest host
  participant R as routes.ts
  participant A as session-actions.ts
  participant DB as Postgres
  participant L as live.ts
  participant O as Other viewers

  B->>H: POST /vote/cast {roomId, sessionId, card: "8"}
  H->>H: session auth, room visible, kind PLUGIN, not archived
  H->>R: invoke(req)
  R->>R: room guard (plan-poker poker room), zod body
  R->>A: run(sessionId, actor, castVote)
  A->>DB: BEGIN
  A->>DB: session.update(revision: increment 1) -- row lock
  Note over A,DB: a concurrent action on this session waits here
  A->>DB: load session (participants, items, active item's votes)
  A->>A: check session.roomId == req.room.id, else 404
  A->>A: reduce(before, actor, action)
  alt rejected
    A->>DB: ROLLBACK (revision unchanged)
    A-->>R: PluginHttpError(status, CODE)
    R-->>B: 4xx {pluginCode}
  else accepted
    A->>A: diff(before, after) -> writes + patch
    A->>DB: apply writes
    A->>DB: COMMIT (revision 42)
    A->>L: publish session "vote.cast" {revision 42, actorId, patch}
    A->>L: publish room "session.summary" {sessionId, revision 42, summary}
    L->>H: realtime.publish
    H-->>O: channel events
    A-->>R: viewSession(after, Burak) + users
    R-->>B: 200 SessionView (myVote "8", revision 42)
  end
```

`createSession` has no row to lock. It inserts the session at revision 0 with its moderator as a voter, then publishes only the room summary.

Publishing happens after the commit. If a publish fails, the action still succeeds. The failure is logged, and screens recover at the next revision gap or reconnect.

### Serializing actions without raw SQL

The first statement of every action transaction is `tx.session.update({ where: { id }, data: { revision: { increment: 1 } } })`. In Postgres an `UPDATE` holds the row lock until commit, so a second transaction on the same session blocks on that statement. Under Read Committed, the second transaction's later reads see the first one's committed rows. Every action therefore reduces against the latest stored state, and no retry loop is needed. If the reducer rejects, the thrown error rolls back the transaction, including the increment. A missing session makes the update throw Prisma `P2025`, which maps to 404 `SESSION_NOT_FOUND`.

*Alternatives considered*:
- `SELECT ... FOR UPDATE` through `$queryRaw`. The project rules reject it because the client API already takes the lock.
- Optimistic `updateMany({ where: { id, revision } })` with retries. When a whole team votes within a second, it produces a burst of conflicts and retries.
- An in-memory mutex. It does not work across clustered API instances, each of which has its own worker.

### Persisting with `reduce` and a generic diff

`session-repository.ts` maps rows to the model's `Session`:
- Enums are upper case in the database and lower case in the model.
- `before` maps to `beforeStatus` / `beforeEstimate`.
- `votes` is the active item's vote rows.
- Participants are ordered by `joinedAt`, then `userId`. Items are ordered by `position`.

`session-changes.ts` compares `before` and `after`. It is pure and produces two outputs from the same comparison: a write plan and the event patch.

- **Session**: changed scalar fields (`status`, `endedAt`).
- **Participants**: inserted, deleted, or role updated.
- **Items**: inserted with `position = max + 1`, updated (status, estimate, before, title, description) or deleted.
- **Votes**, which follow the `poker-storage` retention rules without looking at the action type:
  - Same active item before and after: upsert the changed cards and delete the removed ones. Revote clears the model's votes, so its rows are deleted. Reveal changes no vote.
  - The active item changed or cleared: if the old active item was `voting`, delete its rows (never revealed). If it was `revealed`, keep them.
  - A new active item: delete any rows it already had (from an earlier reveal).

The event name comes from the action type (see below). The shared model changes in one place: `leave` and `setRole` (to observer) remove a vote only while the active item is `voting`. After reveal the model keeps the vote, so the diff keeps the row too.

*Alternative considered*: one hand-written writer per action. It duplicates the rules the reducer already encodes.

### Live channels and patches

Two channels are registered at start, both `scope: "room"` and `roomKinds: ["PLUGIN"]`, with no `authorize`:

- `room` (no key): event `session.summary` with `{ sessionId, revision, summary, users }`. A summary is the whole list row of one session, published only when an action changes it: a changed card or the text of an item that is not shown on the list publishes none. The panel replaces that row when the revision is newer than the row it shows.
- `session` (key = session id): one event per action, with `{ revision, actorId, patch }`.

No `authorize` is needed. The host already admits only users who can see the room, and only to rooms of this plugin. A user who subscribes with a foreign `roomId` and a session id gets an instance that this plugin never publishes to, because publishes always use the session's own `roomId`.

| Action | Event | Patch fields |
|---|---|---|
| `endSession` | `session.ended` | `session`, `items`, `vote` |
| `join` | `participant.joined` | `participants`, `users` |
| `leave` | `participant.left` | `participants`, `vote` |
| `setRole` | `participant.role-changed` | `participants`, `vote` |
| `addItem` / `editItem` / `deleteItem` | `item.added` / `item.edited` / `item.deleted` | `items` |
| `startVote` | `vote.started` | `session`, `items`, `vote` |
| `castVote` | `vote.cast` | `vote` |
| `reveal` | `vote.revealed` | `items`, `vote` |
| `revote` | `vote.restarted` | `items`, `vote` |
| `saveEstimate` / `skip` | `item.estimated` / `item.skipped` | `session`, `items`, `vote` |
| too large for one publish | `session.changed` | none (revision and actorId only) |

Patch shape:
- `session`: `{ status?, endedAt?, activeItemId? }`
- `participants`: `{ upsert?, remove? }`
- `items`: `{ upsert?, remove? }`
- `vote`: `{ votedIds, revealedVotes }`
- `users`: `{ [id]: { name, email, avatarUpdatedAt } }`

`vote.revealedVotes` is set only when the active item is `revealed`. Otherwise it is null. One pure function builds `vote` from the stored state, and a test asserts that no card value appears in any patch while the item is `voting`.

If `publish` rejects (the payload is over the host limit), `live.ts` publishes `session.changed` with only the revision. The fallback follows the host's limit, so changing that limit needs no plugin change. A list row the host refuses is published as `session.summary` with only `sessionId` and `revision`, and the panel reloads the list.

*Alternatives considered*:
- A full public snapshot in every event. It is simpler to apply, but large sessions exceed the limit, and the user wanted patching.
- Per-member publishes. The server cannot know who is watching, so it would publish to every room member on every action.

### Panel: revision gate and catching up

```mermaid
flowchart TD
  E["session event {revision, actorId, patch}"] --> C{"revision vs shown"}
  C -- "<= shown" --> I["ignore"]
  C -- "== shown + 1" --> M{"actorId == me<br/>and event not from<br/>this screen's request?"}
  M -- "no" --> P["apply patch, shown = revision"]
  M -- "yes" --> F["GET /session (own card may differ)"]
  C -- "> shown + 1" --> F
  E2["session.changed"] --> F
  RC["channel onReconnect"] --> F
  RJ["POST rejected (4xx)"] --> MSG["error message"] --> F
  OK["POST 200 SessionView"] --> G{"revision > shown?"}
  G -- "yes" --> R2["replace view, shown = revision"]
  G -- "no" --> I
  F --> R2
```

- **List.** `PokerRoom.vue` opens the `room` handle for its `roomId`, loads `GET /sessions` when it opens the room and on every `onReconnect`, and applies `session.summary` per row. The first load does not wait for the channel, so a channel that cannot be joined does not leave the screen loading.
- **Session screen.** `SessionView.vue` opens the `session` handle with `key: sessionId`, loads the session in the same two moments, and renders `SessionBoard.vue` once it has arrived. Handles opened in `setup` are released by the SDK when the component's scope is disposed, so switching rooms or sessions drops them.
- **Store.** It keeps `{ status: "loading" | "ready" | "error", ... }` for the list and for the open session. `dispatch(path, body, key)` posts to the action's route and returns `Promise<boolean>`; `create` is separate because it returns the new session's id. It tracks a pending key per control for the "Controls wait for the server" requirement, and shows `errors.action` on any `PluginApiError` before reloading.
- **Names and photos.** `useMembers` reads names from the view's `users` map and uses `me()` for "You". `avatarUpdatedAt` from the same map goes to `ctx.avatarUrl`, which gives null for a member without a photo. `MemberAvatar.vue` then shows the initials, as it does when the image fails to load. The role color stays as the avatar's border.

### Mapping model errors to HTTP

| `ModelError` | Status | Code |
|---|---|---|
| `session-not-found`, `item-not-found` | 404 | `SESSION_NOT_FOUND`, `ITEM_NOT_FOUND` |
| `not-moderator`, `not-allowed`, `not-voter`, `not-participant` | 403 | the error in upper snake case |
| `invalid-title`, `invalid-description`, `invalid-deck`, `invalid-card` | 422 | the error in upper snake case |
| all others (`not-open`, `not-voting`, `not-revealed`, `no-votes`, `item-active`, `already-joined`, `moderator-cannot-leave`, `session-exists`, `item-exists`) | 409 | the error in upper snake case |

## Risks / Trade-offs

- [The realtime-channel SDK is unreleased, and CI installs `@abinest/*` from the registry] → Work against the `link:` overrides locally. The pull request cannot pass CI until the SDK versions are published and the overrides are dropped. That release is a prerequisite for merging, not a task in this change.
- [A publish fails after commit] → The action stays committed. Screens recover at the next revision gap or `onReconnect`. Logged with `app.log.warn`.
- [Interactive transaction time limits, from the Prisma default and the host invoke timeout] → Each action reads one session and writes a handful of rows. Lock waits are as short as the other transactions on that session.
- [A participant removed from the project stays listed] → Accepted. The host stops their live updates, and their row is history.
- [Sessions of a deleted room stay in the database] → Accepted. The host blocks access to the room, so the rows are unreachable.
- [More than 100 participants in one session] → `users.get` is called in chunks of 100.
- [The leave and observer change alters what the demo-era spec said] → Covered by the MODIFIED requirements and new model tests.

## Migration Plan

1. Delete the empty, untracked `prisma/migrations/20261119140000_init` folder, so Prisma sees only real migrations.
2. Add the models to `prisma/schema.prisma` and generate one migration with `prisma migrate dev --create-only`. It creates the enums, tables, keys and index from `poker-storage`. No data SQL.
3. The plugin applies it at start through `runPrismaMigration`, as today.
4. Rollback: the migration is forward-only. An older plugin version ignores the tables. To remove them, drop the four tables and enums in `p_plan_poker` by hand.

## Open Questions

- The exact `@abinest/plugin-sdk-server` and `@abinest/plugin-sdk-panel` versions that ship channels, and the matching `engines.sdk` range in `plugin.json`. They are known only when abitrack releases. They do not change the design or the tasks.

## Manual verification

- Two browsers signed in as different members of the same project open one poker room:
  - Opening, joining, voting, revealing, saving, skipping and ending on one side appear on the other without a reload.
  - Cards stay face down on the other side until reveal.
- Reload during a vote: your card is still marked.
- With the session open in two tabs, voting in one tab marks the card in the other.
- Turn off the network on one side, reveal on the other, and turn the network back on: the revealed state appears.
- Double-clicking Reveal sends one request, and the button shows it is working.
- In an archived poker room, sessions are listed and read-only.
- The loading state and the retry after a failed load, in `en` and `tr`.
