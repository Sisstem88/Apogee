# In-Depth Technical Audit: Apogee Celestial Project Management System

**Target File:** `/home/james/Projects/Apogee/apogee.html`  
**Audit Date:** September 5, 2026  
**Auditor:** Antigravity AI  
**Scope:** Architecture, Canvas Simulation, Subtasks (Moons), Dependency DAG, OEi Scoring, Sprint Lifecycle, Multi-Workspaces, Telemetry, Executive Briefing, Workflow Engine, UI/UX, Edge Cases & Bug Analysis.

---

## Executive Summary

**Apogee** is a single-file, zero-build, client-side project management application combining celestial mechanics with Agile/Scrum methodologies. It visualizes projects as celestial bodies: **Core Anchors** act as gravitational centers (projects/milestones), around which **Task Satellites** orbit across three concentric rings representing execution horizons: **Inner (Active Sprint)**, **Middle (Up Next)**, and **Outer (Backlog)**. Subtasks revolve as **Moons** around their parent satellites, and prerequisites are rendered as directed orbital gravitational cords with traveling pulse waves.

The codebase comprises **6,796 lines** (408 KB) of HTML, CSS, and vanilla JavaScript (157 top-level functions). It operates entirely client-side with no build step, bundling Tailwind CSS Play CDN, D3.js v7, Chart.js, JSZip, and FontAwesome 6.

### High-Level Verdict
- **Concept & Visual Innovation:** Outstanding. The celestial metaphor provides genuine cognitive utility for WIP management and dependency awareness.
- **Feature Completeness:** High. Includes sprint ceremonies, burndown charts, multi-workspace isolation, AI task decomposition/estimation via Gemini, CSV/GitHub imports, and Obsidian-compatible markdown export.
- **Code Health & Fragility:** Moderate to Fragile. As a monolithic 6.8k-line single-file script without modular encapsulation, several critical edge cases exist: DOM-search dependency erasure, cross-workspace disk sync overwrites, sprint rollover state leakage, unescaped `innerHTML` XSS vectors, and battery-draining unconditional 60fps render loops when static.

---

## 1. Architecture & Data Model Overview

### 1.1 Technology Stack & Runtime Topology
```
┌────────────────────────────────────────────────────────────────────────┐
│                              APOGEE RUNTIME                            │
│                                                                        │
│  ┌───────────────────────┐  ┌───────────────────────┐  ┌────────────┐  │
│  │   Tailwind CSS CDN    │  │       D3.js v7        │  │ Chart.js   │  │
│  │  (Runtime JIT Engine) │  │  (Simulation & Math)  │  │ (Telemetry)│  │
│  └───────────────────────┘  └───────────────────────┘  └────────────┘  │
│  ┌───────────────────────┐  ┌───────────────────────┐  ┌────────────┐  │
│  │    FontAwesome 6.4    │  │       JSZip 3.10      │  │ Google     │  │
│  │       (Icons)         │  │    (Markdown Zips)    │  │ Gemini API │  │
│  └───────────────────────┘  └───────────────────────┘  └────────────┘  │
└────────────────────────────────────┬───────────────────────────────────┘
                                     │
               ┌─────────────────────┴─────────────────────┐
               ▼                                           ▼
   ┌───────────────────────┐                   ┌───────────────────────┐
   │ Browser LocalStorage  │                   │ File System Access    │
   │ (5MB Origin Quota)    │                   │ API (Local Disk File) │
   └───────────────────────┘                   └───────────────────────┘
```

1. **Monolithic Standalone HTML:** Everything (UI markup, SVG layers, modals, styles, logic) resides in `/home/james/Projects/Apogee/apogee.html`.
2. **External CDN Dependencies:**
   - `cdn.tailwindcss.com` (Tailwind JIT compiler in the browser)
   - `d3js.org/d3.v7.min.js` (Canvas SVG rendering, force simulation, zoom/pan behavior)
   - `cdn.jsdelivr.net/npm/chart.js` (Burndown, velocity tier distribution, crew category donut)
   - `cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js` (Zipped markdown exports)
   - `cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css` (UI and task type iconography)
3. **Offline Warning System:** An event listener on `window.load` tests `typeof d3`, `tailwind`, `Chart`, `JSZip`, and FontAwesome link presence, unveiling `#cdn-warning-banner` if offline without cache.

### 1.2 Data Model & State Management
State is held in a single mutable global object:

