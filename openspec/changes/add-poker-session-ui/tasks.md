# Tasks

## 1. Branch

- [x] 1.1 Create git branch `feat/add-poker-session-ui` from the latest `origin/main`; verify `git branch --show-current` prints it

## 2. Panel project setup

- [x] 2.1 Add `src/panel/**` to the `exclude` of `tsconfig.json`, `src/panel/**/*.ts` to the `include` of `tsconfig.ui.json`, and `src/panel/**/*.ts` to `PANEL_FILES` in `eslint.config.mjs`, as design.md (File layout) describes; verify `pnpm typecheck` and `pnpm lint` pass
- [x] 2.2 Update the `PluginAppCtx` stub in `test/plugin.spec.ts` to the current server SDK (`users`, `projects`, `rooms.get`, `rooms.participants`), which `pnpm typecheck` rejected before this change; verify `pnpm typecheck` and `pnpm test` pass
- [x] 2.3 Move the code into `src/server` (plugin, db, Prisma client output), `src/panel` (panel plugin, i18n, shim, `components/`, `store/`) and `src/shared` (model), keeping `src/index.ts` and `src/ui.ts` as entry files that re-export, and update the TypeScript projects, ESLint, `.gitignore`, the `clean` script, the Prisma output and the test imports, as design.md (File layout) describes; verify `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` pass

## 3. Session model

- [x] 3.1 Add `src/shared/poker-model.ts` with no imports, holding the state types from design.md (State shape), the Fibonacci and T-shirt presets, `validateCustomCard`, `validateDeck` and `isNumericDeck`; add `test/poker-model.spec.ts` covering the preset decks, the "?" and coffee options, and the custom deck rules (2 to 20 cards, 1 to 4 trimmed characters, unique, not "?"); verify `pnpm test` passes
- [x] 3.2 Add `summarize` and `sessionTotals`: distribution in deck order, most voted cards ignoring "?" and coffee with ties, average to one decimal for numeric decks only, and totals of estimated items; test every scenario of the reveal summary and session list requirements; verify `pnpm test` passes
- [x] 3.3 Add `reduce` with the session and participant actions (`createSession`, `endSession`, `join`, `leave`, `setRole`) and their error codes; test the moderator becoming a voter, joining during a vote, leaving and becoming an observer dropping the vote, the moderator not leaving, the moderator setting roles, self switching back, and no actions on a completed session; verify `pnpm test` passes
- [x] 3.4 Add the item and voting actions (`addItem`, `editItem`, `deleteItem`, `startVote`, `castVote`, `reveal`, `revote`, `saveEstimate`, `skip`) with `Item.before`; test title and description limits, not deleting the active item, picking out of order, interrupting a first vote and a re-vote, ending a session during a vote, reveal needing one vote, revote clearing votes, saving an estimate, skipping, re-voting estimated and skipped items, and moderator-only checks; verify `pnpm test` passes
- [x] 3.5 Add `viewSession(session, viewerId)` that hides other members' vote values while the active item is in voting and keeps them after reveal; test both cases; verify `pnpm test` passes

## 4. Store and demo data

- [x] 4.1 Add `src/panel/store/demo-data.ts` with the current member, six fake members, fake voters added to a new session, deterministic fake votes per item, and `addDemoSessions` building the three demo sessions from design.md through `reduce`; verify `pnpm typecheck` passes
- [x] 4.2 Add `src/panel/store/room-store.ts` with the module-level map per `roomId`, `useRoomStore(roomId)` returning the state, `me` and `dispatch`, the fake votes after `startVote` and `revote`, and the `console.warn` plus `useMessage` error on a rejected action; verify `pnpm typecheck` and `pnpm lint` pass

## 5. Room body and session list

- [x] 5.1 Rewrite `src/panel/components/PokerRoom.vue` as the renderer root: store for `roomId`, `view` ref for list or session, reset to the list when `roomId` changes, and `archived` passed down; verify `pnpm typecheck` passes
- [x] 5.2 Add `src/panel/components/SessionList.vue`: Active and Completed groups with the row contents of the session list requirement, the empty state with "No sessions yet" / "Henüz oturum yok", New session and Add demo sessions, and no actions when archived; replace `room.empty` with the new keys in both `en` and `tr` in `src/panel/i18n.ts`; verify `pnpm typecheck` and `pnpm lint` pass
- [x] 5.3 Add `src/panel/components/SessionForm.vue` as an `NModal` with the title, deck presets, custom cards as closable tags with an inline card input that keeps focus, with the validation messages from `validateCustomCard` and `validateDeck`, the "?" and coffee options and a card preview; creating switches to the new session; add its `en` and `tr` keys; verify `pnpm typecheck` and `pnpm lint` pass
- [x] 5.4 Update `README.md` to describe the session list, the moderator and voter flow, and that session state is in-panel demo data until the backend change; verify it no longer says the room body is empty
- [x] 5.5 Redesign the session list as design.md (Session list) describes: `ActiveSessionCard.vue` and `CompletedSessions.vue`, with their `en` and `tr` keys, replacing the plain lists; verify `pnpm typecheck`, `pnpm lint` and `pnpm build` pass

