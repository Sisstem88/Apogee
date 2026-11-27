/**
 * Unified Command & Shortcuts Registry.
 * Single source of truth for the Command & Shortcuts Hub (Ctrl+K / ?).
 */

import { state } from "../core/state.js";
import { isDesktopApp } from "../bridge/platform.js";

function callGlobal(fnName, ...args) {
    if (typeof window !== 'undefined' && typeof window[fnName] === 'function') {
        return window[fnName](...args);
    }
    return null;
}

const CATEGORY_GROUP_MAP = {
    'Launch & Radar': 'actions',
    'Orbital Actions': 'actions',
    'File & Disk': 'actions',
    'View': 'views',
    'Telemetry & Ceremonies': 'views',
    'Control & Settings': 'views',
    'Workspaces': 'views',
    'Network & Security': 'views',
    'System': 'views',
    'Desktop Window': 'views',
    'Cores': 'jump',
    'Orbiters': 'jump'
};

export function getCommandPaletteItems() {
    const targetIds = (typeof window !== 'undefined' && typeof window.getActiveTargetTaskIds === 'function')
        ? window.getActiveTargetTaskIds()
        : (typeof window !== 'undefined' && window.selectedTaskIds ? Array.from(window.selectedTaskIds) : []);
    const targetCount = targetIds.length;
    const targetLabel = targetCount > 0 ? ` (${targetCount} selected)` : '';

    const visibleCores = (state.cores || []).filter(c => c.status !== 'Archived');
    const visibleTasks = (state.tasks || []).filter(t => t.status !== 'Archived');

    const items = [
        // Create & Radar
        {
            id: 'cmd_launch_orbiter',
            title: 'Launch New Orbiter',
            subtitle: 'Open Launch popover to add an Orbiter task',
            category: 'Launch & Radar',
            icon: 'fa-rocket',
            iconColor: 'text-sky-400',
            shortcut: 'N',
            action: () => {
                callGlobal('switchLaunchSubtab', 'task');
                callGlobal('openTopbarPopover', 'launch');
                const el = document.getElementById('task-title');
                if (el) setTimeout(() => el.focus(), 50);
            }
        },
        {
            id: 'cmd_launch_core',
            title: 'Launch New Core Milestone',
            subtitle: 'Open Launch popover to establish a new Core',
            category: 'Launch & Radar',
            icon: 'fa-bullseye',
            iconColor: 'text-sky-400',
            action: () => callGlobal('focusAddCore')
        },
        {
            id: 'cmd_open_radar',
            title: 'Open Radar (Search & Quick Filters)',
            subtitle: 'Search satellites, filter by Active/Blocked/Urgent, or switch view',
            category: 'Launch & Radar',
            icon: 'fa-magnifying-glass',
            iconColor: 'text-sky-300',
            shortcut: '/',
            action: () => callGlobal('focusWorkspaceSearch')
        },

        // Orbital Selection & Actions
        {
            id: 'cmd_orbit_1',
            title: `Snap Satellite to Focus Orbit (Inner)${targetLabel}`,
            subtitle: targetCount > 0 ? 'Move active satellite into inner sprint ring' : 'Select a satellite on canvas first',
            category: 'Orbital Actions',
            icon: 'fa-bullseye',
            iconColor: 'text-emerald-400',
            shortcut: '1',
            action: () => callGlobal('snapSelectedTaskOrbit', 'inner')
        },
        {
            id: 'cmd_orbit_2',
            title: `Snap Satellite to Up Next Orbit (Middle)${targetLabel}`,
            subtitle: targetCount > 0 ? 'Move active satellite into middle staging ring' : 'Select a satellite on canvas first',
            category: 'Orbital Actions',
            icon: 'fa-angles-right',
            iconColor: 'text-amber-400',
            shortcut: '2',
            action: () => callGlobal('snapSelectedTaskOrbit', 'middle')
        },
        {
            id: 'cmd_orbit_3',
            title: `Snap Satellite to Backlog Orbit (Outer)${targetLabel}`,
            subtitle: targetCount > 0 ? 'Move active satellite into outer backlog ring' : 'Select a satellite on canvas first',
            category: 'Orbital Actions',
            icon: 'fa-inbox',
            iconColor: 'text-slate-400',
            shortcut: '3',
            action: () => callGlobal('snapSelectedTaskOrbit', 'outer')
        },
        {
            id: 'cmd_toggle_complete',
            title: `Toggle Orbiter Completion${targetLabel}`,
            subtitle: 'Complete and accrete selected satellite into its Core',
            category: 'Orbital Actions',
            icon: 'fa-check-circle',
            iconColor: 'text-emerald-400',
            shortcut: 'C',
            action: () => callGlobal('toggleSelectedTaskCompletion')
        },
        {
            id: 'cmd_radial_hud',
            title: `Open Quick Radial Action HUD${targetLabel}`,
            subtitle: '6-way radial action menu on selected satellite',
            category: 'Orbital Actions',
            icon: 'fa-compass',
            iconColor: 'text-purple-400',
            shortcut: 'Space',
            action: () => callGlobal('openSelectedTaskQuickHUD')
        },
        {
            id: 'cmd_inspect_selected',
            title: `Inspect / Edit Selected Orbiter${targetLabel}`,
            subtitle: 'Open full Inspector & Spec Canvas for selected satellite',
            category: 'Orbital Actions',
            icon: 'fa-pen-to-square',
            iconColor: 'text-indigo-400',
            shortcut: 'Enter',
            action: () => callGlobal('openSelectedTaskInspector')
        },
        {
            id: 'cmd_delete_selected',
            title: `Delete Selected Orbiter(s)${targetLabel}`,
            subtitle: 'Remove selected satellite(s) from workspace',
            category: 'Orbital Actions',
            icon: 'fa-trash-can',
            iconColor: 'text-rose-400',
            shortcut: 'Del',
            action: () => callGlobal('batchDeleteSelected')
        },
        {
            id: 'cmd_cycle_sat',
            title: 'Cycle Next Satellite',
            subtitle: 'Advance satellite selection clockwise',
            category: 'Orbital Actions',
            icon: 'fa-satellite',
            iconColor: 'text-sky-400',
            shortcut: 'J',
            action: () => callGlobal('cycleSelectedTask', 1)
        },
        {
            id: 'cmd_cycle_sat_prev',
            title: 'Cycle Previous Satellite',
            subtitle: 'Advance satellite selection counter-clockwise',
            category: 'Orbital Actions',
            icon: 'fa-satellite',
            iconColor: 'text-sky-400',
            shortcut: 'K',
            action: () => callGlobal('cycleSelectedTask', -1)
        },

        // View & Focus Filters
        { id: 'view_toggle', title: 'Toggle Orbit Canvas / List View', subtitle: 'Switch between orbital canvas and flat table view', category: 'View', icon: 'fa-table-list', iconColor: 'text-sky-400', shortcut: 'L', action: () => callGlobal('toggleListView') },
        { id: 'view_zoomin', title: 'Zoom In Canvas', subtitle: 'Zoom closer into orbital rings', category: 'View', icon: 'fa-magnifying-glass-plus', iconColor: 'text-slate-300', shortcut: '+', action: () => callGlobal('canvasZoomIn') },
        { id: 'view_zoomout', title: 'Zoom Out Canvas', subtitle: 'Zoom out to see wider system', category: 'View', icon: 'fa-magnifying-glass-minus', iconColor: 'text-slate-300', shortcut: '-', action: () => callGlobal('canvasZoomOut') },
        { id: 'view_zoomfit', title: 'Zoom to Fit Entire Universe', subtitle: 'Fit all cores and satellites into view', category: 'View', icon: 'fa-expand', iconColor: 'text-indigo-400', shortcut: 'Z', action: () => callGlobal('zoomToFit') },
        {
            id: 'cmd_toggle_canvas_lock',
            title: state.isCanvasLocked ? 'Unlock Canvas (Exit Presentation Mode)' : 'Lock Canvas (Presentation & Review Mode)',
            subtitle: state.isCanvasLocked ? 'Re-enable drag, drop, and edit capabilities on canvas' : 'Freeze node dragging and quick-add for presentations and reviews',
            category: 'View',
            icon: state.isCanvasLocked ? 'fa-lock-open' : 'fa-lock',
            iconColor: 'text-amber-400',
            shortcut: 'Alt+L',
            action: () => callGlobal('toggleCanvasLock')
        },
        {
            id: 'cmd_toggle_clustering',
            title: state.orbitalClusteringEnabled !== false ? 'Disable Orbital Clustering' : 'Enable Orbital Clustering',
            subtitle: state.orbitalClusteringEnabled !== false ? 'Spread all satellites across rings even when density > 8' : 'Condense crowded orbits (>8 tasks) into cluster nodes',
            category: 'View',
            icon: 'fa-boxes-stacked',
            iconColor: 'text-sky-400',
            shortcut: 'Alt+C',
            action: () => callGlobal('toggleOrbitalClustering')
        },
        { id: 'cmd_filter_inner', title: 'Filter: Focus Active Ring (Inner)', subtitle: 'Dim all outer orbits and spotlight active WIP tasks', category: 'View', icon: 'fa-bullseye', iconColor: 'text-emerald-400', shortcut: 'Shift+1', action: () => callGlobal('toggleFocusFilter', 'inner') },
        { id: 'cmd_filter_middle', title: 'Filter: Focus Up Next Ring (Middle)', subtitle: 'Dim active and backlog orbits to spotlight staging tasks', category: 'View', icon: 'fa-circle-dot', iconColor: 'text-sky-400', shortcut: 'Shift+2', action: () => callGlobal('toggleFocusFilter', 'middle') },
        { id: 'cmd_filter_outer', title: 'Filter: Focus Backlog Ring (Outer)', subtitle: 'Dim inner orbits to focus purely on backlog roadmap', category: 'View', icon: 'fa-inbox', iconColor: 'text-indigo-400', shortcut: 'Shift+3', action: () => callGlobal('toggleFocusFilter', 'outer') },
        { id: 'cmd_filter_blockers', title: 'Filter: Focus Critical Blocker Path', subtitle: 'Spotlight tasks in dependency blocker chains and Blocker Wells', category: 'View', icon: 'fa-lock', iconColor: 'text-rose-400', shortcut: 'Shift+B', action: () => callGlobal('toggleFocusFilter', 'blockers') },
        ...(state.focusFilter ? [{
            id: 'cmd_clear_filter',
            title: 'Filter: Clear Isolation Filter',
            subtitle: 'Restore full visibility to all orbital rings and nodes',
            category: 'View',
            icon: 'fa-eye',
            iconColor: 'text-slate-300',
            shortcut: 'Esc',
            action: () => callGlobal('clearFocusFilter')
        }] : []),
        ...(typeof window !== 'undefined' && window.soloCoreId ? [{
            id: 'cmd_exit_solo',
            title: 'Exit Solo Core Mode',
            subtitle: 'Restore full visibility to all active projects and cores',
            category: 'View',
            icon: 'fa-globe',
            iconColor: 'text-amber-400',
            shortcut: 'Esc',
            action: () => callGlobal('exitSoloCore')
        }] : []),

        // Telemetry, Ceremonies & Control Settings
        { id: 'ceremony_sprint', title: 'Sprint Orbit Ceremony & Planning', subtitle: 'Review sprint progress, target points, and burndown', category: 'Telemetry & Ceremonies', icon: 'fa-flag-checkered', iconColor: 'text-indigo-400', shortcut: 'S', action: () => callGlobal('openSprintModal') },
        { id: 'analytics_telemetry', title: 'Telemetry Dashboard', subtitle: 'Open velocity runways, CFD & health radar', category: 'Telemetry & Ceremonies', icon: 'fa-chart-pie', iconColor: 'text-emerald-400', shortcut: 'M', action: () => callGlobal('openDashboard') },
        { id: 'briefing_exec', title: 'Daily Executive Briefing', subtitle: 'Generate 1-click summary for standups and syncs', category: 'Telemetry & Ceremonies', icon: 'fa-clipboard-list', iconColor: 'text-amber-400', shortcut: 'B', action: () => callGlobal('openExecutiveBriefing') },
        { id: 'telemetry_vault', title: 'Archive Vault', subtitle: 'Inspect completed milestones and decayed tasks', category: 'Telemetry & Ceremonies', icon: 'fa-vault', iconColor: 'text-amber-400', action: () => callGlobal('openVault') },
        { id: 'ctrl_theme_studio', title: 'Theme Studio & Customiser', subtitle: 'Browse palettes or create custom themes', category: 'Control & Settings', icon: 'fa-palette', iconColor: 'text-pink-400', action: () => callGlobal('openThemeStudioModal') },
        { id: 'ctrl_ai_settings', title: 'Gemini AI Copilot Settings', subtitle: 'Configure API key, model and heuristics', category: 'Control & Settings', icon: 'fa-wand-magic-sparkles', iconColor: 'text-sky-400', action: () => callGlobal('openAiSettings') },
        { id: 'ctrl_workflow_settings', title: 'Workflow & Taxonomy Settings', subtitle: 'Customise statuses, types and categories', category: 'Control & Settings', icon: 'fa-diagram-project', iconColor: 'text-purple-400', action: () => callGlobal('openWorkflowSettings') },
        { id: 'ctrl_github_sync', title: 'GitHub Team Database Settings', subtitle: 'Connect GitHub repo and sync preferences', category: 'Control & Settings', icon: 'fa-brands fa-github', iconColor: 'text-slate-200', action: () => callGlobal('openGitHubSettingsModal') },
        { id: 'ctrl_workspace_mgr', title: 'Workspace Manager', subtitle: 'Create, switch, duplicate or link workspaces', category: 'Control & Settings', icon: 'fa-folder-tree', iconColor: 'text-sky-400', action: () => callGlobal('openWorkspaceModal') },

        // Workspaces Navigation
        { id: 'ws_cycle_next', title: 'Cycle to Next Workspace', subtitle: 'Rotate to next workspace (wraps to start at end)', category: 'Workspaces', icon: 'fa-rotate-right', iconColor: 'text-sky-400', shortcut: 'Tab', action: () => callGlobal('cycleWorkspace', 1) },
        { id: 'ws_cycle_prev', title: 'Cycle to Previous Workspace', subtitle: 'Rotate to previous workspace (reverse wrap)', category: 'Workspaces', icon: 'fa-arrow-rotate-left', iconColor: 'text-slate-400', shortcut: 'Shift+Tab', action: () => callGlobal('cycleWorkspace', -1) },

        // File & Persistence Commands
        { id: 'file_save_apogee', title: 'Save Workspace to .apogee File', subtitle: 'Save active workspace directly to disk as .apogee', category: 'File & Disk', icon: 'fa-floppy-disk', iconColor: 'text-emerald-400', shortcut: 'Ctrl+S', action: () => callGlobal('quickSaveApogee') },
        { id: 'file_save_as_apogee', title: 'Save Workspace As... (.apogee)', subtitle: 'Choose a new location and filename on your computer', category: 'File & Disk', icon: 'fa-file-export', iconColor: 'text-sky-400', shortcut: 'Ctrl+Shift+S', action: () => callGlobal('saveApogeeFileAsAction') },
        { id: 'file_git_sync', title: 'Git: Sync Workspace & Check Branch Status', subtitle: 'Three-way orbital merge with disk changes & pull updates', category: 'File & Disk', icon: 'fa-code-branch', iconColor: 'text-emerald-400', action: () => callGlobal('quickGitSyncAction') },
        { id: 'file_open_apogee', title: 'Open .apogee Project File...', subtitle: 'Open an Apogee project or JSON backup from disk', category: 'File & Disk', icon: 'fa-folder-open', iconColor: 'text-sky-400', shortcut: 'Ctrl+O', action: () => callGlobal('openApogeeFileAction') },
        { id: 'file_backup_modal', title: 'Backup, Import & Export', subtitle: 'Open Backup, CSV, GitHub Issues & Obsidian export', category: 'File & Disk', icon: 'fa-database', iconColor: 'text-slate-400', action: () => callGlobal('openBackup') },
        { id: 'network_toggle_offline', title: 'Toggle Air-Gapped / Offline Mode', subtitle: 'Disable or enable network connectivity and local heuristics', category: 'Network & Security', icon: 'fa-satellite-dish', iconColor: 'text-amber-400', action: () => callGlobal('toggleOfflineMode') },

        // System & Window
        { id: 'app_launch_window', title: 'Launch in Standalone App Window', subtitle: 'Pop out Apogee into a dedicated borderless app window', category: 'System', icon: 'fa-window-restore', iconColor: 'text-sky-400', action: () => callGlobal('launchInAppMode') },
        ...(typeof isDesktopApp === 'function' && isDesktopApp() ? [
            { id: 'desktop_minimize', title: 'Minimise Window', subtitle: 'Minimise Apogee desktop window to panel or dock', category: 'Desktop Window', icon: 'fa-window-minimize', iconColor: 'text-slate-400', action: () => callGlobal('desktopMinimizeWindow') },
            { id: 'desktop_maximize', title: 'Maximise / Restore Window', subtitle: 'Toggle fullscreen or windowed layout', category: 'Desktop Window', icon: 'fa-window-maximize', iconColor: 'text-sky-400', action: () => callGlobal('desktopMaximizeWindow') },
            { id: 'desktop_close', title: 'Quit / Close Apogee', subtitle: 'Safely save active state and close desktop application', category: 'Desktop Window', icon: 'fa-power-off', iconColor: 'text-rose-400', shortcut: 'Ctrl+Q', action: () => callGlobal('desktopCloseWindow') }
        ] : []),

        // Live Core Jump / Solo Items
        ...visibleCores.map(c => ({
            id: `cmd_solo_${c.id}`,
            title: `Solo Core: ${c.title || 'Untitled Core'}`,
            subtitle: (typeof window !== 'undefined' && window.soloCoreId === c.id) ? 'Currently isolated (select to exit)' : `Focus camera and isolate "${c.title || 'Untitled Core'}"`,
            category: 'Cores',
            icon: (typeof window !== 'undefined' && window.soloCoreId === c.id) ? 'fa-eye-slash' : 'fa-crosshairs',
            iconColor: (typeof window !== 'undefined' && window.soloCoreId === c.id) ? 'text-amber-400' : 'text-sky-400',
            action: () => {
                if (typeof window !== 'undefined' && window.soloCoreId === c.id) {
                    callGlobal('exitSoloCore');
                } else {
                    callGlobal('enterSoloCore', c.id);
                }
            }
        })),

        // Live Orbiter Jump-to-Inspect Items
        ...visibleTasks.map(t => ({
            id: `cmd_task_${t.id}`,
            title: `Orbiter: ${t.title || 'Untitled'}`,
            subtitle: `${t.phase || 'middle'} orbit • ${t.status || 'Not Started'}${t.owner ? ' • ' + t.owner : ''}`,
            category: 'Orbiters',
            icon: t.status === 'Completed' ? 'fa-circle-check' : (t.status === 'Blocked' ? 'fa-lock' : 'fa-circle-dot'),
            iconColor: t.status === 'Completed' ? 'text-emerald-400' : (t.status === 'Blocked' ? 'text-rose-400' : 'text-sky-400'),
            action: () => {
                if (typeof window !== 'undefined' && window.selectedTaskIds) {
                    window.selectedTaskIds.clear();
                    window.selectedTaskIds.add(t.id);
                    callGlobal('updateSelectionUI');
                }
                callGlobal('openInspector', t, 'task');
            }
        }))
    ];

    return items.map(item => ({
        ...item,
        group: item.group || CATEGORY_GROUP_MAP[item.category] || 'actions'
    }));
}
