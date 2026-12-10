# Design

## Context

The panel entry registers one room renderer, `src/panel/components/PokerRoom.vue`, which shows a static `NEmpty`. The host passes it `roomId`, `roomType` and `archived`, and may reuse the same component instance when the member switches between poker rooms. The panel SDK gives a plugin `api`, `t`, `locale` and `realtime` through `usePluginContext()`, but no current user, and `UserChip` exists in the SDK package but is not exported from its index.

The repository has two TypeScript projects, server (`NodeNext`) and panel (`Bundler`, DOM), and ESLint applies the Vue parser and the panel project to the panel files. The two projects disagree on relative import extensions, so a file both compile must have no relative imports. `node --test` runs `test/**/*.spec.ts` with type stripping; there is no panel test runner.

The behaviour is defined in the delta specs (`poker-room`, `poker-session`, `poker-voting`); this document covers how it is built. See proposal.md for why the work is UI only.

## Goals / Non-Goals

**Goals:**
- Build every screen and state of the specs in Vue with Naive UI, on the default themes.
- Keep the session rules in one pure module whose state shape and actions match what the plugin API will later serve, so the backend change swaps the store's data source and keeps the components.
- Test the rules with the existing `node --test` setup.

**Non-Goals:**
- Server routes, Prisma models, realtime events, persistence across reloads.
- Real member identities, avatars or profile previews.
- A panel component test runner.
- Timers or simulated latency for fake voters.

## Decisions

### File layout and TypeScript projects

Server, panel and shared code live in their own folders. `abinest build` bundles the fixed paths `src/index.ts` (server) and `src/ui.ts` (panel), so those two stay as thin entry files that re-export from their folder.

```
src/
  index.ts                    server entry: re-exports src/server
  ui.ts                       panel entry: re-exports src/panel
  shared/
    poker-model.ts            pure rules: types, actions, reducer, selectors (no imports)
  server/
    plugin.ts                 definePlugin, room type registration
    db.ts                     Prisma client factory
    generated/                Prisma client output (git-ignored)
  panel/
    index.ts                  definePanelPlugin: catalogs and the room renderer
    i18n.ts                   en + tr catalogs (new keys)
    vue-shim.d.ts
    composables/
      use-members.ts          names and initials, the current member as "You"
      use-deck-labels.ts      deck names and accessible card names
      use-avatar-style.ts     avatar colors by role
    store/
      room-store.ts           reactive store over poker-model, one per roomId
      demo-data.ts            fake members, current member, demo sessions, fake votes
    components/
      PokerRoom.vue           renderer root: store per room, navigation, archived flag
      SessionList.vue         header, groups, empty state
      ActiveSessionCard.vue   one open session: current vote, progress, people
      CompletedSessions.vue   past sessions as a table, stacked when narrow
      SessionForm.vue         new session modal (title, deck, custom cards)
      SessionView.vue         header, voting, items
      ItemList.vue            items, status cards, inline add and edit, moderator item actions
      VotingPanel.vue         active item, waiting, revealed, completed result
      PokerTable.vue          members in a row behind the table, what lies on it
      TableSeat.vue           one member: avatar, name, marks, card, role menu
      ItemDescription.vue     active item description, three lines with show more
      CardDeck.vue            card buttons for the current voter
      PokerCard.vue           one drawing of a card: face up, face down, empty slot
      TableResult.vue         voted cards with counts, average, vote again and skip on the table
test/
  plugin.spec.ts
  poker-model.spec.ts
```

