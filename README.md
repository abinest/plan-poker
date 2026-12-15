# plan-poker

An abinest plugin that adds a Planning poker room type. It has:

- a **server entry** (`src/index.ts`, code in `src/server/`) that registers the `poker` room type, so project admins can create Planning poker rooms in a workspace, and serves the session routes and live channels,
- a **panel entry** (`src/ui.ts`, code in `src/panel/`) that names the room type in English and Turkish and renders the room body,
- **shared code** (`src/shared/`): the session rules, which the server enforces and the panel reads, and the shapes of requests, responses and live events,
- **Prisma storage** in the plugin's own Postgres schema `p_plan_poker`: sessions, participants, items and votes.

## How a poker room works

A poker room lists its voting sessions, active and completed. Any member can open a session with a title and a deck (Fibonacci, T-shirt or a custom deck, each with optional "?" and coffee cards) and becomes its moderator.

- Members join a session as voters. A voter can switch to observer and back; the moderator can make anyone an observer. Observers do not vote.
- Leaving, or becoming an observer, takes a member's card back while the item is being voted. After reveal the card stays in the result.
- The moderator adds the items to estimate, picks which one is voted, reveals the cards, and saves the final estimate, votes again, or skips the item. An estimated item can be voted again.
- After reveal everyone sees the vote distribution, plus the average for a numeric deck.
- The moderator ends the session; a completed session is read-only.

Sessions are stored on the server and shared by everyone who can see the room. Changes reach the other members' screens without a reload, and nobody receives another member's card before reveal. Members are shown with their profile photo and their name, or their email when they have no name.

Each session has its own link: the room URL with `?session=<id>`. Opening a session, opening a new one and the back link add a browser history entry, so a reload keeps the open session, the back and forward buttons move between the list and sessions, and a copied link opens the same session for any member who can see the room. A link to a session that does not exist in that room, such as one from another room, shows "Session not found" with a way back to the list.

## Routes and live channels

Routes live under `/api/v1/ext/plan-poker`. Each one names its poker room (`roomId`), and the server checks every action with the same rules the panel shows.

| Route                                               | Purpose                          |
| --------------------------------------------------- | -------------------------------- |
| `GET /sessions`, `GET /session`                     | The room's list and one session  |
| `POST /session/{create,end,join,leave,role}`        | The session and its participants |
| `POST /item/{add,edit,delete}`                      | The items to estimate            |
| `POST /vote/{start,cast,reveal,restart,estimate,skip}` | The vote on one item          |

Each `POST` answers with the caller's view of the session. After storing a change the server publishes on two channels:

- `room`: `session.summary`, the session's row in the list, when that row changed.
- `session`, one instance per session: a named event such as `vote.cast`, with a patch and the session's new revision. A screen that misses a revision, or reconnects, loads the session again.

Bodies, responses and event shapes are in [`src/shared/poker-api.ts`](./src/shared/poker-api.ts).

New to plugins? Start with the [quickstart](https://abinest.github.io/docs/plugins/quickstart). The [manifest reference](https://abinest.github.io/docs/plugins/manifest) describes each `plugin.json` field.

## Listing information

The plugins page describes the plugin with these items:

| Item                    | Value                                         | Limit                                |
| ----------------------- | --------------------------------------------- | ------------------------------------ |
| `name` in `plugin.json` | Planning Poker                                | 80 characters                        |
| `description`           | one sentence on what the plugin does          | 200 characters                       |
| `category`              | `project-management`                          | one                                  |
| `icon.png`              | three face-down cards with the abinest logo   | PNG, 256 KiB                         |
| `screenshots/`          | `placeholder.png`, from the plugin template   | 1 to 8 PNG or WebP files, 2 MiB each |

The screenshot is a placeholder. Replace it with real screenshots before the plugin is listed in the registry. `pnpm run pack` fails if an item is missing or invalid, but it cannot tell a placeholder from the real thing.

`pack` only checks the images; they are not in the archive. The registry copies `icon.png`, `screenshots/` and `CHANGELOG.md` from this repository at the tag of the newest stable release.

Keep `engines.core` at `^0.2.0` or later: older hosts reject a manifest with these fields.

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

To work against a local abinest checkout instead of the published SDKs, a gitignored `.pnpmfile.cjs` can link `@abinest/cli`, `@abinest/plugin-sdk-panel` and `@abinest/plugin-sdk-server` to it. While it is in place, `pnpm install` writes `link:` paths and a `pnpmfileChecksum` into `pnpm-lock.yaml`, and CI's `pnpm install --frozen-lockfile` fails on them. Never commit that lockfile: move `.pnpmfile.cjs` aside and run `pnpm install` again before committing a lockfile change.

## Release

1. Add a changeset with `pnpm changeset`, pick the bump type and write the summary. Commit the generated file.
2. Run `pnpm changeset:version`. It updates `package.json` and `CHANGELOG.md`, and sets the `plugin.json` version to the same value.
3. Commit: `git commit -am "Release X.Y.Z"`. The working tree must be clean.
4. Run `pnpm release`. It stops if the `package.json` and `plugin.json` versions differ, then creates the `X.Y.Z` tag and pushes `HEAD` and the tag.
5. [`release.yml`](./.github/workflows/release.yml) calls the shared workflow in [`abinest/gh-actions`](https://github.com/abinest/gh-actions). It attaches the archive and its checksum to the GitHub Release.

To get the plugin listed in the registry, add the `abinest-plugin` topic to the repository. See [Publishing to the registry](https://abinest.github.io/docs/plugins/publishing-to-registry).

## License

[Apache-2.0](./LICENSE)
