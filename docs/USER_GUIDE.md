<div align="center">

<img src="../apogee_icon.svg" alt="Apogee Logo" width="120" height="120" />

# Apogee: The Authoritative User Guide
### Visual project and task management that works with your brain, not against it.

<p align="center">
  <b>Stop managing flat lists. Organise work through spatial physics.</b><br/>
  Natural priority rings, zero-clutter task accretion, blocker gravity wells, and permanent local-first ownership.
</p>

<img src="assets/hero-workspace.png" alt="Apogee Spatial Workspace — Cores, 3 Priority Rings, Subtask Moons, Blocker Wells & Radar Minimap" width="100%" />

</div>

---

## Welcome to Apogee

Whether you are running Apogee as a **native desktop application** (Linux, macOS, Windows) or as a **zero-install, standalone web application** (`apogee.html`), this guide walks you through every capability, visual workflow, and keyboard shortcut.

Modern task management tools struggle with three fundamental problems:

1. **Flat List Fatigue**: Linear boards (Kanban columns, P1/P2/P3 spreadsheets) treat every task with identical visual weight, hiding critical bottlenecks and creating cognitive overwhelm.
2. **Completed Clutter**: Finished tasks pile up in "Done" columns, consuming valuable screen space and generating visual noise around active work.
3. **Cloud Lock-In**: Proprietary SaaS databases hold your project history hostage behind subscriptions, requiring internet access just to view or update your next action.

**Apogee reimagines project and task management as a living spatial system:**

* **Proximity is Priority**: Tasks physically revolve around high-level milestones (**Cores**) across three distance-based rings: **Focus** (active work), **Up Next** (staged), and **Backlog** (future horizon). Priorities are understood at a glance through distance.
* **Natural WIP Limits**: The inner **Focus** ring has a tight geometric circumference. Overloading it creates immediate visual crowding, naturally protecting you and your team from taking on too much concurrent work.
* **Accretion Clears the Path**: Finished work spirals inward and is absorbed into the Core. It clears orbital clutter immediately while visibly advancing the Core's 360° completion gauge.
* **Zero Cloud Lock-In**: Everything lives in human-readable, canonical `.apogee` JSON files on your disk—or runs completely offline from a single standalone `apogee.html` bundle. Synchronise with your team at zero cost using standard Git repositories.

---

## Table of Contents

