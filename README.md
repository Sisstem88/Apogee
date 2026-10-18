<div align="center">

<img src="apogee_icon.svg" alt="Apogee Logo" width="160" height="160" />

# Apogee
### Visual project and task management that works with your brain, not against it.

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

```mermaid
flowchart TD
    subgraph Canvas["🌌 1. SPATIAL WORKSPACE CANVAS (60 FPS D3 Polar Force Engine)"]
        direction LR
        Backlog["Backlog Ring (Outer — 480px)"] --> UpNext["Up Next Ring (Middle — 320px)"]
        UpNext --> Focus["Focus Ring (Active WIP — 160px)"]
        Focus -->|"Task Accretion ('C')"| Core["🎯 CORE ANCHOR (Milestone)"]
        Core -->|"100% Cycle"| Rings["🪐 Concentric Iteration Rings & 4 Completion Styles"]
        Focus -.->|"Dependencies & Sub-steps"| Subsystems["🔴 Blocker Wells, Bezier Cords & Subtask Moons"]
    end

    subgraph Runtime["⚡ 2. DUAL RUNTIME ENVIRONMENTS"]
        direction LR
        Tauri["🖥️ Desktop App (Tauri v2 Native Binary ~15 MB)"]
        Standalone["🌐 Standalone Web (Single-File 2.2 MB apogee.html)"]
    end

    subgraph Storage["💾 3. THREE-TIER LOCAL-FIRST STORAGE"]
        direction LR
        Tier1["Tier 1: localStorage (<50ms Instant Resume)"] --> Tier2["Tier 2: IndexedDB (ApogeeDB Multi-Workspace Store)"]
        Tier2 --> Tier3["Tier 3: Native Disk (.apogee Canonical JSON Files)"]
    end

    subgraph Collab["🤝 4. TEAM COLLABORATION & DEVELOPER TOOLING"]
        direction LR
        Canon["Canonical JSON (1-Line Git Diffs)"] --> AST["3-Way AST Merge (Base ⟷ Ours ⟷ Theirs)"]
        AST --> GitSync["GitHub Team Sync & Terminal CLI (apogee)"]
    end

    Canvas --> Runtime
    Runtime --> Storage
    Storage --> Collab

    classDef coreNode fill:#0B192C,stroke:#00E5FF,stroke-width:2px,color:#E2E8F0;
    classDef ringNode fill:#111827,stroke:#8B5CF6,stroke-width:1.5px,color:#E2E8F0;
    classDef storageNode fill:#06281E,stroke:#10B981,stroke-width:1.5px,color:#E2E8F0;
    classDef collabNode fill:#271705,stroke:#F59E0B,stroke-width:1.5px,color:#E2E8F0;

    class Core,Rings,Tauri,Standalone coreNode;
    class Backlog,UpNext,Focus,Subsystems ringNode;
    class Tier1,Tier2,Tier3 storageNode;
    class Canon,AST,GitSync collabNode;
```

### 🎯 Cores, Orbiters & Subtask Moons