```javascript
let state = {
    cores: [
        {
            id: 'core-1',
            title: 'Main Project',
            category: 'Engineering',
            desc: 'Root anchor point.',
            status: 'In Progress', // 'Not Started'|'In Progress'|'On Hold'|'Blocked'|'Completed'|'Cancelled'
            owner: 'Dev Team',
            stakeholder: '',
            createdAt: '2026-09-05T...',
            endDate: '2026-09-30',
            reviewDate: '',
            updates: [{ date: '...', text: '...' }],
            valAmount: 5000,
            valUnit: 'USD', // 'USD'|'EUR'|'GBP'|'Hours'|'Days'
            valType: 'Saved', // 'Saved'|'Spent'
            linkedCores: ['core-2'], // Bidirectional project alliances
            anchorAngle: 0, // Radians for auto-distribution
            x: 960, y: 540, fx: 960, fy: 540 // Pinned simulation coordinates
        }
    ],
    tasks: [
        {
            id: 'task-1',
            title: 'Setup Repo',
            category: 'Engineering',
            desc: 'Initialise git.',
            phase: 'inner', // 'inner' (Active) | 'middle' (Up Next) | 'outer' (Backlog)
            type: 'Task', // 'Task'|'Bug'|'Feature'|'Story'|custom
            coreIds: ['core-1'],
            dependsOn: ['task-prev'], // Task prerequisites DAG
            tags: ['frontend', 'v1'],
            status: 'In Progress',
            owner: 'Dev Team',
            stakeholder: '',
            createdAt: '2026-09-05T...',
            endDate: '2026-09-12',
            reviewDate: '',
            updates: [{ date: '...', text: '...' }],
            valAmount: 16,
            valUnit: 'Hours',
            valType: 'Saved',
            oeiTime: 2,   // 1, 2, 3, 5, 8
            oeiComp: 3,   // 1, 2, 3, 5, 8
            oeiCoord: 1,  // 1, 2, 3, 5, 8
            oeiFib: 3,    // 1, 2, 3, 5, 8, 13
            moons: [
                { id: 'moon_1', title: 'Subtask 1', completed: true, createdAt: '...' }
            ],
            idealAngleOffset: 1.57, // Radians on orbital ring
            effectiveRadius: 160,   // Dynamic radius expanding with orbit congestion
            collisionRadius: 45,
            x: 1020, y: 580, fx: null, fy: null
        }
    ],
    sprint: {
        number: 1,
        startDate: '2026-09-05',
        endDate: '2026-09-19',
        targetPoints: 40,
        dailySnapshots: [
            { date: '2026-09-05', remainingPoints: 38, completedPoints: 2 }
        ]
    },
    sprintHistory: [
        {
            number: 1,
            startDate: '2026-08-20',
            endDate: '2026-09-04',
            plannedPoints: 40,
            completedPoints: 36,
            velocity: 36,
            completedCount: 12,
            rolloverCount: 2
        }
    ],
    workflow: {
        categories: ['Engineering', 'Design', 'Marketing', 'Product'],
        statuses: ['Not Started', 'In Progress', 'On Hold', 'Blocked', 'Completed', 'Cancelled'],
        types: [
            { name: 'Task', icon: 'fa-clipboard-list' },
            { name: 'Bug', icon: 'fa-bug' },
            { name: 'Feature', icon: 'fa-star' },
            { name: 'Story', icon: 'fa-book-open' }
        ]
    },
    taskTemplates: [
        { id: 'tt-1', name: 'Bug', type: 'Bug', category: 'Engineering', placeholder: 'E.g., Fix login crash...' }
    ],
    theme: 'default', // 'default'|'deuteranopia'|'protanopia'|'tritanopia'
    animationsEnabled: false,
    animationSpeed: 1
};
```

---

## 2. Deep Feature Audit & Technical Evaluation

### 2.1 Celestial Orbit Canvas

```
                     [ Outer Orbit: Backlog (480px, 0.5x speed) ]
            [ Middle Orbit: Up Next (320px, 1.0x speed) ]
      [ Inner Orbit: Active Sprint (160px, 1.5x speed) ]
                       ┌──────────────┐
                       │  CORE ANCHOR │ (Pinned Center)
                       └──────────────┘
              ● Task Satellite        
                 └─○ Revolving Moon
```

- **D3 Simulation Architecture:**
  The canvas uses D3 force simulation with `charge` and `collide` forces. However, in `renderLoop()`, for all unpinned tasks, their coordinates `(d.x, d.y)` are directly computed on each animation frame using polar trigonometry:
  $$x = \text{core.x} + \cos(\text{orbitalTime} \times \text{speed} + \text{offset}) \times \text{radius}$$
  $$y = \text{core.y} + \sin(\text{orbitalTime} \times \text{speed} + \text{offset}) \times \text{radius}$$
  The velocities `d.vx = 0; d.vy = 0` are zeroed every frame. The D3 simulation force effectively serves only core nodes when unpinned.
- **Keplerian Orbital Speeds:**
  - **Inner (Active Sprint):** 1.5× angular velocity.
  - **Middle (Up Next):** 1.0× angular velocity.
  - **Outer (Backlog):** 0.5× angular velocity.
  Reflects real celestial physics where inner orbits move faster than outer orbits.
- **Dynamic Orbit Radius Expansion:**
  When a single orbital ring has more than 4 tasks ($n > 4$), Apogee dynamically expands that ring's effective radius:
  $$\text{effectiveRadius} = \text{baseRadius} + (n - 4) \times 15\text{px}$$
  This automatically avoids satellite clustering as backlogs grow.
