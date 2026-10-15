# Apogee: Technical & Architectural Reference Manual

> [!NOTE]
> **Looking for User Guides and Tutorials?**  
> This manual serves as the internal **Technical & Architectural Reference** for the Apogee Celestial Engine.  
> For the comprehensive end-user walkthrough, tutorials, UI guides, and feature workflows, please consult the **[Authoritative User Guide](USER_GUIDE.md)** and the **[Keybindings Cheatsheet](KEYBINDINGS.md)**.

---

## Table of Contents

1. [Dual-Runtime Architecture & Packaging Pipeline](#1-dual-runtime-architecture--packaging-pipeline)
2. [Physics Simulation & Polar Coordinate Engine](#2-physics-simulation--polar-coordinate-engine)
3. [Persistence Topology & Native `.apogee` Schema](#3-persistence-topology--native-apogee-schema)
4. [Deterministic Canonical JSON & 3-Way Merge Engine](#4-deterministic-canonical-json--3-way-merge-engine)
5. [GitHub Team Database Sync Protocol](#5-github-team-database-sync-protocol)
6. [Celestial Accretion & Corona Mathematical Model](#6-celestial-accretion--corona-mathematical-model)
7. [Critical Path Blocker Wells & Cosmic Decay Physics](#7-critical-path-blocker-wells--cosmic-decay-physics)
8. [Developer CLI Architecture & Git Hook Parser](#8-developer-cli-architecture--git-hook-parser)
9. [Tauri v2 Native Bridge & Operating System Security](#9-tauri-v2-native-bridge--operating-system-security)

---

## 1. Dual-Runtime Architecture & Packaging Pipeline

Apogee operates across two distinct execution environments sharing a unified ES module codebase located in `src/`:

```
                           ┌──────────────────────────┐
                           │      Unified Source      │
                           │   33 ES Modules (src/)   │
                           └─────────────┬────────────┘
                                         │
                   ┌─────────────────────┴─────────────────────┐
                   ▼                                           ▼
      ┌─────────────────────────┐                 ┌─────────────────────────┐
      │ Native Desktop (Tauri)  │                 │ Standalone Web Bundle   │
      │ • Rust core runtime     │                 │ • Single-file HTML      │
      │ • WebKitGTK / WebView2  │                 │ • Inlined CSS/JS assets │
      │ • Sub-60MB RAM footprint│                 │ • Zero build toolchain  │
      └─────────────────────────┘                 └─────────────────────────┘
```

### The Packaging Pipeline (`vite.config.js`)
* **Single-File Bundling**: Uses `vite-plugin-singlefile` to inline all transformed JavaScript and CSS modules into a single document: `dist/index.html`.
* **Asset Normalization Hook**: A custom `closeBundle` hook sanitizes asset URLs, copying and normalizing the build artifact directly into the project root as `apogee.html`.
* **Zero Runtime Dependencies**: The resulting `apogee.html` file can be executed offline via `file:///` on any air-gapped machine with zero package manager or compiler dependencies.

---

## 2. Physics Simulation & Polar Coordinate Engine

Apogee combines D3.js force-directed positioning with deterministic polar orbital mechanics.

### Hybrid Orbital Math
While unconstrained Cores utilize `d3.forceSimulation` with charge, center, and collision forces, active Orbiters revolve according to continuous polar coordinates around their parent Core's center point $(cx, cy)$:

$$x(\theta) = cx + r \cos\theta$$
$$y(\theta) = cy + r \sin\theta$$

Where the orbital radius $r$ is quantized to standard priority lanes:
* **Focus (Inner Orbit)**: $r = 160\,\text{px}$
* **Up Next (Middle Orbit)**: $r = 320\,\text{px}$
* **Backlog (Outer Orbit)**: $r = 480\,\text{px}$

### Render Loop & Battery Conservation
* The rendering engine runs inside a `requestAnimationFrame` loop (`renderLoop()` in `src/celestial/canvas.js`).
* **Energy Thresholding**: When simulation kinetic energy (`alpha`) drops below $0.005$, the animation loop automatically suspends itself, reducing CPU/GPU utilization to 0% when the canvas is idle.
* **Reactive Wake**: Mouse drags, canvas pans, zooming, or external state updates immediately invoke `wakeRenderLoop()`, smoothly restarting the simulation.

### Dynamic Level of Detail (LoD)
The SVG rendering pipeline monitors camera zoom ($k \in [0.1, 4.0]$) to adjust visual density:
* **$k < 0.5$ (Macro Cosmic View)**: Satellites collapse to glowing SVG circles (embers) without labels or sub-elements.
* **$0.5 \le k \le 1.2$ (Standard Navigation)**: Full orbital bodies with titles, status rings, and type icons.
* **$k > 1.2$ (Micro Telemetry View)**: Expands comprehensive telemetry cards displaying assignee avatars, story points, due dates, and moon progress bars.

---

## 3. Persistence Topology & Native `.apogee` Schema

Apogee enforces a 3-tier persistence hierarchy guaranteeing instant startup and robust disk durability:

```
┌────────────────────────────────────────────────────────────────────────┐
│                        PERSISTENCE HIERARCHY                           │
├────────────────────────────────────────────────────────────────────────┤
│ Tier 1: Synchronous Boot Cache (`localStorage`)                        │
│         • Instant sub-50ms cold-start; prevents visual layout flash.   │
├────────────────────────────────────────────────────────────────────────┤
│ Tier 2: Unbounded Local DB (`IndexedDB` / `ApogeeDB`)                   │
│         • Stores unlimited workspace archives, backups & file handles. │
├────────────────────────────────────────────────────────────────────────┤
│ Tier 3: Native `.apogee` Files (Filesystem JSON)                       │
│         • Portable, version-controlled project archive on disk.        │
└────────────────────────────────────────────────────────────────────────┘
```

### Native `.apogee` Schema Specification
A `.apogee` file is a UTF-8 encoded JSON archive structured as follows:

```json
{
  "version": "1.0.0",
  "name": "Mission Alpha",
  "createdAt": "2026-10-15T18:00:00.000Z",
  "updatedAt": "2026-10-15T19:00:00.000Z",
  "cores": [
    {
      "id": "core-1",
      "name": "Audio Pipeline",
      "x": 0,
      "y": 0,
      "currentIteration": 1,
      "completionStyle": "hybrid",
      "iterations": [
        {
          "iteration": 1,
          "sealed": false,
          "taskIds": ["T-1", "T-2"]
        }
      ]
    }
  ],
  "tasks": [
    {
      "id": "T-1",
      "coreId": "core-1",
      "title": "Lock-Free Ring Buffer",
      "priority": "inner",
      "status": "In Progress",
      "storyPoints": 5,
      "absorbed": false,
      "dependencies": [],
      "moons": [
        { "id": "m-1", "title": "Unit Tests", "completed": true }
      ]
    }
  ],
  "settings": {
    "theme": "catppuccin-mocha",
    "keyboardShortcuts": true,
    "canvasLocked": false
  }
}
```

---

## 4. Deterministic Canonical JSON & 3-Way Merge Engine

### The Problem of Key Jitter in Git
Standard `JSON.stringify()` serializes JavaScript object keys in non-deterministic insertion order, causing minor edits to trigger massive, noisy Git diffs and merge conflicts.

### Canonical Serialization (`canonicalJsonStringify`)
Located in `src/sync/canonical-json.js`, Apogee implements recursive canonical serialization:
1. Object keys are recursively sorted alphabetically.
2. Collections (`cores`, `tasks`, `moons`) are stably sorted by their unique identifier (`id`).
3. Dependency lists, tags, and category arrays are sorted lexicographically.
4. Floats are formatted to fixed precision to avoid platform-specific floating-point divergence.

The result is **byte-for-byte deterministic serialization**, transforming Git commits into minimal, 1-line changesets.

### Three-Way Orbital Merge Engine (`orbitalThreeWayMerge`)
Located in `src/sync/orbital-merge.js`, the merge engine resolves concurrent distributed edits across three versions:
* `base`: The common ancestor (last synchronized commit).
* `ours`: The local in-memory workspace.
* `theirs`: The incoming remote branch or file.

```
       [ BASE (Common Ancestor) ]
              /          \
             ▼            ▼
     [ OURS (Local) ]   [ THEIRS (Remote) ]
             \            /
              ▼          ▼
     [ 3-WAY ORBITAL MERGE ENGINE ]
              │
              ├── Non-colliding field edits: Automatically reconciled.
              └── True property collisions: Surfaced to Visual Conflict UI.
```

---

## 5. GitHub Team Database Sync Protocol

Apogee allows teams to use any public or private GitHub repository as an encrypted, distributed project database without hosting proprietary servers:

* **Debounced Local Commit (15s)**: Local canvas edits trigger a 15-second debounced save to reduce redundant commit spam.
* **Background Remote Poll (90s)**: A background worker polls the target repository every 90 seconds for remote commits.
* **Offline Change Queue**: When network connectivity drops, mutations are appended to an IndexedDB offline replay queue. Upon reconnection, the queue re-syncs seamlessly.
* **Beacon Glow**: Remote tasks altered by teammates illuminate with an energetic pulsating SVG beacon glow on the local canvas.

---

## 6. Celestial Accretion & Corona Mathematical Model

### Archimedean Accretion Spiral
When a task is marked completed, it travels inward toward the Core center along an Archimedean spiral:

$$r(\theta) = a + b \cdot \theta$$

The animation interpolation smoothly scales the task’s visual radius down from $12\,\text{px} \to 2\,\text{px}$ while transitioning its opacity to zero upon entering the Core's outer radius ($r_{\text{core}} = 45\,\text{px}$).

### Mass Calculation
Core visual mass is governed by completed task ratio:

$$\text{Mass} = \frac{|\{t \in T_{\text{core}} : t.\text{status} = \text{'Completed'}\}|}{|T_{\text{core}}|}$$

### Concentric Iteration Ring Geometry
Iterations are rendered as nested concentric rings outside the core:

$$r_N = r_{\text{base}} + (6\,\text{px} \times N)$$

Where $r_{\text{base}} = 45\,\text{px}$. Progress is computed via SVG stroke offset:

$$\text{offset} = C \times (1 - \text{Progress}), \quad C = 2\pi r_N$$

### Hardware-Accelerated SVG Filter Pipeline
The four completion visual styles utilize optimized SVG filters (`feGaussianBlur`, `feColorMatrix`, `feBlend`) rendered directly by the GPU compositing pipeline, ensuring 60 FPS performance without CPU overhead.

---

## 7. Critical Path Blocker Wells & Cosmic Decay Physics

### Blocker Well Geometry
The dependency graph is evaluated continuously. If any task satisfies:

$$|\{d \in \text{Tasks} : \text{task.id} \in d.\text{dependencies}\}| \ge 2$$

It is classified as a Critical Path Bottleneck. The engine spawns a rotating radial gradient vortex underneath the node and scales its D3 force collision radius:

$$r_{\text{collision}} = r_{\text{base}} \times 2.2$$

This physical mass expansion repels neighboring satellites, creating an unmistakable gravitational hole on canvas.

### Cosmic Decay Physics
Tasks located in the outer Backlog ring are monitored against system time:

$$\Delta t = t_{\text{current}} - t_{\text{lastTouched}}$$

If $\Delta t \ge 30\,\text{days}$, the task enters **Cosmic Decay**:
1. Colors desaturate toward deep glacial violet-blue.
2. SVG borders transform into crystalline frost geometry.
3. The orbiter is flagged for 1-click vaporization via the Event Horizon sweeper.

---

## 8. Developer CLI Architecture & Git Hook Parser

Apogee features a dual-engine Developer CLI available as a Node script (`src/cli/apogee-cli.cjs`) and a compiled native Rust binary (`src-tauri/src/cli.rs`):

```bash
apogee status                       # Formatted CLI status overview
apogee add "Title" [flags]          # Create new task
apogee focus <id>                   # Shift task to Focus ring
apogee done <id>                    # Complete task and trigger accretion
apogee hook install                 # Install git commit-msg hook
```

### Git Commit Directive Regex Engine
The CLI hook processes commit messages using POSIX regular expressions:

```regex
\[apogee:(?<action>close|done|focus|hold):(?<id>[A-Za-z0-9\-_]+)\]
```

It also matches standard issue-closing syntax:

```regex
(?i)(?:fixes|closes|resolves)\s+#(?<id>[A-Za-z0-9\-_]+)
```

Directives are parsed at commit time, updating the local `.apogee` file synchronously before the Git commit is finalized.

---

## 9. Tauri v2 Native Bridge & Operating System Security

The native desktop implementation uses **Tauri v2** with a lightweight Rust backend:

* **Mesa Linux Driver Workaround**: On modern Linux desktops running Mesa 26.2.2 Gallium/radeonsi, hardware DMABUF bugs can cause WebKitGTK crashes. In `src-tauri/src/main.rs`, Apogee automatically injects `WEBKIT_DISABLE_DMABUF_RENDERER=1`, ensuring crash-free hardware stability.
* **Single-Instance IPC**: Utilizes `tauri-plugin-single-instance` to listen on an OS-level named pipe/socket. Double-clicking a `.apogee` file in the OS file manager forwards the file path directly to the running instance without spawning redundant windows.
* **Memory Footprint**: Measured native process memory usage stays strictly under **60 MB RAM**, orders of magnitude leaner than standard Electron-based alternatives.