```mermaid
flowchart LR
    Core["🎯 CORE (Milestone Anchor — 360° Gauge & Sprint Rings)"]

    Core --> Focus["🟢 Focus Ring (160px — Active WIP)"]
    Core --> UpNext["🔵 Up Next Ring (320px — Staged Work)"]
    Core --> Backlog["🟣 Backlog Ring (480px — Future Scope)"]
    Core -.-> Horizon["❄️ Event Horizon (535px — Stale 30+ Days)"]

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

| Celestial Entity | Geometric Radius | Visual Representation | Primary Role in Workspace |
| :--- | :--- | :--- | :--- |
| **🎯 Core (Milestone)** | Center (`0px`) | Glowing central body with 360° circumference gauge & iteration rings | Anchors an overarching epic, deliverable, or initiative |
| **🟢 Focus Ring** | `160px` (Inner) | High-contrast inner track with tight circumference | Enforces natural WIP limits for active, in-progress execution |
| **🔵 Up Next Ring** | `320px` (Middle) | Balanced middle orbital track | Holds staged, unblocked tasks ready to pull into Focus |
| **🟣 Backlog Ring** | `480px` (Outer) | Wide outer orbital perimeter | Stores future ideas, low-priority items, and upcoming scope |
| **❄️ Event Horizon** | `535px` (Perimeter) | Dashed outer boundary (`30+ days` inactive) | Identifies cooling backlog items for re-warming or Vault archival |
| **🌙 Subtask Moons** | `26px` around Task | Satellite nodes revolving around parent Orbiter | Granular verification steps toggled with a single canvas click |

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

```mermaid
flowchart LR
    Orbiter["🔵 Active Orbiter (In Focus / Up Next / Backlog)"] -->|"Press 'C' / Radial HUD / CLI"| Spiral["🌀 Inward Logarithmic Spiral (Clears Active Orbit Lane)"]
    Spiral -->|"Absorbed into Center"| Mass["🎯 Core Mass Absorption (+360° Progress Gauge)"]
    Mass -.->|"Reversible: Eject / Reopen"| Orbiter

    classDef activeNode fill:#0F172A,stroke:#38BDF8,stroke-width:2px,color:#E2E8F0;
    classDef spiralNode fill:#1E1B4B,stroke:#A855F7,stroke-width:2px,color:#E2E8F0;
    classDef coreMassNode fill:#06281E,stroke:#10B981,stroke-width:2.5px,color:#FFFFFF;

    class Orbiter activeNode;
    class Spiral spiralNode;
    class Mass coreMassNode;