1. [The Spatial Mental Model](#1-the-spatial-mental-model)
2. [Dual Runtime Environments](#2-dual-runtime-environments)
3. [Three-Tier Local-First Storage & `.apogee` Files](#3-three-tier-local-first-storage--apogee-files)
4. [Canvas Navigation, Open Canvas View & Spatial Controls](#4-canvas-navigation-open-canvas-view--spatial-controls)
5. [Cores: Milestones & Gravitational Anchors](#5-cores-milestones--gravitational-anchors)
6. [Orbiters: Tasks & Distance-Based Priority Rings](#6-orbiters-tasks--distance-based-priority-rings)
7. [Subtask Moons: Orbiting Micro-Checklists](#7-subtask-moons-orbiting-micro-checklists)
8. [Task Accretion & Mass Absorption](#8-task-accretion--mass-absorption)
9. [Concentric Iteration Rings & Dynamic Orbit Collapse](#9-concentric-iteration-rings--dynamic-orbit-collapse)
10. [The 4 Selectable Milestone Completion Styles](#10-the-4-selectable-milestone-completion-styles)
11. [Blocker Wells, Dependency Cords & Multi-Core Tethering](#11-blocker-wells-dependency-cords--multi-core-tethering)
12. [Inactivity Decay, The Event Horizon & Historical Vault](#12-inactivity-decay-the-event-horizon--historical-vault)
13. [Dual-View Engine: Spatial Canvas ⟷ Flat List View](#13-dual-view-engine-spatial-canvas--flat-list-view)
14. [Rapid Interaction: 6-Way Radial HUD, Quick Add & Batch Lasso](#14-rapid-interaction-6-way-radial-hud-quick-add--batch-lasso)
15. [Spec Canvas & Wide Markdown Studio](#15-spec-canvas--wide-markdown-studio)
16. [Blueprints, Orbit Efficiency Index (OEI) & Telemetry Analytics](#16-blueprints-orbit-efficiency-index-oei--telemetry-analytics)
17. [17 Sensory-Conscious Themes & Live Theme Studio](#17-17-sensory-conscious-themes--live-theme-studio)
18. [AI Copilot (Google Gemini & Local Offline Heuristics)](#18-ai-copilot-google-gemini--local-offline-heuristics)
19. [Developer CLI Companion & Git Commit Hooks](#19-developer-cli-companion--git-commit-hooks)
20. [Canonical Git Serialisation & 3-Way AST Team Sync](#20-canonical-git-serialisation--3-way-ast-team-sync)
21. [Universal Command Palette & Keyboard Shortcuts](#21-universal-command-palette--keyboard-shortcuts)
22. [Real-World Walkthrough: Launching a New Initiative](#22-real-world-walkthrough-launching-a-new-initiative)
23. [Frequently Asked Questions](#23-frequently-asked-questions)

---

## 1. The Spatial Mental Model

Apogee organises your work through intuitive spatial relationships where distance and size carry immediate meaning:

```mermaid
flowchart LR
    Core["🎯 CORE (Milestone Anchor — 360° Gauge & Sprint Rings)"]

    Core --> Focus["🟢 Focus Ring (Inner — Active WIP)"]
    Core --> UpNext["🔵 Up Next Ring (Middle — Staged Work)"]
    Core --> Backlog["🟣 Backlog Ring (Outer — Future Scope)"]
    Core -.-> Horizon["❄️ Event Horizon (Outer Perimeter — Stale 30+ Days)"]

    Focus --> MoonsA["🌙 Subtask Moons (Orbiting Micro-Checklists)"]
    UpNext --> MoonsB["🌙 Subtask Moons (Single-Click Canvas Toggle)"]

    classDef coreStyle fill:#0B192C,stroke:#00E5FF,stroke-width:2.5px,color:#FFFFFF;
    classDef focusStyle fill:#06281E,stroke:#10B981,stroke-width:2px,color:#E2E8F0;
    classDef nextStyle fill:#0F172A,stroke:#38BDF8,stroke-width:1.5px,color:#E2E8F0;
    classDef backlogStyle fill:#1E1B4B,stroke:#A855F7,stroke-width:1.5px,color:#E2E8F0;
    classDef horizonStyle fill:#1F2937,stroke:#64748B,stroke-width:1.5px,stroke-dasharray: 4 4,color:#94A3B8;
    classDef moonStyle fill:#111827,stroke:#F59E0B,stroke-width:1.5px,color:#FDE68A;

    class Core coreStyle;
    class Focus focusStyle;
    class UpNext nextStyle;
    class Backlog backlogStyle;
    class Horizon horizonStyle;
    class MoonsA,MoonsB moonStyle;
```

| Workspace Element | Orbital Position | Visual Representation | Primary Role in Workspace |
| :--- | :--- | :--- | :--- |
| **🎯 Core (Milestone)** | Central Anchor | Glowing central body with 360° circumference gauge & iteration rings | Anchors an overarching epic, deliverable, or initiative |
| **🟢 Focus Ring** | Inner Ring | High-contrast inner track with tight circumference | Enforces natural WIP limits for active, in-progress execution |
| **🔵 Up Next Ring** | Middle Ring | Balanced middle orbital track | Holds staged, unblocked tasks ready to pull into Focus |
| **🟣 Backlog Ring** | Outer Ring | Wide outer orbital perimeter | Stores future ideas, lower-priority items, and upcoming scope |
| **❄️ Event Horizon** | Outer Perimeter | Dashed outer boundary (`30+ days` inactive) | Identifies cooling backlog items for re-energising or Vault archival |
| **🌙 Subtask Moons** | Around Parent Task | Satellite nodes revolving around parent Orbiter | Granular verification steps toggled with a single canvas click |

---

## 2. Dual Runtime Environments

Apogee is engineered with a dual-runtime architecture so you can work seamlessly across any device:

| Runtime Mode | Footprint | Key Capabilities | Global File Shortcuts |
| :--- | :--- | :--- | :--- |
| **🖥️ Native Desktop App (Tauri v2 + Rust)** | Lightweight native binary | Frameless minimalist window, direct OS file system access, native file dialogues | `Ctrl+S` (Save), `Ctrl+Shift+S` (Save As), `Ctrl+O` (Open), `Ctrl+Q` (Quit) |
| **🌐 Standalone Web Bundle (`apogee.html`)** | Single self-contained HTML file | Zero installation, 100% offline execution, works on locked-down machines & USB drives | Browser File System Access API & instant `.apogee` file import/export |

---

## 3. Three-Tier Local-First Storage & `.apogee` Files

Apogee guarantees instant startup and complete data ownership through a three-tier local-first persistence architecture:

```mermaid
flowchart LR
    Canvas["🌌 Active Workspace Canvas"] --> Tier1["⚡ Tier 1: localStorage (Instant Cold-Start Cache)"]
    Tier1 --> Tier2["🗄️ Tier 2: IndexedDB (ApogeeDB Multi-Workspace Store)"]
    Tier2 --> Tier3["📄 Tier 3: Native .apogee File (Portable Disk JSON)"]

    classDef activeStyle fill:#0B192C,stroke:#00E5FF,stroke-width:2px,color:#E2E8F0;
    classDef tierStyle fill:#06281E,stroke:#10B981,stroke-width:1.5px,color:#E2E8F0;

    class Canvas activeStyle;
    class Tier1,Tier2,Tier3 tierStyle;
```

* **Quick Save (`Ctrl + S`)**: Saves the active workspace directly to its bound `.apogee` disk location.
* **Save As (`Ctrl + Shift + S`)**: Exports the active workspace to a new `.apogee` file path.
* **Open File (`Ctrl + O`)**: Loads an existing `.apogee` project file into the active workspace.
* **Multi-Workspace Isolation**: Create dedicated workspaces (for example `Engineering`, `Design`, `Product`) in the top header switcher—each maintains strictly segregated tasks, Cores, and file bindings.

---

## 4. Canvas Navigation, Open Canvas View & Spatial Controls

Apogee provides a fluid 2D spatial canvas with automatic power-saving optimisations:

* **Collapsible Sidebar & Full-Bleed Open Canvas View (`Ctrl + B`)**: Minimise the left navigation sidebar with a single click or keyboard shortcut to expand the workspace into a distraction-free, full-bleed open canvas view.
* **Camera Pan & Zoom to Fit (`Z`)**: Click and drag empty canvas space to pan across multi-core workspaces, or press **`Z`** to frame and centre all active Cores and tasks automatically.
* **Dynamic Level of Detail (LoD)**: Scroll or pinch to zoom smoothly from macro roadmap views to micro verification views:
  * **Macro Zoom (`< 50%`)**: Tasks simplify into compact status indicators and cluster heatmaps for high-level roadmap planning.
  * **Balanced Zoom (`50% – 120%`)**: Standard task nodes displaying titles, status rings, and iteration badges.
  * **Micro Zoom (`> 120%`)**: Detailed view exposing subtask moon labels, Fibonacci story points, and due dates.
* **Interactive Radar Minimap**: Corner spatial radar providing live viewport bounds and one-click camera teleportation across large multi-core workspaces.
* **Canvas Lock (`Alt + L`) & Orbital Clustering (`Alt + C`)**: Lock node coordinates during team presentations (`Alt + L`), or group crowded orbits into expandable cluster nodes (`Alt + C`).
* **Zero-Drain Idle Render Sleep**: The physics simulation automatically pauses when the window is backgrounded or switched to List View, ensuring zero idle CPU or laptop battery drain.

<div align="center">
  <img src="assets/open-canvas-workspace.png" alt="Apogee Open Canvas View — Sidebar Minimised (Ctrl+B) with Non-Overlapping Orbits" width="94%" />
  <br/>
  <sub><i>Full-bleed Open Canvas View with the left sidebar minimised (`Ctrl + B`), giving multi-core orbital systems maximum breathing room.</i></sub>
</div>

---

## 5. Cores: Milestones & Gravitational Anchors

Cores serve as the gravitational centres of your projects. Each Core represents a major milestone, product release, or strategic initiative:

* **Creating a Core**: Open the **Add Core** section in the sidebar or launch the Command Palette (`Ctrl + K`).
* **Dynamic Visual Mass**: As tasks are completed and absorbed, the Core's 360° circumference progress gauge advances proportionally toward 100%.
* **Core Inspector**: Clicking any Core opens the Inspector drawer to view its overall completion percentage, absorbed tasks per iteration, linked Cores, and technical specification notes.
* **Solo Core Focus Mode**: Isolate a single milestone by clicking **Solo Core Focus** in the Inspector or Command Palette. Secondary Cores gently dim into the background until you press `Escape`.

---

## 6. Orbiters: Tasks & Distance-Based Priority Rings

Orbiters represent actionable tasks revolving around their parent Core across three priority rings:

| Priority Ring | Shortcut | Purpose |
| :--- | :---: | :--- |
| **🟢 Focus Ring (Inner)** | **`1`** | Active Work-In-Progress (WIP). Tight circumference naturally prevents overcommitment. |
| **🔵 Up Next Ring (Middle)** | **`2`** | Staged tasks ready to pull into Focus as soon as active capacity frees up. |
| **🟣 Backlog Ring (Outer)** | **`3`** | Long-range backlog, prospective ideas, and future sprint scope. |

### Task Status Colourways
* 🔵 **Active (Cyan)**: In progress and actively being executed.
* 🟣 **Staged (Violet)**: Ready and queued for upcoming execution.
* 🟢 **Completed (Emerald)**: Finished—triggers the inward accretion spiral into the parent Core.
* 🔴 **Blocked (Crimson)**: Blocked by an incomplete prerequisite dependency.
* 🟡 **On Hold (Amber)**: Temporarily paused or awaiting external input.

---

## 7. Subtask Moons: Orbiting Micro-Checklists

Granular sub-steps and verification items orbit directly around their parent task as **Subtask Moons**:

* **Adding Moons**: Open the task Inspector and add checklist items under **Orbital Moons**, use **AI Breakdown** to decompose the task automatically, or promote Markdown checklists (`- [ ]`) from the Spec Canvas.
* **Single-Click Canvas Toggling**: Click any orbiting moon directly on the canvas to toggle its completion state without opening drawers or modals.
* **Live Progress Badge**: The parent task displays a live moon counter badge (e.g. `🌙 2/3`) both on the canvas and inside the Flat List View.

---

## 8. Task Accretion & Mass Absorption

In traditional tools, completed tasks pile up in "Done" columns and clutter the board. Apogee eliminates completed clutter through **Task Accretion**:

```mermaid
flowchart LR
    Orbiter["🔵 Active Orbiter (In Focus / Up Next / Backlog)"] -->|"Press 'C' / Radial HUD / CLI"| Spiral["🌀 Inward Logarithmic Spiral (Clears Active Orbit Lane)"]
    Spiral -->|"Absorbed into Centre"| Mass["🎯 Core Mass Absorption (+360° Progress Gauge)"]
    Mass -.->|"Reversible: Eject / Reopen"| Orbiter

    classDef activeNode fill:#0F172A,stroke:#38BDF8,stroke-width:2px,color:#E2E8F0;
    classDef spiralNode fill:#1E1B4B,stroke:#A855F7,stroke-width:2px,color:#E2E8F0;
    classDef coreMassNode fill:#06281E,stroke:#10B981,stroke-width:2.5px,color:#FFFFFF;

    class Orbiter activeNode;
    class Spiral spiralNode;
    class Mass coreMassNode;
```

* **Smooth Inward Absorption**: Marking an orbiter complete (via keyboard shortcut `C`, the 6-Way Radial HUD, the batch dock, the Inspector, or the CLI) triggers a smooth inward spiral into the centre of its parent Core.
* **Dynamic Core Mass**: Once absorbed, the task clears from active orbit lanes while remaining safely preserved in workspace state, advancing the Core's 360° completion gauge.
* **Fully Reversible Ejection**: Any absorbed task can be inspected inside the Core Inspector and ejected back into active orbit at any time with a single click on **Eject**.

---

## 9. Concentric Iteration Rings & Dynamic Orbit Collapse

Apogee tracks sprint iterations as permanent concentric rings surrounding the Core:

```mermaid
flowchart LR
    subgraph CoreSystem["🪐 CONCENTRIC ITERATION RING LIFECYCLE"]
        direction LR
        Cycle1["🎯 Iteration 1 (Active Sprint Orbiters)"] -->|"100% Tasks Absorbed"| Sealed1["🟢 Ring 1 Seals (Emerald Glow & Orbit Guides Collapse)"]
        Sealed1 -->|"Celebrates Delivery"| FX["✨ Triggers 1 of 4 Visual Completion Styles"]
        Sealed1 -->|"Add New Scope / Tasks"| Cycle2["🪐 Iteration N+1 Spawns (New Concentric Outer Ring)"]
    end

    classDef sprintActive fill:#0B192C,stroke:#00E5FF,stroke-width:2px,color:#E2E8F0;
    classDef sprintSealed fill:#06281E,stroke:#10B981,stroke-width:2px,color:#E2E8F0;
    classDef sprintFX fill:#271705,stroke:#F59E0B,stroke-width:2px,color:#FDE68A;
    classDef sprintNext fill:#1E1B4B,stroke:#A855F7,stroke-width:2px,color:#E2E8F0;

    class Cycle1 sprintActive;
    class Sealed1 sprintSealed;
    class FX sprintFX;
    class Cycle2 sprintNext;
```

* **Visual History of Sprints**: Each completed iteration forms a permanent concentric ring around the Core. Adding new tasks to a completed Core automatically opens iteration $N+1$ while preserving previous sealed rings.
* **Dynamic Orbit Ring Collapse**: When a Core reaches 100% completion, its empty priority orbit guide lines smoothly collapse and fade out so completed initiatives float cleanly without vacant lines.

---

## 10. The 4 Selectable Milestone Completion Styles

When all tasks in an iteration are absorbed and the Core reaches 100%, celebrate delivery with one of four real-time visual styles configurable in **Workspace Settings**:

| Completion Style | Config ID | Primary Visual Layers | Particle & Physics Signature |
| :--- | :--- | :--- | :--- |
| **☀️ 1. Solar Prominence** | `solar` | Pulsating dynamic corona halo & magnetic loop arcs | Rotating solar flare rays & warm stellar prominences |
| **💫 2. Supernova Pulsar** | `pulsar` | Sweeping dual light beams & radiant focal beacon | High-energy opposing lighthouse beams & outward pulse rings |
| **🛰️ 3. Dyson Swarm** | `dyson` | High-tech geometric containment lattice | Counter-rotating orbital rings & orbiting energy collectors |
| **🌌 4. Stellar Hybrid** | `hybrid` | Grand unified multi-layer celebration spectacle | Combines Living Corona halo, Pulsar beams & Dyson lattice |

<div align="center">
  <img src="assets/demo-accretion.gif" alt="Task Accretion Spiral & 4 Milestone Completion Visual Styles" width="92%" />
  <br/>
  <sub><i>Task accretion inward spiral & live switching across all 4 Milestone Completion Styles (Solar Prominence, Supernova Pulsar, Dyson Swarm, Stellar Hybrid).</i></sub>
</div>

---

## 11. Blocker Wells, Dependency Cords & Multi-Core Tethering

Apogee provides immediate visual feedback for critical-path bottlenecks and cross-team dependencies:

```mermaid
flowchart TD
    subgraph Bottleneck["🔴 CRITICAL PATH BLOCKER DETECTION"]
        Blocker["🚨 Upstream Blocker Task (Inside Crimson Blocker Well)"]
        Blocker -->|"Bezier Tension Cord"| DepA["🔒 Dependent Task A (Blocked Downstream)"]
        Blocker -->|"Bezier Tension Cord"| DepB["🔒 Dependent Task B (Blocked Downstream)"]
    end

    subgraph Resolution["⚡ ONE-CLICK QUICK RESOLVE"]
        Blocker -->|"Click ⚡ Quick Resolve"| Pulse["🟢 Gravity Well Dissolves & Fires Green Unblock Pulse"]
        Pulse --> ReadyA["✅ Task A Unblocked (Ready in Focus / Up Next)"]
        Pulse --> ReadyB["✅ Task B Unblocked (Ready in Focus / Up Next)"]
    end

    classDef blockerStyle fill:#3B0712,stroke:#F43F5E,stroke-width:2.5px,color:#FFE4E6;
    classDef lockedStyle fill:#1F2937,stroke:#EF4444,stroke-width:1.5px,stroke-dasharray: 4 4,color:#FCA5A5;
    classDef pulseStyle fill:#06281E,stroke:#10B981,stroke-width:2.5px,color:#A7F3D0;
    classDef readyStyle fill:#0B192C,stroke:#00E5FF,stroke-width:2px,color:#E2E8F0;

    class Blocker blockerStyle;
    class DepA,DepB lockedStyle;
    class Pulse pulseStyle;
    class ReadyA,ReadyB readyStyle;
```

| Dependency Mechanism | Visual Indicator on Canvas | Interactive Behaviour |
| :--- | :--- | :--- |
| **🔗 Dependency Cords** | Dynamic curved bezier tension lines | Connects prerequisite tasks to downstream dependents |
| **🕳️ Blocker Wells** | Crimson gravitational depression & expanded collision aura | Physically pushes nearby nodes away so bottlenecks stand out |
| **⚡ Quick Resolve & Unblock Ping** | Radiant emerald pulse travelling along dependency cords | Dissolves the blocker well and automatically unblocks downstream work |
| **⚖️ Multi-Core Tethering** | Dual harmonic tension lines between parent Cores | Suspends cross-team tasks at the gravitational equilibrium midpoint |

<div align="center">
  <img src="assets/guide-inspector-blocker.png" alt="Inspector Drawer Showing Gravitational Blocker Well Card & Subtask Moons" width="92%" />
  <br/>
  <sub><i>Inspecting a critical-path bottleneck inside the Inspector drawer, featuring the Gravitational Blocker Well card (`Mark Completed / Dissolve Well`) and Subtask Moons progress.</i></sub>
</div>

---

## 12. Inactivity Decay, The Event Horizon & Historical Vault

Apogee automatically highlights neglected backlog items and preserves completed milestones without cluttering active lanes:

* **Inactivity Cooling**: Tasks resting untouched in the outer Backlog ring for `30+ days` gradually cool in colour, slow their orbital velocity, and display an age badge (e.g. `❄️ 45d`).
* **The Event Horizon**: Stale items drift toward the outer Event Horizon perimeter where they can be swept in bulk out of active lanes—or re-energised back to full warmth with a single click.
* **Historical Archive Vault**: Both **Completed and Archived Cores**, retired sprint iterations, and archived Event Horizon tasks are preserved in the **Archive Vault**, complete with an interactive historical canvas preview, search, and one-click restoration back to the active workspace.

<div align="center">
  <img src="assets/guide-vault-archive.png" alt="Archive Vault Showing Historical Core Canvas Preview" width="92%" />
  <br/>
  <sub><i>The Archive Vault preserving retired Cores and historical tasks with an interactive orbital preview.</i></sub>
</div>

---

## 13. Dual-View Engine: Spatial Canvas ⟷ Flat List View

Apogee pairs its 2D Spatial Canvas with a high-density tabular spreadsheet view so you can switch effortlessly between strategic planning and rapid sprint audits:

```mermaid
flowchart LR
    Canvas["🌌 2D SPATIAL CANVAS (Priority Rings, Blocker Wells & Subtask Moons)"] <-->|"Press 'L' (Instant Toggle)"| List["📋 FLAT LIST VIEW (Sortable Tabular Grid, Multi-Filters & Sprint Audit)"]
    Canvas <--> State["💾 Shared Live Workspace State (Active & Completed Cores Synchronised)"]
    List <--> State

    classDef canvasNode fill:#0B192C,stroke:#00E5FF,stroke-width:2px,color:#E2E8F0;
    classDef listNode fill:#1E1B4B,stroke:#A855F7,stroke-width:2px,color:#E2E8F0;
    classDef stateNode fill:#06281E,stroke:#10B981,stroke-width:2px,color:#E2E8F0;

    class Canvas canvasNode;
    class List listNode;
    class State stateNode;
```

| Capability | 🌌 2D Spatial Canvas | 📋 High-Density Flat List View (`L`) |
| :--- | :--- | :--- |
| **Primary Use Case** | Strategic roadmapping, priority balancing & blocker triage | Rapid tabular sorting, multi-column filtering & sprint audits |
| **Completed Core Visibility** | Displays sealed concentric rings & 100% completion celebration | Retains both **Active** and **Completed** Cores (excludes only Archived) |
| **Sorting & Filtering** | Ring isolation (`Shift + 1/2/3`), blocker isolation (`Shift + B`), solo focus | Sort/filter by Type, Title, Category, Status, Ring, Story Points (OEI) & Due Date |
| **Resource Efficiency** | 60 FPS polar physics (auto-sleeps when backgrounded) | Zero-CPU static DOM table (pauses canvas render loop) |

<div align="center">
  <img src="assets/guide-flat-list-view.png" alt="Workspace Flat List View with Status Badges, Moon Progress & Story Points" width="92%" />
  <br/>
  <sub><i>High-Density Flat List View (`L`) displaying active and completed items, subtask moon progress (`2/3`), inactivity decay badges (`❄️ Decayed`), multi-core tethering (`2 Cores`), and Fibonacci story points.</i></sub>
</div>

---

## 14. Rapid Interaction: 6-Way Radial HUD, Quick Add & Batch Lasso

* **Six-Way Radial Context HUD (`Space` / Right-Click)**: Spawns a circular pie menu centred directly on any task or Core for rapid flick actions:
  * 🟢 **Complete / Dissolve Well** (`C`): Absorb task into its parent Core.
  * 🟡 **Focus Ring** (`1`): Promote inward to active WIP.
  * 🔵 **Up Next Ring** (`2`): Stage in the middle ring.
  * 🟣 **Backlog Ring** (`3`): Push outward to the backlog ring.
  * 🔍 **Inspect** (`Enter`): Open the detailed Inspector drawer.
  * 🔴 **Block / Hold**: Toggle blocker or on-hold state.
* **In-Canvas Quick Add (`N` / Double-Click)**: Double-clicking anywhere on the canvas (or pressing `N`) spawns a floating input node at your cursor, automatically snapping to the nearest Core and priority ring by geometric proximity.
* **Multi-Select Lasso & Batch Action Dock (`Shift + Drag`)**: Draw a selection lasso around multiple orbiters to open the bottom Batch Action Dock for bulk ring migration, status updates, tagging, or deletion.

<div align="center">
  <img src="assets/demo-radial-quickadd.gif" alt="Sidebar Minimise to Open Canvas, 6-Way Radial Context HUD & In-Canvas Quick Add Demo" width="92%" />
  <br/>
  <sub><i>Minimising the left sidebar (`Ctrl + B`) into the Open Canvas View, opening the 6-Way Radial Context HUD (`Space`), and spawning a new orbiter at the cursor with In-Canvas Quick Add (`N` / Double-Click).</i></sub>
</div>

---

## 15. Spec Canvas & Wide Markdown Studio

Write Product Requirement Documents (PRDs), architecture notes, and technical specifications directly alongside your tasks:

* **Split-Pane Markdown Editor (`Ctrl + E`)**: Side-by-side editing and live GitHub Flavored Markdown (GFM) preview supporting tables, code blocks, and callouts.
* **Wide Spec Studio (`Alt + Enter`)**: Expands the Inspector into a full-width, distraction-free writing studio linked directly to your Core milestones and tasks.
* **One-Click Checklist Promotion**: Draft implementation steps using standard Markdown `- [ ]` checklists, then click **Convert Checklists to Moons** to automatically promote every item into an orbiting subtask moon on the canvas.

<div align="center">
  <img src="assets/demo-dual-view-spec.gif" alt="Sidebar Collapse (Open Canvas View), Dual-View Toggle (Spatial Canvas vs Flat List View) & Wide Spec Studio" width="92%" />
  <br/>
  <sub><i>Collapsing the sidebar (`Ctrl + B`) for an Open Canvas View, toggling between the 2D Spatial Canvas and High-Density Flat List View (`L`), and inspecting technical specs in the Wide Markdown Studio (`Alt + Enter`).</i></sub>
</div>

---

## 16. Blueprints, Orbit Efficiency Index (OEI) & Telemetry Analytics

Apogee combines reusable task templates with objective Fibonacci effort sizing and real-time flow analytics:

| OEI Factor | Low Weight | Medium Weight | High Weight | Canvas Impact |
| :--- | :---: | :---: | :---: | :--- |
| **⏱️ Execution Time** | `< 2 Hours` (`1`) | `1–2 Days` (`3`) | `> 1 Week` (`5`) | Contributes to composite effort score |
| **🧩 Technical Complexity** | `Low / Routine` (`1`) | `Moderate` (`2`) | `High / Novel` (`3`) | Weights architectural & debugging risk |
| **👥 Coordination Overhead** | `Solo Execution` (`1`) | `Intra-Team` (`2`) | `Cross-Team / Ext` (`3`) | Captures communication & review friction |
| **🎯 Resulting Story Points** | **`1, 2, 3` pts** | **`5, 8` pts** | **`13, 21` pts** | **Scales physical Orbiter size & Sprint Burnup** |

* **Blueprints & Task Templates**: Launch pre-engineered task templates (*Bug Report, Feature Spike, Research Spike, Operational Task* with pre-populated Markdown sections and default subtask moons) or save entire multi-core workspace structures as reusable blueprints.
* **Telemetry & Reports Hub (`M`) & Sprint Analytics (`S`)**: Track delivery confidence, mission velocity, Cumulative Flow Diagrams (CFD), sprint burndown/burnup trajectories, and active blocker radars.
* **Daily Executive Briefing (`B`)**: Generates an instant, copy-ready Markdown standup summary of completed work, active Focus items, and critical blockers in one click.

<div align="center">
  <img src="assets/guide-telemetry-analytics.png" alt="Telemetry & Reports Hub Showing Delivery Confidence, Mission Velocity & Strategic Core Trajectories" width="92%" />
  <br/>
  <sub><i>The Telemetry & Reports Hub (`M`) displaying Delivery Confidence, Mission Velocity, Active Blocker alerts, and per-Core trajectory breakdowns.</i></sub>
</div>

---

## 17. 17 Sensory-Conscious Themes & Live Theme Studio

Apogee includes 17 built-in palettes crafted for diverse visual environments, neurodivergent focus, and colourblind accessibility:

| Theme Category | Built-In Palettes | Visual Signature & Accessibility Goal |
| :--- | :--- | :--- |
| **🌌 Modern Dark Palettes** | `Default (Deep Space)` · `Ristretto` · `Catppuccin Mocha` · `Nord Arctic` · `Everforest` · `Gruvbox Dark` · `Rosé Pine` · `Tokyo Night` | Balanced contrast, rich semantic ring colours, and ergonomic night-coding palettes |
| **🖥️ Retro & Terminal** | `Amberbyte CRT` · `Hackerman Matrix` | Warm phosphor amber & high-contrast terminal green aesthetics |
| **🧠 Sensory & Neurodivergent Focus** | `Sensory Calm (Low-Stimulation)` · `High-Contrast Focus (ADHD Optimised)` · `Monochrome Minimalist` | Eliminates visual noise or maximises focal ring boundaries for deep cognitive flow |
| **👁️ Colourblind Validated** | `Deuteranopia Safe` · `Protanopia Safe` · `Tritanopia Safe` | Scientifically tuned luminance & hue separation across all task states |
| **🎛️ Live Theme Studio** | **Custom RGB/HEX Editor & Desktop Theme Importer** | Craft custom palettes with live preview or import desktop system themes (`Omarchy`) |

<div align="center">
  <img src="assets/demo-palette-themes.gif" alt="Universal Command Palette (Ctrl+K) & 17 Sensory-Conscious Themes Showcase" width="92%" />
  <br/>
  <sub><i>Searching via the Universal Command Palette (`Ctrl+K`) and live-switching across Ristretto, Catppuccin Mocha, Nord Arctic, Amberbyte CRT, and High-Contrast ADHD themes.</i></sub>
</div>

---

## 18. AI Copilot (Google Gemini & Local Offline Heuristics)

Apogee includes an optional **Google Gemini AI Copilot** supporting `gemini-2.5-flash`, `gemini-2.0-flash`, `gemini-1.5-flash`, and `gemini-3-flash-preview`—backed by a built-in **Local Orbital Heuristics Engine** that works completely offline when no API key is configured or when Air-Gapped Mode is active:

* **Core Kick-Off Task Generation**: Tick **AI Generate Kick-off Tasks** when creating a new Core to automatically populate 3–5 realistic starting tasks across the Focus, Up Next, and Backlog rings.
* **Subtask Moon Decomposition**: Click **AI Breakdown** inside any task's Inspector drawer to break complex work down into 3–5 concrete, actionable subtask moons.
* **Smart OEI Effort Estimation**: Click **Auto-Estimate** inside the Inspector to analyse the task's title, description, and type and suggest Fibonacci scores (`1, 2, 3, 5, 8`) for Execution Time, Complexity, and Coordination.
* **Zero-Key Offline Heuristics Fallback**: If no Gemini API key is configured (or when **Air-Gapped Offline Mode** is enabled in the top bar), all three features seamlessly fall back to local deterministic heuristics without making any network calls.

---

## 19. Developer CLI Companion & Git Commit Hooks

Manage your workspace directly from your terminal, `tmux` session, or code editor without switching windows:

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

### Automated Git Commit Directives
With the commit hook installed (`apogee hook install`), standard Git commits automatically update your workspace state:
* `git commit -m "fix: resolve audio thread deadlock [apogee:close:T-12]"` — Marks `T-12` complete and absorbs it into its Core.
* `git commit -m "feat: begin GPU shader rewrite [apogee:focus:T-15]"` — Moves `T-15` to the inner Focus ring.
* `git commit -m "docs: update manual fixes #T-14"` — Recognises standard GitHub/Linear close syntax.

---

## 20. Canonical Git Serialisation & 3-Way AST Team Sync

Apogee turns standard Git repositories into a zero-cost, distributed team database:

```mermaid
flowchart LR
    Canvas["🌌 Local Workspace Canvas"] --> Tier1["⚡ Tier 1: localStorage (Instant Cache)"]
    Tier1 --> Tier2["🗄️ Tier 2: IndexedDB (ApogeeDB Snapshots)"]
    Tier2 --> Tier3["📄 Tier 3: Native .apogee File (Canonical Sorted JSON)"]
    Tier3 -->|"Clean 1-Line Diffs"| Git["🐙 Git Remote / GitHub Repo"]
    Git -->|"Fetch Remote State"| Merge["🔀 3-Way AST Merge Engine (Base ⟷ Ours ⟷ Theirs)"]
    Merge -->|"Zero-Conflict Sync"| Canvas

    classDef localNode fill:#0B192C,stroke:#00E5FF,stroke-width:2px,color:#E2E8F0;
    classDef tierNode fill:#0F172A,stroke:#38BDF8,stroke-width:1.5px,color:#E2E8F0;
    classDef gitNode fill:#1E1B4B,stroke:#A855F7,stroke-width:2px,color:#E2E8F0;
    classDef mergeNode fill:#06281E,stroke:#10B981,stroke-width:2px,color:#E2E8F0;

    class Canvas localNode;
    class Tier1,Tier2,Tier3 tierNode;
    class Git gitNode;
    class Merge mergeNode;
```

* **Deterministic Canonical JSON**: Recursively sorts object keys alphabetically and stably orders tasks, Cores, and moons by ID—turning Git commits into clean, 1-line diffs.
* **Three-Way AST Merge Engine**: Compares `base` (last synced state), `ours` (local changes), and `theirs` (remote changes) to automatically merge non-conflicting task additions, completions, and edits across teammates.
* **GitHub Team Sync**: Connect any public or private GitHub repository via **Connect Team** in the top bar for background push/pull synchronisation and offline change queuing.

---

## 21. Universal Command Palette & Keyboard Shortcuts

Apogee features a keyboard-first navigation engine that is active across the workspace and automatically pauses whenever your cursor is inside a text input or Markdown editor. For the complete list of chorded commands and mouse gestures, see the **[Keybindings Cheat Sheet](KEYBINDINGS.md)**.

| Shortcut | Action | Description |
| :--- | :--- | :--- |
| **`Ctrl + K` / `Cmd + K`** | **Command Palette** | Universal fuzzy search for tasks, Cores, blueprints, themes, and actions |
| **`Space`** | **6-Way Radial HUD** | Spawns the circular flick action menu centred on the selected task |
| **`N` / `Double-Click`** | **In-Canvas Quick Add** | Spawns a new task at cursor and auto-snaps to nearest Core & ring |
| **`1` / `2` / `3`** | **Move to Priority Ring** | Snaps selected task(s) to **Focus** (`1`), **Up Next** (`2`), or **Backlog** (`3`) |
| **`C`** | **Complete / Accrete** | Toggles completion and spirals the task into its parent Core |
| **`J` / `K`** | **Cycle Selected Tasks** | Cycles selection forward or backward across active tasks with smooth pan |
| **`L`** | **Toggle Canvas / List View** | Instantly switches between the 2D spatial canvas and the spreadsheet table |
| **`Z`** | **Zoom to Fit** | Centres and scales the camera viewport to fit all active elements |
| **`Ctrl + B`** | **Toggle Sidebar** | Expands or collapses the left navigation panel for Open Canvas View |
| **`Alt + L` / `Alt + C`** | **Lock / Cluster Orbits** | Locks node coordinates (`Alt + L`) or groups dense orbits (`Alt + C`) |
| **`S` / `M` / `B`** | **Sprints, Telemetry, Briefing** | Opens Sprint Analytics (`S`), Telemetry Hub (`M`), or Daily Briefing (`B`) |
| **`Shift + 1 / 2 / 3 / B`** | **Ring & Blocker Isolation** | Highlights a specific priority ring or critical blocker path (`Shift + B`) |
| **`Enter` / `Alt + Enter`** | **Inspector & Wide Studio** | Opens the Inspector (`Enter`) or expands Wide Spec Studio (`Alt + Enter`) |
| **`Escape` / `?`** | **Exit / Shortcuts Help** | Clears selection/modals (`Escape`) or opens the Shortcuts Overlay (`?`) |

---

## 22. Real-World Walkthrough: Launching a New Initiative

Here is a recommended 5-minute workflow for launching a new project milestone in Apogee:

1. **Create a Core Milestone**: Press `Ctrl + K`, select `New Core`, and name your milestone (e.g. `"Audio Engine v2"`).
2. **Spawn Orbiters at Your Cursor**: Double-click on the canvas inside the inner **Focus** ring to create `"Lock-Free Ring Buffer"`, inside **Up Next** to create `"SIMD Resampler"`, and inside **Backlog** to create `"Spatial Reverb Engine"`.
3. **Link Dependencies**: Open `"SIMD Resampler"` (`Enter`), scroll to **Depends On**, and select `"Lock-Free Ring Buffer"`. Notice the bezier dependency cord linking them on the canvas.
4. **Draft Specs & Promote Subtask Moons**: Open `"Lock-Free Ring Buffer"`, expand the **Wide Spec Studio** (`Alt + Enter`), and draft your verification steps as Markdown `- [ ]` checkboxes. Click **Convert Checklists to Moons** to spawn orbiting subtask moons.
5. **Execute & Accrete**: Toggle your subtask moons directly on the canvas as you finish each step, then press `C` (or flick top in the `Space` Radial HUD) to mark the parent task complete. Watch it spiral inward and boost the Core's 360° completion gauge.
6. **Seal the Iteration**: When all tasks in the sprint are absorbed, watch the Core ignite into your chosen completion visual style (**Solar Prominence**, **Supernova Pulsar**, **Dyson Swarm**, or **Stellar Hybrid**), seal its concentric iteration ring, and collapse empty orbit guide lines.

---

## 23. Frequently Asked Questions

**Q: Can I use Apogee completely offline?**  
A: Yes. Apogee is 100% local-first and offline-capable. Your data never leaves your machine unless you explicitly configure optional GitHub Team Sync or a Google Gemini API key. Even without an API key, all Copilot actions work offline via the built-in Local Orbital Heuristics Engine.

**Q: How does Apogee prevent accidental shortcut triggers while typing?**  
A: Apogee enforces strict text-input isolation. Whenever your cursor is focused inside an input field, textarea, search bar, or modal dialogue, all single-key canvas shortcuts are automatically disarmed.

**Q: Does pressing `Space` pause orbital rotation?**  
A: No. Pressing `Space` opens the **6-Way Radial Context HUD** centred on the currently selected task or Core. You can adjust or pause orbital rotation speed anytime inside **Workspace Settings**.

**Q: How do I share my workspace with teammates?**  
A: Save a native `.apogee` JSON file (`Ctrl + S` or `Ctrl + Shift + S`) to commit to Git or share directly, or click **Connect Team** in the top bar to synchronise automatically through a shared GitHub repository.
