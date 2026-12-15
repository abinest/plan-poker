# Design

## Context

See proposal.md for why. Current state:

- The code already uses the 0.2.0 APIs: `app.rooms.registerType`, `app.realtime.*`, `app.users.get`, the `PLUGIN` room kind, `ctx.me()`, `ctx.avatarUrl()` and `ctx.realtime.channel()`. The local `.pnpmfile.cjs` (gitignored) links `cli`, `plugin-sdk-panel` and `plugin-sdk-server` to the abitrack checkout. Since the `0.2.0` release commit, that checkout has changed only zod versions in those packages, so the published 0.2.0 matches what the code was built and tested against.
- The committed `pnpm-lock.yaml` holds `link:/Users/...` specifiers and a `pnpmfileChecksum`. CI runs `pnpm install --frozen-lockfile` without the pnpmfile and stops with `ERR_PNPM_LOCKFILE_CONFIG_MISMATCH`.
- `abinest pack` 0.2.0 (`checkListing`) requires `name`, `description`, a known `category`, an `engines.core` range that excludes hosts below 0.2.0, `icon.png` (PNG, at most 256 KiB) and 1 to 8 PNG or WebP files of at most 2 MiB each in `screenshots/`. `abinest build` and `abinest watch` do not check these. CI runs `pack` as its last step. `pack` only checks the images and does not put them in the archive: the registry takes the icon and screenshots from the plugin's repository into `listing/<pluginId>/`, and the host serves them from there.
- `PokerRoom.vue` keeps the shown screen in a local `view` ref and resets it to the list when `roomId` changes. The host (`PluginRoomBody.vue`) mounts the renderer keyed by room and passes `{ roomId, roomType, archived, query }`. `query` changes in place without remounting. `PokerRoom` does not declare `query`, so Vue sets it on the root `<div>` as a fallthrough attribute.
- `ctx.navigation.openRoom(roomId, { query, replace })` replaces the room's whole query and pushes a history entry unless `replace` is set. The host keeps keys that match `^[a-z][a-z0-9-]{0,31}$` with values of at most 256 characters.
- `GET /session` answers `404` with the plugin code `SESSION_NOT_FOUND` when the session does not exist or belongs to another room (`inRoom` in `session-actions.ts`). An empty `sessionId` is a `422 INVALID_REQUEST`. The panel sees these as a `PluginApiError` with `status` and `pluginCode`.
- `room-store.ts` has one failure status for a session (`error`), and `SessionView` shows `LoadState` with a retry for it.
- Tests run with `node --test` on `test/**/*.spec.ts` and cover server and shared code only. Nothing in the panel is unit-tested today.

## Goals / Non-Goals

**Goals:**

- One source of truth for the shown screen: the room URL. The screen is derived from it, and clicks only navigate.
- Tell a missing session apart from a failed load, using the server's existing answer.
- Keep the new pure logic (query to screen, error to state) testable without Vue.

**Non-Goals:**

- A "copy link" button. The browser's address bar is the link for now.
- Links to an item inside a session.
- Real screenshots. The template's placeholder ships until someone takes them.
- Any server, route, channel or storage change.

## Decisions

### The URL is the only state for the open session

```mermaid
flowchart TD
  click["List row / new session / back link / not-found action"] -->|"open(sessionId | null)"| nav["ctx.navigation.openRoom(roomId, { query })"]
  nav --> host["Host router updates the room URL"]
  back["Browser back / forward / reload / shared link"] --> host
  host -->|"props.query (in place)"| room["PokerRoom.vue"]
  room --> derive["shownSession = sessionFromQuery(props.query)"]
  derive -->|null| list["SessionList"]
  derive -->|id| view["SessionView :key=id"]
  view -->|"store.openSession(id)"| store["room-store: GET /session"]
  store -->|"200"| board["SessionBoard"]
  store -->|"404 SESSION_NOT_FOUND"| missing["SessionNotFound"]
  store -->|"other failure"| retry["LoadState with retry"]
```

`PokerRoom` drops the `view` ref. A `computed` reads `props.query.session` through a pure `sessionFromQuery(query): string | null`. An empty or absent value means the list. Selecting a row, opening a new session, the back link and the not-found action all call one `open(sessionId | null)` helper. The helper calls `openRoom(props.roomId, { query: sessionId ? { session: sessionId } : {} })`.

- Why not keep the ref and mirror it to the URL: two states that must agree drift apart. The ref would also need its own handling for back/forward and for query changes made by the host.
- Why a full query rather than a merge: `openRoom` replaces the whole query, and the plugin owns no other key. Unknown keys from a hand-made link are dropped on the next navigation. The spec only requires that they are ignored.
- Ids come from the server as non-empty strings far shorter than 256 characters and match no key rule, since they are values. `openRoom` therefore never throws for them. If it does throw, the error reaches Vue's handler as it would today.

### Every navigation pushes a history entry

