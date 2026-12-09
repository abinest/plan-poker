# Design

## Context

The host's `plugin-rooms` capability owns plugin rooms: a project admin creates a `PLUGIN` room with `pluginId` and `pluginRoomType` set, and the host stores it in its own database. The plugin declares types with `app.rooms.registerType` during `start`, and the panel draws the room body through `ctx.rooms.registerRenderer` during `setup`. The server SDK has no hook that tells a plugin a room of its type was created, so any plugin-side room state can only be created lazily, when the room is first read.

The repository is still the plugin template (see proposal.md - Why). `prisma/schema.prisma` holds only `PlanPokerEntry`, and `prisma/migrations` has no migration SQL.

## Goals / Non-Goals

**Goals:**
- Prove the plugin-room integration end to end: the type is offered, a room can be created, and its body is ours.
- Leave the storage setup in place for the round and vote model.

**Non-Goals:**
- Plugin-side room state, rounds, votes, realtime events and archived-room behaviour.
- Any change to the host or the SDKs.

## Decisions

### No plugin state in this step
An empty room has nothing to store, so the renderer draws a static empty state and calls no plugin route.
- *Alternative:* a room-scoped `GET` route that lazily upserts a `PokerRoom` row keyed by `roomId`. Rejected for now: the row would hold only the id, and its shape would be decided before the round model it exists to serve. Step 2 adds it, together with the check that `req.room.plugin.id` is `plan-poker`, because the host passes rooms of other plugins to room-scoped routes too.

### Room type `poker`
The pair `plan-poker`/`poker` is already unique per plugin, and users see the translated label, never the type. Repeating the plugin id in the type (`plan-poker`) adds nothing.

### Remove the template demos, keep the storage setup
`/ping`, `contract.ts`, the `/plan-poker` command, `PlanPokerEntry` and the header button go. The header button in particular is mounted in every room header, chat rooms included, and would confuse members. `"storage": true`, `db.ts`, `runPrismaMigration` and the Prisma client lifecycle in `start`/`stop` stay, because step 2 needs them and removing them now would only be undone.
- *Alternative:* keep `PlanPokerEntry` until step 2 so the schema is never empty. Used only if an empty schema breaks generate or typecheck (see Risks).

### Catalogs as typed TypeScript modules
`src/i18n.ts` exports the `en` catalog as a const object and the `tr` catalog typed as `typeof en`, so a key missing from `tr` fails typecheck. Both live in one file because the server and panel TypeScript projects both compile it, and they disagree on import extensions, so `tr` cannot import from a sibling `en` module. The component uses `usePluginI18n<typeof en>()`, so an unknown key fails typecheck too. The renderer label is the key `room.poker`, and the empty state text is `room.empty`.
- *Alternative:* JSON catalogs. Rejected: they lose the key typing that `usePluginI18n` offers.

### One room component, props declared but unused
`PokerRoom.vue` declares the host's renderer props (`roomId`, `roomType`, `archived`) so it satisfies `PanelRoomRendererComponent`, but draws nothing from them yet. It holds no state, so a room switch cannot leave stale content behind. The body is Naive UI `NEmpty` with `SpadeIcon` from `@lucide/vue` in its `icon` slot and the translated line as its description. It keeps the default light/dark themes and sets no `themeOverrides`.

### Tests cover the server registration only
The server spec asserts that `start` registers exactly the type `poker` and no routes or commands. The panel has no test runner in this repository (`node --test` runs only the server tests in `test/**/*.spec.ts`), so the renderer and catalogs are checked by typecheck and the manual verification below. The test stub of `PluginAppCtx` is updated to the current SDK shape (`rooms`, `embeds`, `realtime`).

## Risks / Trade-offs

- [Prisma schema with no models may fail `prisma generate` or leave a client that the typecheck rejects] → Run `pnpm typecheck` right after removing the model. If it fails, stop and update the change: the `The plugin schema declares no models` requirement must be revised first, because the model removal is defined there.
- [Installs that ran the template already have a `PlanPokerEntry` table in `p_plan_poker`] → No migration was ever committed, so there is nothing to roll back. A leftover table is dropped only by uninstalling with `purgeData`.
- [Removing `/ping` and `/plan-poker` breaks anyone relying on the template demos] → The plugin is unreleased (`0.1.0`, no tag), so no install depends on them.

## Manual verification

Done by a person against a local abinest host after implementation; not tracked as tasks.

- Install the built plugin, enable it, and create a Planning poker room as a project admin.
- Open the room with the panel locale `en` and `tr`: the header shows the room name, the body shows the spade icon and "No round yet" / "Henüz tur yok".
- Open an archived poker room: the same empty body.
- Switch between two poker rooms: no content from the previous room remains.
- Check the room in both the light and the dark theme.
- Disable the plugin: its type disappears from the room type list and its rooms disappear from the directory.