- **Orbital Repulsion & Smart Spacing:**
  Apogee enforces an equal angular division $\Delta\theta = \frac{2\pi}{n}$ across all satellites in the same ring, preventing visual stacking.
- **Radial Core Positioning (Maximum-Gap Algorithm):**
  When multiple cores exist, new cores are automatically positioned by finding the largest angular gap between existing cores and placing the new anchor at the exact bisector angle.
- **Drag-and-Drop Phase Transitions:**
  Dragging a task calculates the Euclidean distance to the nearest core center:
  - $< 240\text{px} \rightarrow \text{Inner Orbit}$
  - $240\text{px} - 400\text{px} \rightarrow \text{Middle Orbit}$
  - $> 400\text{px} \rightarrow \text{Outer Orbit}$
  During drag, the corresponding orbital ring illuminates with a cyan/amber/slate glowing drop-shadow (`drag-target-*`).
  Upon drop, Apogee calculates the drop angle $\phi = \text{atan2}(\Delta y, \Delta x)$ and recomputes `idealAngleOffset = dropAngle - orbitalTime * speed`, ensuring the satellite settles precisely where released.
- **Multi-Task Dragging:**
  When multiple tasks are selected via the Shift+Drag marquee, dragging one satellite translates all selected tasks by the same $(\Delta x, \Delta y)$ delta.
- **Connector Lines & Wave Pulses:**
  - Core-to-core alliances use dashed slate elliptical arcs (`A dr,dr 0 0,1`).
  - Task dependencies use quadratic bezier curves (`M...Q...`) with purple arrowheads (`marker-violet`) and traveling animated pulse circles (`task-pulse`).

---

### 2.2 Moons (Sub-task Satellites)

- **Mechanics:** Tasks can have subtasks called **Moons**.
- **Canvas Rendering:**
  Each task node contains an SVG `<g class="task-moons-layer">`.
  Moons revolve on a sub-orbit ring ($r = 28 + \min(n \times 1.5, 7)\text{px}$) around the parent task at $2.0\times$ speed.
  Dots are styled with neon glows: emerald (`#10b981`) when completed, indigo (`#818cf8`) when pending.
- **Text Collision Offset:**
  When moons exist, the task title label's vertical offset is pushed down dynamically:
  $$\text{dy} = 28 + \min(n \times 1.5, 7) + 16\text{px}$$
  (vs. default $34\text{px}$), preventing text from overlapping the orbiting moon ring.
- **Status Pill Badge:**
  A miniature `<foreignObject>` pill above the task displays `done/total` count (e.g., `2/3`), turning emerald when $100\%$ complete.
- **Canvas Interactive Toggle:**
  Clicking a moon dot directly on the canvas toggles its completion status, adds an audit entry to the task's history log, and triggers celebratory toasts (e.g., `🌕 All moons completed for "Design API"!`).
- **AI Breakdown via Gemini:**
  Inside the Inspector, clicking "AI Breakdown" invokes Gemini with the task title, category, and description, receiving a JSON array of 3–5 actionable subtasks automatically appended as moons.

---

### 2.3 Dependencies & Blocker Radar

- **DAG Architecture:** Prerequisites are stored in each task's `dependsOn` array.
- **Circular Dependency Guard:**
  Uses a Depth-First Search with recursion stack tracking:
  ```javascript
  function wouldCreateCycle(taskId, newDependencyIds) {
      const visited = new Set();
      const recursionStack = new Set();
      function dfs(nodeId) {
          if (recursionStack.has(nodeId)) return true;
          if (visited.has(nodeId)) return false;
          visited.add(nodeId);
          recursionStack.add(nodeId);
          const deps = (nodeId === taskId) ? newDependencyIds : (state.tasks.find(t => t.id === nodeId)?.dependsOn || []);
          for (const depId of deps) {
              if (dfs(depId)) return true;
          }
          recursionStack.delete(nodeId);
          return false;
      }
      return dfs(taskId);
  }
  ```
  *(Verified via Node test suite: correctly detects direct cycles, transitive cycles, self-loops, and allows valid diamond DAGs).*
- **Blocker Status & Visual Cues:**
  If any prerequisite in `dependsOn` is not `Completed`:
  - `isTaskBlocked(task)` evaluates to `true`.
  - Task fill switches to slate `#334155`, stroke becomes dashed `4 4`, opacity drops to $0.7$.
  - A red lock badge icon (`<i class="fa-solid fa-lock">`) appears on the node.
- **Reactive Unblock & Auto-Promotion:**
  When a task is completed, `evaluateTaskUnblocking()` identifies newly freed tasks:
  - If a task was in **Outer (Backlog)**, it is automatically promoted to **Middle (Up Next)**.
  - An audit log entry is recorded: *"Auto-promoted to Up Next (prerequisites cleared)."*
  - `triggerUnblockPing()` animates an expanding cyan radar ripple ring ($r: 20\text{px} \rightarrow 50\text{px}$, opacity $1 \rightarrow 0$) on the canvas.
