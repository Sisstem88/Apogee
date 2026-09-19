# Apogee

> A visual project orchestration platform modeled on gravitational physics and orbital priority systems.

Traditional project management tools often rely on flat checklists or rigid columnar boards where high-level milestones get obscured and critical dependencies cause hidden bottlenecks. 

**Apogee** replaces static lists with an interactive orbital canvas. Projects revolve around central objectives, with actionable tasks organized across distance-based priority rings to provide an immediate, visual picture of status, effort, and blockers.

---

## Core Concepts

Apogee uses a coherent orbital model to organize work:

* **Cores (Primary Objectives)**: The gravitational anchor of a project representing the main epic, initiative, or milestone.
* **Orbiters (Actionable Tasks)**: Individual units of work that orbit their parent Core. Status is displayed through tactical color-coding (Active, Completed, Blocked, On Hold).
* **Subtask Moons (Micro-Checklists)**: Interactive checklist items that revolve directly around parent Orbiters. They can be clicked on canvas to toggle completion instantly.
* **Orbital Priority Rings**: Urgency and execution horizon are determined by proximity to the Core:
  * **Focus (Inner Ring)**: High-priority, active execution lane for immediate focus.
  * **Up Next (Middle Ring)**: Queued priorities ready for development once bandwidth permits.
  * **Backlog (Outer Ring)**: Long-range roadmap items and prospective enhancements.

---

## Key Capabilities

* **Critical Path & Blocker Wells**: Visual gravitational beams map prerequisite dependencies between Orbiters. Tasks blocking two or more downstream items form a Blocker Well for rapid identification and one-click resolution.
* **Cosmic Decay & The Event Horizon**: Backlog items dormant for more than 30 days gradually cool into Cosmic Decay, enabling teams to systematically re-energize active work or archive completed milestones into the Vault.
* **Orbital Effort Index (OEI)**: An integrated heuristic estimation tool that calculates Fibonacci story points based on Time, Complexity, and Coordination.
* **Sprint Cycles & Burndown Analytics**: Built-in sprint tracking with integrated burndown trajectory charting, milestone velocity records, and exportable executive briefings.
* **Multi-View Canvas**: Toggle between the physics-based **Orbital Canvas**, a responsive **Tiled Grid**, and a high-density tabular **Flat List** (`L`).
* **Air-Gapped Privacy & Local Co-Pilot**: Guaranteed local data governance with zero tracking, external telemetry, or mandatory subscriptions. Includes local heuristic generators for sprint kickoff breakdowns and subtask checklists.
* **Native `.apogee` Workspace Files**: Direct disk persistence using structured, portable `.apogee` JSON workspace archives with real-time auto-synchronization.

---

## Architecture & Execution Modes

Apogee is built with a dual-mode architecture to support both standalone browser environments and native desktop workflows:

### 1. Standalone Web Application (`apogee.html`)
* Fully self-contained, single-file distribution with inlined styles, fonts, and logic.
* Zero build or runtime dependencies required; runs offline directly via `file:///` or through any modern browser.
* Persistence managed through `localStorage` and `IndexedDB`.

### 2. Native Desktop Application (Tauri v2 + Rust)
* Native desktop builds for Linux, macOS, and Windows.
* Sub-60 MB memory footprint with native OS file dialogs, background portal integration, and frameless window controls.
* Automated cross-platform packaging via GitHub Actions CI/CD (`.github/workflows/release.yml`).

---

## Quick Start

### Standalone Web Mode
Launch directly using the helper script:
```bash
./launch-app.sh
```
or open `apogee.html` in any modern web browser.

### Desktop Development
```bash
npm install
npm run dev        # Launch Vite development server (localhost:1420)
npm run desktop    # Launch native Tauri desktop application
```

### Production Build
```bash
npm run build          # Builds single-file bundle and generates root apogee.html
npm run build:desktop  # Compiles native desktop executable
```

---

## Developer CLI Companion (Phase 2)

Apogee includes a sub-millisecond command-line interface that allows you to manage tasks and integrate sprint status directly into your terminal and git workflow without opening the graphical canvas:

```bash
apogee status                       # Display active Focus orbit, Cores, Up Next, and Blockers
apogee done <id>                    # Complete an orbiter (aliases: close, finish)
apogee focus <id>                   # Promote an orbiter to the Focus ring (In Progress)
apogee add "Title" [flags]          # Quick-launch a satellite into orbit
apogee hook install                 # Install git commit-msg hook into current repository
apogee hook parse <msg|file>        # Process commit messages for task directives
```

### Git Commit Directives
When the commit hook is installed (`apogee hook install`), tasks advance automatically upon committing code:
* `[apogee:close:T-12]` or `[apogee:done:T-12]` — Marks task `T-12` completed.
* `[apogee:focus:T-12]` — Promotes task `T-12` to the inner Focus orbit.
* `fixes #T-12` or `closes #T-12` — Standard GitHub/Linear commit syntax.

---

## Repository Structure

```text
Apogee/
├── index.html         # Single source of truth for the application
├── apogee.html        # Generated standalone distribution file (via npm run build)
├── launch-app.sh      # Webapp execution script
├── manifest.json      # Progressive Web App manifest
├── vite.config.js     # Build pipeline & single-file generation plugin
├── package.json       # Project dependencies and lifecycle scripts
├── src/               # Desktop bridge & window runtime bindings
├── src-tauri/         # Rust backend, window configuration & platform assets
├── public/            # Vendored offline dependencies (Tailwind, D3, Chart.js, FontAwesome)
├── docs/              # Comprehensive manuals, shortcut references, and reports
└── archive/           # Archived version history
```

---

## Documentation

* [User Guide](docs/USER_GUIDE.md) — Comprehensive feature walkthrough and tutorials
* [User Manual](docs/USER_MANUAL.md) — Architectural reference and technical specifications
* [Keyboard Shortcuts](docs/KEYBINDINGS.md) — Hotkey cheatsheet and navigation controls
* [Strategic Reports](docs/reports/) — Architectural audit and market analyses
