# Apogee Keybindings & Spatial Navigation Reference

> [!NOTE]
> **Simple, Non-Destructive Keyboard Engine Active**  
> Apogee features a streamlined, non-destructive keyboard engine with **strict text-input isolation**.  
> Shortcuts are active when navigating the spatial canvas and are **automatically disarmed** whenever your cursor is inside an input field, search box, textarea, or modal dialogue.
>
> You can launch the **Command Palette** (`Ctrl + K`) or toggle keyboard shortcuts on/off at any time from **Workspace Settings** (top header gear icon ⚙️).

---

## 1. Universal Command Palette (`Ctrl + K` / `⌘K`)

The Universal Command Palette provides instant spotlight navigation across tasks, Cores, sprint ceremonies, views, and workspaces:

| Key | Action | Description |
| :--- | :--- | :--- |
| **`Ctrl + K`** / **`Cmd + K`** | **Toggle Command Palette** | Opens or closes the spotlight modal from anywhere (overrides browser defaults). |
| **`↑` / `↓`** (or **`Tab` / `Shift + Tab`**) | **Navigate Results** | Moves selection through commands, tasks, blueprints, and Cores. |
| **`Enter`** | **Execute / Jump** | Executes the highlighted action or pans the camera directly to the task or Core. |
| **`Escape`** | **Close Palette** | Dismisses the Command Palette and restores canvas focus. |

*Tip: You can also open the Command Palette with a single click inside **Workspace Settings** (gear icon ⚙️ in the top bar).*

---

## 2. Canvas & Spatial Navigation (When Not Typing)

These shortcuts are active when interacting with the spatial canvas:

| Key | Action | Description |
| :--- | :--- | :--- |
| **`Space`** | **Quick Radial Action HUD** | Spawns the 6-way circular context menu centred directly on the selected orbiter. |
| **`1`** | **Snap to Focus (Inner)** | Immediately shifts the selected orbiter into the active inner Focus ring. |
| **`2`** | **Snap to Up Next (Middle)** | Shifts the selected orbiter into the middle Up Next staging ring. |
| **`3`** | **Snap to Backlog (Outer)** | Shifts the selected orbiter into the outer Backlog ring. |
| **`C`** | **Toggle Status / Accrete** | Toggles In Progress / Completed. Completed tasks initiate an inward absorption into the Core. |
| **`J`** | **Cycle Next Orbiter** | Smoothly advances selection to the next orbiter on the canvas. |
| **`K`** | **Cycle Previous Orbiter** | Smoothly moves selection to the previous orbiter on the canvas. |
| **`Enter`** | **Inspect Selected Orbiter** | Opens the comprehensive Inspector drawer for the selected orbiter. |
| **`Delete` / `Backspace`** | **Delete Selected Orbiter** | Deletes the selected task(s) from the workspace (with safety check). |
| **`/`** | **Focus Workspace Search** | Jumps focus directly to the top workspace search filter. |
| **`L`** | **Toggle Canvas / Flat List** | Switches seamlessly between the 2D orbital gravity map and the structured tabular list. |
| **`Z`** | **Zoom to Fit** | Centres and scales the camera so all Cores and orbiters fit neatly on screen. |
| **`Tab`** | **Cycle Next Workspace** | Rotates to the next workspace; seamlessly wraps back to the start when reaching the end. |
| **`Shift + Tab`** | **Cycle Previous Workspace** | Rotates to the previous workspace in reverse order. |
| **`Ctrl + B`** | **Toggle Sidebar Navigation** | Minimises or expands the left sidebar to maximise the open workspace canvas. |
| **`S`** | **Sprint Orbit Ceremony** | Opens sprint management, target velocity, and burndown chart. |
| **`M`** | **Telemetry Dashboard** | Opens the Telemetry dashboard, Flow Metrics, and Blocker Radar. |
| **`B`** | **Daily Standup Briefing** | Generates an executive one-click summary for standups and syncs. |
| **`Shift + 1`** | **Focus Active Ring (Inner)** | Highlights active Focus tasks, dimming secondary rings and links. |
| **`Shift + 2`** | **Focus Up Next Ring (Middle)** | Highlights Up Next tasks, dimming active and backlog rings. |
| **`Shift + 3`** | **Focus Backlog Ring (Outer)** | Highlights Backlog tasks, dimming active and staging rings. |
| **`Shift + B`** | **Focus Critical Blocker Path** | Spotlights tasks in dependency blocker chains and Blocker Wells. |
| **`Alt + C`** | **Toggle Orbital Clustering** | Condenses crowded orbits (>8 tasks) into expandable cluster nodes. |
| **`Alt + L`** | **Toggle Canvas Lock** | Presentation mode: prevents accidental drag-and-drop or node shifts. |
| **`?`** | **Shortcuts Cheatsheet** | Displays this comprehensive hotkey reference dialogue. |
| **`Escape`** | **Clear / Deselect / Exit Solo** | Clears focus filter, cluster popovers, selections, and exits Core Solo Mode. |