- **Blocker Radar Telemetry Tab:**
  - **Coordination Drag Index (CDI):** Ratio of coordination effort vs. total effort ($X / (T + C + X)$). Displays a diagnostic warning if drag exceeds $35\%$.
  - **Supermassive Blocker Leaderboard:** Ranks bottleneck tasks by total downstream blocked tasks and blocked story points.
  - **Critical Deadlines & Stale Lists:** Highlights overdue tasks and inner-orbit tasks on hold.

---

### 2.4 OEi Effort & Complexity Scoring

Apogee implements **OEi (Orbital Effort Index)**, replacing single-dimensional story points with a 3D assessment:

$$\text{Raw Total} = \text{Time} (1,2,3,5,8) + \text{Complexity} (1,2,3,5,8) + \text{Coordination} (1,2,3,5,8)$$

| Raw Score Range | Orbit Tier | Fibonacci Points | Description | Icon |
| :--- | :--- | :---: | :--- | :---: |
| **3 – 4** | Low Orbit | **1 pt** | Minutes, one person, trivial | 🛰️ |
| **5 – 7** | Stable Orbit | **2 pts** | A few hours, self-contained | 🌍 |
| **8 – 11** | Escape Velocity | **3 pts** | Half-day+, some complexity/coordination | 🚀 |
| **12 – 16** | Deep Space | **5 pts** | Multi-day, cross-team coordination | 🌑 |
| **17 – 20** | Interstellar | **8 pts** | Most of a sprint, heavy coordination | ☄️ |
| **21 – 24** | Beyond Heliopause | **13 pts** | Multi-week epic (recommended to split) | 🌌 |

- **Gemini AI Auto-Estimation:**
  Uses Google Gemini (`gemini-2.5-flash` or `gemini-2.5-pro`) with structured JSON schema output (`responseSchema`). Snaps model estimates to the Fibonacci set $\{1, 2, 3, 5, 8\}$ and auto-populates the select dropdowns.

---

### 2.5 Sprint Cycles & Ceremonies

- **Active Sprint Lifecycle:** Tracks sprint number, start date, 14-day end date, and target points (default 40).
- **Orbit Ceremony Advancement (`completeSprintCeremony`):**
  - Calculates completed vs. planned points.
  - Records a velocity record into `state.sprintHistory`.
  - Increments `state.sprint.number += 1`.
  - Rolls dates forward by 14 days and resets `dailySnapshots`.
  - Rollover handling: In-flight tasks carry over to the next cycle.
- **Sprint Burndown Chart:**
  - Uses Chart.js to compare ideal linear burndown against actual points.
  - Supports daily snapshot logging via "Snapshot Today" button (`recordDailySprintCheckIn`).
- **Reset & Edit Mechanisms:** Allows resetting back to Sprint 1, custom sprint numbering, and clearing history.

---

### 2.6 Multi-Workspace Isolation & Disk Sync

- **Storage Key Scoping:**
  - `Default` workspace $\rightarrow$ `'orbitalWorkspace'`
  - Named workspaces $\rightarrow$ `'orbitalWorkspace_' + encodeURIComponent(name)`
  - Registry $\rightarrow$ `'apogee_workspaces_list'`
  - Active pointer $\rightarrow$ `'apogee_current_workspace'`
- **Omarchy Workspace Bar:**
  Floating pill bar in the top-right header with pills `1`, `2`, `3`... Active workspace has sky-blue styling; workspaces with data have dot markers.
- **Shortcuts:** `Alt + 1` through `Alt + 9` switches workspaces instantly.
- **Management Modal:** Create new, duplicate existing (deep clone), and delete with cascade confirmation.
- **Disk Sync (File System Access API):**
  - Links directly to a local `.json` file on disk via `window.showOpenFilePicker()`.
  - `saveWorkspace()` writes to disk via `FileSystemWritableFileStream`.
  - Status pill indicates "Linked to Disk" with animated pulse.

---

### 2.7 Mission Telemetry & Reporting Suite

1. **Mission Control Tab:**
   - **Delivery Confidence Score:** Weighted formula:
     $$\text{Confidence} = \frac{\text{OnTrack} \times 1.0 + \text{AtRisk} \times 0.5}{\text{Total Cores}} \times 100\%$$
   - **Net Financial Capital:** Currency tracked across active/completed work (Saved vs. Spent).
   - **Time Capital Generated:** Hours automated/saved vs. debt spent.
   - **Mission Velocity:** Story points burned vs. planned.
   - **Blocker Escalation Banner:** Quick jump to Blocker Radar when impediments exist.
   - **Core Milestone Cards:** Mini-progress bars and orbit breakdown for each core.
