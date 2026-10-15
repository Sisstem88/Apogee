# Apogee: The Authoritative User Guide

> **Welcome to Apogee** — The celestial project orchestration platform modeled on continuous gravitational physics and orbital priority systems.
>
> Whether running Apogee as a **native desktop application** (Linux, macOS, Windows) or as a **zero-install, standalone web application**, this guide is your definitive manual covering every capability, visual mechanic, workflow, and keyboard shortcut.

---

## Table of Contents

1. [The Celestial Mental Model](#1-the-celestial-mental-model)
2. [Dual Execution Environments](#2-dual-execution-environments)
3. [Native `.apogee` Files & Workspace Storage](#3-native-apogee-files--workspace-storage)
4. [Canvas Navigation & Spatial Controls](#4-canvas-navigation--spatial-controls)
5. [Cores: Primary Epics & Gravitational Anchors](#5-cores-primary-epics--gravitational-anchors)
6. [Orbiters: Task Satellites & Priority Lanes](#6-orbiters-task-satellites--priority-lanes)
7. [Subtask Moons: Orbiting Micro-Checklists](#7-subtask-moons-orbiting-micro-checklists)
8. [Task Accretion & Mass Absorption](#8-task-accretion--mass-absorption)
9. [Concentric Iteration Rings ($N \to N+1$)](#9-concentric-iteration-rings-n--n1)
10. [The 4 Flamboyant Core Completion Visual Styles](#10-the-4-flamboyant-core-completion-visual-styles)
11. [Dynamic Orbit Ring Collapse](#11-dynamic-orbit-ring-collapse)
12. [Dependencies & Critical Path Blocker Wells](#12-dependencies--critical-path-blocker-wells)
13. [Cosmic Decay & The Event Horizon](#13-cosmic-decay--the-event-horizon)
14. [Orbital Effort Index (OEI) Estimation](#14-orbital-effort-index-oei-estimation)
15. [Sprint Cycles & Burndown Telemetry](#15-sprint-cycles--burndown-telemetry)
16. [Spec Canvas & Markdown Architecture](#16-spec-canvas--markdown-architecture)
17. [Multi-View Engine: Celestial Canvas & Flat List](#17-multi-view-engine-celestial-canvas--flat-list)
18. [Universal Command Palette & Keyboard Shortcuts](#18-command-palette--keyboard-shortcuts)
19. [17 Handcrafted Themes & Theme Studio](#19-17-handcrafted-themes--theme-studio)
20. [Developer CLI Companion & Git Commit Hooks](#20-developer-cli-companion--git-commit-hooks)
21. [Canonical Git Serialization & GitHub Team Sync](#21-canonical-git-serialization--github-team-sync)
22. [Archive Vault: Milestone Preservation](#22-archive-vault-milestone-preservation)
23. [Real-World Walkthrough: Engineering an Epic](#23-real-world-walkthrough-engineering-an-epic)
24. [Frequently Asked Questions](#24-frequently-asked-questions)

---

## 1. The Celestial Mental Model

Traditional project management tools (Jira, Linear, Trello, Asana) constrain work along **1-dimensional vertical columns**:
* **Out of Sight, Out of Mind**: Lower backlog items vanish beneath the viewport scroll fold.
* **Uniform Visual Weight**: Trivial copy edits occupy the same screen footprint as entire kernel refactors.
* **Hidden Dependency Traps**: Upstream blockers stay obscured until an engineer picks up work and grinds to an unexpected halt.
* **Infinite WIP Inflation**: Teams scroll columns indefinitely downward, ignoring Work-In-Progress limits.

**Apogee re-imagines work as a multi-body celestial ecosystem:**
* **☀️ The Sun (Core)**: Represents your primary objective, initiative, or epic. Its visual size, radial glow, and iteration rings dynamically communicate milestone health.
* **🪐 The Planets (Orbiters)**: Actionable task satellites revolving across 3 concentric distance-based priority rings.
* **🌕 The Moons (Subtasks)**: Micro-steps and validation checklist items that revolve directly around their parent orbiter.
* **Distance from the Core (Priority Rings)**: Proximity to the core dictates execution horizon:
  * **Focus (Inner Ring — 160px)**: Active Work-In-Progress. Strict physical limits prevent overcommitment.
  * **Up Next (Middle Ring — 320px)**: Staged tasks ready for immediate execution once active capacity frees up.
  * **Backlog (Outer Ring — 480px)**: Celestial reserve for future sprints and roadmap enhancements.

---

## 2. Dual Execution Environments

Apogee is engineered with a dual-runtime architecture:

### Mode A: The Native Desktop Application (Tauri v2 + Rust)
* **High Performance**: Built with Rust and Tauri v2, consuming less than 60 MB of system RAM.
* **Immersive Frameless Window**: Clean, custom 12px drag strip with native window controls (`–`, `□`, `✕`).
* **Direct File System Access**: Native asynchronous OS file pickers for direct reading and writing of `.apogee` files.
* **Global Shortcuts**: `Ctrl+S` (Save), `Ctrl+Shift+S` (Save As), `Ctrl+O` (Open), and `Ctrl+Q` (Quit).

### Mode B: Standalone Web Application (`apogee.html`)
* **Zero Installation**: Double-click `apogee.html` in any modern web browser (Chrome, Edge, Firefox, Safari, Brave).
* **Self-Contained**: Inlined scripts, styles, and assets with zero external dependencies.
* **Air-Gapped Privacy**: 100% client-side execution with local persistence via `localStorage` and `IndexedDB`.

---

## 3. Native `.apogee` Files & Workspace Storage

Apogee operates on a robust three-tiered data persistence model:

1. **Tier 1 (Synchronous Boot Cache)**: `localStorage` caches the active workspace for instant, sub-50ms cold boots.
2. **Tier 2 (Structured Local DB)**: `IndexedDB` (`ApogeeDB`) manages unbounded historical archives and persists serialized Web File System Access file handles across browser restarts.
3. **Tier 3 (Structured `.apogee` JSON Files)**: Workspaces bind directly to dedicated `.apogee` files on disk (e.g. `MyProject.apogee`).

### File Operations
* **Quick Save (`Ctrl+S`)**: Saves the active workspace directly to its bound disk location.
* **Save As (`Ctrl+Shift+S`)**: Exports the active workspace under a new file path.
* **Open File (`Ctrl+O`)**: Loads an existing `.apogee` project file into the active workspace.
* **Workspace Isolation**: Multiple workspaces (e.g., `Engineering`, `Design`, `DevOps`) maintain strictly segregated task sets, cores, and file bindings.

---

## 4. Canvas Navigation & Spatial Controls

Apogee provides an expansive, fluid 2D orbital canvas powered by D3.js force physics:

* **Camera Pan**: Click and drag on empty canvas space to glide across multi-core solar systems.
* **Dynamic Zoom & Level of Detail (LoD)**: Scroll wheel or pinch to zoom smoothly from 10% to 400%:
  * `< 50% Zoom`: Satellites collapse into glowing cosmic embers.
  * `50% - 120% Zoom`: Standard tactical orbiter nodes showing titles and status rings.
  * `> 120% Zoom`: Expands full high-density telemetry cards displaying story points, assignees, dates, and moon progress.
* **Zoom to Fit (`Z`)**: Instantly frames and centers all active cores and orbiters neatly within your screen.
* **Quick-Add Orbiter**: Double-click anywhere on the canvas to summon the Quick-Add popover directly at your cursor coordinates.
* **Marquee Box Selection**: Hold `Shift` and drag a rectangle to batch-select multiple orbiters for bulk operations.
* **Canvas Lock (`Alt+L`)**: Locks node positions to prevent accidental dragging during stakeholder presentations and team reviews.
* **Orbital Clustering (`Alt+C`)**: When orbits exceed 8 satellites, clustering condenses them into expandable cluster nodes to eliminate visual crowding.

---

## 5. Cores: Primary Epics & Gravitational Anchors

Cores serve as the gravitational centers of your projects. Each Core represents a major epic, product release, or strategic pillar:

* **Creating a Core**: Click **+ Core** in the sidebar or command palette (`Ctrl+K`).
* **Visual Mass**: As tasks are completed and accreted, the Core’s mass ratio expands ($Mass = \frac{\text{Completed}}{\text{Total}}$).
* **Core Inspector**: Clicking a Core displays its completion percentage, active satellite breakdown, sprint target velocity, and iteration history.
* **Core Isolation (Solo Mode)**: Focus on a single epic by clicking **Solo Core** in the inspector or command palette. Secondary cores fade into the background. Dismiss anytime with `Escape` or the top HUD banner.

---

## 6. Orbiters: Task Satellites & Priority Lanes

Orbiters represent discrete, actionable units of work that revolve in orbit around their parent Core:

### Priority Rings
* **Focus (Inner Ring — 160px)**: Immediate WIP. Press `1` with a task selected to snap it to Focus.
* **Up Next (Middle Ring — 320px)**: Staged priorities. Press `2` to snap to Up Next.
* **Backlog (Outer Ring — 480px)**: Long-range backlog. Press `3` to snap to Backlog.

### Status Colorways
* 🔵 **Active (Cyan)**: In development / actively being worked on.
* 🟢 **Completed (Emerald)**: Finished (triggers the accretion spiral into the Core).
* 🔴 **Blocked (Crimson)**: Blocked by upstream dependencies.
* 🟡 **On Hold (Amber)**: Temporarily paused.

---

## 7. Subtask Moons: Orbiting Micro-Checklists

Micro-tasks and validation checklist items orbit directly around their parent task as **Subtask Moons**:

* **Adding Moons**: Open the task Inspector and add checklist items, or promote markdown checklists (`- [ ]`) from the Spec Canvas.
* **Direct-Click Toggling**: Click any orbiting moon dot on the canvas to toggle its completion status instantly—no drawers or modals required!
* **Progress Ring**: The parent orbiter displays a segmented circular rim reflecting the exact completion ratio of its orbiting moons.

---

## 8. Task Accretion & Mass Absorption

In traditional tools, finished tasks linger indefinitely, cluttering the board. Apogee features a groundbreaking **Task Accretion Engine**:

```
        🪐 Orbiter [Completed: 'C']
           \
            \  Archimedean Inward Spiral
             \  r(θ) = a + b·θ
              ▼
          ┌────────┐
          │  ☀️    │ ◀── Mass Ingestion (+ΔM)
          │  CORE  │     Space junk cleared from orbit!
          └────────┘
```

* **Archimedean Inward Spiral**: When an orbiter is marked completed (via hotkey `C`, the batch dock, the inspector, or the CLI), it traces a smooth inward spiral into the Core's center.
* **Mass Ingestion**: The task is absorbed into the Core Sun, clearing active orbital lanes while preserving historical records in state.
* **Dynamic Mass Gauge**: The Core’s mass increases proportionally ($Mass = \frac{\text{Completed}}{\text{Total}}$).
* **Ejection**: Any absorbed task can be safely ejected back into orbit at any time (`ejectTaskFromCore(taskId)`).

---

## 9. Concentric Iteration Rings ($N \to N+1$)

Apogee maps Agile iterations directly to concentric planetary rings surrounding the Core:

* **Concentric SVG Rings**: Each sprint or iteration renders as a concentric SVG ring ($r = 45 + 6 \times \text{index}$) encircling the Core.
* **Sealed Milestones**: When an iteration reaches 100% completion, its ring is sealed with an emerald glow drop-shadow (`.iteration-ring-sealed`).
* **Automatic Roll-Over**: Adding new work to a sealed Core automatically advances `core.currentIteration` to $N+1$, opening a fresh outer concentric ring while permanently preserving historical rings.

---

## 10. The 4 Flamboyant Core Completion Visual Styles

When all tasks in an iteration are absorbed, the Core ignites into an electrifying visual spectacle. Select your preferred style in **Workspace Settings**:

1. **Solar Prominence (Living Sun)**:
   * Dynamic pulsating corona halo.
   * 16 rotating coronal flare rays of alternating lengths.
   * 4 magnetic coronal loop prominences.
2. **Supernova Pulsar (Cosmic Beacon)**:
   * Dual relativistic swept lighthouse light beams.
   * High-energy polar ion spark emitters.
   * Relativistic jet lines shooting into deep space.
3. **Dyson Swarm (Engineering Megastructure)**:
   * Concentric counter-rotating mechanical rings.
   * Outer hexagonal containment shield matrix.
   * 6 orbiting energy collector nodes.
4. **Stellar Hybrid (Crown of Creation)**:
   * Grand unification layering the Living Corona, Pulsar Beams, and Dyson Swarm simultaneously.

---

## 11. Dynamic Orbit Ring Collapse

* When a Core reaches 100% completion, its concentric priority orbit lanes (`.core-orbits`) dynamically collapse (`transform: scale(0.001)`, `opacity: 0`).
* Empty rings vanish from the screen, cleanly isolating the completed celestial body.
* Adding a new task automatically restores the orbit rings with a smooth cubic-bezier transition.

---

## 12. Dependencies & Critical Path Blocker Wells

Apogee renders prerequisite relationships as physical gravitational cords connecting tasks:

* **Creating a Dependency**: In the task Inspector, select prerequisite tasks under **Dependencies**.
* **Visual Cords**: Glowing energy beams connect dependencies, displaying animated pulses moving toward dependent tasks.
* **Blocker Wells**: When a task blocks $\ge 2$ downstream items, it warps local spacetime into a swirling red **Blocker Well** with inflated collision mass ($1.6\times$ to $2.2\times$).
* **⚡ Quick-Resolve**: Click the warning vortex icon to immediately resolve the blocker, emit an unblock ripple wave, and unlock downstream tasks.

---

## 13. Cosmic Decay & The Event Horizon

* **Cosmic Decay**: Orbiters left untouched in the outer Backlog ring for $\ge 30$ days begin cooling down. Their color shifts to cold violet-blue with frosty crystal borders and an age pill (`❄️ 42d`).
* **The Event Horizon**: Severely neglected tasks drift toward the cosmic Event Horizon on the canvas perimeter.
* **Bulk Sweep**: Click the Event Horizon sweeper to archive all decayed tasks into the Vault with a single click.

---

## 14. Orbital Effort Index (OEI) Estimation

Apogee includes an integrated heuristic estimation framework that generates objective Fibonacci story points:

* **⏱️ Execution Time**: `< 2h` (1 pt) | `1-2d` (3 pts) | `> 1w` (5 pts)
* **🧩 System Complexity**: Low (1 pt) | Medium (2 pts) | High (3 pts)
* **👥 Cross-Coordination**: Solo (1 pt) | Team (2 pts) | External (3 pts)
* **Fibonacci Result**: The OEI engine synthesizes these factors into standard Fibonacci scores (1, 2, 3, 5, 8, 13, 21), eliminating estimation bias.

---

## 15. Sprint Cycles & Burndown Telemetry

* **Sprint Ceremonies (`S`)**: Configure sprint durations, velocity targets, and milestone scopes.
* **Burndown Analytics (`M`)**: Real-time velocity tracking comparing actual progress against the ideal linear burn trajectory.
* **Executive Daily Briefing (`B`)**: Generates an instant Markdown briefing of completions, active focus items, and critical blockers for morning standups.

---

## 16. Spec Canvas & Markdown Architecture

Apogee includes a built-in technical specification studio inside the Inspector drawer:

* **Split-Pane GFM Editor**: Side-by-side Markdown editing with live formatted preview (`Ctrl+E`).
* **Wide Spec Studio (`Alt+Enter`)**: Expands the inspector into a full 94vw writing studio.
* **Syntax Highlighting**: Built-in syntax coloring for code blocks, architecture notes, and API specs.
* **Checklist-to-Moons Conversion**: Write standard markdown checkboxes (`- [ ]`), then click **Convert Checklists to Moons** to promote every item into an orbiting celestial moon!

---

## 17. Multi-View Engine: Celestial Canvas & Flat List

Apogee features two complementary view modes tailored for different cognitive workflows:

```
[ 🌌 CELESTIAL CANVAS ] ◀────── Toggle Key: 'L' ──────▶ [ 📋 FLAT LIST VIEW ]
```

1. **Celestial Canvas**: Spatial 2D physics universe optimized for milestone architecture, WIP enforcement, and dependency flow.
2. **Flat List View (`L`)**: Dense tabular spreadsheet with sortable columns, inline urgency indicators (Overdue, Due Soon), subtask moon badges, and search filtering.

> [!NOTE]
> Apogee intentionally focuses on two streamlined, perfectly synchronized views: the spatial **Celestial Canvas** and the tabular **Flat List**. Prior prototype references to a "Tiled Grid" view have been consolidated into the Flat List engine.

---

## 18. Universal Command Palette & Keyboard Shortcuts

Apogee’s keyboard engine features **strict text-input isolation**: shortcuts are active on canvas and automatically disarmed whenever typing in inputs or modals.

| Key | Action | Description |
| :--- | :--- | :--- |
| **`Space`** | **Quick Radial Action HUD** | Spawns the 6-way circular context menu centered on selected orbiter |
| **`1`** | **Snap to Focus Ring** | Shifts selected orbiter to the active inner execution ring |
| **`2`** | **Snap to Up Next Ring** | Shifts selected orbiter to the staged middle ring |
| **`3`** | **Snap to Backlog Ring** | Shifts selected orbiter to the outer backlog ring |
| **`C`** | **Toggle Status / Accrete** | Toggles In Progress / Completed (triggers accretion spiral into Core) |
| **`J` / `K`** | **Cycle Selected Satellite** | Seamlessly navigates focus between orbiting satellites |
| **`L`** | **Toggle Canvas / Flat List** | Switches between the 2D gravitational universe and tabular spreadsheet |
| **`Z`** | **Zoom to Fit Universe** | Centers and scales camera so all celestial bodies fit neatly on screen |
| **`Alt + L`** | **Toggle Canvas Lock** | Presentation mode: locks node drag/drop to prevent accidental movement |
| **`Alt + C`** | **Toggle Orbital Clustering**| Condenses crowded orbits (>8 tasks) into expandable cluster nodes |
| **`Ctrl + K`** | **Command Palette** | Spotlight modal for searching tasks, blueprints, cores, and actions |
| **`Ctrl + B`** | **Toggle Sidebar** | Collapses or expands the left navigation drawer |
| **`/`** | **Focus Search** | Highlights workspace search box |
| **`S`** | **Sprint Ceremonies** | Opens sprint management, target velocity, and burndown chart |
| **`M`** | **Telemetry Dashboard** | Opens flow metrics, cycle analytics, and blocker radar |
| **`B`** | **Executive Briefing** | Generates instant Markdown summary for morning standups |
| **`Shift + 1 / 2 / 3`**| **Orbit Isolation Filters** | Highlights selected ring while dimming secondary rings |
| **`Shift + B`** | **Blocker Path Isolation** | Isolates critical dependency paths and Blocker Wells |
| **`Enter`** | **Inspect Selected Orbiter** | Opens the detailed Inspector drawer |
| **`Delete`** | **Delete Selected Orbiter** | Removes orbiter from celestial system |
| **`Escape`** | **Deselect / Exit / Close** | Exits Core Solo mode, clears selection, closes radial HUD and modals |

---

## 19. 17 Handcrafted Themes & Theme Studio

Apogee features 17 sensory-conscious and system themes:

* **Omarchy Linux System Themes**: Ristretto, Catppuccin Mocha, Nord Arctic, Everforest, Gruvbox Dark, Rose Pine, Tokyo Night, Amberbyte CRT, and Hackerman Matrix.
* **Neurodivergent & Sensory Focus**: Sensory Calm (Low-Stimulation), High-Contrast Focus (ADHD), and Monochrome Minimalist.
* **Colorblind-Safe Palettes**: Scientifically validated Deuteranopia, Protanopia, and Tritanopia themes.
* **Theme Studio**: Custom modal with real-time RGB/HEX pickers, interactive mini-canvas preview, and an **Omarchy TOML Parser** that reads desktop theme configurations directly into Apogee!

---

## 20. Developer CLI Companion & Git Commit Hooks

Apogee includes a native developer CLI companion for terminal-driven workflows:

```bash
# View active Focus orbit, Cores, and Blockers
apogee status

# Quick-launch a satellite into orbit
apogee add "Refactor memory allocator" --core "Core Engine" --priority inner

# Promote an orbiter to the active Focus ring
apogee focus T-12

# Complete an orbiter and trigger accretion
apogee done T-12

# Install git commit-msg hook into current repository
apogee hook install
```

### Git Commit Directives
With the commit hook installed (`apogee hook install`), your commits automatically drive celestial state:
* `git commit -m "fix: resolve audio thread deadlock [apogee:close:T-12]"` — Absorbs `T-12` into its Core.
* `git commit -m "feat: initiate shader pipeline [apogee:focus:T-15]"` — Promotes `T-15` to the Focus ring.
* `git commit -m "docs: finalize user manual fixes #T-14"` — Standard GitHub/Linear close syntax.

---

## 21. Canonical Git Serialization & GitHub Team Sync

Apogee turns Git into a zero-cost, distributed team database:

* **Deterministic Canonical Serialization (`canonicalJsonStringify`)**: Recursively sorts object keys alphabetically and stably orders tasks, cores, and moons by ID. Guarantees byte-for-byte deterministic output, turning commits into clean 1-line diffs.
* **Three-Way Orbital Merge Engine (`orbitalThreeWayMerge`)**: Reconciles `base` (last sync commit), `ours` (local edits), and `theirs` (remote Git branch or pull). Merges non-conflicting edits automatically and surfaces collisions in a visual conflict resolver.
* **GitHub Team Sync**: Background sync with 15s debounced push, 90s background pull, offline change queuing, and animated **Beacon Glow** alerts on remote task updates.

---

## 22. Archive Vault: Milestone Preservation

* Completed and absorbed tasks, sealed iteration rings, and retired cores can be archived into the encrypted **Archive Vault**.
* Preserves complete historical velocity, sprint retrospectives, and audit logs without degrading active canvas performance.
* Tasks in the Vault can be inspected, searched, or restored to the active canvas at any time.

---

## 23. Real-World Walkthrough: Engineering an Epic

Here is a recommended 5-minute workflow for launching a new engineering epic:

1. **Ignite a Core**: Press `Ctrl+K`, type `New Core`, and name it `"Audio Engine v2"`.
2. **Spawn Orbiters**: Double-click the canvas inside the **Focus Ring** to create `"Lock-Free Ring Buffer"`, inside **Up Next** to create `"SIMD Resampler"`, and inside **Backlog** to create `"Spatial Reverb Engine"`.
3. **Map Prerequisites**: Open `"SIMD Resampler"`, click **Dependencies**, and select `"Lock-Free Ring Buffer"`. Notice the pulsing gravitational beam linking them.
4. **Attach Checklists**: Open `"Lock-Free Ring Buffer"` and write your test assertions in the Spec Canvas. Click **Convert Checklists to Moons** to spawn orbiting moons.
5. **Execute & Accrete**: Complete your subtask moons by clicking them directly on canvas. Press `C` to mark the parent task completed. Watch the task spiral into the Core Sun, boosting its mass ratio!
6. **Seal the Iteration**: When all tasks in the iteration are accreted, watch the Core ignite into a breathtaking **Solar Prominence** corona, seal its iteration ring, and collapse empty orbit lanes!

---

## 24. Frequently Asked Questions

**Q: Can I use Apogee completely offline?**  
A: Yes! Apogee is 100% private and offline-first. Your data never leaves your computer unless you explicitly configure GitHub Team Sync.

**Q: How does Apogee prevent accidental key triggers while typing?**  
A: Apogee features strict text-input isolation (`isTypingContext`). Whenever your cursor is inside any input field, textarea, search bar, or modal, all single-key canvas shortcuts are automatically disarmed.

**Q: What happened to the "Tiled Grid" view?**  
A: The view system has been streamlined into two synchronized engines: the spatial **Celestial Canvas** and the tabular **Flat List**. All dense spreadsheet needs are served by the Flat List (`L`).

**Q: Does pressing `Space` pause orbital revolution?**  
A: No. In Apogee, `Space` summons the Quick Radial Action HUD centered on the selected orbiter.

**Q: How do I export or share my workspace with teammates?**  
A: You can save a native `.apogee` JSON file (`Ctrl+S` or `Ctrl+Shift+S`) and share it via any channel, or configure GitHub Team Sync for real-time team collaboration.