---

## 3. File & Desktop Window Shortcuts

| Key | Action | Description |
| :--- | :--- | :--- |
| **`Ctrl + S`** / **`Cmd + S`** | **Quick Save `.apogee` File** | Directly saves current workspace state to disk. |
| **`Ctrl + Shift + S`** | **Save Workspace As...** | Triggers native file dialogue to export workspace under a new filename. |
| **`Ctrl + O`** / **`Cmd + O`** | **Open `.apogee` File** | Opens native file browser to load an `.apogee` file into the active workspace. |
| **`Ctrl + Q`** / **`Cmd + Q`** | **Quit Application** | Gracefully closes the native desktop window (Desktop/Tauri mode). |

---

## 4. Inspector & Spec Canvas Shortcuts (When Inspector is Open)

| Key | Action | Description |
| :--- | :--- | :--- |
| **`Ctrl + E`** / **`Cmd + E`** | **Toggle Edit / Preview Tab** | Toggles between raw Markdown editing and formatted GFM preview. |
| **`Alt + Enter`** | **Toggle Wide Spec Studio** | Expands the inspector modal into the full-width responsive studio view with side-by-side spec canvas. |
| **`Escape`** | **Close Inspector** | Safely closes inspector with automatic dirty-check save so unsaved notes are never lost. |

---

## 5. Spatial Mouse & Canvas Gestures

| Gesture | Action | Description |
| :--- | :--- | :--- |
| **Left Click Node** | **Inspect / Select** | Selects any orbiter or Core and slides out the detailed Inspector drawer. |
| **Drag & Drop Orbiter** | **Orbital Phase Shift** | Drag an orbiter across orbital rings to adjust priority between Focus, Up Next, and Backlog. |
| **Double-Click Canvas** | **Quick-Add Orbiter** | Spawns the quick-add popup directly at your mouse coordinates for instant orbiter creation. |
| **Shift + Left Drag** | **Marquee Box Select** | Draws an orbital selection box across the canvas to batch-select multiple orbiters. |
| **Right Click Node** | **Radial Context HUD** | Opens the 6-way orbital radial action menu centred directly around the selected node. |
| **Scroll Wheel / Pinch** | **Spatial Zoom & LoD** | Zooms between 10% and 400%. Simplifies into compact status indicators at <50%; expands rich telemetry cards at >120%. |
| **Canvas Pan (Left Drag)** | **Camera Pan** | Drag the background canvas space to glide across multi-core systems. |
| **Click Moon Dot** | **Toggle Subtask Moon** | Click any orbiting moon to toggle subtask completion directly on canvas without opening modals. |
| **Click Solo Core / Exit HUD** | **Core Isolation Mode** | Focus a single Core from the inspector or command palette. Dismiss via top HUD button or `Esc`. |
| **`Escape` Key** | **Dismiss / Exit Solo** | Exits Core Isolation Mode, clears selections, closes radial HUD, and dismisses modals. |

---

## 6. Configuration & Toggle

- Open **Workspace Settings** by clicking the gear icon (**⚙️**) in the top navigation bar.
- Toggle **Keyboard Shortcuts** on or off at will.
- Settings are saved automatically with your workspace data.
