<div align="center">

<img src="apogee_icon.svg" alt="Apogee Logo" width="160" height="160" />

# Apogee
### Spatial Project & Task Management Powered by Natural Visual Gravity

[![Version](https://img.shields.io/badge/Version-v1.1.0-00E5FF?style=for-the-badge)](https://github.com/AnxAnd/Apogee)
[![Architecture](https://img.shields.io/badge/Architecture-Tauri%20v2%20%2B%20Vite-00E5FF?style=for-the-badge&logo=tauri&logoColor=white)](https://github.com/AnxAnd/Apogee)
[![Interactive Engine](https://img.shields.io/badge/Physics%20Engine-D3.js%20Force%20%2B%20Polar%20Orbits-FF5722?style=for-the-badge&logo=d3.js&logoColor=white)](https://github.com/AnxAnd/Apogee)
[![Local First](https://img.shields.io/badge/Storage-100%25%20Local%20First%20Git%20JSON-10B981?style=for-the-badge&logo=git&logoColor=white)](https://github.com/AnxAnd/Apogee)
[![Visual Styles](https://img.shields.io/badge/Core%20Completion-4%20Visual%20Styles-F59E0B?style=for-the-badge)](https://github.com/AnxAnd/Apogee)
[![Themes](https://img.shields.io/badge/Themes-17%20Palettes%20%2B%20Studio-A855F7?style=for-the-badge)](https://github.com/AnxAnd/Apogee)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

<p align="center">
  <b>Stop managing flat lists. Organize work through spatial physics.</b><br/>
  Natural priority rings, zero-clutter task accretion, blocker gravity wells, and permanent local-first ownership.
</p>

<img src="docs/assets/hero-workspace.png" alt="Apogee Spatial Workspace — Cores, 3 Priority Rings, Subtask Moons, Blocker Wells & Radar Minimap" width="100%" />

</div>

---

## 🌌 1. Why Apogee?

Modern task management tools struggle with three fundamental problems:

1. **Flat List Fatigue**: Linear boards (Kanban columns, P1/P2/P3 spreadsheets) treat every task with identical visual weight, hiding critical bottlenecks and creating cognitive overwhelm.
2. **Completed Clutter**: Finished tasks pile up in "Done" columns, consuming valuable screen space and generating visual noise around active work.
3. **Cloud Lock-In**: Proprietary SaaS databases hold your project history hostage behind subscriptions, requiring internet access just to view or update your next action.

**Apogee reimagines project and task management as a living spatial system:**

* **Proximity is Priority**: Tasks physically revolve around high-level milestones (**Cores**) across 3 distance-based rings: **Focus** (active work), **Up Next** (staged), and **Backlog** (future horizon). Priorities are understood at a glance through distance.
* **Physical WIP Limits**: The inner **Focus** ring has a strictly limited geometric circumference (`160px` radius). Overloading it creates immediate visual crowding, naturally protecting you and your team from taking on too much concurrent work.
* **Accretion Clears the Path**: Finished work spirals inward and is absorbed into the Core. It clears orbital clutter immediately while visibly advancing the Core's 360° completion gauge.
* **Zero Cloud Lock-In**: Everything lives in human-readable, canonical `.apogee` JSON files on your disk—or runs completely offline from a single `2.2 MB` standalone `apogee.html` bundle. Sync with your team at zero cost using standard Git repositories.

---

## ⚡ 2. Visual Architecture & Spatial Mental Model

Apogee combines a 60 FPS 2D polar force simulation with a deterministic three-tier local-first storage and Git synchronization engine:

```text
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                  APOGEE SYSTEM OVERVIEW                                │
├────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                        │
│   [ SPATIAL WORKSPACE CANVAS ]                                                         │
│   ┌────────────────────────────────────────────────────────────────────────────────┐   │
│   │                                                                                │   │
│   │   Backlog Ring (Outer Priority — 480px) ─────────────────┐                     │   │
│   │   Up Next Ring (Staged Work — 320px) ──────────────┐     │                     │   │
│   │   Focus Ring (Active WIP — 160px) ──────────┐      │     │                     │   │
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
│   │         Dependency Cords, Blocker Wells & Subtask Moons                        │   │
│   │                                                                                │   │
│   └────────────────────────────────────────────────────────────────────────────────┘   │
│                                           │                                            │
│   [ DUAL RUNTIME ENVIRONMENTS ]           │ Dynamic Level of Detail (LoD 0.1x - 4.0x)  │
│   ┌──────────────────────────────────┐    │ Smooth 60 FPS D3 Force Simulation Loop     │
│   │ Desktop Application (Tauri v2)   │◀───┼────────────────────────────────────────────┤
│   │ • Lightweight native performance │    │ Standalone Single-File Web                 │
│   │ • Direct local file operations   │    │ • Self-contained 2.2 MB `apogee.html`      │
│   │ • Frameless minimalist window    │    │ • Zero external network dependencies       │
│   └──────────────────────────────────┘    └────────────────────────────────────────────┘
│                     │                                           │                      │
│   [ THREE-TIER LOCAL-FIRST STORAGE ]                            │                      │
│   ┌─────────────────────────────────────────────────────────────▼──────────────────┐   │
│   │ 1. Synchronous Cache (`localStorage` for instant <50ms application resume)     │   │
│   │ 2. Structured Database (`IndexedDB` / `ApogeeDB` for assets & workspaces)      │   │
│   │ 3. Native Disk Storage (`.apogee` JSON files for direct project portability)   │   │
│   └────────────────────────────────────────────────────────────────────────────────┘   │
│                                           │                                            │
│   [ TEAM COLLABORATION & DEVELOPER TOOLING ]                                           │
│   ┌────────────────────────────────────────────────────────────────────────────────┐   │
│   │ • Canonical JSON Serialization: Alphabetical key ordering for clean diffs      │   │
│   │ • 3-Way AST Merge: Intelligent conflict resolution for distributed workspaces  │   │
│   │ • GitHub Sync: Direct team sync using standard Git repositories                │   │
│   │ • CLI Companion: Manage tasks, update status, and run Git hooks from terminal  │   │
│   └────────────────────────────────────────────────────────────────────────────────┘   │
│                                                                                        │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

### 🎯 Cores, Orbiters & Subtask Moons

```text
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
│   │   • Focus (Inner Ring — 160px)    : Active in-progress work (strict WIP space)     │
│   │   • Up Next (Middle Ring — 320px) : Staged items ready to execute next             │
│   │   • Backlog (Outer Ring — 480px)  : Prospective ideas, backlog, and future scope   │
│   │   │                                                                                │
│   │   └── SUBTASK MOONS (MICRO-CHECKLISTS)                                             │
│   │       Granular sub-steps and verification items that orbit directly around tasks.  │
│   │       Toggle subtasks directly from the canvas with a single click.                │
│                                                                                        │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

* **Cores**: High-level initiatives and milestones that serve as gravitational centers. A Core’s visual mass, boundary glow, and concentric iteration rings reflect overall progress and urgency.
* **Orbiters**: Discrete tasks revolving around their parent Core. Status is communicated through crisp colorways: Active (Cyan), Staged (Violet), Completed (Emerald), Blocked (Red), and On Hold (Amber).
* **Subtask Moons**: Granular checklist items that rotate as dedicated satellite nodes around their parent task. Toggle subtasks directly on the canvas without opening drawers or context-switching.
* **Dynamic Level of Detail (LoD `0.1x` – `4.0x`) & Radar Minimap**:
  * `< 50% Zoom`: Tasks simplify into compact status indicators and cluster heatmaps for macro roadmap planning.
  * `50% – 120% Zoom`: Balanced task cards displaying titles, status rings, and iteration badges.
  * `> 120% Zoom`: Micro-verification view exposing subtask moon labels, Fibonacci story points, and due dates.
  * **Collapsible Sidebar & Full-Bleed Open Canvas View (`Ctrl + B`)**: Minimise the left navigation sidebar with a single click or shortcut to expand the spatial workspace into a distraction-free, 100% full-bleed open canvas view.
  * **Interactive Radar Minimap**: Window-resize-synchronized corner spatial radar providing live viewport bounds and one-click camera teleportation across large multi-core workspaces.
  * **Zero-Drain Idle Render Sleep**: The 60 FPS D3 force simulation automatically pauses `requestAnimationFrame` when the window or tab is backgrounded (`visibilitychange`) or switched to List View, ensuring zero idle CPU or laptop battery drain.

<div align="center">
  <img src="docs/assets/open-canvas-workspace.png" alt="Apogee Open Canvas View — Sidebar Minimised (Ctrl+B) with Non-Overlapping Orbits" width="94%" />
  <br/>
  <sub><i>Full-bleed Open Canvas View with the left sidebar minimised (`Ctrl + B`), giving multi-core orbital systems maximum breathing room.</i></sub>
</div>

---

## 🌟 3. The 10 Hero Features (Detailed Deep Dive)

### 🌀 3.1 Task Accretion & Mass Absorption
> *Eliminate visual clutter by absorbing finished work directly into the Core.*

When tasks are completed, they do not sit around cluttering your workspace. Instead, Apogee absorbs completed tasks directly into the center of their parent Core:

```text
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
│   │ Task smoothly glides  │ ──▶ Clears visual clutter from active orbit lanes          │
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

* **Smooth Inward Absorption**: Marking a task complete (via keyboard shortcut `C`, the 6-Way Radial HUD, the batch dock, the inspector, or the CLI) triggers an inward logarithmic spiral into the Core.
* **Dynamic Core Mass**: Once absorbed, the task clears from active orbit lanes while remaining safely recorded in state. The Core's 360° circumference progress gauge advances toward 100%.
* **Fully Reversible**: Absorbed tasks can be inspected or ejected back into active orbit at any time without data loss.

---

### 🪐 3.2 Concentric Iteration Rings & 4 Visual Completion Styles
> *Sprint cycles tracked as permanent milestone rings, rewarded with selectable completion visuals.*

```text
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
│   Cycle Completion: All tasks absorbed ──▶ Ring seals & empty orbit guides collapse    │
│   Cycle Iteration : Adding new work    ──▶ Core reopens and generates Ring N+1         │
│                                                                                        │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

* **Visual History of Work**: Each completed sprint cycle forms a permanent concentric ring hugging the perimeter of the Core. Adding new work to a completed Core automatically advances to iteration $N+1$.
* **Dynamic Orbit Ring Collapse**: When a Core reaches 100% completion, its empty priority orbit guide lines smoothly collapse and fade out so completed initiatives float cleanly without vacant lines.
* **Four Selectable Completion Styles**: When an iteration hits 100%, celebrate delivery with one of four real-time visual styles configurable in Workspace Settings:

```text
┌──────────────────────────────────┬──────────────────────────────────┐
│ 1. SOLAR PROMINENCE (`solar`)    │ 2. SUPERNOVA PULSAR (`pulsar`)   │
│ • Pulsating dynamic corona halo  │ • Sweeping dual light beams      │
│ • Rotating flare rays            │ • Radiant focal beacon           │
│ • Magnetic loop prominences      │ • Energetic particle pulses      │
├──────────────────────────────────┼──────────────────────────────────┤
│ 3. DYSON SWARM (`dyson`)         │ 4. STELLAR HYBRID (`hybrid`)     │
│ • High-tech containment lattice  │ • Grand unified visual spectacle │
│ • Counter-rotating rings         │ • Combines Living Corona halo,   │
│ • Orbiting energy collectors     │   Pulsar beams, and Dyson swarm  │
└──────────────────────────────────┴──────────────────────────────────┘
```

<div align="center">
  <img src="docs/assets/demo-accretion.gif" alt="Task Accretion Spiral & 4 Milestone Completion Visual Styles" width="92%" />
  <br/>
  <sub><i>Task accretion inward spiral & live switching across all 4 Milestone Completion Styles (Solar Prominence, Supernova Pulsar, Dyson Swarm, Stellar Hybrid).</i></sub>
</div>

---

### 🔴 3.3 Blocker Wells, Dependency Cords & Multi-Core Tethering
> *Immediate visual feedback for mission-critical bottlenecks and cross-team dependencies.*

```text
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
│             • Connective bezier cords illustrate dependency flow                       │
│             • One-click Quick Resolve sends unblock ping to downstream tasks           │
│                                                                                        │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

* **Dependency Cords**: Dynamic bezier tension lines link dependent tasks to illustrate prerequisite execution order.
* **Blocker Wells**: Tasks that block downstream work render inside localized gravitational depressions with an elevated collision radius and crimson warning aura, making bottlenecks impossible to overlook.
* **⚡ One-Click Quick Resolve & Unblock Pings**: Resolving a blocker dissolves the well and fires a radiant green energy pulse along dependency cords to automatically unblock downstream tasks.
* **Multi-Core Gravitational Tethering**: Cross-cutting tasks can belong to multiple Cores simultaneously, hovering in the gravitational equilibrium zone between parent initiatives tethered by dual harmonic lines.

---

### ❄️ 3.4 Inactivity Decay, The Event Horizon & Historical Vault
> *Automated detection and archival for neglected backlog items with zero data loss.*

* **Inactivity Cooling**: Tasks resting untouched in the outer Backlog ring (default `30+ days`) gradually cool in color, slow their orbital velocity, and display an age badge (e.g., `❄️ 42d`).
* **The Event Horizon**: Stale items drift toward the outer perimeter where they can be swept in bulk out of active lanes—or re-energized back to full warmth with a single click.
* **Historical Vault Archive**: Both **Completed and Archived Cores**, retired sprint iterations, and archived Event Horizon tasks are preserved in the **Vault**, complete with an interactive historical canvas preview, search, and one-click restoration back to the active workspace.

---

### ⚡ 3.5 Dual-View Engine: Spatial Canvas ⟷ High-Density List View
> *Spatial visualization for strategic planning; high-density spreadsheet speed for sprint audits.*

```text
┌───────────────────────────┐                       ┌───────────────────────────┐
│      SPATIAL CANVAS       │ ◀─── Key: 'L' ────▶   │      FLAT LIST VIEW       │
│ Interactive 2D workspace  │                       │ Structured tabular grid   │
│ with natural priority     │                       │ with sorting, filters,    │
│ rings and dynamic zoom    │                       │ and high-density details  │
└───────────────────────────┘                       └───────────────────────────┘
```

* Press **`L`** at any moment to toggle instantaneously between the 2D Spatial Canvas and the structured **Flat List View**.
* Retains both active and **Completed** Core milestones (and their associated tasks) so teams can audit delivered work alongside in-flight tasks, filtering out only archived records.
* Sort and filter by Type, Title, Category, Status, Priority Ring, Fibonacci Story Points (OEI), and Due Date, with real-time bidirectional synchronization.

---

### 🎯 3.6 Rapid Canvas Interaction: 6-Way Radial HUD, Quick Add & Batch Lasso
> *Fitts's Law flick menus, cursor-anchored spawning, and bulk spatial manipulation.*

* **Six-Way Radial Context HUD (`Space` / Right-Click)**: Spawns a circular pie menu centered directly on any task or Core for rapid flick actions:
  * 🟢 **Complete / Dissolve Well** (`C`): Accrete task into its parent Core.
  * 🟡 **Focus Ring** (`1`): Promote inward to active WIP.
  * 🔵 **Up Next Ring** (`2`): Stage in the middle ring.
  * 🟣 **Backlog Ring** (`3`): Push outward to the backlog ring.
  * 🔍 **Inspect** (`Enter`): Open the deep metadata drawer.
  * 🔴 **Block / Hold**: Toggle blocker or on-hold state.
* **In-Canvas Quick Add (`N` / Double-Click)**: Double-clicking anywhere on the canvas (or pressing `N`) spawns a floating input node at your cursor, automatically snapping to the nearest Core and priority ring by geometric proximity.
* **Multi-Select Lasso & Batch Action Dock (`Shift + Drag`)**: Draw a selection lasso around multiple orbiters to open the bottom Batch Action Dock for bulk ring migration, status updates, tagging, or deletion.
* **Solo Focus Mode & Accordion Collapse**: Isolate a single Core by dimming the rest of the workspace, or collapse individual priority rings and entire Cores into compact summary orbs.

<div align="center">
  <img src="docs/assets/demo-radial-quickadd.gif" alt="Sidebar Minimise to Open Canvas, 6-Way Radial Context HUD & In-Canvas Quick Add Demo" width="92%" />
  <br/>
  <sub><i>Minimising the left sidebar (`Ctrl + B`) into the Open Canvas View, opening the 6-Way Radial Context HUD (`Space`), and spawning a new orbiter at the cursor with In-Canvas Quick Add (`N` / Double-Click).</i></sub>
</div>

---

### 📄 3.7 Spec Canvas & Markdown Architecture Studio
> *Write Product Requirement Documents (PRDs) and technical specs directly alongside your tasks.*

* **Split-Pane Markdown Editor (`Ctrl + E`)**: Side-by-side editing and live GitHub Flavored Markdown (GFM) preview supporting tables, code blocks, and architectural notes.
* **Wide Spec Studio (`Alt + Enter`)**: Expands the inspector into a full-width, distraction-free writing studio linked directly to your Core milestones.
* **One-Click Checklist Promotion**: Draft implementation steps using standard Markdown `- [ ]` checklists, then click **Convert Checklists to Moons** to automatically promote every item into an orbiting subtask moon on the canvas.

<div align="center">
  <img src="docs/assets/demo-dual-view-spec.gif" alt="Sidebar Collapse (Open Canvas View), Dual-View Toggle (Spatial Canvas vs Flat List View) & Wide Spec Studio" width="92%" />
  <br/>
  <sub><i>Collapsing the sidebar (`Ctrl + B`) for an Open Canvas View, toggling between the 2D Spatial Canvas and High-Density Flat List View (`L`), and inspecting technical specs in the Wide Markdown Studio (`Alt + Enter`).</i></sub>
</div>

---

### 📐 3.8 Blueprints, Effort Estimation (OEI) & Telemetry Analytics
> *Standardized project templates, multi-factor Fibonacci sizing, and scientific flow metrics.*

```text
┌────────────────────────────────────────────────────────┐
│            ORBIT EFFICIENCY INDEX (OEI)                │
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

* **Blueprints & Task Templates**: Spin up pre-engineered task templates (*Bug Report, Feature Spike, Research Spike, Operational Task* with pre-populated Markdown sections and default subtask moons) or save entire multi-core workspace structures as reusable blueprints.
* **Orbit Efficiency Index (OEI)**: Standardizes Fibonacci story points (`1` to `21`) across Execution Time, Technical Complexity, and Coordination Overhead—proportionally scaling the physical radius of task nodes on the canvas.
* **Telemetry Hub (`M`) & Sprint Analytics (`S`)**: Velocity runways, Cumulative Flow Diagrams (CFD), sprint burndown/burnup trajectories, retrospective logbooks, and stale backlog radars.
* **Daily Executive Briefing (`B`)**: Generates an instant, copy-ready Markdown standup summary of completed work, active Focus items, and critical blockers in one click.

---

### 🎨 3.9 17 Sensory-Conscious Themes & Live Theme Studio
> *Crafted for diverse visual environments, neurodivergent focus, and colorblind accessibility.*

```text
┌────────────────────────────────────────────────────────────────────────┐
│                       17 BUILT-IN THEME PALETTES                       │
├────────────────────────┬───────────────────────┬───────────────────────┤
│ MODERN DARK PALETTES   │ SENSORY & FOCUS       │ COLORBLIND VALIDATED  │
├────────────────────────┼───────────────────────┼───────────────────────┤
│ • Default (Deep Space) │ • Sensory Calm        │ • Deuteranopia Safe   │
│ • Ristretto            │   (Low-Stimulation)   │ • Protanopia Safe     │
│ • Catppuccin Mocha     │ • High-Contrast Focus │ • Tritanopia Safe     │
│ • Nord Arctic          │   (ADHD Optimized)    │                       │
│ • Everforest           │ • Monochrome          │ PLUS:                 │
│ • Gruvbox Dark         │   Minimalist          │ • Live Theme Studio   │
│ • Rosé Pine            │                       │   (Custom RGB/HEX     │
│ • Tokyo Night          │                       │   editor & desktop    │
│ • Amberbyte CRT        │                       │   theme importer)     │
│ • Hackerman Matrix     │                       │                       │
└────────────────────────┴───────────────────────┴───────────────────────┘
```

<div align="center">
  <img src="docs/assets/demo-palette-themes.gif" alt="Universal Command Palette (Ctrl+K) & 17 Sensory-Conscious Themes Showcase" width="92%" />
  <br/>
  <sub><i>Searching via the Universal Command Palette (`Ctrl+K`) and live-switching across Ristretto, Catppuccin Mocha, Nord Arctic, Amberbyte CRT, and High-Contrast ADHD themes.</i></sub>
</div>

---

### 🔄 3.10 Three-Tier Local-First Storage & Git 3-Way AST Merge
> *Complete data ownership with deterministic Git serialization for zero-cost team collaboration.*

```text
Local Canvas ──▶ Canonical JSON Engine ──▶ Clean 1-Line Diffs ──▶ Git Remote / GitHub
     ▲                                                                  │
     │                      3-Way AST Merge Engine                      │
     └───────────────── (Base ⟷ Ours ⟷ Theirs Merge) ◀──────────────────┘
```

1. **Tier 1 — Synchronous Cache (`localStorage`)**: Instant `<50ms` application startup and viewport state recovery.
2. **Tier 2 — Structured Asset Store (`IndexedDB` / `ApogeeDB`)**: Multi-workspace registry, snapshots, and offline backup history.
3. **Tier 3 — Native Disk Files (`.apogee` JSON)**: Human-readable project files with alphabetically sorted keys for clean, 1-line Git diffs and cross-platform path persistence across Linux, macOS, and Windows (`HOME`, `USERPROFILE`, `APPDATA`).
4. **3-Way AST Merge & GitHub Team Sync**: Compares `base` (last synced state), `ours` (local changes), and `theirs` (remote changes) to automatically merge non-conflicting task additions, completions, and edits while preserving all v1.1.0 workspace state (`coreCompletionStyle`, `orbitalClusteringEnabled`, `specDocuments`, `customThemes`, `taskTemplates`, and `sprintHistory`).

---

## 🛠️ 4. Developer & Power-User Tooling

### 💻 4.1 Terminal CLI Companion & Git Commit Hooks
Manage your workspace directly from your terminal, `tmux` session, or editor without switching windows:

```bash
# View workspace status radar, active Cores, and Focus ring tasks
apogee status

# Quickly spawn a task into a Core's Focus ring
apogee add "Refactor memory allocator" --core "Core Engine" --priority inner

# Promote an existing task (by ID or title substring) to the Focus ring
apogee focus T-12

# Mark a task complete and trigger core accretion
apogee done T-12

# Install automated git commit-msg hook into your repository
apogee hook install
```

#### Automated Git Commit Directives
With the commit hook installed (`apogee hook install`), standard Git commits automatically update your workspace state:
* `git commit -m "fix: resolve audio thread deadlock [apogee:close:T-12]"` — Marks `T-12` complete and absorbs it into its Core.
* `git commit -m "feat: begin GPU shader rewrite [apogee:focus:T-15]"` — Moves `T-15` to the inner Focus ring.
* `git commit -m "docs: update manual fixes #T-14"` — Recognizes standard GitHub/Linear close syntax.

---

### 🚀 4.2 Universal Command Palette (`Ctrl + K` / `Cmd + K`)
Press **`Ctrl + K`** (or **`Cmd + K`**) from anywhere in the application to open the Spotlight Command Palette:
* Fuzzy-search across every task title, tag, and Core milestone.
* Jump camera focus directly to any node on the canvas.
* Trigger workspace commands, switch themes, apply blueprints, toggle List View, or export backups without touching the mouse.

---

### 🤖 4.3 AI Copilot
Apogee includes an optional, configurable AI assistant (`src/ai/copilot.js`) supporting OpenAI, Anthropic, Google Gemini, or local Ollama endpoints:
* **Subtask Moon Decomposition**: Breaks complex tasks into actionable 3–7 step micro-checklists with a single click.
* **Smart OEI Estimation**: Suggests Execution Time, Complexity, and Coordination scores based on task scope.
* **Executive Milestone Summaries**: Synthesizes Core health, velocity bottlenecks, and blocker chains into natural-language status reports.

---

## 📦 5. Getting Started & Installation

### Distribution Matrix

| Distribution | Size | Requirements | Best For | How to Run |
| :--- | :--- | :--- | :--- | :--- |
| **Native Desktop (Tauri v2)** | `~15 MB` | Linux / macOS / Windows | Daily production use, native disk I/O, frameless window | Run `./launch-app.sh` or install release bundle |
| **Single-File Web (`apogee.html`)** | `2.2 MB` | Any modern web browser | Locked-down enterprise PCs, Chromebooks, USB drives | Double-click `apogee.html` (100% offline, zero install) |
| **Developer CLI (`apogee`)** | `~24 KB` | Node.js 18+ | Engineers living in terminal / `tmux` / Vim | `node src/cli/apogee-cli.cjs status` (or symlink) |
| **From Source** | Full repo | Node.js 18+, Rust (for Tauri) | Contributors, local customization | `npm install && npm run dev` |

---

### Option A: Zero-Install Standalone Web (`apogee.html`)
Apogee compiles its entire application, styles, and vendored dependencies (D3.js, Chart.js, Tailwind, FontAwesome, JSZip) into a single self-contained `2.2 MB` HTML file:
1. Locate [`apogee.html`](apogee.html) in the root of the repository (or download it from Releases).
2. Double-click `apogee.html` to open it in any browser—no web server, installation, or internet connection required.

### Option B: 3-Step Developer Quickstart (From Source)

```bash
# 1. Clone the repository and install dependencies
git clone https://github.com/AnxAnd/Apogee.git
cd Apogee
npm install

# 2. Start the Vite development server (Web) OR launch the Tauri v2 native desktop app
npm run dev          # Opens http://localhost:5173
npm run desktop      # Launches native Tauri v2 desktop window

# 3. Build single-file apogee.html bundle or run the verification test suite
npm run build        # Compiles standalone dist/index.html & apogee.html
npm test             # Runs all 9 automated test suites (accretion, git-sync, CLI, E2E, bug-fixes)
```

---

## 🕹️ 6. Keyboard Controls & Navigation Cheat Sheet

Apogee features a keyboard-first navigation engine that is active across the workspace and automatically pauses when typing inside text inputs or markdown editors.

| Shortcut | Action | Description |
| :--- | :--- | :--- |
| **`Ctrl + K` / `Cmd + K`** | **Command Palette** | Universal fuzzy search for tasks, Cores, blueprints, themes, and actions |
| **`Space`** | **6-Way Radial HUD** | Spawns the circular flick action menu centered on the selected task |
| **`N` / `Double-Click`** | **In-Canvas Quick Add** | Spawns a new task at cursor and auto-snaps to nearest Core & ring |
| **`1`** | **Move to Focus Ring** | Snaps selected task(s) to the active inner execution ring (`160px`) |
| **`2`** | **Move to Up Next Ring** | Snaps selected task(s) to the staged middle ring (`320px`) |
| **`3`** | **Move to Backlog Ring** | Snaps selected task(s) to the outer backlog ring (`480px`) |
| **`C`** | **Complete / Accrete** | Toggles completion and spirals the task into its parent Core |
| **`J` / `K`** | **Cycle Selected Tasks** | Cycles selection forward or backward across active tasks with smooth pan |
| **`L`** | **Toggle Canvas / List View** | Instantly switches between the 2D spatial canvas and the spreadsheet table |
| **`Z`** | **Zoom to Fit** | Centers and scales the camera viewport to fit all active elements |
| **`Alt + L`** | **Toggle Canvas Lock** | Locks Core and task coordinates to prevent accidental dragging |
| **`Alt + C`** | **Toggle Clustering** | Groups high-density orbits into expandable cluster nodes |
| **`Ctrl + B`** | **Toggle Sidebar** | Expands or collapses the left navigation panel |
| **`/`** | **Focus Search** | Focuses the real-time workspace search filter |
| **`S`** | **Sprint Analytics** | Opens sprint velocity, cadence configuration, and burndown charts |
| **`M`** | **Telemetry Dashboard** | Opens flow metrics, Cumulative Flow Diagrams, and blocker radar |
| **`B`** | **Daily Briefing** | Generates an instant Markdown summary for morning standups |
| **`Shift + 1 / 2 / 3`** | **Ring Isolation** | Highlights a specific priority ring while dimming all other tracks |
| **`Shift + B`** | **Blocker Path Isolation** | Isolates critical dependency chains and active blocker wells |
| **`Enter`** | **Inspect Task / Core** | Opens the right-hand inspector drawer for the selected item |
| **`Ctrl + E`** | **Spec Split Preview** | Toggles split-pane Markdown editing and live GFM preview |
| **`Alt + Enter`** | **Wide Spec Studio** | Expands the inspector into the full-width PRD writing studio |
| **`Delete`** | **Delete Selected** | Removes the selected task(s) from the workspace |
| **`Escape`** | **Deselect / Exit Solo** | Exits Solo mode, clears active selection, or closes open modals |
| **`?`** | **Shortcuts Overlay** | Opens the in-app interactive keyboard shortcuts reference modal |

---

## 📂 7. Repository Structure, Documentation & Privacy Guarantee

### Repository Layout

```text
Apogee/
├── index.html             # Application entrypoint and workspace interface
├── apogee.html            # Standalone 2.2 MB single-file distribution bundle
├── manifest.json          # Progressive Web App (PWA) manifest
├── vite.config.js         # Build pipeline & single-file inlining configuration
├── package.json           # Dependencies, build scripts, and test runner
│
├── src/                   # Modular ES Modules
│   ├── ai/                # AI Copilot (subtask decomposition, OEI estimation, summaries)
│   ├── bridge/            # Tauri v2 desktop runtime interop & frameless window controls
│   ├── celestial/         # D3 polar force simulation, canvas loop, blocker wells, decay
│   ├── cli/               # Node developer CLI companion (`apogee-cli.cjs`) & Git hooks
│   ├── core/              # State management, 3-tier storage, utilities, native file I/O
│   ├── styles/            # Core stylesheet tokens and layout rules
│   ├── sync/              # Git 3-way AST merge engine, GitHub REST client, canonical JSON
│   ├── telemetry/         # Telemetry hub, burndown charts, sprint manager, daily briefing
│   ├── themes/            # 17 handcrafted palettes, theme engine, live Theme Studio
│   └── ui/                # Radial HUD, quick add, list view, inspector, spec canvas, minimap
│
├── src-tauri/             # Rust native desktop backend & OS window configuration
├── public/                # Vendored offline dependencies (Tailwind, D3, Chart.js, JSZip)
├── docs/                  # Authoritative documentation suite & visual demo assets
│   ├── assets/            # High-res hero screenshot & animated feature walkthrough GIFs
│   ├── USER_GUIDE.md      # End-user guide and spatial workflow tutorials
│   ├── USER_MANUAL.md     # Technical & architectural reference manual
│   └── KEYBINDINGS.md     # Complete keyboard navigation reference
└── test/                  # 9 automated test suites (accretion, isolation, CLI, sync, bug-fixes)
```

### 📚 Documentation Suite

* 📖 **[Authoritative User Guide](docs/USER_GUIDE.md)** — Comprehensive walkthrough of features, spatial workflows, and workspace management.
* 🏛️ **[Technical & Architectural Manual](docs/USER_MANUAL.md)** — Deep-dive reference covering data schemas, polar force physics, and 3-way AST merge internals.
* ⌨️ **[Keybindings Cheat Sheet](docs/KEYBINDINGS.md)** — Quick reference for all keyboard shortcuts, chorded commands, and mouse gestures.

---

### 🔒 Privacy & 100% Local-First Guarantee

Apogee is built on a strict **Local-First, Zero-Telemetry** foundation:
* **No Mandatory Accounts or Cloud Servers**: The application runs entirely on your local machine—either as a native Tauri v2 binary or inside a single offline `apogee.html` file.
* **Zero Tracking**: Apogee collects zero analytics, zero telemetry, and makes zero background network calls unless you explicitly configure optional GitHub repository synchronization or an AI API endpoint.
* **Permanent File Ownership**: Your workspaces are stored in open, human-readable `.apogee` JSON files that you own forever, inspect with any text editor, and version-control with standard Git.

---

## 📄 License

MIT License — Copyright (c) 2026 [AnxAnd](https://github.com/AnxAnd).  
Built for teams and individuals who want clarity, momentum, and focus in their work.
