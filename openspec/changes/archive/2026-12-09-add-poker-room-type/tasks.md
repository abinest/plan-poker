# Tasks

## 1. Branch

- [x] 1.1 Create git branch `feat/add-poker-room-type` from the latest `origin/main`; verify `git branch --show-current` prints it

## 2. Remove the template demos

- [x] 2.1 Delete `src/contract.ts`, `src/PlanPokerButton.vue` and the header slot registration in `src/ui.ts`; verify no file imports them (`grep -r "contract\|PlanPokerButton" src` finds nothing)
- [x] 2.2 Remove the `/ping` route and the `/plan-poker` command from `src/plugin.ts`, keeping `runPrismaMigration`, the Prisma client creation and `stop`; verify `src/index.ts` still exports `createPlanPokerPlugin` and `createPlanPokerPrisma`
- [x] 2.3 Remove the `PlanPokerEntry` model from `prisma/schema.prisma` without adding a migration, as the `The plugin schema declares no models` requirement states, and run `pnpm run db:generate`; verify it succeeds and `prisma/migrations` holds only `migration_lock.toml`. If generate or the later typecheck fails on the empty schema, stop and update the change

## 3. Register the poker room type on the server

- [x] 3.1 Call `app.rooms.registerType({ type: "poker" })` in `start`; verify with the spec in 3.2
- [x] 3.2 Rewrite `src/plugin.spec.ts` as `test/plugin.spec.ts`, moving the server tests out of `src` and updating the test script, `tsconfig.spec.json` and the ESLint ignore to the new path: update the `PluginAppCtx` stub to the current SDK (`rooms`, `embeds`, `realtime`), drop the ping and command tests, and assert that `start` registers exactly the type `poker` and no routes or commands; verify `pnpm test` passes

## 4. Render the poker room in the panel

- [x] 4.1 Add `src/i18n.ts` exporting the `en` catalog (`room.poker`: "Planning poker", `room.empty`: "No round yet") and the `tr` catalog ("Planlama pokeri", "Henüz tur yok") typed as `typeof en`; verify removing a `tr` key fails `pnpm typecheck`
- [x] 4.2 Add `src/PokerRoom.vue` taking the renderer props and showing `NEmpty` with `SpadeIcon` in its `icon` slot and `t("room.empty")` through `usePluginI18n<typeof en>()`, without `themeOverrides`; verify `pnpm typecheck` passes
- [x] 4.3 In `src/ui.ts`, register the catalogs and the `poker` renderer with label `room.poker`, `SpadeIcon` and `PokerRoom`; verify `pnpm build` succeeds
- [x] 4.4 Update `README.md` to describe the poker room type instead of the template entries; verify it no longer mentions `/ping`, the slash command or the header button

## 5. Verification and changeset

- [x] 5.1 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; verify all pass
- [x] 5.2 Add a changeset in `.changeset/` for the shipped server entry, panel entry and schema change; verify the file exists and names `plan-poker` with the chosen bump type

## 6. Pull request

- [x] 6.1 Commit the remaining work, push the branch, and open a pull request against `main`, with the title and description; verify the pull request exists
