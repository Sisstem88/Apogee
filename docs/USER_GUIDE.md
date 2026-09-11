# Apogee: Complete User Guide & Manual

Welcome to **Apogee** — the celestial project orchestration platform modeled on gravitational physics.

Whether you run Apogee as a **native desktop application** (on Linux, Windows, or macOS) or as a **standalone, zero-install web application**, this guide provides a complete walkthrough of every feature, tool, and shortcut.

---

## Table of Contents

1. [The Big Idea: What is Apogee?](#1-the-big-idea-what-is-apogee)
2. [Two Ways to Run: Native Desktop vs. Zero-Install Web](#2-two-ways-to-run-native-desktop-vs-zero-install-web)
3. [How to Share Apogee (Windows, macOS, and Linux Versions)](#3-how-to-share-apogee-windows-macos-and-linux-versions)
4. [Native `.apogee` Files: Saving, Opening & Syncing Projects](#4-native-apogee-files-saving-opening--syncing-projects)
5. [Air-Gapped Offline Mode & Local AI Co-Pilot](#5-air-gapped-offline-mode--local-ai-co-pilot)
6. [Frameless Desktop Window & Controls](#6-frameless-desktop-window--controls)
7. [Quick Start: Your First 5 Minutes](#7-quick-start-your-first-5-minutes)
8. [The Three Rings (Orbits)](#8-the-three-rings-orbits)
9. [Cores: Your Big Goals](#9-cores-your-big-goals)
10. [Orbiters: The Work to Do](#10-orbiters-the-work-to-do)
11. [Moons: Small Steps Inside a Task](#11-moons-small-steps-inside-a-task)
12. [Dependencies: What Must Happen First](#12-dependencies-what-must-happen-first)
13. [Blocker Wells: Fixing Bottlenecks](#13-blocker-wells-fixing-bottlenecks)
14. [Cosmic Decay & The Event Horizon](#14-cosmic-decay--the-event-horizon)
15. [Effort Estimator (OEI): Scoring Task Difficulty](#15-effort-estimator-oei-scoring-task-difficulty)
16. [Sprint Cycles: Working in Time Blocks](#16-sprint-cycles-working-in-time-blocks)
17. [Blueprints: Instant Templates](#17-blueprints-instant-templates)
18. [Views: Celestial Canvas, Tiled View, and Flat List](#18-views-celestial-canvas-tiled-view-and-flat-list)
19. [Command Palette & Keyboard Shortcuts](#19-command-palette--keyboard-shortcuts)
20. [Archive Vault: Storing Finished Work](#20-archive-vault-storing-finished-work)
21. [Multiple Workspaces, Backups & Executive Briefings](#21-multiple-workspaces-backups--executive-briefings)
22. [Theme Studio: Dark Cyber & Midnight Themes](#22-theme-studio-dark-cyber--midnight-themes)
23. [A Real-World Example: Opening a Coffee Shop](#23-a-real-world-example-opening-a-coffee-shop)
24. [Frequently Asked Questions](#24-frequently-asked-questions)

---

## 1. The Big Idea: What is Apogee?

Most project apps rely on flat to-do lists or rigid columns. When projects grow, tasks get buried at the bottom of a list, dependencies cause hidden gridlock, and teams lose sight of their core objective.

Apogee visualizes your work as an interactive **solar system**:

* **The Sun (Core)**: Your central mission, objective, or epic (e.g. *"Launch Mobile App"* or *"Renovate Kitchen"*).
* **The Planets (Orbiters)**: Specific tasks required to reach that goal, revolving in orbit around the core.
* **The Moons (Subtasks)**: Micro-steps and verification checklist items that orbit around an individual task.
* **Distance from the Sun (Orbits)**: How close a task is to the center indicates its urgency. Tasks close to the center are active today; tasks on the outer perimeter are for later.

Everything in Apogee is **100% private, local, and zero-subscription**. Your data stays on your computer.

---

## 2. Two Ways to Run: Native Desktop vs. Zero-Install Web

Apogee is built with a dual-mode architecture, giving you maximum flexibility:

### Mode A: The Native Desktop App (Tauri v2)
* **What it is**: A high-performance, native desktop application built with Rust and Tauri v2.
* **Key advantages**:
  * **Frameless & Immersive**: No bulky operating system title bars.
  * **Direct Filesystem Access**: Native `.apogee` file save/load dialogs integrated with your OS file picker.
  * **System Shortcuts**: Global keyboard shortcuts (`Ctrl+S` quick-save, `Ctrl+O` file open).
  * **Hardware Accelerated**: Native Wayland / Windows / macOS rendering with minimal RAM usage (< 60MB).
* **Location on Linux**: `src-tauri/target/release/apogee` (or launched from your system application menu as `Apogee`).

### Mode B: The Standalone Web Application (`apogee.html` or `dist/`)
* **What it is**: A fully bundled, self-contained single-file HTML application.
* **Key advantages**:
  * **Zero Installation**: Double-click `apogee.html` or `dist/index.html` in any web browser (Chrome, Edge, Firefox, Safari, Brave).
  * **Universal**: Works immediately on any computer, tablet, or phone without installing Rust, Node.js, or development tools.
  * **Browser File System**: Uses the modern Web File System Access API or automatic JSON file downloads to save `.apogee` files.

---

## 3. How to Share Apogee (Windows, macOS, and Linux Versions)

If you want to share Apogee with colleagues, clients, or across your own devices, you have two simple methods:

### Method 1: The Instant Universal Share (No Compiling Required)
The fastest way to share Apogee with anyone on **Windows, macOS, or Linux**:
1. Copy the file `apogee.html` (or zip the `dist/` folder).
2. Send it via email, USB drive, Google Drive, Slack, or host it on any static web server (GitHub Pages, Netlify, Cloudflare).
3. The recipient double-clicks `apogee.html` to open it in their favorite browser.
4. It works offline immediately with all features, including `.apogee` file saving and local AI!

### Method 2: The Native Desktop Installers (.exe, .msi, .dmg, .AppImage, .deb)
Because desktop apps require operating-system-specific compilation (Windows uses Microsoft Edge WebView2 & WiX; macOS requires Apple Xcode & code-signing; Linux uses WebKitGTK), native installers are built for each platform:

#### Current Machine (Linux)
* The compiled native release binary is located at:
  ```bash
  /home/james/Projects/Apogee/src-tauri/target/release/apogee
  ```
* You can run this binary directly on any modern Linux system, or install it to `~/.local/bin/apogee`.

#### Automated Multi-Platform Release (GitHub Actions)
The repository includes a ready-to-use GitHub Actions workflow located at:
```bash
.github/workflows/release.yml
```

To automatically generate official installers for all three platforms:
1. Push the Apogee repository to GitHub.
2. Push a release tag (for example: `git tag v1.0.0 && git push origin v1.0.0`) or click **Run workflow** in the GitHub Actions tab.
3. GitHub automatically spins up Windows, macOS, and Linux runners to compile:
   * **Windows**: `Apogee_1.0.0_x64-setup.exe` (NSIS Installer) and `Apogee_1.0.0_x64_en-US.msi`
   * **macOS**: `Apogee_1.0.0_universal.dmg` (Universal binary for both Apple Silicon M1/M2/M3/M4 & Intel Macs)
   * **Linux**: `Apogee_1.0.0_amd64.AppImage` and `Apogee_1.0.0_amd64.deb`
4. The installers are automatically attached to a GitHub Release, giving you direct download links to share.

---

## 4. Native `.apogee` Files: Saving, Opening & Syncing Projects

Apogee workspaces can be saved directly to your computer as dedicated `.apogee` project files.

### What is a `.apogee` File?
A `.apogee` file is a structured, human-readable JSON project file containing:
* Project identifier signature (`"apogeeSignature": "APOGEE_WORKSPACE"`)
* All Core goals and their coordinates
* All Orbiters, statuses, categories, and story points
* Orbiting moons (subtasks and checklists)
* Dependencies and prerequisite relationships
* Sprint ceremonies, burndown history, and custom blueprints

### How to Save a Project:
* **Desktop Shortcut**: Press **`Ctrl+S`** (or **`Cmd+S`** on Mac).
* **Workspace Bar**: Click the **Floppy Disk icon** in the floating top-right workspace bar.
* **First Save**: A native file dialog prompts you to choose where to save (e.g. `MyProject.apogee`).
* **Subsequent Saves**: If linked, clicking the save icon instantly updates the existing file on disk with zero prompts!

### How to Open an Existing Project:
* **Desktop Shortcut**: Press **`Ctrl+O`** (or **`Cmd+O`** on Mac).
* **Workspace Bar**: Click the **Folder Open icon** in the floating top-right bar.
* **Drag and Drop**: Drag any `.apogee` or `.json` file from your system file explorer and drop it anywhere on the Apogee window. The workspace loads instantly!

### Live Disk Autosync:
* When a file is linked, the top-right status displays a glowing green badge: `Linked: [Filename]`.
* Any edits you make (adding tasks, completing moons, adjusting weights) automatically sync straight to disk.

---

## 5. Air-Gapped Offline Mode & Local AI Co-Pilot

Apogee is built for secure, air-gapped, high-confidentiality workflows where no data can leave your workstation.

### Toggling Offline Mode:
In the floating top-right workspace bar, click the **Online / Offline** pill:
* **Online Mode (Green)**: Standard operation with optional cloud Gemini AI capabilities (if you provide your own API key in AI Settings).
* **Offline Mode (Emerald Badge)**: Cuts all network communication immediately. All external cloud API requests are intercepted and silenced.

### Built-in Local AI Engines (Zero Cloud, Zero Cost):
Even with your internet connection severed or in air-gapped environments, Apogee provides three powerful local algorithmic engines:

1. **Local Kickoff Task Generator**:
   * Open any Core in the Inspector and click **Generate Kickoff Plan**.
   * The local engine analyzes your goal title and automatically generates 3 structured, sequenced orbiters (Foundations in Inner Ring, Execution in Middle Ring, Verification in Outer Ring).
2. **Local OEI Effort Estimator**:
   * Analyzes task complexity, title length, keywords, and dependencies to recommend optimal Story Point weights (1, 2, 3, 5, 8, or 13).
3. **Local Moon Checklist Generator**:
   * Automatically suggests 3 actionable subtask moons (e.g. *"Specifications & Requirements"*, *"Implementation"*, *"Verification & Testing"*) to ensure thorough task completion.

---

## 6. Frameless Desktop Window & Controls

In native desktop mode, Apogee runs as a modern, edge-to-edge frameless application:

```
+---------------------------------------------------------------------------------+
| [Drag Strip]                      [Online] [Workspaces] [Save] [Open] [-] [□] [✕] |
|---------------------------------------------------------------------------------|
| [Sidebar]       | [Celestial Canvas / Orbital System]                           |
|                 |                                                               |
|  APOGEE         |                 (Task)                                        |
|  [Drag Emblem]  |                     \                                         |
|                 |                   [ CORE ]                                    |
```

### Moving & Dragging the Window:
* **Top Edge Drag Strip**: Grab anywhere along the top 12 pixels of the window to move it when in floating mode.
* **Workspace Bar Grip**: Click and drag the dotted vertical grip icon (`⋮⋮`) in the workspace bar.
* **Sidebar Emblem**: Click and drag the Apogee logo card at the top of the sidebar.
* **Window Manager Shortcuts**: On Linux tiling window managers (like Hyprland or i3), standard keybindings (`SUPER + Left Click drag`) work naturally.

### Integrated Window Controls:
The floating top-right workspace bar includes streamlined window management buttons:
* **Minimize (`–`)**: Minimizes Apogee to your desktop dock or taskbar.
* **Maximize / Restore (`□`)**: Toggles between maximized full-screen view and floating window view.
* **Close (`✕`)**: Gracefully saves workspace state and exits the application.

---

## 7. Quick Start: Your First 5 Minutes

Here is how to get started in 3 easy steps:

### Step 1: Launch Apogee
* Open the **Apogee** desktop app from your application launcher, or double-click `apogee.html` in your web browser.

### Step 2: Create a Big Goal (Core)
1. On the left sidebar under **Add Core**, type a title (e.g. *"Launch Marketing Campaign"*).
2. Click **Create Core**. A glowing golden anchor appears on your canvas.

### Step 3: Add an Orbiter (Task)
1. Under **Add Orbiter**, type a task name (e.g. *"Write Landing Page Copy"*).
2. Choose a ring (**Focus**, **Up Next**, or **Backlog**).
3. Click **Launch Orbiter**. A glowing satellite begins revolving around your goal!

### Navigation Essentials:
* **Pan**: Click and drag on empty canvas space to move around.
* **Zoom**: Use your mouse scroll wheel or two-finger touchpad swipe to zoom in and out.
* **Quick Add**: Double-click on any empty space to instantly drop a new task right at your mouse cursor.

---

## 8. The Three Rings (Orbits)

Every Core features three concentric gravitational orbits representing priority:

```
        ( Outer Ring: Backlog & Future Ideas )
               ( Middle Ring: Up Next )
                     ( Inner: Focus )
                          [ GOAL ]
```

### 1. Inner Ring: The Focus Orbit (Active Work)
* **Purpose**: What you are actively doing today or this sprint.
* **Best Practice**: Keep this ring lean (3 to 7 tasks maximum) to prevent cognitive overload.

### 2. Middle Ring: The Up Next Orbit (Ready to Launch)
* **Purpose**: Tasks that are planned, estimated, and ready to be worked on the moment an inner task completes.

### 3. Outer Ring: The Backlog Orbit (Future Ideas)
* **Purpose**: Icebox items, long-term enhancements, and low-priority concepts that do not require immediate attention.

---

## 9. Cores: Your Big Goals

A **Core** serves as the gravitational center for a project or epic.

### Inspecting a Core:
Click any Core to slide open the right-side **Inspector Panel**:
* Update title, description, category, and target dates.
* Set status (*Not Started*, *In Progress*, *On Hold*, *Completed*).
* **Solo Core (Deep Focus Mode)**: Click **Solo Core** to isolate a single project. Unrelated goals and outside satellites fade away (`solo-hidden`), allowing 100% focused concentration. Press **`Escape`** or click **Exit Solo** to restore the full solar system.

---

## 10. Orbiters: The Work to Do

An **Orbiter** is a task revolving around its parent Core.

### Color and Icon Indicators:
* **Sky Blue Circle**: Active, actionable task.
* **Emerald Green with Checkmark**: Successfully completed!
* **Crimson Red with Padlock**: Blocked by an unfinished dependency.
* **Slate Grey**: On hold or paused.
* **Frost Purple with Snowflake**: Dormant task affected by Cosmic Decay.

### Semantic Level of Detail (LoD):
Apogee dynamically adjusts graphics based on your zoom level:
* **Zoom < 50% (Macro Overview)**: Satellites collapse into glowing embers to preserve frame rate across massive projects.
* **Zoom 50% – 120% (Tactical Orbit)**: Displays task titles, icons, and revolving subtask moons.
* **Zoom > 120% (Micro Telemetry Cards)**: Glassmorphic telemetry cards appear beneath each task, showing completion meters, story points, and status tags directly on the canvas without clicking.

---

## 11. Moons: Small Steps Inside a Task

When a task requires multiple verification steps, attach **Moons**:

```
         (Moon: Write copy)
                 \
    (Moon: Proofread) -- [ Task: Landing Page ] -- (Moon: Publish)
```

1. Click an Orbiter to open the Inspector drawer.
2. Scroll to **Subtask Moons** and click **+ Add Moon**.
3. Tiny satellite moons appear revolving around the task.
4. **1-Click Completion**: Click directly on any orbiting moon on your screen to toggle it completed!

---

## 12. Dependencies: What Must Happen First

Link sequential tasks to prevent premature execution:
1. Select Task B (e.g. *"Deploy to Production"*).
2. In the Inspector, locate **Prerequisites (Depends On)**.
3. Check Task A (e.g. *"Run Integration Tests"*).
4. Task B displays a red padlock with a dashed orbital beam connecting it to Task A.
5. As soon as Task A is completed, Task B unlocks automatically with an audio-visual confirmation!

---

## 13. Blocker Wells: Fixing Bottlenecks

When a delayed task blocks **two or more downstream tasks**, it creates an unavoidable gravitational traffic jam:
* The task expands in size and radiates an intense red aura.
* A swirling crimson whirlpool appears beneath it on the canvas.
* **Quick-Resolve**: Click the blocked item and select **⚡ Quick-Resolve Blocker** to mark the bottleneck complete and release all waiting downstream tasks.

---

## 14. Cosmic Decay & The Event Horizon

Prevent stagnant tasks from cluttering your backlog:
* Tasks lingering in the outer Backlog ring without updates for 30 days begin to cool down.
* They turn frosty twilight purple (`#1e1b4b`) with a snowflake age badge (e.g. `❄️ 45d`).
* **Re-energize**: Click **⚡ Re-energize Orbit** to bring the task back to life.
* **Archive to Vault**: Click **📦 Archive to Vault** to sweep it into cold storage.
* **Bulk Sweep**: Go to **Workflow Settings -> Event Horizon** to sweep all cold tasks into the vault in one click.

---

## 15. Effort Estimator (OEI): Scoring Task Difficulty

Apogee uses the **Orbital Effort Index (OEI)** with three intuitive 1-to-5 sliders:
1. **Time**: How many hours or days will this take?
2. **Complexity**: How novel, uncertain, or technically difficult is the work?
3. **Coordination**: How many people, teams, or sign-offs are involved?

The system calculates a Fibonacci story point score (**1, 2, 3, 5, 8, or 13**) and assigns optimal orbital velocity.

---

## 16. Sprint Cycles: Working in Time Blocks

Plan and measure sprints:
1. Click the **Sprint Flag icon** in the floating workspace bar to open **Sprint Ceremony**.
2. Set your target points, start date, and end date.
3. Watch the real-time **Burndown Chart** drop as tasks are checked off.
4. Complete the sprint to archive metrics into your permanent velocity history log.

---

## 17. Blueprints: Instant Templates

Save time on repetitive workflows:
* **Pre-built Templates**: Bug Fix (2 pts + 3 subtasks), Feature Release (5 pts), Research Spike (3 pts).
* **Custom Blueprints**: Create and save your own templates in **Workflow Settings -> Blueprints**.

---

## 18. Views: Celestial Canvas, Tiled View, and Flat List

Switch between three distinct visual modes depending on your workflow:
1. **Celestial Canvas (Default)**: Interactive force-directed solar system showing orbital relationships, gravitational pulls, and revolving moons.
2. **Tiled View**: Clean, responsive card grid organized by Core and priority lane.
3. **Flat List View (Spreadsheet)**: Dense tabular list with sortable columns for rapid auditing and bulk editing (press `L`).

---

## 19. Command Palette & Keyboard Shortcuts

Control Apogee entirely from the keyboard:
* **`Ctrl+K`** (or **`Cmd+K`**): Universal Command Palette (search tasks, jump to cores, switch views, run actions).
* **`Ctrl+S`**: Quick-Save workspace to `.apogee` file.
* **`Ctrl+O`**: Open `.apogee` project file.
* **`Space`**: Pause / Resume orbital revolution.
* **`L`**: Toggle Flat List view.
* **`?`**: View keyboard shortcuts cheat sheet.
* **`Esc`**: Close open drawer, modal, or exit Solo Focus Mode.

---

## 20. Archive Vault: Storing Finished Work

Never lose past accomplishments:
* Open the **Vault** from the left sidebar.
* **Completed Cores**: Review finished milestones and celebrate project completion.
* **Archived Orbiters**: Browse items swept by the Event Horizon.
* **1-Click Restore**: Click **Restore** on any archived item to return it to active orbit.

---

## 21. Multiple Workspaces, Backups & Executive Briefings

* **Multiple Universes**: Create separate workspaces (e.g. *"Work"*, *"Personal"*, *"Consulting"*) from the workspace bar.
* **Dual Storage**: Instant in-memory cache plus robust IndexedDB storage.
* **Executive Mission Briefing**: Click the document icon to generate a 1-click printable PDF summary with progress metrics, velocity charts, and active focus items.

---

## 22. Theme Studio: Dark Cyber & Midnight Themes

Customize Apogee's visual styling in **Sidebar -> Workspace Settings -> Theme Studio**:
* **Midnight Orbit (Default)**: Deep obsidian space with glowing cyan accents.
* **Cyberpunk Neon**: High-contrast violet and electric amber.
* **Deep Space Void**: Pure minimalist AMOLED black.
* **Solar Flare**: Warm crimson and gold stellar highlights.
* **Emerald Matrix**: High-tech tactical green terminal aesthetic.

---

## 23. A Real-World Example: Opening a Coffee Shop

1. **Create Core**: *"Open Downtown Coffee Shop"*.
2. **Add Backlog Tasks**: *"Sign commercial lease"*, *"Install kitchen plumbing"*, *"Buy espresso machine"*, *"Hire baristas"*.
3. **Set Dependencies**: Link *"Buy espresso machine"* to depend on *"Install kitchen plumbing"*.
4. **Move to Focus**: Drag lease and plumbing into the **Inner Focus Orbit**.
5. **Add Moons**: Under plumbing, add *"City Permit"* and *"Inspect Pipes"*.
6. **Save**: Press `Ctrl+S` to save as `CoffeeShop.apogee`.

---

## 24. Frequently Asked Questions

#### How do I send my project to a team member?
Save your project by pressing `Ctrl+S` to create a `MyProject.apogee` file. Send this file to your colleague. They can open it in their desktop app (`Ctrl+O`) or drag-and-drop it into `apogee.html` in any browser!

#### Does Apogee require an internet connection?
No. Apogee works 100% offline. You can toggle the top-right pill to **Offline Mode** for complete air-gapped security.

#### Where are my files stored?
Files are stored locally on your own computer. When using the desktop app, you choose the folder where your `.apogee` files are saved.

#### How do I get Apogee on my Mac or Windows computer?
Use the GitHub Actions release workflow (`.github/workflows/release.yml`) to automatically build `.msi`/`.exe` installers for Windows and `.dmg` installers for macOS, or simply run the standalone `apogee.html` in your browser.
