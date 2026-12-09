# Proposal

## Why

plan-poker is still the plugin template: a ping route, a demo slash command and a header button that have nothing to do with planning poker. The host now supports plugin-owned `PLUGIN` rooms, so the first step is to give the plugin its own room type and an empty room body that later steps can fill with rounds and votes.

## What Changes

- The server entry registers the room type `poker` at start, so project admins can create Planning poker rooms in a workspace.
- The panel entry registers `en` and `tr` catalogs and a room renderer for `poker` with a translated label and a spade icon.
- The renderer shows an empty room: a centered icon and one line saying no round has started yet.
- **BREAKING** The template demo features are removed: `GET /ping`, the `/plan-poker` slash command, the `PlanPokerEntry` model and the room header button.
- Database work: the `PlanPokerEntry` model is removed from the Prisma schema. No migration or data backfill is added, because the plugin never committed a migration SQL file. The delta spec lists this change.
- The storage setup stays: `"storage": true`, the Prisma client factory and the migration call at start.
- The README describes the poker room type instead of the template.

## Capabilities

### New Capabilities
- `poker-room`: the Planning poker room type, its registration on server and panel, and what a member sees when opening such a room.

### Modified Capabilities

## Impact

- `src/plugin.ts`, `src/plugin.spec.ts`, `src/ui.ts`, `src/index.ts` (unchanged exports), new room component and catalog files.
- Removed: `src/contract.ts`, `src/PlanPokerButton.vue`, the `PlanPokerEntry` model in `prisma/schema.prisma`.
- No plugin-side state and no migration in this step.
- Requires a host that supports `rooms.registerType` and `rooms.registerRenderer` (abinest `plugin-rooms`).
