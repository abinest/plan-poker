# plan-poker

An abinest plugin that adds a Planning poker room type. It has:

- a **server entry** (`src/plugin.ts`) that registers the `poker` room type, so project admins can create Planning poker rooms in a workspace,
- a **panel entry** (`src/ui.ts`) that names the room type in English and Turkish and renders the room body, which is empty for now,
- **Prisma storage** in the plugin's own Postgres schema `p_plan_poker`, with no models yet.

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
