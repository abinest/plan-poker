# Tasks

## 1. Branch

- [x] 1.1 Create git branch `feat/add-poker-backend` from the latest `origin/main`; verify `git branch --show-current` prints it and `src/panel/components/SessionView.vue` exists (the session UI pull request must be merged into `main` first; if the file is missing, stop and ask)

## 2. Project setup

- [x] 2.1 Delete the empty, untracked `prisma/migrations/20261119140000_init` folder (design.md, Migration Plan); verify `prisma/migrations` holds only `migration_lock.toml`
- [x] 2.2 Update the `PluginAppCtx` stub in `test/plugin.spec.ts` to the channel SDK: `realtime.registerChannel`, `publish`, `kick` and `close`, and `embeds` without `publish`; verify `pnpm typecheck` and `pnpm test` pass

## 3. Shared model and API contract

- [x] 3.1 In `src/shared/poker-model.ts`, make `leave` and `setRole` (to observer) remove the vote only while the active item is `voting`; add tests to `test/poker-model.spec.ts` for leaving and becoming an observer during voting (vote removed) and after reveal (vote kept in `revealedVotes` and in `summarize`); verify `pnpm test` passes
- [x] 3.2 Add `src/shared/poker-api.ts` with no imports, holding the request bodies of every route, `SessionView` with `revision` and `users`, `SessionSummary`, the event names and the patch shape from design.md (Live channels and patches); verify `pnpm typecheck` passes for the server and panel projects
- [x] 3.3 Add `src/shared/poker-sync.ts` with pure functions for the panel: apply a patch to a `SessionView`, and decide `apply` / `ignore` / `reload` from the shown revision, the event revision, `actorId` and the current member, as design.md (Panel: revision gate and catching up) describes; add `test/poker-sync.spec.ts` covering every scenario of "Updates are applied in order" and "A member's own action appears in their other screens"; verify `pnpm test` passes

## 4. Storage

- [x] 4.1 Add the enums `DeckPreset`, `SessionStatus`, `ParticipantRole`, `ItemStatus` and the models `Session`, `Participant`, `Item`, `Vote` to `prisma/schema.prisma` with the fields, defaults, nullability, keys, relations, cascades, unique constraint, index, `@@map` table names and `@@schema("p_plan_poker")` the `poker-storage` spec lists; verify `pnpm db:generate` and `pnpm typecheck` pass
- [x] 4.2 Generate one migration with `prisma migrate dev --create-only` against a local database; verify its SQL creates the four enums and four tables, the primary keys, the three cascading foreign keys, the unique (`sessionId`, `position`) and the (`roomId`, `createdAt`) index, and holds no `INSERT`, `UPDATE` or `DELETE`

## 5. Server core (pure)

- [x] 5.1 Add `src/server/errors.ts` mapping every `ModelError` to a `PluginHttpError` status and code as in design.md (Mapping model errors to HTTP); add `test/errors.spec.ts` asserting each error's status and code; verify `pnpm test` passes
- [x] 5.2 Add `src/server/session-changes.ts`: from a `before` and `after` session, build the write plan for session fields, participants, items (new items at max position + 1) and votes, following the vote retention rules in design.md (Persisting with `reduce` and a generic diff); add `test/session-changes.spec.ts` covering every scenario of "Revealed votes stay stored with their item", "Votes that were never revealed are deleted" and "Voting an item again replaces its stored votes"; verify `pnpm test` passes
- [x] 5.3 In the same module, build the event name and patch for each action, including `users` for `participant.joined`; add tests that every action yields the event in the design table and that no patch holds a card while the item is `voting` ("Live updates carry no hidden vote"); verify `pnpm test` passes
- [x] 5.4 Add `src/server/views.ts` building a member's `SessionView` (with `revision` and `users`) and a `SessionSummary`; add tests for "Card values stay on the server until reveal" (non-joined viewer, own card, after reveal) and for the name or email fallback; verify `pnpm test` passes

## 6. Server persistence, channels and routes

