# Apogee Architecture Overview

Apogee combines an interactive 60 FPS spatial task canvas with a deterministic three-tier persistence engine, Rust Tauri v2 desktop host, and conflict-resolving Git/GitHub synchronisation.

---

## Runtime Topology

```mermaid
flowchart LR
    UI["Frontend (apps/desktop/src — ESM + D3 v7 + Chart.js + Tailwind)"]
    Bridge["Platform Bridge (apps/desktop/src/bridge/)"]
    Storage["3-Tier Store (localStorage -> IndexedDB -> .apogee JSON)"]
    Sync["3-Way Merge Engine (apps/desktop/src/sync/)"]
    Rust["Tauri v2 & Native CLI (apps/desktop/src-tauri/)"]

    UI --> Bridge
    UI --> Storage
    UI --> Sync
    Bridge <-->|"IPC (Path/URL Guarded)"| Rust
    Sync <-->|"Canonical JSON / REST"| Storage
```

---

## Core Subsystems

### 1. Spatial Physics & Canvas Engine (`apps/desktop/src/celestial/`)
- **Polar Force Simulation (`canvas.js`)**: Tasks revolve around milestone Cores across three distance rings (`inner` Focus, `middle` Up Next, `outer` Backlog).
- **Adaptive Render Loop**: Automatically sleeps `requestAnimationFrame` when the window is hidden (`visibilitychange`), switched to Flat List View, paused behind an open modal, or when orbital animations are disabled and physics settle.
- **Gravitational Visuals**: Supports Core Accretion (task absorption + concentric iteration rings across 4 completion styles), `blocker-wells.js` (dependency highlight paths), `cosmic-decay.js` (overdue drift visual cues), `solo-mode.js` (single-Core focus isolation), and >8 orbiter orbital clustering.

### 2. Three-Tier Persistence & Security (`apps/desktop/src/core/`, `apps/desktop/src-tauri/src/lib.rs`)
- **Tier 1 (`localStorage`)**: Fast cold-start resume and UI preferences.
- **Tier 2 (`IndexedDB` `ApogeeDB` v2)**: Durable workspace snapshots (`workspaces`), Browser File System handles (`fileHandles`), and per-workspace 3-way merge baselines (`syncBaselines`).
- **Tier 3 (`.apogee` Disk Files)**: Canonical JSON documents written atomically via Tauri native IPC or the browser File System Access API / download fallback.
- **Hardening**: `apps/desktop/src-tauri/src/lib.rs` enforces `.apogee`/`.json` and approved export extension validation, blocks traversal and Apogee internal config/secrets files, restricts external browser launches to `http`/`https`, persists credentials in the OS keyring (`0600` fallback on Unix), and relays desktop OAuth device flows (`github_oauth_post`).

### 3. Synchronisation & Merge (`apps/desktop/src/sync/`)
- **Deterministic Canonical JSON (`git-sync.js`)**: Recursively sorts object keys alphabetically (ASCII sort) and orders arrays by ID for readable minimal Git diffs.
- **Field-Level 3-Way Merge**: Diffs `base` (last persisted sync snapshot), `ours`, and `theirs` across Cores, tasks, moons, tags, and dependencies, preserving deletions intentionally made on one side while surfacing concurrent field collisions in the conflict resolver modal.
- **GitHub Team Sync (`github-client.js`, `github-sync.js`)**: Connects per-workspace GitHub repositories via PAT or OAuth Device Flow, queuing edits when offline and flushing in order once connectivity returns.

### 4. Standalone Offline Bundling (`apps/desktop/vite.config.js`)
- `apps/desktop/src/core/vendor-bundle.js` bundles `d3`, `chart.js`, `jszip`, `@fortawesome/fontawesome-free`, and local WOFF2 fonts via Vite.
- `generateApogeeHtmlPlugin` inlines `apps/desktop/public/vendor/tailwindcss.js` during `vite build` alongside `vite-plugin-singlefile`, producing `apps/desktop/dist/index.html` (embedded by Tauri) and standalone zero-dependency `apps/desktop/apogee.html`.

### 5. Dual Companion CLI (`apps/desktop/src-tauri/src/cli.rs`, `packages/cli/bin/apogee-cli.cjs`)
- Both the compiled Rust binary (`apogee status`, `add`, `focus`, `done`, `hook parse`) and Node CLI operate directly on canonical `.apogee` files with zero server overhead.