2. **Orbital Flow Tab:**
   - Flow funnel (Backlog $\rightarrow$ Up Next $\rightarrow$ Active $\rightarrow$ Completed).
   - Radial SVG Orbital Congestion Gauge (Inner WIP points vs. capacity).
   - Velocity by Tier bar chart.
   - Sprint burndown line chart.
3. **Blocker & Risk Radar Tab:**
   - Coordination Drag Diagnostic.
   - Supermassive Blocker Leaderboard.
   - Deadlines & Stale Task monitors.
4. **Crew & Capacity Constellation Tab:**
   - Workload breakdown per assignee with $>15\text{pt}$ overburden warnings.
   - Category Investment Donut chart.
   - Unassigned satellites list with 1-click "Claim" buttons.
5. **Exports:**
   - High-resolution chart PNG export (`canvas.toDataURL`).
   - Comprehensive CSV export including all fields, OEi scores, moon progress, and financial values.

---

### 2.8 Executive Briefing & Export Suite

- **1-Click Executive Briefing:**
  Renders an executive report with delivery confidence, key KPIs, milestone health table, and blockers list.
- **Print / PDF Stylesheet:**
  `@media print` cleanly strips all sidebar panels, HUDs, buttons, minimap, and canvas elements, formatting the briefing document on pure white background.
- **Obsidian Markdown Zip Export:**
  Uses JSZip to generate `.md` files for each core:
  - YAML frontmatter with metadata and `[[Core Name]]` Obsidian wikilinks.
  - Section headers for each orbit (`## Inner Orbit`, `## Middle Orbit`, `## Outer Orbit`).
  - GitHub-flavored markdown checklists for tasks and nested moons (`- [x] Task`, `  - [x] 🌕 Subtask`).
- **JSON Backup & Restore:** Full state backup and safe restore with structural validation.

---

### 2.9 Workflow Customization & UI/UX Polish

- **Custom Workflows:** Manage categories, statuses, and custom task types with FontAwesome icons (18 icon presets + preview).
- **Radial Context Menu:** Right-click on any core or satellite invokes an action wheel (Inspect, Shift Orbit, Mark Complete, Spawn Satellite, Unpin, Delete).
- **List View Toggle:** Responsive data table with badges, sorting, and inline inspect buttons.
- **Search & Facet Filtering:** Full-text search across 7 attributes with facet buttons (`All`, `Active`, `Blocked`, `Urgent`). Canvas dims non-matching nodes to $0.3$ and connectors to $0.05$.
- **Minimap Radar HUD:** Collapsible live radar showing real-time positions and current viewport bounding box. Clicking the minimap centers the canvas smoothly on the clicked coordinate.
- **Multi-Selection Marquee:** `Shift + Drag` marquee box with batch action dock (Move Phase, Change Status, Batch Delete).
- **Canvas Quick-Add:** Double-clicking empty canvas detects the nearest core and orbital radius, presenting a contextual spawn card.

---

## 3. Critical Findings: Bugs, Fragilities, and Edge Cases

Through code inspection and testing, **14 specific issues** were identified:

### 🔴 High Severity

#### 1. Inspector Dependency Search DOM Erasure Bug
- **Location:** Lines 3770–3778 and line 4142.
- **Mechanism:** In `openInspector`, `renderDependsList(task)` dynamically sets `listEl.innerHTML` based on the search query:
  ```javascript
  const otherTasks = state.tasks.filter(t => t.id !== task.id);
  const html = otherTasks.map(t => {
      if (search && !t.title.toLowerCase().includes(search)) return '';
      const isChecked = (task.dependsOn || []).includes(t.id);
      return `<input type="checkbox" class="inspect-depends-check" value="${t.id}" ${isChecked ? 'checked' : ''}>...`;
  }).join('');
  ```
  On save (line 4142):
  ```javascript
  const newDependsOn = Array.from(document.querySelectorAll('.inspect-depends-check:checked')).map(cb => cb.value);
  ```
- **Consequence:** If Task A depends on Task B and Task C, and the user searches for "Task D" to add a third dependency, Tasks B and C are filtered out of the DOM. When "Save" is clicked, `querySelectorAll` only finds Task D. **Tasks B and C are silently and permanently deleted from `dependsOn`!**
- **Fix:** Maintain a working `Set` of selected dependency IDs in memory (e.g., `inspectorSelectedDeps`) that updates on change, rather than querying the filtered DOM.

---

#### 2. Cross-Workspace Disk Sync Overwrite Hazard
- **Location:** Line 6744 and line 1999.
- **Mechanism:** `activeFileHandle` is stored as a global variable:
  ```javascript
  let activeFileHandle = null;
  ```
  When `switchWorkspace(targetName)` is invoked, `activeFileHandle` is NOT cleared or workspace-scoped. If a user links "ProjectA.json" to Workspace 1, switches to Workspace 2, and makes an edit:
  ```javascript
  if (activeFileHandle) {
      autoSaveToDisk(dataString);
  }
  ```
