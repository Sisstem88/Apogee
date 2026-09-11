# Apogee: The Official User Manual

> **Welcome to Apogee** — A visual project orchestration platform modeled around the principles of celestial physics.
>
> This manual provides in-depth documentation covering architecture, desktop execution, multi-platform sharing, native `.apogee` file workflows, offline security, and complete feature walkthroughs.

---

## Quick Navigation

1. [Architecture & Modes: Native Desktop vs. Web App](#1-architecture--modes-native-desktop-vs-web-app)
2. [Multi-Platform Distribution: Windows, macOS, and Linux](#2-multi-platform-distribution-windows-macos-and-linux)
3. [The Native `.apogee` File Engine](#3-the-native-apogee-file-engine)
4. [Air-Gapped Offline Mode & Local Co-Pilot](#4-air-gapped-offline-mode--local-co-pilot)
5. [Frameless Desktop Interface & Window Controls](#5-frameless-desktop-interface--window-controls)
6. [Getting Started: Your First 5 Minutes](#6-getting-started-your-first-5-minutes)
7. [The Solar System Metaphor & Priority Rings](#7-the-solar-system-metaphor--priority-rings)
8. [Cores: Epics and Primary Objectives](#8-cores-epics-and-primary-objectives)
9. [Orbiters: Actionable Task Satellites](#9-orbiters-actionable-task-satellites)
10. [Subtask Moons: Micro-Checklists in Orbit](#10-subtask-moons-micro-checklists-in-orbit)
11. [Dependencies & Prerequisites](#11-dependencies--prerequisites)
12. [Blocker Wells: Resolving Critical Path Bottlenecks](#12-blocker-wells-resolving-critical-path-bottlenecks)
13. [Cosmic Decay & The Event Horizon](#13-cosmic-decay--the-event-horizon)
14. [Orbital Effort Index (OEI) Estimation](#14-orbital-effort-index-oei-estimation)
15. [Sprint Ceremonies & Burndown Analytics](#15-sprint-ceremonies--burndown-analytics)
16. [Task Blueprints & Templates](#16-task-blueprints--templates)
17. [Views: Celestial Canvas, Tiled Grid, and Flat List](#17-views-celestial-canvas-tiled-grid-and-flat-list)
18. [Command Palette & Universal Keyboard Shortcuts](#18-command-palette--universal-keyboard-shortcuts)
19. [Archive Vault: Milestone Preservation](#19-archive-vault-milestone-preservation)
20. [Workspaces, Dual-Storage & Executive Briefings](#20-workspaces-dual-storage--executive-briefings)
21. [Theme Studio: Visual Customization](#21-theme-studio-visual-customization)
22. [Real-World Walkthrough: Launching a Tech Product](#22-real-world-walkthrough-launching-a-tech-product)
23. [Troubleshooting & Frequently Asked Questions](#23-troubleshooting--frequently-asked-questions)

---

## 1. Architecture & Modes: Native Desktop vs. Web App

Apogee operates under a unified codebase that seamlessly runs in two execution environments:

### The Native Desktop App (Tauri v2 + Rust)
* **Under the Hood**: Uses Tauri v2 with native platform webviews (WebKitGTK on Linux, Edge WebView2 on Windows, WKWebView on macOS).
* **Binary Location (Linux)**: `src-tauri/target/release/apogee`
* **Desktop Features**:
  * Native OS file dialogs via asynchronous XDG Desktop Portal on Wayland / Linux.
  * Direct file write and read for `.apogee` files without browser download dialogs.
  * Native window drag regions (`data-tauri-drag-region`) and integrated frameless window controls.
  * Memory footprint under 60 MB RAM.

### The Zero-Install Standalone Web App (`apogee.html` / `dist/`)
* **Under the Hood**: Pure client-side application bundled into single-file HTML or static web bundle.
* **Compatibility**: Chrome, Microsoft Edge, Firefox, Safari, Brave, and Chromium-based browsers.
* **Zero Dependencies**: Double-click `apogee.html` to run immediately on any operating system without installing compilers or tools.
* **Storage**: Automatically leverages `localStorage` for zero-latency booting and `IndexedDB` for unlimited offline project persistence.

---

## 2. Multi-Platform Distribution: Windows, macOS, and Linux

### Where is the Current Build?
* On this machine (Linux), the compiled native binary is located at:
  ```bash
  /home/james/Projects/Apogee/src-tauri/target/release/apogee
  ```

### How to Distribute to Windows and Mac Users

Because native GUI desktop applications require the target platform's proprietary SDKs (Apple Xcode / Code-Signing on macOS, Microsoft MSVC / WiX on Windows), Tauri compiles natively on each operating system.

#### Option 1: The Automated Multi-Platform CI/CD Pipeline (GitHub Actions)
The repository includes an official GitHub Actions release workflow:
```bash
.github/workflows/release.yml
```

When you push the project to GitHub and tag a release (e.g., `git tag v1.0.0 && git push origin v1.0.0`) or click **Run workflow** in GitHub Actions:
1. **Windows VM (`windows-latest`)** automatically builds:
   * `Apogee_1.0.0_x64-setup.exe` (NSIS Installer)
   * `Apogee_1.0.0_x64_en-US.msi` (Windows Installer)
2. **macOS VM (`macos-latest`)** automatically builds:
   * `Apogee_1.0.0_universal.dmg` (Universal binary for M1/M2/M3/M4 Apple Silicon and Intel Macs)
   * `Apogee.app`
3. **Linux VM (`ubuntu-22.04`)** automatically builds:
   * `Apogee_1.0.0_amd64.AppImage` (Universal standalone Linux package)
   * `Apogee_1.0.0_amd64.deb` (Debian/Ubuntu package)

All built installers are automatically packaged and published to a public GitHub Releases page where users on any platform can download their respective installer with one click!

#### Option 2: The Instant Portable Web Version
Share `apogee.html` (or the `dist/` folder). Anyone on Windows, Mac, or Linux can open it directly in their web browser with complete functionality.

---

## 3. The Native `.apogee` File Engine

Apogee stores projects in structured `.apogee` files:

### File Format Specification
A `.apogee` file is a UTF-8 JSON archive containing:
```json
{
  "apogeeSignature": "APOGEE_WORKSPACE",
  "version": "1.0",
  "exportedAt": "2026-09-10T18:00:00.000Z",
  "workspaceName": "Project Orion",
  "state": {
    "cores": [ ... ],
    "tasks": [ ... ],
    "sprint": { ... },
    "sprintHistory": [ ... ],
    "workflow": { ... }
  }
}
```

### Saving & Syncing Workflows
* **Quick Save**: Press `Ctrl+S` (or `Cmd+S`). In the desktop app, this directly writes changes to the active `.apogee` file on disk.
* **Direct Disk Autosync**: When a `.apogee` file is linked, the status pill updates to `Linked: [Filename]`. Any modifications are automatically saved to disk without requiring confirmation prompts.
* **Restoring**: Press `Ctrl+O` or drag and drop any `.apogee` file into the application window.

---

## 4. Air-Gapped Offline Mode & Local Co-Pilot

Apogee is built from the ground up for zero-trust, confidential, and offline environments.

### Activating Offline Mode
Click the **Online / Offline** status pill in the floating top-right workspace bar:
* **Online (Green)**: Standard operation. Cloud Gemini AI features are active if you have configured an API key in AI Settings.
* **Offline (Emerald)**: Immediately severs all external network calls and guarantees zero telemetry.

### Built-in Local AI Engines (No Cloud, No API Keys)
1. **Local Kickoff Generator**: Deconstructs goal titles into a 3-stage orbital execution plan (Foundational Core -> Operational Orbiters -> Quality Gates).
2. **Local OEI Calculator**: Heuristic engine that evaluates task parameters and suggests Fibonacci story point estimates.
3. **Local Checklist Moon Generator**: Produces 3 context-aware subtask checklist items directly within the local runtime.

---

## 5. Frameless Desktop Interface & Window Controls

Apogee's desktop interface eliminates OS window chrome for an immersive, edge-to-edge experience:

* **Top Drag Strip**: An invisible 12-pixel drag region along the top window border allows grabbing and positioning the window.
* **Workspace Bar Grip**: Click and drag the vertical grip (`⋮⋮`) located on the left side of the workspace pill bar.
* **Sidebar Emblem**: Drag the Apogee logo header at the top of the sidebar.
* **Integrated Controls**:
  * `–` **Minimize**: Minimizes window to taskbar/dock.
  * `□` **Maximize / Restore**: Toggles maximized state.
  * `✕` **Close**: Exits the desktop application after syncing.

---

## 6. Getting Started: Your First 5 Minutes

1. **Launch Apogee**: Start the desktop app or open `apogee.html`.
2. **Create a Core Goal**: In the sidebar, enter a project title (e.g. *"Product Launch"*) and click **Create Core**.
3. **Launch Orbiters**: Add tasks under **Add Orbiter**, choosing an orbital ring:
   * **Focus (Inner)**: Active priorities for today/this week.
   * **Up Next (Middle)**: Queued priorities.
   * **Backlog (Outer)**: Future enhancements and ideas.
4. **Interact**:
   * Drag nodes to reorder priorities.
   * Scroll wheel / pinch to zoom.
   * Click-drag empty space to pan.
   * Double-click empty space to drop a new task at the cursor.

---

## 7. The Solar System Metaphor & Priority Rings

Apogee models project priority via three gravitational orbits:

```
        ( Outer Ring: Backlog & Future Ideas )
               ( Middle Ring: Up Next )
                     ( Inner: Focus )
                          [ GOAL ]
```

* **Inner Ring (Focus)**: High-priority, active execution lane. Keep this to 3–7 tasks.
* **Middle Ring (Up Next)**: Prepared work awaiting bandwidth.
* **Outer Ring (Backlog)**: Long-term ideas and dormant items.

---

## 8. Cores: Epics and Primary Objectives

* **Center of Gravity**: Each project revolves around its Core.
* **Inspector Panel**: Click a Core to configure description, dates, owner, and milestone status.
* **Solo Core Mode**: Isolate a specific Core to eliminate background clutter. Press `Esc` to return to the full universe.

---

## 9. Orbiters: Actionable Task Satellites

* **Status Colors**:
  * Cyan: Active / In Progress.
  * Green: Completed.
  * Red: Blocked by unfinished dependencies.
  * Slate Grey: On Hold.
  * Purple: Dormant / Cold.
* **Semantic Level of Detail (LoD)**:
  * Zoom < 50%: Tasks condense into glowing embers.
  * Zoom 50%–120%: Standard tactical display.
  * Zoom > 120%: Expanded micro-telemetry cards appear under each task.

---

## 10. Subtask Moons: Micro-Checklists in Orbit

* Add subtasks in the task inspector under **Subtask Moons**.
* Moons visually revolve around their parent satellite.
* Click directly on any orbiting moon to toggle it completed!

---

## 11. Dependencies & Prerequisites

* Select a task and choose prerequisite dependencies in the Inspector.
* Dependent tasks show a red lock and are connected by dashed gravitational beams.
* Completing prerequisite tasks automatically unlocks downstream work.

---

## 12. Blocker Wells: Resolving Critical Path Bottlenecks

* When a task delays 2+ downstream tasks, it forms a **Blocker Well** with a red gravitational vortex.
* Click **⚡ Quick-Resolve Blocker** to clear the bottleneck in one action.

---

## 13. Cosmic Decay & The Event Horizon

* Tasks idle in the backlog for 30+ days enter **Cosmic Decay** (frost purple icon, snowflake age badge).
* Choose **⚡ Re-energize** to restore active orbit or **📦 Archive to Vault** to clean the canvas.
* Bulk actions available in **Workflow Settings -> Event Horizon**.

---

## 14. Orbital Effort Index (OEI) Estimation

Sliders calculate Fibonacci story points (1, 2, 3, 5, 8, 13):
* **Time**: Expected duration.
* **Complexity**: Technical novelty and risk.
* **Coordination**: Stakeholders and approvals.

---

## 15. Sprint Ceremonies & Burndown Analytics

* Launch sprints via the **Sprint Flag icon**.
* Real-time burndown chart tracks points against target trajectory.
* Completed sprints archive velocity metrics into permanent history.

---

## 16. Task Blueprints & Templates

* Rapidly instantiate pre-configured tasks (Bug Fix, Feature Launch, Research Spike).
* Create custom blueprints in **Workflow Settings -> Blueprints**.

---

## 17. Views: Celestial Canvas, Tiled Grid, and Flat List

* **Canvas**: Interactive gravitational solar system.
* **Tiled View**: Responsive lane-based card layout.
* **Flat List**: High-density tabular spreadsheet view (press `L`).

---

## 18. Command Palette & Universal Keyboard Shortcuts

* **`Ctrl+K` / `Cmd+K`**: Command Palette (search, navigate, execute actions).
* **`Ctrl+S`**: Save workspace to `.apogee` file.
* **`Ctrl+O`**: Open `.apogee` file.
* **`Space`**: Pause / Resume animations.
* **`L`**: Toggle Flat List view.
* **`?`**: View all keyboard shortcuts.

---

## 19. Archive Vault: Milestone Preservation

* Browse completed Cores and archived orbiters in the **Vault**.
* 1-click restore brings any archived task back to the active canvas.

---

## 20. Workspaces, Dual-Storage & Executive Briefings

* Create and switch between isolated workspaces (Work, Personal, Side Projects).
* Generate 1-click printable Executive Briefing PDF reports.

---

## 21. Theme Studio: Visual Customization

Switch themes in **Sidebar -> Workspace Settings -> Theme Studio**:
* **Midnight Orbit**: Obsidian black with cyan accents.
* **Cyberpunk Neon**: High-contrast violet and electric amber.
* **Deep Space Void**: Pure AMOLED black.
* **Solar Flare**: Amber and gold stellar glow.
* **Emerald Matrix**: Tactical cyber green.

---

## 22. Real-World Walkthrough: Launching a Tech Product

1. Create Core: *"Version 1.0 Launch"*.
2. Add tasks across Focus, Up Next, and Backlog rings.
3. Link database setup as prerequisite for API deployment.
4. Save workspace as `V1_Launch.apogee` via `Ctrl+S`.
5. Share file with team members for instant collaborative alignment.

---

## 23. Troubleshooting & Frequently Asked Questions

#### How do I share my project with others?
Save your workspace as a `.apogee` file (`Ctrl+S`) and send it to your team. Anyone can open it using the Apogee desktop app or by dragging the file into `apogee.html` in any browser.

#### How do I get native installers for Windows and Mac?
Push the repository to GitHub with a version tag (`git tag v1.0.0`). The automated GitHub Actions workflow will build `.msi`/`.exe` installers for Windows and `.dmg` installers for macOS.

#### Does Apogee send telemetry or user data?
No. Apogee is strictly local-first and air-gapped. No tracking or telemetry exists.