`tsconfig.json` (server, `NodeNext`) covers `src` except `src/ui.ts` and `src/panel/**`; `tsconfig.ui.json` (panel, `Bundler`, DOM) covers `src/ui.ts` and `src/panel/**`; the ESLint `PANEL_FILES` list is the same panel set, so panel files are linted and type-checked only as panel code. `src/shared/poker-model.ts` has no imports, so both projects compile it: the panel imports it as `../shared/poker-model` without an extension, the server will import it with `.js`, and the test imports it as `../src/shared/poker-model.ts`. The Prisma client is generated into `src/server/generated`, because only the server uses it.
- *Alternative:* put the store inside `PokerRoom.vue`. Rejected: the store holds the per-room map and the demo seeding, and is the one file the backend change replaces; mixing it into the renderer makes that swap larger.
- *Alternative:* put the rules in `src/panel/` too. Rejected: they could not be tested, because the test project cannot import panel files, and the server will reuse them.
- *Alternative:* keep everything flat in `src/`. Rejected: server, panel and shared code would mix, and the TypeScript and ESLint projects would need per-file lists instead of one folder each.

### One pure reducer for the session rules

`src/shared/poker-model.ts` defines the state and one `reduce(state, actorId, action)` function that returns the next state or an error code (`not-moderator`, `not-open`, `invalid-title`, `item-active`, ...). It never mutates its input. The actions are the future API commands:

| Action | Who | Effect |
|---|---|---|
| `createSession { title, deck }` | member | new open session, actor is moderator and voter |
| `endSession` | moderator | `completed`, active item restored |
| `join` / `leave` | member / non-moderator participant | add as voter / remove and drop vote |
| `setRole { userId, role }` | self, or moderator for anyone | voter <-> observer, drop vote on observer |
| `addItem` / `editItem` / `deleteItem` | moderator | item list changes; active item cannot be deleted |
| `startVote { itemId }` | moderator | interrupts the active item, picked item to `voting` |
| `castVote { card \| null }` | voter | set or clear the actor's vote |
| `reveal` | moderator | needs one vote; `voting` -> `revealed` |
| `revote` | moderator | drop votes; `revealed` -> `voting` |
| `saveEstimate { card }` | moderator | `estimated`, no active item |
| `skip` | moderator | `skipped`, no active item |

Selectors derive what screens need: `summarize(deck, votes)` returns the distribution in deck order, the most voted cards and the average; `isNumericDeck(deck)`; `sessionTotals(session)` for the list rows; `validateCustomCard(cards, value)` and `validateDeck(deck)` for the form.
- *Alternative:* methods directly on reactive objects in the store. Rejected: the rules would be untestable without Vue and could not move to the server.

### State shape

```ts
type Card = string;                         // "?" and "coffee" are the special cards
interface Deck { preset: "fibonacci" | "tshirt" | "custom"; cards: Card[]; question: boolean; coffee: boolean }
type ItemStatus = "pending" | "voting" | "revealed" | "estimated" | "skipped";
interface Item {
  id: string; title: string; description: string | null;
  status: ItemStatus; estimate: Card | null;
  before: { status: "pending" | "estimated" | "skipped"; estimate: Card | null } | null; // set while voting/revealed
}
interface Participant { userId: string; role: "voter" | "observer" }
interface Session {
  id: string; title: string; deck: Deck; moderatorId: string;
  status: "open" | "completed"; createdAt: string; endedAt: string | null;
  participants: Participant[]; items: Item[];
  activeItemId: string | null; votes: Record<string, Card>;   // votes of the active item only
}
interface RoomState { sessions: Session[] }
```

`Item.before` is how an interrupted or re-voted item returns to its previous state, and how "previous estimate" is shown during a re-vote. `votes` holds only the active item's votes, because the specs keep no vote history.

`viewSession(session, viewerId)` is the only way components read a session. While the active item is in `voting`, it replaces other members' vote values with a `voted` flag, so the components already consume the redacted shape the server will send and cannot leak a value by accident.

### Item and session state

```mermaid
stateDiagram-v2
    state before <<choice>>
    [*] --> pending: addItem
    pending --> voting: startVote
    estimated --> voting: startVote (before = estimated)
    skipped --> voting: startVote (before = skipped)
    voting --> revealed: reveal (>= 1 vote)
    revealed --> voting: revote
    revealed --> estimated: saveEstimate
    voting --> skipped: skip
    revealed --> skipped: skip
    voting --> before: startVote other item / endSession
    revealed --> before: startVote other item / endSession
    before --> pending
    before --> estimated
    before --> skipped
```