Opening a session, a new session, the back link and the not-found action all push. Back and forward then mirror the in-room links. Replacing on the back link would make the browser's back button skip the list and leave the room, which surprises more than an extra history entry.

### Room switch follows the target room's query

The `watch(() => props.roomId)` keeps entering the room and opening the `room` channel, but no longer resets the screen. The screen comes from the new room's query. A link from room A to a session of room B arrives as a new `roomId` and query at the same time, and the host remounts the renderer for a new room. `SessionView` stays keyed by session id, so a new id always starts a fresh view and channel.

### A missing session is its own state

`SessionState.status` gains `"not-found"`. In `loadSession`, the `catch` classifies the error with a pure helper: `isSessionMissing(error)` is true for a `PluginApiError` with `status === 404` and `pluginCode === "SESSION_NOT_FOUND"`. When it is true, the store sets `not-found` even if a view was shown before, because the session no longer exists and its old view must not stay on screen. Every other failure keeps today's behavior: `error` with a retry, and a view already shown stays.

- Why match on `pluginCode` and not on 404 alone: `ROOM_NOT_POKER` is also a 404, and it means the room is wrong, not the session.
- A malformed query value is never sent as empty: `sessionFromQuery` maps an empty value to the list. Any other unknown string reaches the server and comes back as `SESSION_NOT_FOUND`.
- While the not-found state is shown, the `session` channel handle for that id stays open. It is room-scoped, carries nothing for an unknown key, and is released when the view unmounts.

`SessionView` shows a new `SessionNotFound` component for this state: a `NEmpty` with the text "Session not found" / "Oturum bulunamadı" and a button with the existing back text, "Back to sessions" / "Oturumlara dön". The header's back link stays as it is.

### Pure helpers live in a Vue-free panel module

`sessionFromQuery` and `isSessionMissing` go in `src/panel/store/room-link.ts`. The module has no imports, so `node --test` can load it like the shared modules, and both the spec and the UI TypeScript projects compile it. `isSessionMissing` takes `unknown` and checks `status` and `pluginCode` structurally, so neither the module nor its test needs the panel SDK.

### Manifest and listing

- `name`: "Planning Poker".
- `description`: "Estimate work together in Planning poker rooms: everyone picks a card, the cards turn over at once and the moderator saves the estimate." (under 200 characters).
- `category`: `project-management`.
- `engines.core` and `engines.sdk`: `^0.2.0`.
- `persona.name` stays "Plan Poker". It is the plugin's chat identity, not its listing.
- `icon.png` is the plugin's own icon, 512 by 512: three face-down cards in the abinest slate and white, fanned out with the middle one raised, each with the abinest logo on its back.
- `screenshots/placeholder.png` is copied from `plugin-template` as it is.

### Dependencies and lockfile

All five `@abinest/*` packages go to `^0.2.0`. `eslint-config` and `tsconfig` 0.2.0 change only their version, and the template keeps all five on one minor. The lockfile is regenerated with `.pnpmfile.cjs` moved aside, so it records registry tarballs and no `pnpmfileChecksum`. The pnpmfile can return afterwards for local SDK work, but a lockfile written while it is active must never be committed. The README states this.

## Risks / Trade-offs

- [The published 0.2.0 differs from the linked checkout] → Since the release commit, the checkout changed only zod in those packages. Typecheck, tests and build run against the registry install before anything else changes.
- [A placeholder screenshot reaches the registry] → The README and the changelog note that the screenshot is a placeholder, and the plugin is not listed in the registry until it is replaced.
- [Older hosts refuse the plugin] → Intended. The plugin needs 0.2.0 for plugin rooms and channels, and a 0.1.0 host could not run it anyway.
- [Navigation is more history entries than before] → Each step is a user action, the same as following links in the host. Back and forward behave as expected.
- [A session deleted while someone views it] → Sessions are not deleted today. If they ever are, a reload after `session.changed` lands on the not-found state, which is the right outcome.

## Migration Plan

No data or host migration. The plugin has no earlier release: this change is part of the initial release, 0.1.0, so there is no version bump and no changeset. `CHANGELOG.md` carries a hand-written 0.1.0 entry, which the registry takes from the repository at the release tag. Hosts older than 0.2.0 cannot install the plugin, because it declares `engines.core ^0.2.0`. To roll back, disable or uninstall the plugin on the host.

## Manual verification

- Open a poker room, select a session: the URL gains `?session=<id>`. Reload: the same session shows.
- Browser back from a session shows the list. Forward shows the session again.
- Back link and new session: the URL updates, and back/forward follow.
- Change the `session` value in the address bar to garbage: "Session not found" with "Back to sessions", no retry. The action shows the list and clears the query.
- Paste room A's URL with a session id from room B: not found, nothing of B shown.
- Turn the network off and open a session link: "could not be loaded" with a retry.
- Switch between two poker rooms, with and without a session link: no content from the previous room.
- Inspect the room body's root element: no `query` attribute.
- Turkish locale: not-found texts are in Turkish.
