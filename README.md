<div align="center">

<img src="assets/apogee_icon.svg" alt="Apogee Logo" width="100" height="100" />

# Apogee

**A fast, private spatial task planner that runs locally on your desktop — offline and free.**

[Releases](https://github.com/AnxAnd/Apogee/releases) &middot; [Changelog](CHANGELOG.md) &middot; [Architecture](docs/ARCHITECTURE.md) &middot; [Contributing](CONTRIBUTING.md) &middot; [Security](SECURITY.md)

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

Apogee is organised around four integrated workflows:

1. **Spatial Canvas & Core Accretion**
   Anchor milestones as Cores and track tasks across concentric priority rings. Dependency chains render as bezier cords and gravity wells, and checklists orbit each task as toggleable subtask **moons**.

2. **Quick Add & Radial Controls**
   Double-click anywhere on the canvas to launch tasks straight into orbit, press `Space` (or right-click) for the 6-way Radial Context HUD, or hit `Ctrl + K` for the Command Palette.

3. **Flat List View & Spec Studio**
   Press `L` to toggle cleanly between the 2D orbital map and a filterable table grid, or expand the split-pane GitHub Flavored Markdown Spec Studio (`Alt + Enter`) and promote `- [ ]` checklists directly into moons.

4. **Telemetry, Git Sync & 16 Themes**
   Track sprint velocity, burndown, cumulative flow, and Risk Radar; sync teams via deterministic 3-way AST merge or optional GitHub integration; and customise palettes live with 16 built-in cosmic, sensory-safe, and adaptive light/dark themes plus `colors.toml` import.

---

## Formats & Distributions

| Format / Runtime | Use Case |
| :--- | :--- |
| **Native Desktop (Tauri v2)** | Frameless desktop app with OS keyring secrets, native file dialogues, and external Git branch checks. |
| **Standalone Offline HTML (`apogee.html`)** | Self-contained single-file web bundle with all fonts, styles, and libraries inlined for offline browsers. |
| **Project File (`.apogee`)** | Deterministic canonical JSON storing cores, tasks, moons, specs, sprints, and themes (`Ctrl+S` / `Cmd+S`). |
| **Companion CLI (`apogee`)** | High-speed terminal commands (`status`, `add`, `focus`, `done`) and Git `commit-msg` hook automation. |

---

## Download & Install

Pre-built installers for **macOS** (`.dmg`), **Windows** (`.exe` / `.msi`), **Linux** (`.deb` / `.AppImage`), and the standalone **`apogee.html`** offline bundle are available on [GitHub Releases](https://github.com/AnxAnd/Apogee/releases).

---

## Build From Source

### Requirements
* **Node.js** 22+ and **npm**
* **Rust** 1.77+ (`rustup default stable`)

### Setup & Run

```bash
git clone https://github.com/AnxAnd/Apogee.git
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
# Build offline bundle + run Rust unit tests + all 9 Node/Chromium suites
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

Copyright &copy; 2026 AnxAnd.