A session is `open` until `endSession`, then `completed`; every action other than reading fails on a completed session. A member is not joined, a voter or an observer: `join` makes a voter, `setRole` toggles voter and observer, `leave` removes a non-moderator.

### Store, demo data and identity

```mermaid
flowchart LR
    subgraph Panel
        PR[PokerRoom.vue<br/>props: roomId, archived<br/>view: list / session id] -->|useRoomStore roomId| ST[store/room-store.ts<br/>Map roomId -> shallowRef RoomState]
        ST -->|reduce state, me, action| PM[shared/poker-model.ts]
        ST -->|seed, fake votes, me| DM[store/demo-data.ts]
        PR --> SL[SessionList / SessionForm]
        PR --> SV[SessionView]
        SV --> IL[ItemList]
        SV --> VP[VotingPanel]
        VP --> CD[CardDeck]
        VP --> TR[TableResult]
        VP --> PT[PokerTable]
        PT --> TS[TableSeat]
        SL & SV & IL & VP & PT -->|dispatch action| ST
        ST -->|viewSession state, me| SV
    end
    API[(plugin API + realtime<br/>later change)] -.replaces.-> DM
```

`room-store.ts` keeps a module-level `Map<roomId, ShallowRef<RoomState>>`, so a room keeps its sessions across room switches within one page load and loses them on reload, as the specs require. `useRoomStore(() => roomId)` takes a getter, so it follows the room when the host reuses the component, and returns the state, `me`, `view(sessionId)` (the `viewSession` of the current member), `addDemoSessions()` and `dispatch(action)`, which calls `reduce` and replaces the ref on success. Components hide controls the member may not use, so an error code from `reduce` means a bug; `dispatch` logs it with `console.warn` and shows a generic `useMessage` error.

`demo-data.ts` defines the current member (`me`, shown as the translated "You") and fourteen fake members with fixed names. After `createSession`, the store adds three fake voters. After `startVote` and `revote`, it dispatches `castVote` for every fake voter with a card from the deck's regular cards, chosen from the item id so the same item gets the same votes. `addDemoSessions()` builds the demo sessions the spec names through `reduce` calls, so they obey the same rules: an open Fibonacci session moderated by a fake member with an item in voting, an open T-shirt session moderated by `me` with a revealed item, a completed Fibonacci session with estimated and skipped items, an open session of 15 moderated by `me` with an item in voting, and an open custom-deck session moderated by `me` that waits for its next item.

The demo hook is the only part the backend change removes: `dispatch` will call `api.post`, and `realtime.on` and `onReconnect` will refresh the state.
- *Alternative:* fake voters vote one by one on a timer, to show progress. Rejected for now: timers would need cancelling on room switch and unmount, for a demo-only effect.

### Navigation inside the renderer

`PokerRoom.vue` holds `view: { kind: "list" } | { kind: "session"; id }` in a ref and watches `roomId`: on change it sets `view` back to the list. The new session form is an `NModal` over the list, not a view of its own, so cancelling returns to exactly where the member was. Items are added and edited inline (see the next decision). Creating a session switches `view` to it. Nothing touches the host URL; the SDK has no routing API for plugins.

### Items are added and edited inline

A moderator usually adds 5 to 15 items in a row at the start of a session, so adding must not open and close a dialog per item. The item list ends with an add row for the moderator in an open session:

