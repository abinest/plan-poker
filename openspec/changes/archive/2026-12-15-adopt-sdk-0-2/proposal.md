# Proposal

## Why

The abinest SDKs and CLI 0.2.0 are released, and plan-poker cannot ship on them yet. The code already uses the 0.2.0 APIs through a local link to the SDK checkout, but `package.json` still asks for `^0.1.0`, the committed lockfile points at that local checkout, and CI has failed on every run since the session UI landed. `abinest pack` 0.2.0 also refuses a plugin without listing information. While moving to 0.2.0, the plugin adopts the room URL query it introduces, so a poker session gets its own link that survives a reload and works with the browser's back and forward buttons.

## What Changes

- `@abinest/plugin-sdk-server`, `@abinest/plugin-sdk-panel`, `@abinest/cli`, `@abinest/eslint-config` and `@abinest/tsconfig` move to `^0.2.0`. The lockfile is regenerated against the registry, with no local link and no pnpmfile checksum, so `pnpm install --frozen-lockfile` passes in CI.
- `plugin.json` gains the listing fields `name`, `description` and `category` (`project-management`), and `engines.core` and `engines.sdk` become `^0.2.0`. The plugin already needs a 0.2.0 host for plugin rooms, realtime channels and user lookups.
- The repository gains `icon.png` and a `screenshots/` folder, which `abinest pack` checks and the registry takes the listing images from. The icon is the plugin's own: three face-down cards with the abinest logo on their backs. The screenshot is the plugin template's placeholder for now and must be replaced before the plugin is listed in the registry.
- A poker session gets its own link: the room URL with `?session=<id>`. Opening a session, the back link and opening a new session change the URL, so a reload keeps the open session, a copied link opens the same session for another member, and the browser's back and forward buttons move between the list and sessions.
- A link to a session that does not exist in the room, because it was deleted, its id is wrong or it belongs to another room, shows "Session not found" with an action back to the list, instead of a load failure with a retry.
- Switching to another poker room shows what that room's URL names: its list, or the session its link names.
- The room renderer declares the `query` prop the 0.2.0 host passes, so it no longer leaks onto the room body's root element as an attribute.
- No server route, storage or database change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `poker-room`: the plugin describes itself on the host's plugins page with a name, a description and a category.
- `poker-session`: a session can be opened by its link; a link to a missing session shows a not-found state; switching rooms shows what the target room's link names instead of always its list.

## Impact

- Dependencies and tooling: `package.json`, `pnpm-lock.yaml`, `plugin.json`, new `icon.png` and `screenshots/`. The local `.pnpmfile.cjs` link must be off when the lockfile is regenerated.
- Panel: `src/panel/components/PokerRoom.vue` reads the open session from the `query` prop and navigates with `ctx.navigation.openRoom`; `src/panel/store/room-store.ts` tells a missing session apart from a failed load; a not-found state for the session screen; new `en` and `tr` texts.
- Tests: the store's not-found handling and the mapping between the URL query and the shown screen.
- Server: none. `GET /session` already answers `404 SESSION_NOT_FOUND` for a session outside the requested room.
- Docs: README gains the listing information and the session link.
- CI: install, typecheck, tests, build and `abinest pack` pass again.
- No changeset: the plugin has never been released, so this change is part of the initial release, 0.1.0, and `CHANGELOG.md` gets a hand-written entry for it.