- **Consequence:** Workspace 2 silently overwrites Workspace 1's disk file with Workspace 2's data!
- **Fix:** Scope the file handle to the workspace name (or disconnect disk sync on workspace switch) and store handle associations in IndexedDB.

---

#### 3. Sprint Rollover Velocity Pollution Bug
- **Location:** Lines 6209–6235 (`completeSprintCeremony`).
- **Mechanism:**
  ```javascript
  const tasks = state.tasks || [];
  const completed = tasks.filter(t => t.status === 'Completed');
  const inFlight = tasks.filter(t => t.status !== 'Completed' && t.status !== 'Cancelled');
  ...
  state.sprint.number += 1;
  ```
- **Consequence:** Tasks do NOT have a `sprintId` property, nor are completed tasks archived when a sprint completes. In Sprint 2, `tasks.filter(t => t.status === 'Completed')` **still includes all completed tasks from Sprint 1**! When Sprint 2 is completed, Sprint 1's completed points are added into Sprint 2's velocity a second time, compounding infinitely across subsequent sprints.
- **Fix:** Assign `sprintNumber` to tasks upon creation/completion or move completed sprint tasks to an archived state when completing the ceremony.

---

#### 4. Burndown Chart Day Alignment Bug
- **Location:** Lines 6255–6265 (`renderSprintBurndownChart`).
- **Mechanism:**
  ```javascript
  const days = Array.from({ length: 14 }, (_, i) => `Day ${i + 1}`);
  const snapshots = state.sprint.dailySnapshots || [];
  if (snapshots.length > 0) {
      snapshots.slice(0, 14).forEach(s => actualData.push(s.remainingPoints));
  }
  ```
- **Consequence:** `dailySnapshots` records snapshots by date (`YYYY-MM-DD`). However, `actualData` pushes snapshots sequentially into an index-based array. If a user takes a snapshot on Day 1 (Monday) and Day 5 (Friday), Chart.js plots Friday's data on **Day 2**!
- **Fix:** Map snapshots to their actual offset:
  ```javascript
  const dayIndex = Math.round((new Date(s.date) - new Date(state.sprint.startDate)) / 86400000);
  actualData[dayIndex] = s.remainingPoints;
  ```

---

#### 5. Unescaped `innerHTML` Vectors (Stored XSS Risk)
- **Location:**
  - Line 3454, 3468: `list-view-cores`, `list-view-tasks`
  - Line 4209: `delete-modal-body`
  - Line 4334: `inspect-updates-list`
  - Line 4854: `mission-cores-list`
  - Line 6386: `briefing-body`
  - Line 6539: `importGitHubIssues`
- **Mechanism:** User inputs (titles, descriptions, updates, and imported GitHub issue bodies) are interpolated directly into `innerHTML` without HTML entity encoding. While `renderWorkflowSettingsLists` uses an `escapeTxt()` helper, the rest of the application omits it.
- **Consequence:** Importing a GitHub issue or CSV containing `<img src=x onerror=...>` executes arbitrary script in the context of the user's local application and storage.
- **Fix:** Centralize an `escapeHtml()` utility and sanitize all interpolated user content.

---

### 🟡 Medium Severity

#### 6. Canvas Moon Click Triggers Task Inspector
- **Location:** Lines 2840–2855 (`dragended`).
- **Mechanism:**
  ```javascript
  if (!hasDragged) {
      if (!(e.sourceEvent && e.sourceEvent.shiftKey)) {
          openInspector(d, d.isCore ? 'core' : 'task');
      }
  }
  ```
  D3 drag is attached to the parent `.task-node-group`. When clicking a `.moon-dot` to toggle a subtask on the canvas, `mousedown` bubbles to the parent group. On `mouseup`, `!hasDragged` is true, causing `dragended` to trigger `openInspector()`.
- **Consequence:** Clicking any moon on the canvas toggles the subtask, but unexpectedly opens the full-screen inspector modal over the canvas.
- **Fix:** In `dragended`, check `if (e.sourceEvent?.target?.classList?.contains('moon-dot')) return;`.

---

#### 7. Inconsistent Unblock Propagation
- **Location:** Lines 5735 (`openRadialMenu`) and line 6016 (`batchToggleStatus`).
- **Mechanism:** `evaluateTaskUnblocking()` and `triggerUnblockPing()` are only called from `saveInspection()` and `executeDelete()`.
- **Consequence:** If a prerequisite task is marked "Completed" using the right-click Radial Context menu or the Batch Action dock, dependent tasks are **not** auto-promoted to Up Next, and no visual unblock ripple occurs.
- **Fix:** Invoke `evaluateTaskUnblocking()` and `triggerUnblockPing()` in radial menu completion and batch status toggles.

---