- An `NInput` for the title (maxlength 120) with the placeholder "Add an item" and an add `NButton` with `PlusIcon` and an `aria-label`, disabled while the title is blank. Enter adds the item, clears the input and keeps focus in it, so the next title can be typed at once. Escape clears the input.
- A text `NButton` "Add description" under it opens an `NInput type="textarea"` (autosize, maxlength 1000). In the textarea Enter is a new line and Ctrl/Cmd+Enter adds the item. After adding, the description closes again.
- Edit, from the row's `NDropdown`, turns that row into the same two fields with Save and Cancel `NButton`s. Enter in the title saves, Escape cancels. One row is in edit at a time; opening another edit cancels the first. After save or cancel, focus returns to the row's action button.
- A rejected title (blank after trimming) keeps the input as it is and shows the `NInput` error status with the reason under it.

In a completed session, an archived room or for other members, the add row and the Edit and Delete actions are not rendered.
- *Alternative:* an `NModal` item form for add and edit. Rejected: one dialog per item slows down the session's most frequent action and hides the list the moderator is building.
- *Alternative:* a bulk add textarea, one item per line. Rejected for now: it has no room for descriptions and needs its own preview; the inline row keeps a single pattern for add and edit.

### Screens and Naive UI components

| Area | Components |
|---|---|
| Empty room | existing `NEmpty` + `SpadeIcon`, `NButton` "New session", text `NButton` "Add demo sessions" |
| Session list | centered, at most 960px. Active: a responsive grid of `NCard`s with the current item, vote progress with one `PokerCard` slot per voter, a `NProgress` of estimated items, overlapping `NAvatar`s and the moderator. Completed: an `NTable` with items, points and end date (`Intl.DateTimeFormat` with the panel locale), stacking into labelled rows in a narrow room with a container query. The whole card or row opens the session; the title button is the keyboard target |
| New session | `NModal preset="card"` + `NForm`; `NInput` (maxlength 80, show-count); `NRadioGroup` for the deck, each `NRadio` styled as a clickable tile that draws its cards; custom cards as closable `NTag`s with an `NInput` and Add button that keeps focus, checked with `validateCustomCard`; two `NCheckbox` for "?" and coffee; a preview row of `PokerCard`s |
| Session header | a back text `NButton` above the title (`NPageHeader`'s `@back` is a `div` that cannot be focused); the title, with a `NTag` when completed; actions on the right: Join / Leave / role switch, and "End session" in an `NPopconfirm` that moves focus to Cancel |
| One column | centered, at most 960px; the voting card, then the item card. Starting a vote from an item scrolls the voting card into view and focuses it |
| Items | `NCard` with `n of m estimated` and a thin `NProgress` on top; `NList` rows led by a `PokerCard` that shows the state (estimate, face down while voted, chart once revealed, empty when pending or skipped) with the state written under the title; the active row is a tinted, bordered block; moderator: a visible icon `NButton` with a tooltip to start the vote (not on the active row; a replay icon for an estimated or skipped item), and a per-row `NDropdown` (Edit, Delete; Delete asks inside the row, with focus on Cancel, because a popconfirm on a dropdown option cannot be reached by keyboard), inline edit in the row, and the inline add row in the card footer |
| Active item | one `NCard`: title, state `NTag`, description clamped to three lines with a "Show more" `NButton` when it is cut off (`NEllipsis` expands only on a click that the keyboard cannot reach), "Previous estimate" `NText` during a re-vote; then the table, then the member's cards or the result |
| Table | no participant panel: members in one row, scrolling sideways when crowded, behind a table drawn with theme colors: moderator first, voters, observers last. Each seat: `NAvatar` colored by role (moderator info, voter primary, observer warning), name, `CrownIcon` in the info color for the moderator, a `PokerCard` on the table, and for the moderator a small `NButton` + `NDropdown` to change the role. Observers sit in the same row with a dashed warning-colored avatar and an `EyeIcon` with a tooltip where the card would be. Cards are dealt face down one after another and turn over on reveal; all animation is off under reduced motion. In the middle of the table: waiting text, or the voted count with Reveal and Skip, or the result (`TableResult`: every voted card turned over in deck order with its count at the bottom, the most voted in the primary color and the others faded; for the moderator every voted regular card is a button that saves the estimate; then Vote again and Skip), or the completed result. When every vote agrees, the table edge brightens, the cards hop and a `PartyPopperIcon` line says so |
| Cards | `NFlex wrap` of card-sized `NButton`s, `type="primary"` and lifted when picked, `aria-pressed`, a "Your pick" line under the cards so the choice does not rely on color, coffee shown with `CoffeeIcon` and an `aria-label`; observers see `NAlert` with "Become a voter"; members who have not joined see a line asking them to join |
| Waiting / completed | text in the middle of the table: waiting or add-item; completed: estimated count and total |

All texts come from `usePluginI18n<typeof en>()`; `tr` is typed as `typeof en`, so a missing key fails `pnpm typecheck`. Icons are from `@lucide/vue`, already a dependency. No `themeOverrides`. Naive UI has no playing card, so `PokerCard.vue` draws one; it and the few other custom styles take every color from `useThemeVars()`, so both default themes apply.
- *Alternative:* `NDynamicTags` for custom cards. Rejected: it closes its input after every card, so an 8-card deck needs 8 clicks on the trigger; the inline input keeps focus, like the inline item row.
- *Alternative:* `NRadioGroup` of `NRadioButton` for the cards. Rejected: a radio cannot be unselected, and the spec lets a voter take a card back.
- *Alternative:* two columns with the items beside the table. Rejected: the table needs the full width to seat everyone in one row.

### Number rules

A deck is numeric when every regular card matches `^\d+(\.\d+)?$`. The average is the mean of the numeric votes, rounded to one decimal and formatted with the panel locale. The most voted cards ignore "?" and coffee; only the most voted cards can be saved as the estimate. List totals and the completed result sum the estimates of estimated items in numeric decks.

## Risks / Trade-offs

- [Releasing this version would give users a planning poker that shares nothing between members] → The changeset is still required because the panel entry changes, but the release waits for the backend change; the proposal and the demo action say the data is demo data.
- [The state shape guessed now may not fit the server] → It is kept to what the specs need, the components read it only through `viewSession`, and the backend change can adapt the module and its tests in one place.
- [A module-level map grows with every room opened in one page load] → Each room holds only its demo sessions; acceptable for a demo store that the backend change removes.
- [Without `UserChip`, people do not look like message authors in the panel] → Initials avatars and fake names for now; switch to `UserChip` when the SDK exports it and real user ids exist.
- [No panel test runner, so component logic is untested] → Keep rules in `poker-model.ts` and test them; components only render `viewSession` results and dispatch actions.

## Migration Plan

Panel-only change with no stored data. Rollback is reverting the commit; nothing on the server or in the database changes.

## Manual verification

Done by a person against a local abinest host after implementation; not tracked as tasks.

- Empty room in `en` and `tr`: spade icon, "No sessions yet" / "Henüz oturum yok", New session and Add demo sessions. Archived empty room: neither action.
- New session: required title, Fibonacci default, T-shirt, custom deck with too few, duplicate and 5-character values, "?" and coffee toggles, cancel.
- As moderator: add five items in a row with Enter only, add one with a description using Ctrl/Cmd+Enter, edit an item inline and cancel another with Escape, delete an item; pick an item out of order; reveal with partial votes; distribution, most voted and average; on a tie both cards lie on the table; save by selecting a card; vote again; skip; re-vote an estimated item and see the previous estimate; interrupt a vote by picking another item; end the session and see it under Completed.
- In the demo session moderated by a fake member: not joined view, join, pick and change and take back a card, switch to observer and back, leave.
- As moderator, make a fake voter an observer and back.
- Completed session: no controls, estimated count and total.
- Narrow room body: the columns stack with items first.
- Light and dark themes; keyboard only: cards, dropdowns, modals and the back link are reachable and focus is visible.
- Switch between two poker rooms from inside a session: the other room's list is shown, and returning to the first room keeps its sessions until reload.
