# `@apogee/cli`

High-speed terminal companion and Git commit hook integration for [Apogee](https://github.com/Sisstem88/Apogee) `.apogee` workspaces.

## Requirements

- **Node.js** 22+

## Usage

From a checkout of the Apogee repository:

```bash
npm run cli -- status --file /path/to/workspace.apogee
npm run cli -- add "Ship telemetry check" --core "Backend Core" --orbit focus --tags "cli,release"
npm run cli -- focus <task-id>
npm run cli -- done <task-id>
npm run cli -- hook install
```

When installed globally from this package (`npm install -g ./packages/cli` or via the native `apogee` desktop binary):

```bash
apogee --help
apogee status
```

## Licence

GNU General Public License v3.0 or later — see [LICENSE](../../LICENSE).
