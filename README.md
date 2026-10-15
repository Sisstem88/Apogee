<div align="center">

<img src="apogee_icon.svg" alt="Apogee Logo" width="160" height="160" />

# Apogee
### Spatial Project and Task Management

[![Architecture](https://img.shields.io/badge/Architecture-Tauri%20v2%20%2B%20Vite-00E5FF?style=for-the-badge&logo=tauri&logoColor=white)](https://github.com/AnxAnd/Apogee)
[![Interactive Engine](https://img.shields.io/badge/Physics%20Engine-D3.js%20Force%20%2B%20Polar%20Orbits-FF5722?style=for-the-badge&logo=d3.js&logoColor=white)](https://github.com/AnxAnd/Apogee)
[![Persistence](https://img.shields.io/badge/Persistence-Canonical%20Git%20JSON-10B981?style=for-the-badge&logo=git&logoColor=white)](https://github.com/AnxAnd/Apogee)
[![Visual Styles](https://img.shields.io/badge/Core%20Completion-4%20Visual%20Styles-F59E0B?style=for-the-badge)](https://github.com/AnxAnd/Apogee)
[![Themes](https://img.shields.io/badge/Themes-17%20Palettes%20%2B%20Studio-A855F7?style=for-the-badge)](https://github.com/AnxAnd/Apogee)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

<p align="center">
  <b>Organize work through natural visual gravity:</b><br/>
  Prioritize intuitively, clear completed clutter automatically, and celebrate project milestones.
</p>

</div>

---

## 📖 Overview

**Apogee** is a visual, spatial project and task management system designed to bring clarity, momentum, and focus to your work. Whether you are leading a product team, designing a creative campaign, managing software milestones, or organizing personal projects, Apogee provides an intuitive space where priorities are immediately visible and milestones feel rewarding to achieve.

Instead of navigating flat lists or sprawling horizontal boards, Apogee organizes work around central anchors called **Cores**:

* **Natural Spatial Prioritization**: Tasks revolve around your Cores across three distance-based rings: **Focus** for active work, **Up Next** for staged items, and **Backlog** for future ideas. Priorities are understood at a glance through proximity.
* **Clutter-Free Progress**: When tasks are finished, they are absorbed into the Core. Completed items clear from the orbital paths automatically, while the Core's progress gauge visibly fills as milestones near completion.
* **Iterative Sprint Cycles**: Completed milestones seal with a radiant glow, preserving a permanent record of past cycles. Adding new work seamlessly advances the project to the next iteration.
* **Universal & Accessible**: Designed with 17 sensory-conscious themes (including low-stimulation, ADHD high-contrast, and colorblind palettes), full keyboard-first navigation, and an instant toggle between a 2D spatial canvas and a structured spreadsheet view.
* **Local-First & Private**: Your data is always yours. Apogee stores projects locally in lightweight `.apogee` JSON files with optional zero-cost team synchronization via standard Git repositories.

---

## ⚡ Architecture & System Flow

Apogee is built with a dual-runtime architecture combining a high-performance 2D force simulation with a deterministic local-first storage and synchronization engine:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                  APOGEE SYSTEM OVERVIEW                                │
├────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                        │
│   [ SPATIAL WORKSPACE CANVAS ]                                                         │
│   ┌────────────────────────────────────────────────────────────────────────────────┐   │
│   │                                                                                │   │
│   │   Backlog Ring (Outer Priority) ─────────────────────────┐                     │   │
│   │   Up Next Ring (Staged Work) ──────────────────────┐     │                     │   │
│   │   Focus Ring (Active WIP) ──────────────────┐      │     │                     │   │
│   │                                             ▼      ▼     ▼                     │   │
│   │        [Task]        [Task]               (Focus) (Next) (Backlog)             │   │
│   │           \            /                     │      │       │                  │   │
│   │            ▼          ▼                      └──────┼───────┘                  │   │
│   │          ┌──────────────┐                           │                          │   │
│   │          │  CORE ANCHOR │ ◀── Task Accretion (Clears orbit & fills mass gauge) │   │
│   │          │  (Milestone) │ ─── Concentric Iteration Rings (Tracks sprint cycles)│   │
│   │          └──────────────┘ ─── 4 Visual Completion Styles on 100%               │   │
│   │                 │                                                              │   │
│   │                 ▼                                                              │   │
│   │         Dependency Cords & Blocker Detection                                  │   │
│   │                                                                                │   │
│   └────────────────────────────────────────────────────────────────────────────────┘   │
│                                           │                                            │
│   [ DUAL RUNTIME ENVIRONMENTS ]           │ Dynamic Level of Detail (LoD 0.1x - 4.0x)  │
│   ┌──────────────────────────────────┐    │ Smooth 60 FPS D3 Force Simulation Loop     │
│   │ Desktop Application (Tauri v2)   │◀───┼────────────────────────────────────────────┤
│   │ • Lightweight native performance │    │ Standalone Web Application                 │
│   │ • Direct local file operations   │    │ • Single-file distribution (`apogee.html`) │
│   │ • Frameless minimalist window   │    │ • Zero external dependencies at runtime    │
│   └──────────────────────────────────┘    └────────────────────────────────────────────┘
│                     │                                           │                      │
│   [ THREE-TIER LOCAL-FIRST STORAGE ]                            │                      │
│   ┌─────────────────────────────────────────────────────────────▼──────────────────┐   │
│   │ 1. Synchronous Cache (`localStorage` for instant application resume)           │   │
│   │ 2. Structured Database (`IndexedDB` / `ApogeeDB` for assets & workspaces)      │   │
│   │ 3. Native Disk Storage (`.apogee` JSON files for direct project portability)   │   │
│   └────────────────────────────────────────────────────────────────────────────────┘   │
│                                           │                                            │
│   [ TEAM COLLABORATION & DEVELOPER TOOLING ]                                           │
│   ┌────────────────────────────────────────────────────────────────────────────────┐   │
│   │ • Canonical JSON Serialization: Alphabetical key ordering for clean diffs      │   │
│   │ • 3-Way AST Merge: Intelligent conflict resolution for distributed workspaces   │   │
│   │ • GitHub Sync: Direct team sync using standard Git repositories                │   │
│   │ • CLI Companion: Manage tasks, change status, and view status from terminal    │   │
│   └────────────────────────────────────────────────────────────────────────────────┘   │
│                                                                                        │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 🌟 Core Capabilities

### 🎯 1. Cores, Orbiters & Subtasks
> *An intuitive visual hierarchy designed for clear spatial reasoning.*

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                   PROJECT HIERARCHY                                    │
├────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                        │
│   CORE (MILESTONE / INITIATIVE)                                                        │
│   Central anchor representing the overarching goal, project epic, or deliverable.      │
│   Displays dynamic mass, iteration ring badges, and real-time completion gauge.        │
│   │                                                                                    │
│   ├── ORBITERS (TASKS)                                                                 │
│   │   Actionable tasks arranged in three distance-based priority rings:                │
│   │   • Focus (Inner Ring)    : Active in-progress work (strictly limited WIP space)   │
│   │   • Up Next (Middle Ring) : Staged items ready to execute next                     │
│   │   • Backlog (Outer Ring)  : Prospective ideas, backlog items, and future scope     │
│   │   │                                                                                │
│   │   └── SUBTASK MOONS (MICRO-CHECKLISTS)                                             │
│   │       Granular sub-steps and verification items that orbit directly around tasks.  │
│   │       Toggle subtasks directly from the canvas with a single click.                │
│                                                                                        │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

* **Cores**: High-level initiatives and milestones that serve as gravitational centers. A Core’s visual mass, boundary glow, and concentric iteration rings reflect overall progress and health.
* **Orbiters**: Discrete tasks revolving around their parent Core. Status is communicated through clean colorways: Active (Cyan), Staged (Violet), Completed (Emerald), Blocked (Red), and On Hold (Amber).
* **Subtask Moons**: Granular checklist items that rotate as dedicated satellite nodes around their parent task. Toggle subtasks directly on the canvas without opening drawers or context-switching.
* **3 Priority Rings**:
  * **Focus (Inner Ring — 160px)**: Active Work-In-Progress. Limited geometric circumference provides a natural physical constraint against taking on too much concurrent work.
  * **Up Next (Middle Ring — 320px)**: Staged tasks prioritized for execution once focus capacity frees up.
  * **Backlog (Outer Ring — 480px)**: Dedicated area for upcoming ideas, backlog items, and future iterations.

---

### 🌀 2. Task Accretion & Mass Absorption
> *Eliminate visual clutter by absorbing finished work directly into the Core.*

As tasks are completed, they do not clutter your workspace. Instead, Apogee absorbs completed tasks into the center of the Core:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ TASK ACCRETION WORKFLOW                                                                │
├────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                        │
│   [ Active Orbiter ]                                                                   │
│   ┌───────────────────────┐                                                            │
│   │ Mark Complete ('C')   │                                                            │
│   └──────────┬────────────┘                                                            │
│              │                                                                         │
│              ▼                                                                         │
│   [ Inward Spiral Animation ]                                                          │
│   ┌───────────────────────┐                                                            │
│   │ Task smoothly glides  │ ──▶ Clears visual clutter from orbit lanes                 │
│   │ into center of Core   │                                                            │
│   └──────────┬────────────┘                                                            │
│              │                                                                         │
│              ▼                                                                         │
│   [ Core Mass Absorption ]                                                             │
│   ┌───────────────────────┐                                                            │
│   │ Core Mass Increases   │ ──▶ Circumference progress gauge advances toward 100%      │
│   └───────────────────────┘                                                            │
│                                                                                        │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

* **Smooth Inward Absorption**: Marking a task complete (via keyboard shortcut `C`, the batch dock, the inspector, or the CLI) triggers an inward spiral into the Core.
* **Dynamic Core Mass**: Once absorbed, the task clears from active orbit lanes while remaining safely recorded in state. The Core's circumference progress gauge advances toward 100%.
* **Fully Reversible**: Absorbed tasks can be ejected back into orbit at any time without data loss.

---

### 🪐 3. Concentric Iteration Rings
> *Sprint cycles tracked as visual milestone rings.*

Apogee visualizes iterative cycles through permanent concentric rings around each Core:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ CONCENTRIC ITERATION RINGS (SPRINT TRACKING)                                           │
├────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                        │
│         ┌────────────────────────────────────────────────────────────┐                 │
│         │  ITERATION 2 (Active Cycle)                                │                 │
│         │  ┌──────────────────────────────────────────────────────┐  │                 │
│         │  │  ITERATION 1 (Sealed Milestone — Emerald Glow)       │  │                 │
│         │  │  ┌────────────────────────────────────────────────┐  │  │                 │
│         │  │  │  CORE ANCHOR (Milestone)                       │  │  │                 │
│         │  │  │  • Center: Progress % & Iteration Count        │  │  │                 │
│         │  │  └────────────────────────────────────────────────┘  │  │                 │
│         │  └──────────────────────────────────────────────────────┘  │                 │
│         └────────────────────────────────────────────────────────────┘                 │
│                                                                                        │
│   Cycle Completion: All tasks absorbed ──▶ Ring seals with radiant glow                │
│   Cycle Iteration : Adding new work    ──▶ Core reopens and generates Ring N+1         │
│                                                                                        │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

* **Visual History of Work**: Each iteration cycle forms a dedicated concentric ring hugging the perimeter of the Core.
* **Sealed Milestones**: Reaching 100% completion permanently seals the iteration ring with a glowing emerald border.
* **Automatic Roll-Over**: When new tasks are added to a sealed Core, it automatically advances to iteration $N+1$, opening a fresh outer ring while preserving the visual record of previous sprints.

---

### 🎆 4. Four Visual Completion Styles
> *Distinct visual celebrations when a milestone reaches 100% completion.*

When all tasks within an iteration are completed, the Core activates one of four user-selectable visual styles:

```
┌──────────────────────────────────┬──────────────────────────────────┐
│ 1. SOLAR PROMINENCE              │ 2. SUPERNOVA PULSAR              │
│ • Pulsating dynamic corona halo  │ • Sweeping dual light beams      │
│ • Rotating flare rays            │ • Radiant focal beacon           │
│ • Magnetic loop prominences      │ • Energetic particle pulses      │
├──────────────────────────────────┼──────────────────────────────────┤
│ 3. DYSON SWARM                   │ 4. STELLAR HYBRID                │
│ • High-tech containment lattice  │ • Grand unified visual spectacle │
│ • Counter-rotating rings         │ • Combines Living Corona halo,   │
│ • Orbiting energy collectors     │   Pulsar beams, and Dyson swarm  │
└──────────────────────────────────┴──────────────────────────────────┘
```

* **Instant Switching**: Choose your preferred completion style in Workspace Settings with real-time updates across all active Cores.

---

### 💫 5. Dynamic Orbit Ring Collapse
> *Automated workspace decluttering for completed milestones.*

* When a Core reaches 100% completion, its empty priority orbit guide lines smoothly collapse and fade out.
* Completed initiatives float cleanly in the workspace without vacant lines cluttering your view.
* Adding a new task instantly expands the rings back to full scale with a smooth transition.

---

### 🔴 6. Critical Path Blockers & Dependencies
> *Immediate visual feedback for mission-critical bottlenecks.*

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ DEPENDENCY VISUALIZATION & BLOCKER DETECTION                                           │
├────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                        │
│   [ Upstream Task ]                                                                    │
│          │                                                                             │
│          ├───────────────────────────────┐                                             │
│          ▼                               ▼                                             │
│   [ Dependent Task A ]           [ Dependent Task B ]                                  │
│          │                               │                                             │
│          └───────────────┬───────────────┘                                             │
│                          ▼                                                             │
│             CRITICAL PATH BLOCKER WELL                                                 │
│             • Visual highlight with elevated collision radius                          │
│             • Connective energy cords illustrate dependency flow                       │
│             • One-click Quick Resolve to unblock downstream tasks                      │
│                                                                                        │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

* **Dependency Cords**: Visual connective lines link tasks together to illustrate prerequisite flows.
* **Blocker Wells**: When a task blocks multiple downstream items, it renders with an elevated collision boundary and a prominent warning highlight, making bottlenecks impossible to overlook.
* **⚡ One-Click Quick Resolve**: Click the blocker warning to dissolve the block and unlock all downstream tasks in a single action.

---

### ❄️ 7. Inactivity Decay & The Event Horizon
> *Automatic detection for neglected backlog items.*

* **Inactivity Tracking**: Tasks resting untouched in the outer Backlog ring for 30+ days gradually cool in color and display an age counter (e.g. `❄️ 42d`).
* **The Event Horizon**: Stale, neglected items drift toward the perimeter of the workspace.
* **Bulk Archive**: Sweep decaying items into the workspace archive with a single click.

---

### 📐 8. Effort Estimation & Telemetry Analytics
> *Consistent effort estimation and milestone analytics.*

```
┌────────────────────────────────────────────────────────┐
│                EFFORT ESTIMATION MATRIX                │
├──────────────────────────┬─────────────────────────────┤
│ PARAMETER                │ HEURISTIC SCALE             │
├──────────────────────────┼─────────────────────────────┤
│ ⏱️  Execution Time       │ < 2h (1)  │ 1-2d (3) │ >1w (5)│
│ 🧩  Complexity           │ Low (1)   │ Med (2)  │ High(3)│
│ 👥  Coordination         │ Solo (1)  │ Team (2) │ Ext (3)│
├──────────────────────────┴─────────────────────────────┤
│ RESULT: Fibonacci Story Points (1, 2, 3, 5, 8, 13, 21) │
└────────────────────────────────────────────────────────┘
```

* **Effort Estimator (OEI)**: Built-in estimation tool standardizes Fibonacci story points based on time, complexity, and coordination requirements.
* **Sprint Analytics & Burndown (`S`)**: Velocity tracking, target trajectories, and burndown charts.
* **Daily Executive Briefing (`B`)**: Generates an instant Markdown summary of completed work, active focus tasks, and blockers for morning check-ins and standups.

---

### 📑 9. Multi-View Engine: Spatial Canvas & Flat List
> *Seamlessly toggle between a spatial 2D canvas and a structured spreadsheet view.*

```
┌───────────────────────────┐                       ┌───────────────────────────┐
│      SPATIAL CANVAS       │ ◀─── Key: 'L' ────▶   │      FLAT LIST VIEW       │
│ Interactive 2D workspace  │                       │ Structured tabular grid   │
│ with natural priority     │                       │ with sorting, filters,    │
│ rings and dynamic zoom    │                       │ and high-density details  │
└───────────────────────────┘                       └───────────────────────────┘
```

* **Spatial Canvas**: 2D force-directed interactive workspace with dynamic Level of Detail:
  * `< 50% Zoom`: Tasks simplify to compact status indicators for a high-level overview.
  * `50% - 120% Zoom`: Standard task cards with titles and status.
  * `> 120% Zoom`: Expanded detailed cards displaying assignees, story points, and due dates.
* **Flat List View (`L`)**: Dense, spreadsheet-style table with sortable columns, urgency flags, subtask counts, and instant search filtering.

---

### 🎨 10. 17 Handcrafted Themes & Theme Studio
> *Sensory-friendly palettes and an integrated theme editor.*

* **17 Built-In Palettes**:
  * *Modern Dark Themes*: Ristretto, Catppuccin Mocha, Nord Arctic, Everforest, Gruvbox Dark, Rose Pine, Tokyo Night, Amberbyte CRT, and Hackerman Matrix.
  * *Neurodivergent & Sensory Focus*: Sensory Calm (Low-Stimulation), High-Contrast Focus (ADHD), and Monochrome Minimalist.
  * *Colorblind-Safe Palettes*: Deuteranopia, Protanopia, and Tritanopia validated palettes.
* **Theme Studio**: Custom editor with live RGB/HEX pickers, real-time preview, and support for importing desktop themes.

---

### 💻 11. Developer CLI Companion & Git Hooks
> *Terminal interface and automated commit message processing.*

Apogee includes a command-line companion for managing tasks directly from your shell:

```bash
# View workspace status in terminal
apogee status

# Add a task to an initiative
apogee add "Refactor memory allocator" --core "Core Engine" --priority inner

# Move a task to the active Focus ring
apogee focus T-12

# Mark a task complete and trigger absorption
apogee done T-12

# Install git commit hook into repository
apogee hook install
```

#### Git Commit Directives
With the commit hook installed (`apogee hook install`), your commit messages can automatically update task state:
* `git commit -m "fix: resolve audio thread deadlock [apogee:close:T-12]"` — Absorbs `T-12` into its Core.
* `git commit -m "feat: begin GPU shader rewrite [apogee:focus:T-15]"` — Promotes `T-15` to the Focus ring.
* `git commit -m "docs: update manual fixes #T-14"` — Standard GitHub/Linear close syntax.

---

### 🔄 12. Deterministic Git Serialization & Team Sync
> *Use any Git repository as a distributed team database.*

```
Local Canvas ──▶ Canonical JSON Engine ──▶ Clean 1-Line Diffs ──▶ Git Remote / GitHub
     ▲                                                                  │
     │                      3-Way AST Merge Engine                      │
     └───────────────── (Base ⟷ Ours ⟷ Theirs Merge) ◀──────────────────┘
```

* **Canonical Serialization**: Alphabetically sorted object keys and deterministic ID ordering eliminate file jitter, resulting in clean, readable Git diffs.
* **Three-Way Merge Engine**: AST-aware merge algorithm comparing `base` (last synced state), `ours` (local changes), and `theirs` (remote changes) to reconcile non-conflicting edits automatically.
* **GitHub Team Sync**: Connect any GitHub repository for background synchronization with debounced push, automated pull, offline queuing, and remote update beacons.

---

### 📝 13. Rich Spec Canvas & Markdown Studio
> *Dedicated environment for project specifications and documentation.*

* **Split-Pane Markdown Editor**: Side-by-side editing and formatted GitHub Flavored Markdown preview (`Ctrl+E`).
* **Wide Spec Studio (`Alt+Enter`)**: Expands the inspector into a full-width focused writing environment.
* **Checklist Promotion**: Write implementation checklists using standard markdown `- [ ]` syntax, then click **Convert Checklists to Moons** to promote every item into an orbiting subtask node.

---

## 🕹️ Keyboard Controls & Navigation

Apogee features a comprehensive keyboard navigation system that is active on the canvas and automatically pauses when typing into input fields or modals.

| Shortcut | Action | Description |
| :--- | :--- | :--- |
| **`Space`** | **Quick Radial Action HUD** | Spawns a 6-way circular menu centered on the selected task |
| **`1`** | **Move to Focus Ring** | Moves selected task to the active inner execution ring |
| **`2`** | **Move to Up Next Ring** | Moves selected task to the staged middle ring |
| **`3`** | **Move to Backlog Ring** | Moves selected task to the outer backlog ring |
| **`C`** | **Complete / Accrete** | Toggles Complete and triggers smooth absorption into the Core |
| **`J` / `K`** | **Cycle Selected Tasks** | Cycles selection forward or backward between tasks |
| **`L`** | **Toggle Canvas / Flat List** | Switches between the 2D spatial canvas and the structured table view |
| **`Z`** | **Zoom to Fit** | Centers and scales the viewport to fit all active elements |
| **`Alt + L`** | **Toggle Canvas Lock** | Locks node positions to prevent accidental dragging |
| **`Alt + C`** | **Toggle Clustering** | Groups dense orbits into expandable cluster nodes |
| **`Ctrl + K`** | **Command Palette** | Quick search for tasks, blueprints, cores, and commands |
| **`Ctrl + B`** | **Toggle Sidebar** | Expands or collapses the left navigation panel |
| **`/`** | **Focus Search** | Focuses the search input |
| **`S`** | **Sprint Analytics** | Opens sprint velocity and burndown charts |
| **`M`** | **Metrics Dashboard** | Opens flow metrics, cycle analytics, and blocker summary |
| **`B`** | **Daily Briefing** | Generates an instant Markdown summary for standup updates |
| **`Shift + 1 / 2 / 3`**| **Ring Isolation** | Highlights a specific priority ring while dimming others |
| **`Shift + B`** | **Blocker Path Isolation** | Isolates critical dependency chains and blocker wells |
| **`Enter`** | **Inspect Task** | Opens the detailed inspector drawer for the selected item |
| **`Delete`** | **Delete Task** | Removes the selected task from the workspace |
| **`Escape`** | **Deselect / Close** | Exits Solo mode, clears selection, or closes active modals |

---

## 📂 Repository Structure

```text
Apogee/
├── index.html             # Application entrypoint and workspace interface
├── apogee.html            # Standalone single-file distribution bundle
├── manifest.json          # Progressive Web App manifest
├── vite.config.js         # Build pipeline & single-file inlining plugin
├── package.json           # Dependencies and lifecycle scripts
│
├── src/                   # Modular ES Modules
│   ├── celestial/         # Force simulation, orbital canvas loop, blocker wells, decay
│   ├── core/              # State management, constants, utilities, native file bridge
│   ├── ui/                # Sidebar, inspector, batch dock, shortcuts, spec canvas
│   ├── themes/            # 17 handcrafted palettes, theme engine, theme studio
│   ├── sync/              # Git sync, GitHub REST client, canonical JSON engine
│   ├── bridge/            # Tauri desktop runtime interop & frameless windowing
│   ├── telemetry/         # Burndown charts, sprint ceremonies, daily briefing
│   └── cli/               # Node developer companion CLI
│
├── src-tauri/             # Rust desktop backend & native window configuration
├── public/                # Vendored dependencies (Tailwind, D3, Chart.js, JSZip)
├── docs/                  # Documentation suite
│   ├── USER_GUIDE.md      # Authoritative end-user guide and workflow tutorials
│   ├── USER_MANUAL.md     # Technical and architectural reference manual
│   └── KEYBINDINGS.md     # Keyboard navigation cheatsheet
└── test/                  # Test suites for accretion, workspace isolation & sync
```

---

## 📚 Documentation

* 📖 **[Authoritative User Guide](docs/USER_GUIDE.md)** — Comprehensive walkthrough of features, workflows, and workspace management.
* 🏛️ **[Technical & Architectural Manual](docs/USER_MANUAL.md)** — Architectural reference covering data schemas, force simulation physics, and synchronization.
* ⌨️ **[Keybindings Cheatsheet](docs/KEYBINDINGS.md)** — Quick reference for all keyboard shortcuts and navigation gestures.

---

## 📄 License

MIT License — Copyright (c) 2026 [AnxAnd](https://github.com/AnxAnd).  
Built for teams and individuals who want clarity, momentum, and focus in their work.