```

* **Smooth Inward Absorption**: Marking a task complete (via keyboard shortcut `C`, the 6-Way Radial HUD, the batch dock, the inspector, or the CLI) triggers an inward logarithmic spiral into the Core.
* **Dynamic Core Mass**: Once absorbed, the task clears from active orbit lanes while remaining safely recorded in state. The Core's 360° circumference progress gauge advances toward 100%.
* **Fully Reversible**: Absorbed tasks can be inspected or ejected back into active orbit at any time without data loss.

---

### 🪐 3.2 Concentric Iteration Rings & 4 Visual Completion Styles
> *Sprint cycles tracked as permanent milestone rings, rewarded with selectable completion visuals.*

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

* **Visual History of Work**: Each completed sprint cycle forms a permanent concentric ring hugging the perimeter of the Core. Adding new work to a completed Core automatically advances to iteration $N+1$.
* **Dynamic Orbit Ring Collapse**: When a Core reaches 100% completion, its empty priority orbit guide lines smoothly collapse and fade out so completed initiatives float cleanly without vacant lines.
* **Four Selectable Completion Styles**: When an iteration hits 100%, celebrate delivery with one of four real-time visual styles configurable in Workspace Settings:

| Completion Style | Config ID | Primary Visual Layers | Particle & Physics Signature |
| :--- | :--- | :--- | :--- |
| **☀️ 1. Solar Prominence** | `solar` | Pulsating dynamic corona halo & magnetic loop arcs | Rotating solar flare rays & warm stellar prominences |
| **💫 2. Supernova Pulsar** | `pulsar` | Sweeping dual light beams & radiant focal beacon | High-energy opposing lighthouse beams & outward pulse rings |
| **🛰️ 3. Dyson Swarm** | `dyson` | High-tech geometric containment lattice | Counter-rotating orbital rings & orbiting energy collectors |
| **🌌 4. Stellar Hybrid** | `hybrid` | Grand unified multi-layer celebration spectacle | Combines Living Corona halo, Pulsar beams & Dyson lattice |

<div align="center">
  <img src="docs/assets/demo-accretion.gif" alt="Task Accretion Spiral & 4 Milestone Completion Visual Styles" width="92%" />
  <br/>
  <sub><i>Task accretion inward spiral & live switching across all 4 Milestone Completion Styles (Solar Prominence, Supernova Pulsar, Dyson Swarm, Stellar Hybrid).</i></sub>
</div>

---

### 🔴 3.3 Blocker Wells, Dependency Cords & Multi-Core Tethering
> *Immediate visual feedback for mission-critical bottlenecks and cross-team dependencies.*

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

| Dependency Mechanism | Visual Indicator on Canvas | Interactive Behavior |
| :--- | :--- | :--- |
| **🔗 Dependency Cords** | Dynamic curved bezier tension lines | Connects prerequisite tasks to downstream dependents |
| **🕳️ Blocker Wells** | Crimson gravitational depression & expanded collision aura | Physically pushes nearby nodes away so bottlenecks stand out |
| **⚡ Quick Resolve & Unblock Ping** | Radiant emerald pulse traveling along dependency cords | Dissolves the blocker well and automatically unblocks downstream work |
| **⚖️ Multi-Core Tethering** | Dual harmonic tension lines between parent Cores | Suspends cross-team tasks at the gravitational equilibrium midpoint |

---

### ❄️ 3.4 Inactivity Decay, The Event Horizon & Historical Vault
> *Automated detection and archival for neglected backlog items with zero data loss.*

* **Inactivity Cooling**: Tasks resting untouched in the outer Backlog ring (default `30+ days`) gradually cool in color, slow their orbital velocity, and display an age badge (e.g., `❄️ 42d`).
* **The Event Horizon**: Stale items drift toward the outer perimeter where they can be swept in bulk out of active lanes—or re-energized back to full warmth with a single click.
* **Historical Vault Archive**: Both **Completed and Archived Cores**, retired sprint iterations, and archived Event Horizon tasks are preserved in the **Vault**, complete with an interactive historical canvas preview, search, and one-click restoration back to the active workspace.

---

### ⚡ 3.5 Dual-View Engine: Spatial Canvas ⟷ High-Density List View
> *Spatial visualization for strategic planning; high-density spreadsheet speed for sprint audits.*

```mermaid
flowchart LR
    Canvas["🌌 2D SPATIAL CANVAS (Priority Rings, Blocker Wells & Subtask Moons)"] <-->|"Press 'L' (Instant 0ms Toggle)"| List["📋 FLAT LIST VIEW (Sortable Tabular Grid, Multi-Filters & Sprint Audit)"]
    Canvas <--> State["💾 Shared Live Workspace State (Active & Completed Cores Synchronized)"]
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
| **Resource Efficiency** | 60 FPS polar physics (auto-sleeps when backgrounded) | Zero-CPU static DOM table (pauses canvas `requestAnimationFrame` loop) |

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

#### Orbit Efficiency Index (OEI) — Multi-Factor Fibonacci Sizing

| OEI Factor | Low Weight | Medium Weight | High Weight | Canvas Impact |
| :--- | :---: | :---: | :---: | :--- |
| **⏱️ Execution Time** | `< 2 Hours` (`1`) | `1–2 Days` (`3`) | `> 1 Week` (`5`) | Contributes to composite effort score |
| **🧩 Technical Complexity** | `Low / Routine` (`1`) | `Moderate` (`2`) | `High / Novel` (`3`) | Weights architectural & debugging risk |
| **👥 Coordination Overhead** | `Solo Execution` (`1`) | `Intra-Team` (`2`) | `Cross-Team / Ext` (`3`) | Captures communication & review friction |
| **🎯 Resulting Story Points** | **`1, 2, 3` pts** | **`5, 8` pts** | **`13, 21` pts** | **Scales physical Orbiter radius & Sprint Burnup** |

