# plan-poker

An abinest plugin that adds a Planning poker room type. It has:

- a **server entry** (`src/index.ts`, code in `src/server/`) that registers the `poker` room type, so project admins can create Planning poker rooms in a workspace,
- a **panel entry** (`src/ui.ts`, code in `src/panel/`) that names the room type in English and Turkish and renders the room body,
- **shared session rules** (`src/shared/poker-model.ts`) that the panel uses now and the server will use once it stores sessions,
- **Prisma storage** in the plugin's own Postgres schema `p_plan_poker`, with no models yet.

## How a poker room works

A poker room lists its voting sessions, active and completed. Any member can open a session with a title and a deck (Fibonacci, T-shirt or a custom deck, each with optional "?" and coffee cards) and becomes its moderator.

- Members join a session as voters. A voter can switch to observer and back; the moderator can make anyone an observer. Observers do not vote.
- The moderator adds the items to estimate, picks which one is voted, reveals the cards, and saves the final estimate, votes again, or skips the item. An estimated item can be voted again.
- After reveal everyone sees the vote distribution, plus the average for a numeric deck.
- The moderator ends the session; a completed session is read-only.

**Demo data for now.** Sessions live only in the member's browser tab, in memory, and are gone after a reload; other members do not see them. The current member and the other members are fake. An empty room offers "Add demo sessions" so every view can be tried. A later change stores sessions on the server and shares them in real time.

New to plugins? Start with the [quickstart](https://abinest.github.io/docs/plugins/quickstart). The [manifest reference](https://abinest.github.io/docs/plugins/manifest) describes each `plugin.json` field.

## Commands

| Command                   | Description                                          |
| ------------------------- | ---------------------------------------------------- |
| `pnpm build`              | Builds the plugin (`abinest build`)                  |
| `pnpm dev`                | Rebuilds on change (`abinest watch`)                 |
| `pnpm run pack`           | Produces `out/<id>-<version>.tgz` and `.sha256`      |
| `pnpm test`               | Runs the tests                                       |
| `pnpm lint` / `typecheck` | ESLint / type check                                  |
| `pnpm changeset`          | Adds a changeset                                     |
| `pnpm changeset:version`  | Bumps the version and CHANGELOG, syncs `plugin.json` |
| `pnpm release`            | Creates the `X.Y.Z` tag and pushes it to `origin`    |

Use `pnpm run pack`, not `pnpm pack`: the latter is pnpm's own command and builds an npm tarball.

Run `pnpm run db:generate` after a fresh clone and after every change to `prisma/schema.prisma`. `abinest` never generates the Prisma client for you. Create new migrations with `pnpm exec abinest migrate --create-only --name <name>`.

## Setup

The `@abinest/*` packages are on GitHub Packages. To install locally, sign in with a token that has `read:packages`:

```sh
export NODE_AUTH_TOKEN=<token>
echo "//npm.pkg.github.com/:_authToken=\${NODE_AUTH_TOKEN}" >> ~/.npmrc
pnpm install
```

See [Packages](https://abinest.github.io/docs/reference/packages) for details.

## Release

1. Add a changeset with `pnpm changeset`, pick the bump type and write the summary. Commit the generated file.
2. Run `pnpm changeset:version`. It updates `package.json` and `CHANGELOG.md`, and sets the `plugin.json` version to the same value.
3. Commit: `git commit -am "Release X.Y.Z"`. The working tree must be clean.
4. Run `pnpm release`. It stops if the `package.json` and `plugin.json` versions differ, then creates the `X.Y.Z` tag and pushes `HEAD` and the tag.
5. [`release.yml`](./.github/workflows/release.yml) calls the shared workflow in [`abinest/gh-actions`](https://github.com/abinest/gh-actions). It attaches the archive and its checksum to the GitHub Release.

To get the plugin listed in the registry, add the `abinest-plugin` topic to the repository. See [Publishing to the registry](https://abinest.github.io/docs/plugins/publishing-to-registry).

## License

[Apache-2.0](./LICENSE)
