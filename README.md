<div align="center">

<img src="apogee_icon.svg" alt="Apogee Celestial Engine Logo" width="160" height="160" />

# 
### Celestial Project Orchestration Engine for High-Velocity Engineering Teams

[![Architecture](https://img.shields.io/badge/Architecture-Tauri%20v2%20%2B%20Vite-00E5FF?style=for-the-badge&logo=tauri&logoColor=white)](https://github.com/AnxAnd/Apogee)
[![Physics Engine](https://img.shields.io/badge/Physics%20Engine-D3.js%20Force%20%2B%20Polar%20Orbits-FF5722?style=for-the-badge&logo=d3.js&logoColor=white)](https://github.com/AnxAnd/Apogee)
[![Data Engine](https://img.shields.io/badge/Persistence-Canonical%20Git%20JSON-10B981?style=for-the-badge&logo=git&logoColor=white)](https://github.com/AnxAnd/Apogee)
[![Visual Styles](https://img.shields.io/badge/Core%20Ignition-4%20Flamboyant%20Styles-F59E0B?style=for-the-badge)](https://github.com/AnxAnd/Apogee)
[![Themes](https://img.shields.io/badge/Themes-17%20Palettes%20%2B%20Studio-A855F7?style=for-the-badge)](https://github.com/AnxAnd/Apogee)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

<p align="center">
  <b>Re-imagining engineering work through continuous 2D gravitational physics:</b><br/>
  Cores (Suns), Orbiters (Planets), Subtask Moons, Task Accretion, and Concentric Iteration Rings.
</p>

</div>

---

## 📖 Overview

Traditional project management tools (Jira, Linear, Trello, Asana) organize work along **1-dimensional axes**: vertical lists, vertical board columns, or linear timeline Gantt charts. This introduces severe cognitive failure modes:
* **Out of Sight, Out of Mind**: Backlog items at the bottom of long columns vanish from working memory.
* **Uniform Visual Weight**: A 15-minute documentation typo fix and a 3-week kernel re-architecture occupy identical physical card dimensions.
* **Hidden Dependency Traps**: Blockers are buried behind nested dropdowns or tiny tags; engineers routinely pick up work only to discover unmerged upstream prerequisites midway through.
* **Infinite WIP Inflation**: Board columns scroll downwards indefinitely, allowing teams to violate Work-In-Progress limits without visual consequence.

**Apogee** replaces static lists with an interactive, multi-body celestial ecosystem. High-level objectives act as gravitational anchors (**Cores**), surrounded by actionable tasks (**Orbiters**) and micro-checklists (**Subtask Moons**) revolving along distance-based priority lanes. 

When tasks are completed, they physically accrete into the Sun via Archimedean spirals—clearing orbital clutter and feeding the Core's mass until it ignites into a dazzling coronal spectacle.

---

## ⚡ Architecture & Celestial Flow

Apogee operates as a high-performance, modular system combining a continuous 2D force simulation with a deterministic Git-backed data synchronization engine:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                               APOGEE CELESTIAL ENGINE                                  │
├────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                        │
│   [ CELESTIAL CANVAS & GRAVITATIONAL FORCES ]                                          │
│   ┌────────────────────────────────────────────────────────────────────────────────┐   │
│   │                                                                                │   │
│   │           (Outer Orbit: Backlog - 480px Radius)                                │   │
│   │           ┌────────────────────────────────────────────────────────┐           │   │
│   │           │      (Middle Orbit: Up Next - 320px Radius)            │           │   │
│   │           │      ┌──────────────────────────────────────────┐      │           │   │
│   │           │      │   (Inner Orbit: Focus - 160px Radius)    │      │           │   │
│   │           │      │   ┌──────────────────────────────────┐   │      │           │   │
│   │           │      │   │                                  │   │      │           │   │
│   │    🪐     │  🪐  │ 🪐│       ☀️ CORE (THE SUN)         │🪐 │  🪐  │    🪐     │   │
│   │ (Backlog) │(Next)│   │  Mass = Completed / Total Ratio  │   │      │ (Decayed) │   │
│   │           │      │   │   Concentric Iterations: N→N+1   │   │      │  ❄️ 42d   │   │
│   │           │      │   │   Ignition: 4 Visual Styles      │   │      │           │   │
│   │           │      │   └──────────────────────────────────┘   │      │           │   │
│   │           │      │     ▲               │                    │      │           │   │
│   │           │      └─────┼───────────────┼────────────────────┘      │           │   │
│   │           │            │ Accretion     ▼ Dependency Cords          │           │   │
│   │           │            │ Spiral        🔴 Blocker Well             │           │   │
│   │           └────────────┴───────────────────────────────────────────┘           │   │
│   │                                                                                │   │
│   └────────────────────────────────────────────────────────────────────────────────┘   │
│                                           │                                            │
│   [ DUAL-RUNTIME EXECUTION LAYER ]        │ Level-of-Detail (LoD: 0.1x - 4.0x)         │
│   ┌──────────────────────────────────┐    │ D3 Force Simulation Loop (60 FPS)          │
│   │ Native Desktop App (Tauri v2)    │◀───┼────────────────────────────────────────────┤
│   │ • Rust backend (< 60MB RAM)      │    │ Standalone Web App (Single-File)           │
│   │ • Frameless window drag strip    │    │ • Zero-install standalone `apogee.html`    │
│   │ • Native OS file system dialogs  │    │ • Inlined scripts, styles & SVG assets     │
│   └──────────────────────────────────┘    └────────────────────────────────────────────┘
│                     │                                           │                      │
│   [ THREE-TIER LOCAL PERSISTENCE ]                              │                      │
│   ┌─────────────────────────────────────────────────────────────▼──────────────────┐   │
│   │ Tier 1: Synchronous Boot Cache (`localStorage` < 50ms startup)                 │   │
│   │ Tier 2: Unbounded Local DB (`IndexedDB` / `ApogeeDB` for workspace assets)     │   │
│   │ Tier 3: Structured `.apogee` JSON Files (Direct disk persistence)               │   │
│   └────────────────────────────────────────────────────────────────────────────────┘   │
│                                           │                                            │
│   [ DETERMINISTIC GIT SERIALIZATION & DEVELOPER COMPANION ]                            │
│   ┌────────────────────────────────────────────────────────────────────────────────┐   │
│   │ • Canonical JSON Engine: Stably sorted IDs, keys & tags for clean 1-line diffs │   │
│   │ • 3-Way Orbital Merge Engine: Automatic AST reconciliation & visual conflict UI│   │
│   │ • Zero-Cost Team Database: Background sync to GitHub repositories & beacons    │   │
│   │ • Developer CLI Companion: `apogee status`, `done`, `focus`, `add`, `hook`     │   │
│   └────────────────────────────────────────────────────────────────────────────────┘   │
│                                                                                        │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 🌟 Key Celestial Capabilities

### ☀️ 1. Cores, Orbiters & Subtask Moons
> *A continuous, multi-body gravitational hierarchy designed for intuitive spatial reasoning.*

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              CELESTIAL HIERARCHY                                       │
├────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                        │
│   ☀️ CORE (EPIC / ANCHOR)                                                              │
│      ├── Radius: 45px (Base) + Dynamic Accretion Mass                                  │
│      ├── HUD: Completion Percentage, Active Satellites, Iteration Badge                │
│      │                                                                                 │
│      └── 🪐 ORBITER (TASK SATELLITE)                                                   │
│             ├── Priority Rings: Focus (160px), Up Next (320px), Backlog (480px)        │
│             ├── Status Colors: Active (Cyan), Completed (Emerald), Blocked (Red)       │
│             │                                                                          │
│             └── 🌕 SUBTASK MOONS (MICRO-CHECKLIST)                                     │
│                    ├── Autonomous Orbit: Revolves directly around parent Orbiter       │
│                    └── 1-Click Interactive: Click moon dot on canvas to toggle         │
│                                                                                        │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

* **Cores (Suns)**: The gravitational anchor of a project representing the main epic, initiative, or architectural pillar. A Core’s visual mass, radial glow, and iteration rings dynamically reflect milestone health.
* **Orbiters (Planets)**: Discrete units of work that revolve around their parent Core. Orbiters communicate status through tactile colorways (Active Cyan, Staged Violet, Completed Emerald, Blocked Crimson, and On Hold Amber).
* **Subtask Moons**: Micro-steps and validation checklist items that revolve as physical sub-nodes around their parent orbiter. They can be clicked directly on the canvas without opening drawers or context-switching.
* **3 Distance-Based Priority Rings**:
  * **Focus (Inner Ring — 160px)**: Active Work-In-Progress (WIP). Physical geometric circumference is strictly limited. Cramming too many tasks creates immediate visual overcrowding, providing a natural deterrent against WIP inflation.
  * **Up Next (Middle Ring — 320px)**: Staged tasks prioritized for execution the moment active focus capacity frees up.
  * **Backlog (Outer Ring — 480px)**: Long-range celestial reserve for future iterations and prospective enhancements.

---

### 🌀 2. Task Accretion & Mass Absorption
> *Eliminate orbital clutter by physically absorbing completed tasks into the Core.*

In traditional project boards, completed tasks linger indefinitely in vertical columns, producing overwhelming "visual space junk." Apogee solves this through **Task Accretion**:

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

* **Archimedean Inward Spiral**: Marking an orbiter completed (via hotkey `C`, the batch dock, the inspector, or the CLI) triggers `absorbTaskIntoCore(taskId)`. The orbiter traces a smooth inward spiral directly into the Core's center.
* **Dynamic Core Mass**: Once ingested, the orbiter is pruned from active orbital lanes while preserved intact in state. The Core's mass ratio updates dynamically ($Mass = \frac{\text{Completed}}{\text{Total}}$), visibly expanding its central silhouette.
* **Non-Destructive Reversibility**: Tasks can be ejected back into orbit at any time (`ejectTaskFromCore(taskId)`) without data loss.

---

### 🪐 3. Concentric Iteration Rings ($N \to N+1$)
> *Agile sprint cycles visualized as permanent, concentric planetary rings.*

```
                 Concentric Iterations
                      Ring N+1 (Active Sprint)
                     /   Ring N (Sealed Emerald Glow)
                    /   /   Core Sun
                   ▼   ▼   ▼
               ╭───┬───┬───────┬───┬───╮
               │   │ █ │ ( ☀️ )│ █ │   │
               ╰───┴───┴───────┴───┴───╯
```

* **Concentric SVG Rings**: Each iteration within a Core renders as an individual concentric SVG ring ($r = 45 + 6 \times \text{index}$) hugging the Core’s perimeter.
* **Sealed Milestones**: As tasks are accreted, progress fills the ring's stroke dash. Upon reaching 100%, the ring is permanently sealed (`.iteration-ring-sealed`) with a radiant emerald drop-shadow glow.
* **Automatic Roll-Over**: Attaching new work to a sealed Core automatically advances `core.currentIteration` to $N+1$, opening a fresh outer concentric ring while preserving historical rings as visual testaments to completed sprints.

---

### 🎆 4. Four Flamboyant Core Completion Visual Styles
> *Electrifying visual ignition when a Core achieves 100% completion.*

When all orbiters in an iteration are absorbed, the Core ignites into one of four user-selectable, hardware-accelerated SVG visual spectacles:

```
┌──────────────────────────────────┬──────────────────────────────────┐
│ 1. SOLAR PROMINENCE (LIVING SUN) │ 2. SUPERNOVA PULSAR (BEACON)     │
│ • Pulsating dynamic corona halo  │ • Dual relativistic light beams  │
│ • 16 rotating coronal flare rays │ • High-energy polar ion sparks   │
│ • 4 magnetic loop prominences    │ • Sweeping 360° lighthouse sweep │
├──────────────────────────────────┼──────────────────────────────────┤
│ 3. DYSON SWARM (MEGALAXY)        │ 4. STELLAR HYBRID (UNIFIED)      │
│ • Counter-rotating tech rings    │ • Crown of Creation Grand Unity  │
│ • Hexagonal containment shield   │ • Living Corona + Pulsar Beams   │
│ • 6 orbiting energy collectors   │ • Full Dyson Swarm combined      │
└──────────────────────────────────┴──────────────────────────────────┘
```

* **Instant Hot-Switching**: Select your preferred ignition style directly in Workspace Settings with real-time DOM synchronization.

---

### 💫 5. Dynamic Orbit Ring Collapse
> *Automated decluttering for completed milestones.*

* When a Core achieves 100% mass absorption, its empty concentric priority orbit guides dynamically collapse (`transform: scale(0.001)`, `opacity: 0`, `pointer-events: none`).
* Completed celestial bodies float cleanly in cosmic space without vacant geometric rings cluttering the viewport.
* Adding a new task instantly expands the rings back to full scale with a smooth cubic-bezier transition.

---

### 🔴 6. Critical Path Blocker Wells & Gravitational Cords
> *Spacetime curvature for mission-critical dependency bottlenecks.*

```
          [Upstream Blocker Task]
                     │
       ┌─────────────┴─────────────┐
       ▼                           ▼
[Dependent A]               [Dependent B]
       \                           /
        ▼                         ▼
     🌀 ═════════════════════════════ 🌀
        CRITICAL PATH BLOCKER WELL
        • Spacetime Curvature
        • Collision Mass: 2.2x
        • 1-Click Quick-Resolve
```

* **Gravitational Cords**: Visual dependency beams interconnect orbiters with animated energetic pulses showing prerequisite flow.
* **Curved Spacetime Vortexes**: When a task blocks $\ge 2$ downstream items, it bends local spacetime into a pulsing crimson **Blocker Well**.
* **Inflated Collision Mass**: Blocker Wells inflate physical collision boundaries ($1.6\times$ to $2.2\times$), making bottlenecks physically impossible to ignore.
* **⚡ Quick-Resolve**: Click the warning vortex to dissolve the blocker, emit an unblock ripple wave, and unlock downstream dependents in one motion.

---

### ❄️ 7. Cosmic Decay & The Event Horizon
> *Automatic entropic detection for stagnant backlog items.*

* **Cosmic Decay**: Orbiters resting untouched in the outer Backlog ring for $\ge 30$ days begin cooling down. Their color shifts to cold violet-blue with frosty crystal borders and an age pill (`❄️ 42d`).
* **The Event Horizon**: Deeply neglected items drift toward the cosmic Event Horizon on the canvas perimeter.
* **Bulk Sweep**: Clear decaying clutter into the encrypted Archive Vault with a single click of the Event Horizon sweeper.

---

### 📐 8. Orbital Effort Index (OEI) & Telemetry Analytics
> *Empirical Fibonacci story point estimation and executive velocity telemetry.*

```
┌────────────────────────────────────────────────────────┐
│             ORBITAL EFFORT INDEX (OEI)                 │
├──────────────────────────┬─────────────────────────────┤
│ PARAMETER                │ HEURISTIC SCALE             │
├──────────────────────────┼─────────────────────────────┤
│ ⏱️  Execution Time       │ < 2h (1)  │ 1-2d (3) │ >1w (5)│
│ 🧩  System Complexity    │ Low (1)   │ Med (2)  │ High(3)│
│ 👥  Cross-Coordination   │ Solo (1)  │ Team (2) │ Ext (3)│
├──────────────────────────┴─────────────────────────────┤
│ RESULT: Fibonacci Story Points (1, 2, 3, 5, 8, 13, 21) │
└────────────────────────────────────────────────────────┘
```

* **Integrated OEI Scoring**: Heuristic estimation modal eliminates estimation debates by generating consistent Fibonacci story points from time, complexity, and coordination vectors.
* **Sprint Analytics & Burndown (`S`)**: Real-time velocity tracking, target burn trajectory, and milestone burndown charts.
* **Daily Executive Briefing (`B`)**: Generates an instant Markdown summary of completions, active focus tasks, and critical blockers for morning standups.

---

### 📑 9. Multi-View Engine: Celestial Canvas & Flat List
> *Seamless toggling between spatial physics and high-density spreadsheet tables.*

```
[ 🌌 CELESTIAL CANVAS ] ◀────── Toggle Key: 'L' ──────▶ [ 📋 FLAT LIST VIEW ]
```

* **Celestial Canvas**: 2D force-directed gravitational universe with dynamic Level-of-Detail (LoD):
  * `< 50% Zoom`: Orbiters collapse to glowing cosmic embers.
  * `50% - 120% Zoom`: Standard tactical orbiter nodes.
  * `> 120% Zoom`: Expands full high-density telemetry cards showing assignees, story points, and dates.
* **Flat List View (`L`)**: Dense, tabular spreadsheet view with sortable columns, urgency flags (Overdue, Due Soon), subtask counts, and search filtering.

---

### 🎨 10. 17 Handcrafted Themes & Theme Studio
> *Exquisite sensory themes and a live desktop theme engine.*

* **17 Built-in Themes**:
  * *Omarchy System Palettes*: Ristretto, Catppuccin Mocha, Nord Arctic, Everforest, Gruvbox Dark, Rose Pine, Tokyo Night, Amberbyte CRT, and Hackerman Matrix.
  * *Neurodivergent & Sensory Focus*: Sensory Calm (Low-Stimulation), High-Contrast Focus (ADHD), and Monochrome Minimalist.
  * *Colorblind-Safe Palettes*: Scientifically validated Deuteranopia, Protanopia, and Tritanopia themes.
* **Theme Studio**: Custom modal featuring live RGB/HEX color pickers, an interactive mini-canvas preview, and a built-in **Omarchy TOML Parser** that imports Linux desktop themes directly into Apogee!

---

### 💻 11. Developer CLI Companion & Git Commit Hooks
> *Sub-millisecond terminal interface and automated commit message processing.*

Apogee includes a native developer CLI companion for managing tasks and integrating workflow status directly from your shell:

```bash
# Inspect mission status directly in terminal
apogee status

# Quick-launch a satellite into orbit
apogee add "Refactor memory allocator" --core "Core Engine" --priority inner

# Promote an orbiter to the active Focus ring
apogee focus T-12

# Complete an orbiter and trigger accretion
apogee done T-12

# Install git commit hook into repository
apogee hook install
```

#### Git Commit Directives
With the commit hook installed (`apogee hook install`), your commits automatically drive celestial state:
* `git commit -m "fix: resolve deadlock in audio thread [apogee:close:T-12]"` — Absorbs `T-12` into its Core.
* `git commit -m "feat: begin GPU shader rewrite [apogee:focus:T-15]"` — Promotes `T-15` to the Focus ring.
* `git commit -m "docs: update manual fixes #T-14"` — Standard GitHub/Linear close syntax.

---

### 🔄 12. Deterministic Canonical Git Serialization & Team Sync
> *Git as a zero-cost, distributed, conflict-free team database.*

```
Local Canvas ──▶ Canonical JSON Engine ──▶ Clean 1-Line Diffs ──▶ Git Remote / GitHub
     ▲                                                                  │
     │                      3-Way Orbital Merge Engine                  │
     └───────────────── (Base ⟷ Ours ⟷ Theirs AST Merge) ◀──────────────┘
```

* **Deterministic Canonical Serialization (`canonicalJsonStringify`)**: Recursively sorts object keys alphabetically and stably orders tasks, cores, and moons by ID. Eliminates arbitrary JSON key jitter, turning commits into clean, readable 1-line Git diffs.
* **Three-Way Orbital Merge Engine (`orbitalThreeWayMerge`)**: AST-aware merge algorithm comparing `base` (last sync commit), `ours` (local edits), and `theirs` (remote Git branch or pull). Automatically reconciles non-colliding edits and surfaces true collisions in an interactive visual conflict resolver.
* **GitHub Team Sync**: Use any GitHub repository as a zero-cost team database with 15s debounced push, 90s background pull, offline change queuing, and animated **Beacon Glow** alerts on remote task updates.

---

### 📝 13. Rich Spec Canvas & Subtask Promotion
> *Engineered for technical specifications and architectural documentation.*

* **Split-Pane GFM Markdown Editor**: Side-by-side editing and formatted GitHub Flavored Markdown preview (`Ctrl+E`).
* **Wide Spec Studio (`Alt+Enter`)**: Expands the inspector into a full 94vw responsive writing studio.
* **Checklist-to-Moons Promotion**: Write your implementation checklists using standard markdown `- [ ]` syntax, then click **Convert Checklists to Moons** to promote every item into an orbiting celestial moon!

---

## 🕹️ Universal Spatial & Keyboard Controls

Apogee features a non-destructive keyboard engine with strict input isolation: shortcuts are active on canvas and automatically disarmed whenever typing in inputs or modals.

| Shortcut | Action | Description |
| :--- | :--- | :--- |
| **`Space`** | **Quick Radial Action HUD** | Spawns the 6-way circular context menu centered on selected orbiter |
| **`1`** | **Snap to Focus Ring** | Shifts selected orbiter to the active inner execution ring |
| **`2`** | **Snap to Up Next Ring** | Shifts selected orbiter to the staged middle ring |
| **`3`** | **Snap to Backlog Ring** | Shifts selected orbiter to the outer backlog ring |
| **`C`** | **Toggle Status / Accrete** | Toggles In Progress / Completed (triggers accretion spiral into Core) |
| **`J` / `K`** | **Cycle Selected Satellite** | Seamlessly navigates focus between orbiting satellites |
| **`L`** | **Toggle Canvas / Flat List** | Switches between the 2D gravitational universe and tabular spreadsheet |
| **`Z`** | **Zoom to Fit Universe** | Centers and scales viewport so all celestial bodies fit neatly on screen |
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

## 📂 Repository Structure

```text
Apogee/
├── index.html             # Single source of truth for the application
├── apogee.html            # Standalone single-file distribution bundle
├── manifest.json          # Progressive Web App manifest
├── vite.config.js         # Build pipeline & single-file inlining plugin
├── package.json           # Dependencies and lifecycle scripts
│
├── src/                   # Decomposed ES Modules
│   ├── celestial/         # D3 force simulation, canvas loop, blocker wells, decay
│   ├── core/              # State management, constants, utils, native file bridge
│   ├── ui/                # Sidebar, inspector, batch dock, shortcuts, spec canvas
│   ├── themes/            # 17 handcrafted palettes, theme engine, theme studio
│   ├── sync/              # Git sync, GitHub REST client, canonical JSON engine
│   ├── bridge/            # Tauri desktop runtime interop & frameless windowing
│   ├── telemetry/         # Burndown charts, sprint ceremonies, executive briefing
│   └── cli/               # Node developer companion CLI
│
├── src-tauri/             # Rust desktop backend, window configuration & platform assets
├── public/                # Vendored dependencies (Tailwind, D3, Chart.js, JSZip)
├── docs/                  # Comprehensive documentation & architectural specifications
│   ├── USER_GUIDE.md      # The authoritative, comprehensive end-user guide
│   ├── USER_MANUAL.md     # In-depth technical & architectural reference
│   └── KEYBINDINGS.md     # Complete keyboard navigation cheatsheet
└── test/                  # Test suites for accretion, workspace isolation & sync
```

---

## 📚 Documentation

* 📖 **[Authoritative User Guide](docs/USER_GUIDE.md)** — Exhaustive feature walkthrough, tutorials, and workflows.
* 🏛️ **[Technical & Architectural Manual](docs/USER_MANUAL.md)** — Deep-dive into physics math, storage engines, canonical serialization, and Tauri architecture.
* ⌨️ **[Keybindings Cheatsheet](docs/KEYBINDINGS.md)** — Complete hotkey reference and spatial mouse gestures.

---

## 📄 License

MIT License — Copyright (c) 2026 [AnxAnd](https://github.com/AnxAnd).  
Crafted with passion for engineers, architects, and high-velocity teams who build the future.