* **Blueprints & Task Templates**: Spin up pre-engineered task templates (*Bug Report, Feature Spike, Research Spike, Operational Task* with pre-populated Markdown sections and default subtask moons) or save entire multi-core workspace structures as reusable blueprints.
* **Orbit Efficiency Index (OEI)**: Standardizes Fibonacci story points (`1` to `21`) across Execution Time, Technical Complexity, and Coordination Overhead—proportionally scaling the physical radius of task nodes on the canvas.
* **Telemetry Hub (`M`) & Sprint Analytics (`S`)**: Velocity runways, Cumulative Flow Diagrams (CFD), sprint burndown/burnup trajectories, retrospective logbooks, and stale backlog radars.
* **Daily Executive Briefing (`B`)**: Generates an instant, copy-ready Markdown standup summary of completed work, active Focus items, and critical blockers in one click.

---

### 🎨 3.9 17 Sensory-Conscious Themes & Live Theme Studio
> *Crafted for diverse visual environments, neurodivergent focus, and colorblind accessibility.*

| Theme Category | Built-In Palettes | Visual Signature & Accessibility Goal |
| :--- | :--- | :--- |
| **🌌 Modern Dark Palettes** | `Default (Deep Space)` · `Ristretto` · `Catppuccin Mocha` · `Nord Arctic` · `Everforest` · `Gruvbox Dark` · `Rosé Pine` · `Tokyo Night` | Balanced contrast, rich semantic ring colors, and ergonomic night-coding palettes |
| **🖥️ Retro & Terminal** | `Amberbyte CRT` · `Hackerman Matrix` | Warm phosphor amber & high-contrast terminal green aesthetics |
| **🧠 Sensory & Neurodivergent Focus** | `Sensory Calm (Low-Stimulation)` · `High-Contrast Focus (ADHD Optimized)` · `Monochrome Minimalist` | Eliminates visual noise or maximizes focal ring boundaries for deep cognitive flow |
| **👁️ Colorblind Validated** | `Deuteranopia Safe` · `Protanopia Safe` · `Tritanopia Safe` | Scientifically tuned luminance & hue separation across all task states |
| **🎛️ Live Theme Studio** | **Custom RGB/HEX Editor & Desktop Theme Importer** | Craft custom palettes with live preview or import desktop system themes (`Omarchy`) |

<div align="center">
  <img src="docs/assets/demo-palette-themes.gif" alt="Universal Command Palette (Ctrl+K) & 17 Sensory-Conscious Themes Showcase" width="92%" />
  <br/>
  <sub><i>Searching via the Universal Command Palette (`Ctrl+K`) and live-switching across Ristretto, Catppuccin Mocha, Nord Arctic, Amberbyte CRT, and High-Contrast ADHD themes.</i></sub>
</div>

---

### 🔄 3.10 Three-Tier Local-First Storage & Git 3-Way AST Merge
> *Complete data ownership with deterministic Git serialization for zero-cost team collaboration.*