- [x] 6.1 Add `src/server/session-repository.ts` using the Prisma Client API only: row-to-model mapping (enums, `before`, active item votes, participant and item order), the revision increment as the first statement of a transaction (design.md, Serializing actions without raw SQL), session loading, applying a write plan and creating a session at revision 0; unit-test the row-to-model mapping; verify `pnpm test` and `pnpm typecheck` pass and `grep -nE "\\$(queryRaw|executeRaw)" src/server` finds nothing
- [x] 6.2 Add `src/server/session-actions.ts`: run one action in an interactive transaction (lock, load, check the session's `roomId` against `req.room.id`, `reduce`, diff, write), map `P2025` and model errors through `errors.ts`, publish only after commit, log publish failures without failing the action, and answer with the caller's view; test with a fake repository that a rejected action publishes nothing, a session of another room gives 404, and an accepted action publishes the session event and the room summary once; verify `pnpm test` passes
- [x] 6.3 Add `src/server/live.ts`: register the `room` and `session` channels with `scope: "room"` and `roomKinds: ["PLUGIN"]`, publish session events and room summaries, and fall back to `session.changed` with only the revision when `publish` rejects; test the registrations and the fallback with a fake `app.realtime`; verify `pnpm test` passes
- [x] 6.4 Add `src/server/schemas.ts` (zod bodies) and `src/server/routes.ts` registering the 16 routes of design.md with `scope: "room"`, `roomKinds: ["PLUGIN"]` and the plan-poker `poker` room guard (404 `ROOM_NOT_POKER`); call users lookups in chunks of 100; wire everything into `src/server/plugin.ts`; extend `test/plugin.spec.ts` to assert the routes, their scope and kinds, the channels, the guard rejecting another plugin's room, and a 422 for an invalid body; verify `pnpm test` passes

## 7. Panel

- [x] 7.1 Rewrite `src/panel/store/room-store.ts` on the plugin API: list and session state with `loading` / `ready` / `error`, `dispatch` returning `Promise<boolean>` that posts to the action's route, a pending key per control, `errors.action` and a session reload on any `PluginApiError`, and the revision gate from `poker-sync.ts`; delete `src/panel/store/demo-data.ts`; verify `pnpm typecheck` and `pnpm lint` pass
- [x] 7.2 In `PokerRoom.vue`, open the `room` channel for `roomId`, load the list on `onReconnect`, apply `session.summary`, and show the loading state and the load failure with retry; add the `en` and `tr` keys; verify `pnpm typecheck` and `pnpm lint` pass
- [x] 7.3 In `SessionView.vue`, open the `session` channel with `key: sessionId`, load the session on `onReconnect`, and feed every event through the store; verify `pnpm typecheck` and `pnpm lint` pass
- [x] 7.4 Make `SessionForm`, `SessionView`, `ItemList`, `CardDeck`, `PokerTable`, `VotingPanel` and `TableResult` await `dispatch`, drop client-side ids and `now`, and show their controls as loading while pending ("Controls wait for the server"); verify `pnpm typecheck` and `pnpm lint` pass
- [x] 7.5 Make `useMembers` use `me()` for the current member and the view's `users` for names (email when there is no name), and remove the "Add demo sessions" action from `SessionList.vue` with its `en` and `tr` keys; verify `pnpm typecheck` and `pnpm lint` pass and `grep -rn "demo" src/panel` finds nothing
- [x] 7.6 Add `avatarUpdatedAt` to `MemberProfile` and `toUsers`, and show the profile photo, with initials as the fallback, in `TableSeat.vue` and `ActiveSessionCard.vue`; verify `pnpm typecheck`, `pnpm lint` and `pnpm test` pass

## 8. Documentation

- [x] 8.1 Update `README.md` (sessions are stored and shared live, routes and channels in brief) and `PRODUCT.md` (remove the demo-store and "no current user" notes); verify neither file still says session state is demo data

## 9. Verification

- [ ] 9.1 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; verify all four pass
- [x] 9.2 Run `openspec validate add-poker-backend --strict`; verify the change is valid

## 10. Changeset

- [x] 10.1 Add `.changeset/add-poker-backend.md` (minor for `plan-poker`) describing stored, live-shared sessions, the new migration, and the leave/observer vote change after reveal; verify the file exists

## 11. Pull request

- [ ] 11.1 Commit the remaining work, push the branch, and open a pull request against `main`