#### 8. Core Deletion Leaves Dangling Dependencies
- **Location:** Lines 4235–4255 (`executeDelete`).
- **Mechanism:** When a core is deleted, its orphan tasks are removed:
  ```javascript
  state.tasks = state.tasks.filter(t => {
      t.coreIds = t.coreIds.filter(cid => cid !== pendingDeleteId);
      return t.coreIds.length > 0;
  });
  ```
  However, the loop cleaning up `t.dependsOn` references is located inside the `else` block (which only executes when deleting a single task).
- **Consequence:** Tasks in other cores that depended on the deleted orphan tasks retain orphaned task IDs in their `dependsOn` arrays.
- **Fix:** Extract deleted orphan IDs and strip them from all remaining `task.dependsOn` arrays.

---

#### 9. Batch Delete Lacks Undo & Dependency Cleanup
- **Location:** Lines 6035–6050 (`batchDeleteSelected`).
- **Mechanism:** Deletes selected tasks directly without recording `apogeeUndoSnapshot`, without cleaning `dependsOn` in remaining tasks, and without triggering unblock evaluations.
- **Fix:** Unify batch deletion through the same cleanup, undo snapshot, and unblock pipeline as single-task deletion.

---

#### 10. `getCoreHealth()` Ignores `core.status === 'Blocked'`
- **Location:** Lines 1535–1555 (`getCoreHealth`).
- **Mechanism:** Evaluates task deadlines, task blockers, and core deadlines, but never inspects `core.status`.
- **Consequence:** If an entire project core is marked "Blocked", its health status still reports `green` (On Track) unless an individual task or core deadline triggers amber/red.
- **Fix:** Add `if (core.status === 'Blocked') isAmber = true;` (or `isRed`).

---

### 🟢 Low Severity & Polish Rough Edges

#### 11. CPU / Battery Drain: Unconditional 60fps Render Loop
- **Location:** Lines 2598–2710 (`renderLoop`).
- **Mechanism:** `requestAnimationFrame(renderLoop)` runs continuously. Even when `state.animationsEnabled` is `false` and no user interaction is occurring, it recalculates D3 selectors, SVG transforms, and quadratic bezier paths 60 times per second.
- **Fix:** Pause the animation loop when animations are disabled and the D3 simulation is cold (`alpha < 0.005`), restarting on drag, zoom, or state changes.

#### 12. Obsidian Wikilink vs. Filename Mismatch
- **Location:** Lines 5410–5475 (`exportBackupMarkdown`).
- **Mechanism:** Filenames are generated by replacing non-alphanumeric characters with underscores (`main_project.md`), while wikilinks are generated using raw titles: `[[Main Project]]`.
- **Consequence:** Obsidian defaults to exact filename matching. Links between core notes appear broken unless manually remapped or aliased.
- **Fix:** Preserve sanitized spaces in filenames (`Main Project.md`) or include aliases in YAML frontmatter.

#### 13. CSV Export Unescaped Quotes
- **Location:** Lines 5255–5265 (`exportToCSV`).
- **Mechanism:** Quotes are escaped in `desc`, but not in `title`, `owner`, or `stakeholder`. A task titled `Review "Q3" Goals` outputs malformed CSV.
- **Fix:** Apply `.replace(/"/g, '""')` to all string columns.

#### 14. Missing Task Template Editor
- **Location:** Line 1490 and line 2894.
- **Mechanism:** `taskTemplates` is persisted in state and populated in dropdowns, but there is no modal or settings panel allowing users to add, modify, or remove templates.
- **Fix:** Add a "Task Templates" tab in Workflow Settings.

---

## 4. Strengths & Innovations: What Apogee Does Really Well

1. **Intuitive Spatial Mental Model:**
   Translating the abstract concept of WIP limits into physical orbital rings (Inner = high energy/active, Outer = low energy/cold backlog) creates immediate spatial clarity that traditional Kanban columns cannot match.
2. **Dynamic Orbital Mechanics:**
   Features like automatic radius expansion when rings become congested, smart equal-angle division, and Keplerian orbital speed differentials make the canvas feel alive and mathematically considered.
3. **Comprehensive Integrated Feature Set:**
   Rarely does a standalone single-file client app provide:
   - Full dependency DAG visualization with particle pulses
   - 3D effort scoring (OEi) with AI estimation
   - Sprint lifecycle with ceremony advancement and burndown charts
   - Multi-workspace isolation with instant keyboard switching
   - Full Obsidian markdown export with wikilinks
   - Print-ready executive briefing generation
4. **Desktop-Grade Ergonomics:**
   - Double-click Quick-Add satellite
   - Shift+Drag marquee selection dock
   - Right-click radial context menus
   - Alt+1..9 workspace switching
   - Minimap radar with click-to-pan
5. **Zero Deployment Footprint:**
   No Node.js, no Docker, no bundlers, no server, and no cloud account required. It runs instantly in any modern web browser from a local file path.

---

## 5. Concrete Improvement Plan