```mermaid
flowchart LR
    Canvas["🌌 Local Workspace Canvas"] --> Tier1["⚡ Tier 1: localStorage (<50ms Instant Cache)"]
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

### 🤖 4.3 AI Copilot (Google Gemini & Local Offline Heuristics)
Apogee includes an optional **Google Gemini AI Copilot** (`src/ai/copilot.js`) supporting `gemini-2.5-flash`, `gemini-2.0-flash`, `gemini-1.5-flash`, and `gemini-3-flash-preview`—backed by a built-in **Local Orbital Heuristics Engine** that works completely offline when no API key is configured or when Air-Gapped Mode is active:
* **Core Kick-Off Task Generation**: Automatically generates 3–5 starting tasks across the Focus, Up Next, and Backlog priority rings when creating a new Core milestone.
* **Subtask Moon Decomposition**: Breaks complex tasks down into 3–5 concrete, actionable subtask moons with a single click inside the Inspector.
* **Smart OEI Effort Estimation**: Analyzes task titles, descriptions, and types to suggest Fibonacci scores (`1, 2, 3, 5, 8`) for Execution Time, Complexity, and Coordination.
* **Zero-Key Offline Heuristics Fallback**: If no Gemini API key is set (or the app is in Air-Gapped Offline Mode), all three features seamlessly fall back to local deterministic heuristics without making any network calls.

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

```mermaid
flowchart TD
    Root["📦 Apogee/ (Repository Root)"]

    Root --> Entry["🌐 Entry & Bundles (index.html, apogee.html, vite.config.js)"]
    Root --> Src["🧩 src/ (Modular ES Modules)"]
    Root --> Tauri["🦀 src-tauri/ (Rust Native Desktop Backend)"]
    Root --> Docs["📚 docs/ (Manuals, Guides & Visual Assets)"]
    Root --> Tests["🧪 test/ (9 Automated Verification Suites)"]

    Src --> Celestial["🌌 celestial/ (D3 Polar Force & Canvas)"]
    Src --> CoreMod["💾 core/ (State, 3-Tier Storage & I/O)"]
    Src --> UIMod["🎛️ ui/ (Radial HUD, List View, Spec Studio)"]
    Src --> SyncMod["🔀 sync/ (3-Way AST Merge & GitHub)"]
    Src --> TelemMod["📊 telemetry/ (Sprint & Flow Analytics)"]
    Src --> ThemeMod["🎨 themes/ (17 Palettes & Theme Studio)"]
    Src --> CLIMod["💻 cli/ (apogee-cli.cjs & Git Hooks)"]

    classDef rootStyle fill:#0B192C,stroke:#00E5FF,stroke-width:2.5px,color:#FFFFFF;
    classDef dirStyle fill:#1E1B4B,stroke:#A855F7,stroke-width:2px,color:#E2E8F0;
    classDef modStyle fill:#06281E,stroke:#10B981,stroke-width:1.5px,color:#E2E8F0;

    class Root rootStyle;
    class Entry,Src,Tauri,Docs,Tests dirStyle;
    class Celestial,CoreMod,UIMod,SyncMod,TelemMod,ThemeMod,CLIMod modStyle;
```

| Path / Module | Layer | Responsibility |
| :--- | :--- | :--- |
| [`index.html`](index.html) / [`apogee.html`](apogee.html) | **Entry & Bundle** | Application workspace interface & standalone `2.2 MB` offline single-file distribution |
| [`src/celestial/`](src/celestial/) | **Physics & Render** | 60 FPS D3 polar force simulation, canvas rendering loop, blocker wells, accretion & decay |
| [`src/core/`](src/core/) | **State & Storage** | Reactive workspace state, 3-tier persistence (`localStorage`, `IndexedDB`, `.apogee` disk I/O) |
| [`src/ui/`](src/ui/) | **Interface & HUD** | 6-Way Radial HUD, Quick Add, Flat List View, Inspector, Wide Spec Studio & Radar Minimap |
| [`src/sync/`](src/sync/) | **Collaboration** | Deterministic canonical JSON serializer, 3-way AST merge engine & GitHub REST synchronization |
| [`src/telemetry/`](src/telemetry/) | **Analytics** | Telemetry Hub, Cumulative Flow Diagrams, sprint velocity/burndown charts & Daily Briefing |
| [`src/themes/`](src/themes/) | **Theming** | 17 sensory-conscious and colorblind-safe palettes plus the live RGB/HEX Theme Studio |
| [`src/cli/`](src/cli/) | **Developer CLI** | Terminal companion (`apogee-cli.cjs`) and automated Git `commit-msg` hook integration |
| [`src/ai/`](src/ai/) | **AI Copilot** | Optional Google Gemini API (`gemini-2.5-flash` / `2.0` / `1.5` / `3`) & local offline heuristics for Core kick-off tasks, subtask moons & OEI sizing |
| [`src/bridge/`](src/bridge/) & [`src-tauri/`](src-tauri/) | **Native Desktop** | Tauri v2 Rust backend, native OS file dialogs, and frameless window controls |
| [`docs/`](docs/) & [`test/`](test/) | **Docs & QA** | User Guide, Technical Manual, Keybindings reference, and 9 automated verification suites |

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
