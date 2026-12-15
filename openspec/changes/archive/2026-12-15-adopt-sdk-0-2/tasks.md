# Tasks

## 1. Branch

- [x] 1.1 Create git branch `feat/adopt-sdk` from the latest `origin/main`; verify `git branch --show-current` prints it

## 2. SDK 0.2.0 dependencies and lockfile

- [x] 2.1 In `package.json`, set `@abinest/plugin-sdk-server`, `@abinest/plugin-sdk-panel`, `@abinest/cli`, `@abinest/eslint-config` and `@abinest/tsconfig` to `^0.2.0`; verify `grep '"@abinest/' package.json` shows `^0.2.0` for all five
- [x] 2.2 Move the local `.pnpmfile.cjs` out of the project, run `pnpm install` to regenerate `pnpm-lock.yaml` against the registry, then put the pnpmfile back (design.md, Dependencies and lockfile); verify the lockfile has no `link:` specifier and no `pnpmfileChecksum`, and that `pnpm install --frozen-lockfile` with the pnpmfile moved aside succeeds
- [x] 2.3 With the registry install, verify `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` pass before any code change

## 3. Manifest and listing

- [x] 3.1 In `plugin.json`, add `name`, `description` and `category` as design.md (Manifest and listing) gives them, and set `engines.core` and `engines.sdk` to `^0.2.0`; verify the description is at most 200 characters and `persona` is unchanged
- [x] 3.2 Add the plugin's own `icon.png` (design.md, Manifest and listing) and copy `screenshots/placeholder.png` from `../plugin-template` as a placeholder; verify `pnpm build && pnpm exec abinest pack --out out` succeeds, which checks both images
- [x] 3.3 In `README.md`, add a "Listing information" section: the manifest fields, `icon.png` and `screenshots/` with their limits, a note that the screenshot is a placeholder to replace before listing in the registry and that the registry takes the images from the repository, not from the archive, and that `engines.core` stays at `^0.2.0` or later; in Setup, add that a lockfile written while `.pnpmfile.cjs` links the SDKs must not be committed; verify the section matches `plugin.json` and the files in the repository

## 4. Pure link helpers

- [x] 4.1 Add `src/panel/store/room-link.ts` with no imports, exporting the query key `session`, `sessionFromQuery(query)` (a non-empty `session` value, else `null`), `sessionQuery(sessionId | null)` (the whole query for `openRoom`), and `isSessionMissing(error: unknown)` (true only for `status === 404` with `pluginCode === "SESSION_NOT_FOUND"`), as in design.md (Pure helpers live in a Vue-free panel module)
- [x] 4.2 Add `test/room-link.spec.ts` covering: no query, empty value and an id for `sessionFromQuery`; unknown keys ignored; `sessionQuery` for an id and for `null`; `isSessionMissing` for `SESSION_NOT_FOUND` 404, `ROOM_NOT_POKER` 404, a 500, a network `Error` and a non-object; verify `pnpm test` and `pnpm typecheck` pass

## 5. Not-found state in the store and session screen

- [x] 5.1 In `src/panel/store/room-store.ts`, add `"not-found"` to the session status, and in `loadSession` set it, dropping any shown view, when `isSessionMissing(error)` is true; every other failure keeps today's `error` handling; verify `pnpm typecheck` passes
- [x] 5.2 Add `src/panel/components/SessionNotFound.vue`: a Naive UI `NEmpty` with the not-found text and a button with the existing back text that emits `back`; add `session.notFound` texts to `en` ("Session not found") and `tr` ("Oturum bulunamadı") in `src/panel/i18n.ts`; verify `pnpm typecheck` and `pnpm lint` pass
- [x] 5.3 In `src/panel/components/SessionView.vue`, show `SessionNotFound` when the status is `not-found` and `LoadState` with retry only for `loading` and `error`; its `back` emits the view's own `back`; verify `pnpm typecheck` passes

## 6. Session links in the room

- [x] 6.1 In `src/panel/components/PokerRoom.vue`, declare the `query: PanelRoomQuery` prop, replace the `view` ref with a `computed` from `sessionFromQuery(props.query)`, and route opening a row, opening a new session, the back link and the not-found action through one `open(sessionId | null)` that calls `ctx.navigation.openRoom(props.roomId, { query: sessionQuery(sessionId) })`, as in design.md (The URL is the only state for the open session); verify `pnpm typecheck` passes and the component holds no other state for the shown screen
- [x] 6.2 In the same component, keep the `roomId` watcher for entering the room and the `room` channel, but stop it resetting the screen to the list (design.md, Room switch follows the target room's query); verify `pnpm typecheck` and `pnpm lint` pass
- [x] 6.3 In `README.md`, under "How a poker room works", add that each session has its own link (`?session=<id>`) that survives a reload and works with back and forward, and that a link to a missing session says so; verify the text matches the `poker-session` delta spec

## 7. Changelog

- [x] 7.1 Replace the pending changesets with a hand-written `0.1.0` entry in `CHANGELOG.md`, since the plugin has never been released: initial release with the room type, sessions, live sharing, session links with back/forward and reload, the "Session not found" state, the abinest 0.2.0 requirement and the placeholder screenshot; verify no changeset remains in `.changeset/` and `package.json` and `plugin.json` stay at 0.1.0

## 8. Verification

- [x] 8.1 Verify `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` and `pnpm exec abinest pack --out out` all pass, and `openspec validate adopt-sdk-0-2 --strict` passes

## 9. Pull request

- [x] 9.1 Commit the remaining work, push the branch, and open a pull request against `main`
