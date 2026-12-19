<div align="center">

<img src="assets/apogee_icon.svg" alt="Apogee Logo" width="100" height="100" />

# Apogee

**Orbital task and project planner stored in plain `.apogee` JSON files. Proximity is priority — offline, local-first, and works with your brain, not against it.**

[Releases](https://github.com/Sisstem88/Apogee/releases) &middot; [Changelog](CHANGELOG.md) &middot; [Architecture](docs/ARCHITECTURE.md) &middot; [Contributing](CONTRIBUTING.md) &middot; [Security](SECURITY.md)

</div>

---

## Why Apogee?

Linear Kanban boards and flat task lists treat every task with identical weight, letting completed clutter pile up while hiding blockers. **Apogee** models your roadmap as an interactive gravitational workspace stored in plain `.apogee` JSON files on disk with zero cloud setup.

* **Private by default**: Your workspaces stay on your machine. No accounts, no servers, no telemetry.
* **Proximity is priority**: Tasks revolve around milestone **Cores** across three distance rings — **Focus** (active WIP), **Up Next** (staged), and **Backlog** (horizon).
* **Accretion clears clutter**: Marking a task complete spirals it inward into its parent Core, advancing the milestone gauge and unlocking selectable completion visuals.
* **Portable & Git-friendly**: Canonical sorted `.apogee` JSON files produce minimal diffs for 3-way team merges, alongside a standalone offline `apogee.html` bundle.

---

## What's Inside

* **Launch** — Create milestone Cores and send tasks into Active, Up Next, or Backlog orbits using reusable blueprints and canvas quick-add.
* **Radar** — Search across your workspace and isolate Active, Blocked, or Urgent work right on the orbital canvas.
* **Telemetry** — Review sprint velocity, Cumulative Flow, Crew capacity, Daily Briefings, and completed milestones in the Archive Vault.
* **Control** — Customise themes, completion styles, `.apogee` file backups, workflow statuses, optional Gemini AI assistance, and Git/GitHub team sync.

---

## Formats & Distributions

| Format / Runtime | Use Case |
| :--- | :--- |
| **Native Desktop (Tauri v2)** | Frameless desktop app with OS keyring secrets, native file dialogues, and external Git branch checks. |
| **Standalone Offline HTML (`apogee.html`)** | Self-contained single-file web bundle with all fonts, styles, and libraries inlined for offline browsers. |
| **Project File (`.apogee`)** | Deterministic canonical JSON storing cores, tasks, moons, specs, sprints, and themes. |
| **Companion CLI (`apogee`)** | High-speed terminal commands (`status`, `add`, `focus`, `done`) and Git `commit-msg` hook automation. |

---

## Download & Install

Pre-built installers for **macOS** (`.dmg`), **Windows** (`.exe` / `.msi`), **Linux** (`.deb` / `.AppImage` / `.rpm`), and the standalone **`apogee.html`** offline bundle are available on [GitHub Releases](https://github.com/Sisstem88/Apogee/releases).

---

## Build From Source

### Requirements
* **Node.js** 22+ and **npm**
* **Rust** 1.77+ (`rustup default stable`)

### Setup & Run

```bash
git clone https://github.com/Sisstem88/Apogee.git
cd Apogee
npm install

# Launch the native desktop app (Tauri v2 + Rust backend)
npm run desktop

# Or run the Vite browser dev server (http://localhost:1420)
npm run dev

# Or use the companion CLI on a workspace file
npm run cli -- status --file /path/to/workspace.apogee
```

### Tests & Build

```bash
# Build offline bundle + run Rust unit tests + all 10 Node/Chromium suites
npm test

# Run companion CLI tests
npm run test:cli

# Build apps/desktop/dist/index.html & standalone apps/desktop/apogee.html
npm run build
```

---

## More Documentation

* [Changelog](CHANGELOG.md)
* [Architecture Overview](docs/ARCHITECTURE.md)
* [Contributing Guide](CONTRIBUTING.md)
* [Security Policy](SECURITY.md)

---

## Licence

Released under the [GNU General Public License v3.0](LICENSE) (`GPL-3.0-or-later`).

Copyright &copy; 2026 SISSTEM88.