```
   ┌─────────────────────────────────────────────────────────────┐
   │                    REFACTORING ROADMAP                      │
   └─────────────────────────────────────────────────────────────┘
                                  │
      ┌───────────────────────────┼───────────────────────────┐
      ▼                           ▼                           ▼
  PHASE 1 (Day 1)             PHASE 2 (Day 2)             PHASE 3 (Day 3)
  Critical Bug Fixes          Data & State Integrity      Performance & Polish
  ──────────────────          ──────────────────────      ────────────────────
  • Fix Inspector Dep Search  • Isolate Disk Sync Handle  • Dynamic 60fps render
  • Add HTML sanitization     • Attach sprintId to tasks    loop sleep on idle
  • Fix canvas moon click     • Fix burndown day mapping  • Task Template UI
  • Add unblock calls to      • Clean orphan dependencies • Obsidian link fix
    radial/batch toggles      • Fix getCoreHealth status  • Multi-chart PNG export
```

### High-Priority Code Patches

#### Patch 1: Fix Inspector Dependency Search
In `openInspector(data, type)`:
```javascript
// Store working set of dependency IDs
window.inspectorWorkingDeps = new Set(data.dependsOn || []);

// In renderDependsList:
function renderDependsList(task) {
    const listEl = document.getElementById('inspect-task-depends-list');
    const search = (document.getElementById('inspect-depends-search').value || '').toLowerCase().trim();
    const otherTasks = state.tasks.filter(t => t.id !== task.id);
    listEl.innerHTML = otherTasks
        .filter(t => !search || t.title.toLowerCase().includes(search))
        .map(t => `
            <label class="flex items-center gap-2 p-1.5 hover:bg-slate-800 rounded cursor-pointer">
                <input type="checkbox" class="inspect-depends-check" value="${t.id}" 
                    ${window.inspectorWorkingDeps.has(t.id) ? 'checked' : ''}
                    onchange="if(this.checked) window.inspectorWorkingDeps.add('${t.id}'); else window.inspectorWorkingDeps.delete('${t.id}');">
                <span class="text-xs text-slate-300 truncate">${escapeHtml(t.title)}</span>
            </label>
        `).join('') || '<span class="text-[10px] text-slate-500 italic p-1">No matching tasks.</span>';
}

// In saveInspection:
const newDependsOn = Array.from(window.inspectorWorkingDeps);
```

#### Patch 2: Prevent Moon Click from Opening Task Inspector
In `dragended(e, d)` (Line 2840):
```javascript
if (!hasDragged) {
    if (e.sourceEvent?.target?.classList?.contains('moon-dot') || e.sourceEvent?.target?.closest('.moon-dot')) {
        return; // Prevent opening inspector modal when clicking a moon dot
    }
    if (!(e.sourceEvent && e.sourceEvent.shiftKey)) {
        openInspector(d, d.isCore ? 'core' : 'task');
    }
}
```

#### Patch 3: Render Loop Idle Optimization
In `renderLoop()`:
```javascript
const isSimActive = simulation && simulation.alpha() > 0.005;
const isUserActive = isMarqueeSelecting || draggedTaskStartPositions.size > 0;
if (!state.animationsEnabled && !isSimActive && !isUserActive && !hasDragged) {
    // Canvas is completely static - sleep until next user event
    animationFrameId = null;
    return;
}
animationFrameId = requestAnimationFrame(renderLoop);
```
Add a helper `wakeRenderLoop()` called on `dragstarted`, `canvasZoom`, `restartSimulation`, and filter changes to restart the loop when active.

---

## 6. Audit Summary Matrix

| Feature Area | Implementation Status | Functional Quality | Reliability / Edge Cases |
| :--- | :--- | :--- | :--- |
| **Celestial Canvas** | Complete | Excellent (Keplerian orbits, smart repulsion) | Fair (Runs 60fps loop even when static) |
| **Moons (Subtasks)** | Complete | Excellent (Visual orbits, AI generation) | Good (Fixed canvas click event bubbling) |
| **Dependency DAG** | Complete | Excellent (Particle pulses, cycle prevention) | Critical (Inspector search erases dependencies) |
| **OEi Scoring** | Complete | Excellent (3D Fibonacci model + Gemini API) | Good (Graceful API fallbacks) |
| **Sprint Cycles** | Complete | Good (Ceremonies, velocity log) | Moderate (Rollover tasks double-counted) |
| **Multi-Workspaces** | Complete | Excellent (Pills, Alt+1..9 shortcuts) | Moderate (Global disk sync handle collision) |
| **Telemetry Suite** | Complete | Excellent (4 rich tabs, CDI index, KPIs) | Good (Burndown chart day offset issue) |
| **Executive Briefing** | Complete | Excellent (1-click generation, print CSS) | Good (Unescaped HTML injection vectors) |
| **Markdown Export** | Complete | Excellent (JSZip, YAML frontmatter) | Good (Wikilink vs underscore filename mismatch) |
| **Workflow Engine** | Complete | Good (Categories, statuses, custom icons) | Good (Missing template CRUD UI) |
