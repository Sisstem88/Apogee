# Apogee Keybindings & Celestial Navigation Reference

> [!NOTE]
> **Active Status: Simple, Safe Keyboard Engine Active**
> Apogee features a streamlined, non-destructive keybinding engine with strict text-input isolation.
> Shortcuts are active when navigating the canvas and are automatically disabled whenever typing into an input field, search box, or modal.
>
> You can launch the **Command Palette** or toggle keyboard shortcuts on/off anytime from **Workspace Settings** (top header gear icon ⚙️).

---

## 1. Universal Command Palette (`Ctrl + K` / `⌘K`)

The Universal Command Palette provides instant spotlight navigation across tasks, cores, sprint ceremonies, views, and workspaces:

| Key | Action | Description |
| :--- | :--- | :--- |
| **`Ctrl + K`** / **`Cmd + K`** | **Toggle Command Palette** | Opens or closes the spotlight modal from anywhere (overrides browser search). |
| **`↑` / `↓`** (or **`Tab` / `Shift+Tab`**) | **Navigate Results** | Moves selection through commands, tasks, blueprints, and cores. |
| **`Enter`** | **Execute / Jump** | Executes the highlighted action or pans camera directly to the task/core. |
| **`Escape`** | **Close Palette** | Dismisses the Command Palette and restores focus. |

*Tip: You can also open the Command Palette with a single click inside **Workspace Settings** (gear icon ⚙️ in the top bar).*

---

## 2. Canvas & Orbiter Navigation (When Not Typing)

These shortcuts are active when interacting with the celestial canvas and navigating your mission:

| Key | Action | Description |
| :--- | :--- | :--- |
| **`Tab`** | **Cycle Next Workspace** | Rotates to the next workspace; seamlessly wraps back to the start when reaching the end. |
| **`Shift + Tab`** | **Cycle Previous Workspace** | Rotates to the previous workspace in reverse wrap. |
| **`1`** | **Snap to Focus (Inner)** | Immediately shifts selected orbiter into the active Focus Orbit. |
| **`2`** | **Snap to Up Next (Middle)** | Shifts selected orbiter into the staging Up Next Orbit. |
| **`3`** | **Snap to Backlog (Outer)** | Shifts selected orbiter into the outer Backlog Orbit. |
| **`Space`** | **Quick Radial Action HUD** | Opens the orbital 6-way radial action menu centered on the selected orbiter. |
| **`J`** | **Cycle Next Orbiter** | Smoothly advances selection to the next orbiter on canvas. |
| **`K`** | **Cycle Previous Orbiter** | Smoothly moves selection to the previous orbiter on canvas. |
| **`L`** | **Toggle Canvas / List View** | Switches seamlessly between the 2D orbital gravity map and the structured task list. |
| **`Ctrl + B`** | **Toggle Sidebar Navigation** | Expands or collapses the left sidebar to maximize celestial workspace. |
| **`Z`** | **Zoom to Fit Universe** | Centers and scales camera so all cores and orbiters fit neatly on screen. |
| **`S`** | **Sprint Orbit Ceremony** | Opens sprint management, target velocity, and burndown chart. |
| **`M`** | **Telemetry Dashboard** | Opens the Telemetry dashboard, Flow Metrics, and Blocker Radar. |
| **`B`** | **Daily Standup Briefing** | Generates an executive 1-click summary for standups and syncs. |
| **`?`** | **Shortcuts Cheatsheet** | Displays this comprehensive hotkey reference dialog. |
| **`Shift + 1`** | **Focus Active Ring (Inner)** | Highlights active Focus satellites, dimming secondary rings and links. |
| **`Shift + 2`** | **Focus Up Next Ring (Middle)** | Highlights Up Next satellites, dimming active and backlog rings. |
| **`Shift + 3`** | **Focus Backlog Ring (Outer)** | Highlights Backlog satellites, dimming active and staging rings. |
| **`Shift + B`** | **Focus Critical Blocker Path** | Spotlights tasks in dependency blocker chains & Blocker Wells. |
| **`Alt + C`** | **Toggle Orbital Clustering** | Condenses crowded orbits (>8 tasks) into expandable cluster nodes. |
| **`Alt + L`** | **Toggle Canvas Lock** | Presentation mode: prevents accidental drag/drop or node shifts. |
| **`Escape`** | **Clear Filters / Deselect / Exit Solo** | Clears focus filter, cluster popovers, selections, and exits Solo Mode. |

> [!TIP]
> **Zero Input Collisions:** Whenever your cursor is inside any task title, description, comment log, or search input, single-key canvas shortcuts are automatically bypassed so you can type freely without accidental actions.

---

## 3. Inspector & Spec Canvas Shortcuts (When Inspector is Open)

| Key | Action | Description |
| :--- | :--- | :--- |
| **`Ctrl + E`** / **`Cmd + E`** | **Toggle Edit / Preview Tab** | Toggles between raw Markdown editing and formatted GFM preview. |
| **`Alt + Enter`** | **Toggle Wide Spec Canvas** | Expands inspector modal into wide responsive studio view (94vw) with side-by-side spec canvas. |
| **`Escape`** | **Close Inspector** | Safely closes inspector with automatic dirty-check save so unsaved notes are never lost. |

---

## 4. Spatial Mouse & Canvas Gestures

| Gesture | Action | Description |
| :--- | :--- | :--- |
| **Left Click Node** | **Inspect / Select** | Selects any orbiter or core and slides out the detailed Inspector drawer. |
| **Drag & Drop Orbiter** | **Orbital Phase Shift** | Drag an orbiter across orbital rings to adjust priority between Focus, Up Next, and Backlog. |
| **Double-Click Canvas** | **Quick-Add Orbiter** | Spawns the quick-add popup directly at your mouse coordinates for instant orbiter creation. |
| **Shift + Left Drag** | **Marquee Box Select** | Draws an orbital selection box across the canvas to batch-select multiple orbiters. |
| **Right Click Node** | **Radial Context HUD** | Opens the 6-way orbital radial action menu centered directly around the selected node. |
| **Scroll Wheel / Pinch** | **Celestial Zoom & LoD** | Zooms between 10% and 400%. Collapses to embers at <50%; expands rich telemetry cards at >120%. |
| **Canvas Pan (Left Drag)** | **Camera Pan** | Drag the background canvas space to glide across multi-core celestial systems. |
| **Click Moon Dot** | **Toggle Subtask Moon** | Click any orbiting moon to toggle subtask completion without opening modals. |
| **Click Solo Core / Exit HUD** | **Core Isolation Mode** | Focus a single core from the inspector or command palette. Dismiss via top HUD button or `Esc`. |
| **`Escape` Key** | **Dismiss / Exit Solo** | Exits Core Isolation Mode, clears selections, closes radial HUD, and dismisses modals. |

---

## 4. Configuration & Toggle

- Open **Workspace Settings** by clicking the gear icon (**⚙️**) in the top navigation bar.
- Toggle **Keyboard Shortcuts** on or off at will.
- Settings are saved automatically with your workspace data.