## 6. Session screen

- [x] 6.1 Add `src/panel/components/SessionView.vue`: `NPageHeader` with title, deck and moderator, a focusable back button, Join, Leave, voter/observer switch and End session with `NPopconfirm`, and the `NGrid responsive="self"` two columns; hide every action in a completed session or an archived room; add its `en` and `tr` keys; verify `pnpm typecheck` and `pnpm lint` pass
- [x] 6.2 Add `src/panel/components/ItemList.vue`: item rows with state tags and the estimate, the active item marked, the estimated count, moderator-only Vote as a visible icon button on rows other than the active one, Edit and Delete (Delete disabled for the active item) in the row `NDropdown`, inline delete confirmation and inline edit in the row, and the inline add row with the keyboard behaviour in design.md (Items are added and edited inline), with no modal; add its `en` and `tr` keys; verify `pnpm typecheck` and `pnpm lint` pass, and `grep -n NModal src/panel/components/ItemList.vue` finds nothing
- [x] 6.3 Add `src/panel/components/ParticipantList.vue`: one list with the moderator on top and observers at the bottom, initials avatars, the current member as "You", crown and eye icon marks for the moderator and observers, voted marks without values, the voted count, and the moderator's per-row make voter / make observer actions; add its `en` and `tr` keys; verify `pnpm typecheck` and `pnpm lint` pass

## 7. Voting

- [x] 7.1 Add `src/panel/components/VotingPanel.vue`: the active item card with state, the description clamped with a keyboard-reachable show more, the previous estimate during a re-vote, the waiting and add-an-item states, and the completed result; moderator Reveal (disabled with no votes) and Skip; add its `en` and `tr` keys; verify `pnpm typecheck` and `pnpm lint` pass
- [x] 7.2 Add `src/panel/components/CardDeck.vue`: one `NButton` per card with `aria-pressed`, pick, change and take back, the coffee icon with an accessible label, and for observers the observing line with Become a voter; not shown to members who have not joined; add its `en` and `tr` keys; verify `pnpm typecheck` and `pnpm lint` pass
- [x] 7.3 Add `src/panel/components/RevealSummary.vue`: distribution rows with `NProgress`, counts and names, most voted and average with `NStatistic`, and for the moderator the estimate `NSelect` prefilled from `summarize` (empty on a tie), Save estimate, Vote again and Skip; add its `en` and `tr` keys; verify `pnpm typecheck` and `pnpm lint` pass
- [x] 7.4 Redesign the session screen, the new session form and the active session card as design.md (Screens and Naive UI components) describes, around a shared `PokerCard.vue`; verify `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build` pass
- [x] 7.5 Replace `ParticipantList.vue` with a table in the voting card: `PokerTable.vue` and `TableSeat.vue` as design.md (Table) describes; verify `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build` pass
- [x] 7.6 Seat everyone in one row behind the table, observers marked in the warning color, and make the session screen one column, as design.md (Table, One column) describes; verify `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build` pass
- [x] 7.7 Settle the item on the table: `TableResult.vue` with the most voted cards to save from, vote again and skip; avatars colored by role; observers marked by the eye alone; as design.md (Table) describes; verify `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build` pass
- [x] 7.8 Show every voted card on the table with its count, most voted highlighted, and remove the list below the table (`RevealSummary.vue`); verify `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build` pass
- [x] 7.9 Let the moderator save any voted regular card, and add a demo session with 15 participants and one waiting for its next item; verify `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build` pass

## 8. Verification and changeset

- [x] 8.1 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; verify all pass
- [x] 8.2 Add a changeset in `.changeset/` for the changed panel entry; verify the file exists and names `plan-poker` with the chosen bump type

## 9. Pull request

- [ ] 9.1 Commit the remaining work, push the branch, and open a pull request against `main`, with the title and description in English; verify the pull request exists
