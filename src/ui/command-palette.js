/**
 * Universal Command Palette (Ctrl+K / Cmd+K).
 * Spotlight action modal for searching tasks, executing operations, and navigating.
 */

import { state } from "../core/state.js";
import { escapeHtml, showToast } from "../core/utils.js";
import { isDesktopApp } from "../bridge/platform.js";

let paletteResults = [];
let paletteSelectedIndex = 0;

        function isPaletteOpen() {
            const modal = document.getElementById('command-palette-modal');
            return modal && !modal.classList.contains('hidden');
        }

        function isShortcutsOpen() {
            const modal = document.getElementById('shortcuts-modal');
            return modal && !modal.classList.contains('hidden');
        }

        let lastPaletteToggleTime = 0;
        let lastPaletteOpenTime = 0;

        function openCommandPalette() {
            const modal = document.getElementById('command-palette-modal');
            const input = document.getElementById('command-palette-input');
            if (!modal || !input) return;
            const now = Date.now();
            lastPaletteOpenTime = now;
            lastPaletteToggleTime = now;
            modal.classList.remove('hidden');
            input.value = '';
            paletteSelectedIndex = 0;
            try {
                updateCommandPaletteResults('');
            } catch (err) {
                console.error("Command palette population error:", err);
            }
            setTimeout(() => {
                try { input.focus(); } catch (e) {}
            }, 30);
        }

        function closeCommandPalette() {
            const modal = document.getElementById('command-palette-modal');
            if (!modal || modal.classList.contains('hidden')) return;
            lastPaletteToggleTime = Date.now();
            modal.classList.add('hidden');
            const input = document.getElementById('command-palette-input');
            if (input && typeof input.blur === 'function') input.blur();
        }

        function toggleCommandPalette() {
            const now = Date.now();
            if (now - lastPaletteToggleTime < 350) return; // Prevent rapid debounce / bounce
            if (isPaletteOpen()) {
                closeCommandPalette();
            } else {
                openCommandPalette();
            }
        }

        function updateCommandPaletteResults(rawQuery) {
            const q = (rawQuery || '').trim().toLowerCase();
            const resultsContainer = document.getElementById('command-palette-results');
            if (!resultsContainer) return;

            const targetIds = (typeof window.getActiveTargetTaskIds === 'function') ? window.getActiveTargetTaskIds() : (window.selectedTaskIds ? Array.from(window.selectedTaskIds) : []);
            const targetCount = targetIds.length;
            const targetLabel = targetCount > 0 ? ` (${targetCount} selected)` : '';

            const baseCommands = [
                // Orbital Navigation & Phase Snapping
                { 
                    id: 'cmd_orbit_1', 
                    title: `Snap Satellite to Focus Orbit (Inner)${targetLabel}`, 
                    subtitle: targetCount > 0 ? 'Move active satellite into inner sprint ring' : 'Click a satellite on canvas first', 
                    category: 'Orbital Navigation', 
                    icon: 'fa-bullseye', 
                    iconColor: 'text-emerald-400', 
                    shortcut: '1', 
                    action: () => (typeof window.snapSelectedTaskOrbit === 'function' ? window.snapSelectedTaskOrbit('inner') : null)
                },
                { 
                    id: 'cmd_orbit_2', 
                    title: `Snap Satellite to Up Next Orbit (Middle)${targetLabel}`, 
                    subtitle: targetCount > 0 ? 'Move active satellite into middle staging ring' : 'Click a satellite on canvas first', 
                    category: 'Orbital Navigation', 
                    icon: 'fa-angles-right', 
                    iconColor: 'text-amber-400', 
                    shortcut: '2', 
                    action: () => (typeof window.snapSelectedTaskOrbit === 'function' ? window.snapSelectedTaskOrbit('middle') : null)
                },
                { 
                    id: 'cmd_orbit_3', 
                    title: `Snap Satellite to Backlog Orbit (Outer)${targetLabel}`, 
                    subtitle: targetCount > 0 ? 'Move active satellite into outer backlog ring' : 'Click a satellite on canvas first', 
                    category: 'Orbital Navigation', 
                    icon: 'fa-inbox', 
                    iconColor: 'text-slate-400', 
                    shortcut: '3', 
                    action: () => (typeof window.snapSelectedTaskOrbit === 'function' ? window.snapSelectedTaskOrbit('outer') : null)
                },
                { 
                    id: 'cmd_cycle_sat', 
                    title: 'Cycle Next Satellite', 
                    subtitle: 'Advance satellite selection clockwise', 
                    category: 'Orbital Navigation', 
                    icon: 'fa-satellite', 
                    iconColor: 'text-sky-400', 
                    shortcut: 'J', 
                    action: () => (typeof window.cycleSelectedTask === 'function' ? window.cycleSelectedTask(1) : null)
                },
                { 
                    id: 'cmd_cycle_sat_prev', 
                    title: 'Cycle Previous Satellite', 
                    subtitle: 'Advance satellite selection counter-clockwise', 
                    category: 'Orbital Navigation', 
                    icon: 'fa-satellite', 
                    iconColor: 'text-sky-400', 
                    shortcut: 'K', 
                    action: () => (typeof window.cycleSelectedTask === 'function' ? window.cycleSelectedTask(-1) : null)
                },
                { 
                    id: 'cmd_radial_hud', 
                    title: 'Open Quick Radial Action HUD', 
                    subtitle: '6-way radial action menu on selected satellite', 
                    category: 'Orbital Navigation', 
                    icon: 'fa-compass', 
                    iconColor: 'text-purple-400', 
                    shortcut: 'Space', 
                    action: () => (typeof window.openSelectedTaskQuickHUD === 'function' ? window.openSelectedTaskQuickHUD() : null)
                },

                { id: 'view_toggle', title: 'Toggle Canvas / List View', subtitle: 'Switch between orbital canvas and flat table view', category: 'View', icon: 'fa-table-list', iconColor: 'text-sky-400', shortcut: 'L', action: () => (typeof window.toggleListView === 'function' ? window.toggleListView() : null) },
                { id: 'view_sidebar', title: 'Toggle Sidebar Navigation', subtitle: 'Collapse or expand the left sidebar', category: 'View', icon: 'fa-bars', iconColor: 'text-slate-400', shortcut: 'Ctrl+B', action: () => (typeof window.toggleSidebar === 'function' ? window.toggleSidebar() : null) },
                { id: 'view_zoomfit', title: 'Zoom to Fit Entire Universe', subtitle: 'Fit all cores and satellites into view', category: 'View', icon: 'fa-expand', iconColor: 'text-indigo-400', shortcut: 'Z', action: () => (typeof window.zoomToFit === 'function' ? window.zoomToFit() : null) },
                { 
                    id: 'cmd_toggle_canvas_lock', 
                    title: state.isCanvasLocked ? 'Unlock Canvas (Exit Presentation Mode)' : 'Lock Canvas (Presentation & Review Mode)', 
                    subtitle: state.isCanvasLocked ? 'Re-enable drag, drop, and edit capabilities on canvas' : 'Freeze node dragging and quick-add for presentations and reviews', 
                    category: 'View', 
                    icon: state.isCanvasLocked ? 'fa-lock-open' : 'fa-lock', 
                    iconColor: 'text-amber-400', 
                    shortcut: 'Alt+L', 
                    action: () => (typeof window.toggleCanvasLock === 'function' ? window.toggleCanvasLock() : null) 
                },
                {
                    id: 'cmd_toggle_clustering',
                    title: state.orbitalClusteringEnabled !== false ? 'Disable Orbital Clustering' : 'Enable Orbital Clustering',
                    subtitle: state.orbitalClusteringEnabled !== false ? 'Spread all satellites across rings even when density > 8' : 'Condense crowded orbits (>8 tasks) into cluster nodes',
                    category: 'View',
                    icon: 'fa-boxes-stacked',
                    iconColor: 'text-sky-400',
                    shortcut: 'Alt+C',
                    action: () => (typeof window.toggleOrbitalClustering === 'function' ? window.toggleOrbitalClustering() : null)
                },
                {
                    id: 'cmd_filter_inner',
                    title: 'Filter: Focus Active Ring (Inner)',
                    subtitle: 'Dim all outer orbits and spotlight active WIP tasks',
                    category: 'View',
                    icon: 'fa-bullseye',
                    iconColor: 'text-emerald-400',
                    shortcut: 'Shift+1',
                    action: () => (typeof window.toggleFocusFilter === 'function' ? window.toggleFocusFilter('inner') : null)
                },
                {
                    id: 'cmd_filter_middle',
                    title: 'Filter: Focus Up Next Ring (Middle)',
                    subtitle: 'Dim active and backlog orbits to spotlight staging tasks',
                    category: 'View',
                    icon: 'fa-circle-dot',
                    iconColor: 'text-sky-400',
                    shortcut: 'Shift+2',
                    action: () => (typeof window.toggleFocusFilter === 'function' ? window.toggleFocusFilter('middle') : null)
                },
                {
                    id: 'cmd_filter_outer',
                    title: 'Filter: Focus Backlog Ring (Outer)',
                    subtitle: 'Dim inner orbits to focus purely on backlog roadmap',
                    category: 'View',
                    icon: 'fa-inbox',
                    iconColor: 'text-indigo-400',
                    shortcut: 'Shift+3',
                    action: () => (typeof window.toggleFocusFilter === 'function' ? window.toggleFocusFilter('outer') : null)
                },
                {
                    id: 'cmd_filter_blockers',
                    title: 'Filter: Focus Critical Blocker Path',
                    subtitle: 'Spotlight tasks in dependency blocker chains and Blocker Wells',
                    category: 'View',
                    icon: 'fa-lock',
                    iconColor: 'text-rose-400',
                    shortcut: 'Shift+B',
                    action: () => (typeof window.toggleFocusFilter === 'function' ? window.toggleFocusFilter('blockers') : null)
                },
                ...(state.focusFilter ? [{
                    id: 'cmd_clear_filter',
                    title: 'Filter: Clear Isolation Filter',
                    subtitle: 'Restore full visibility to all orbital rings and nodes',
                    category: 'View',
                    icon: 'fa-eye',
                    iconColor: 'text-slate-300',
                    shortcut: 'Esc',
                    action: () => (typeof window.clearFocusFilter === 'function' ? window.clearFocusFilter() : null)
                }] : []),
                ...(typeof window.soloCoreId !== 'undefined' && window.soloCoreId ? [{
                    id: 'cmd_exit_solo',
                    title: 'Exit Solo Core Mode',
                    subtitle: 'Restore full visibility to all active projects and cores',
                    category: 'View',
                    icon: 'fa-globe',
                    iconColor: 'text-amber-400',
                    shortcut: 'Esc',
                    action: () => (typeof window.exitSoloCore === 'function' ? window.exitSoloCore() : null)
                }] : []),
                ...((state.cores || []).filter(c => c.status !== 'Completed').map(c => ({
                    id: `cmd_solo_${c.id}`,
                    title: `Solo Core: ${c.title}`,
                    subtitle: (typeof window.soloCoreId !== 'undefined' && window.soloCoreId === c.id) ? 'Currently isolated (select to exit)' : `Focus camera and isolate "${c.title}"`,
                    category: 'View',
                    icon: (typeof window.soloCoreId !== 'undefined' && window.soloCoreId === c.id) ? 'fa-eye-slash' : 'fa-crosshairs',
                    iconColor: (typeof window.soloCoreId !== 'undefined' && window.soloCoreId === c.id) ? 'text-amber-400' : 'text-sky-400',
                    action: () => {
                        if (typeof window.soloCoreId !== 'undefined' && window.soloCoreId === c.id) {
                            if (typeof window.exitSoloCore === 'function') window.exitSoloCore();
                        } else {
                            if (typeof window.enterSoloCore === 'function') window.enterSoloCore(c.id);
                        }
                    }
                }))),
                // Agile Ceremonies & Telemetry
                { id: 'ceremony_sprint', title: 'Sprint Orbit Ceremony & Planning', subtitle: 'Review sprint progress, target points, and burndown', category: 'Agile', icon: 'fa-flag-checkered', iconColor: 'text-indigo-400', shortcut: 'S', action: () => (typeof window.openSprintModal === 'function' ? window.openSprintModal() : null) },
                { id: 'analytics_telemetry', title: 'Mission Analytics & Telemetry', subtitle: 'Open Mission Control, Flow & Risk Radar', category: 'Telemetry', icon: 'fa-chart-pie', iconColor: 'text-emerald-400', shortcut: 'M', action: () => (typeof window.openDashboard === 'function' ? window.openDashboard() : null) },
                { id: 'briefing_exec', title: 'Executive Mission Briefing', subtitle: 'Generate 1-click summary for standups and syncs', category: 'Agile', icon: 'fa-clipboard-list', iconColor: 'text-amber-400', shortcut: 'B', action: () => (typeof window.openExecutiveBriefing === 'function' ? window.openExecutiveBriefing() : null) },

                // Workspaces Navigation
                {
                    id: 'ws_cycle_next',
                    title: 'Cycle to Next Workspace',
                    subtitle: 'Rotate to next workspace (wraps to start at end)',
                    category: 'Workspaces',
                    icon: 'fa-rotate-right',
                    iconColor: 'text-sky-400',
                    shortcut: 'Tab',
                    action: () => (typeof window.cycleWorkspace === 'function' ? window.cycleWorkspace(1) : null)
                },
                {
                    id: 'ws_cycle_prev',
                    title: 'Cycle to Previous Workspace',
                    subtitle: 'Rotate to previous workspace (reverse wrap)',
                    category: 'Workspaces',
                    icon: 'fa-arrow-rotate-left',
                    iconColor: 'text-slate-400',
                    shortcut: 'Shift+Tab',
                    action: () => (typeof window.cycleWorkspace === 'function' ? window.cycleWorkspace(-1) : null)
                },

                // File & Persistence Commands
                {
                    id: 'file_save_apogee',
                    title: 'Save Workspace to .apogee File',
                    subtitle: 'Save active workspace directly to disk as .apogee',
                    category: 'File & Disk',
                    icon: 'fa-floppy-disk',
                    iconColor: 'text-emerald-400',
                    shortcut: 'Ctrl+S',
                    action: () => (typeof window.quickSaveApogee === 'function' ? window.quickSaveApogee() : null)
                },
                {
                    id: 'file_save_as_apogee',
                    title: 'Save Workspace As... (.apogee)',
                    subtitle: 'Choose a new location and filename on your computer',
                    category: 'File & Disk',
                    icon: 'fa-file-export',
                    iconColor: 'text-sky-400',
                    shortcut: 'Ctrl+Shift+S',
                    action: () => (typeof window.saveApogeeFileAsAction === 'function' ? window.saveApogeeFileAsAction() : null)
                },
                {
                    id: 'file_git_sync',
                    title: 'Git: Sync Workspace & Check Branch Status',
                    subtitle: 'Three-way orbital merge with disk changes & pull updates',
                    category: 'File & Disk',
                    icon: 'fa-code-branch',
                    iconColor: 'text-emerald-400',
                    action: () => (typeof window.quickGitSyncAction === 'function' ? window.quickGitSyncAction() : null)
                },
                {
                    id: 'file_open_apogee',
                    title: 'Open .apogee Project File...',
                    subtitle: 'Open an Apogee project or JSON backup from disk',
                    category: 'File & Disk',
                    icon: 'fa-folder-open',
                    iconColor: 'text-sky-400',
                    shortcut: 'Ctrl+O',
                    action: () => (typeof window.openApogeeFileAction === 'function' ? window.openApogeeFileAction() : null)
                },
                {
                    id: 'file_backup_modal',
                    title: 'Storage, Sync & Backup Vault',
                    subtitle: 'Open Storage & Backup configuration modal',
                    category: 'File & Disk',
                    icon: 'fa-database',
                    iconColor: 'text-slate-400',
                    action: () => (typeof window.openBackup === 'function' ? window.openBackup() : null)
                },
                {
                    id: 'network_toggle_offline',
                    title: 'Toggle Air-Gapped / Offline Mode',
                    subtitle: 'Disable or enable network connectivity and local heuristics',
                    category: 'Network & Security',
                    icon: 'fa-satellite-dish',
                    iconColor: 'text-amber-400',
                    action: () => (typeof window.toggleOfflineMode === 'function' ? window.toggleOfflineMode() : null)
                },

                // Help & System
                { id: 'shortcuts_help', title: 'Keyboard Shortcuts Cheatsheet', subtitle: 'View complete keybindings and gestures reference', category: 'Help', icon: 'fa-keyboard', iconColor: 'text-sky-400', shortcut: '?', action: () => (typeof window.openShortcutsModal === 'function' ? window.openShortcutsModal() : null) },
                { id: 'app_launch_window', title: 'Launch in Standalone App Window', subtitle: 'Pop out Apogee into a dedicated borderless app window', category: 'System', icon: 'fa-window-restore', iconColor: 'text-sky-400', action: () => { if (typeof window.launchInAppMode === 'function') window.launchInAppMode(); } },
                ...(typeof isDesktopApp === 'function' && isDesktopApp() ? [
                    {
                        id: 'desktop_minimize',
                        title: 'Minimize Window',
                        subtitle: 'Minimize Apogee desktop window to panel or dock',
                        category: 'Desktop Window',
                        icon: 'fa-window-minimize',
                        iconColor: 'text-slate-400',
                        action: () => (typeof window.desktopMinimizeWindow === 'function' ? window.desktopMinimizeWindow() : null)
                    },
                    {
                        id: 'desktop_maximize',
                        title: 'Maximize / Restore Window',
                        subtitle: 'Toggle fullscreen or windowed layout',
                        category: 'Desktop Window',
                        icon: 'fa-window-maximize',
                        iconColor: 'text-sky-400',
                        action: () => (typeof window.desktopMaximizeWindow === 'function' ? window.desktopMaximizeWindow() : null)
                    },
                    {
                        id: 'desktop_close',
                        title: 'Quit / Close Apogee',
                        subtitle: 'Safely save active state and close desktop application',
                        category: 'Desktop Window',
                        icon: 'fa-power-off',
                        iconColor: 'text-rose-400',
                        shortcut: 'Ctrl+Q',
                        action: () => (typeof window.desktopCloseWindow === 'function' ? window.desktopCloseWindow() : null)
                    }
                ] : [])
            ];

            let filtered = [];
            if (!q) {
                filtered = baseCommands;
            } else {
                filtered = baseCommands.filter(c => 
                    c.title.toLowerCase().includes(q) || 
                    c.category.toLowerCase().includes(q) || 
                    (c.subtitle && c.subtitle.toLowerCase().includes(q)) ||
                    (c.shortcut && c.shortcut.toLowerCase().includes(q))
                );
            }

            paletteResults = filtered;
            if (paletteSelectedIndex >= paletteResults.length) {
                paletteSelectedIndex = Math.max(0, paletteResults.length - 1);
            }

            renderCommandPaletteRows();
        }


        function renderCommandPaletteRows() {
            const container = document.getElementById('command-palette-results');
            if (!container) return;

            if (paletteResults.length === 0) {
                container.innerHTML = `
                    <div class="py-12 flex flex-col items-center justify-center text-center text-slate-500">
                        <i class="fa-solid fa-satellite-dish text-3xl mb-2.5 opacity-40"></i>
                        <p class="text-xs font-medium">No matching commands, satellites, or cores found</p>
                        <p class="text-[11px] text-slate-600 mt-0.5">Try searching for "view", "sprint", "orbit", or a task title</p>
                    </div>
                `;
                return;
            }

            let html = '';
            let currentCategory = null;

            paletteResults.forEach((item, index) => {
                if (item.category !== currentCategory) {
                    currentCategory = item.category;
                    html += `
                        <div class="px-3 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 select-none">
                            ${escapeHtml(currentCategory)}
                        </div>
                    `;
                }

                const isSelected = index === paletteSelectedIndex;
                const activeClasses = isSelected
                    ? 'bg-sky-500/15 border-sky-500/40 text-white shadow-sm'
                    : 'border-transparent text-slate-300 hover:bg-slate-800/70 hover:text-white';

                html += `
                    <div class="cmd-palette-item flex items-center justify-between px-3 py-2 rounded-xl border transition-all cursor-pointer select-none ${activeClasses}"
                        data-index="${index}"
                        onmouseenter="setPaletteIndex(${index})"
                        onclick="executePaletteItemIndex(${index})">
                        <div class="flex items-center gap-3 min-w-0">
                            <div class="w-7 h-7 rounded-lg bg-slate-800/90 border border-slate-700/60 flex items-center justify-center shrink-0 text-xs">
                                <i class="fa-solid ${item.icon || 'fa-bolt'} ${item.iconColor || 'text-sky-400'}"></i>
                            </div>
                            <div class="min-w-0">
                                <div class="text-xs font-semibold truncate ${isSelected ? 'text-sky-200' : 'text-slate-200'}">
                                    ${escapeHtml(item.title)}
                                </div>
                                ${item.subtitle ? `<div class="text-[10px] text-slate-400 truncate">${escapeHtml(item.subtitle)}</div>` : ''}
                            </div>
                        </div>
                        <div class="shrink-0 ml-3 flex items-center gap-1.5">
                            ${item.shortcut ? `<kbd class="px-1.5 py-0.5 text-[10px] font-mono font-medium text-slate-400 bg-slate-800/90 border border-slate-700/80 rounded">${escapeHtml(item.shortcut)}</kbd>` : ''}
                            ${isSelected ? `<i class="fa-solid fa-arrow-turn-down text-[10px] text-sky-400 ml-1"></i>` : ''}
                        </div>
                    </div>
                `;
            });

            container.innerHTML = html;

            const activeEl = container.querySelector(`[data-index="${paletteSelectedIndex}"]`);
            if (activeEl) {
                activeEl.scrollIntoView({ block: 'nearest' });
            }
        }

        function setPaletteIndex(index) {
            paletteSelectedIndex = index;
            const items = document.querySelectorAll('.cmd-palette-item');
            items.forEach(el => {
                const idx = parseInt(el.getAttribute('data-index'));
                if (idx === paletteSelectedIndex) {
                    el.className = "cmd-palette-item flex items-center justify-between px-3 py-2 rounded-xl border transition-all cursor-pointer select-none bg-sky-500/15 border-sky-500/40 text-white shadow-sm";
                } else {
                    el.className = "cmd-palette-item flex items-center justify-between px-3 py-2 rounded-xl border transition-all cursor-pointer select-none border-transparent text-slate-300 hover:bg-slate-800/70 hover:text-white";
                }
            });
        }

        function navigatePalette(direction) {
            if (paletteResults.length === 0) return;
            paletteSelectedIndex = (paletteSelectedIndex + direction + paletteResults.length) % paletteResults.length;
            renderCommandPaletteRows();
        }

        function executePaletteItemIndex(index) {
            if (index >= 0 && index < paletteResults.length) {
                const item = paletteResults[index];
                closeCommandPalette();
                if (typeof item.action === 'function') {
                    item.action();
                }
            }
        }

        function executePaletteSelected() {
            executePaletteItemIndex(paletteSelectedIndex);
        }

        // Global exports for inline HTML attributes

if (typeof window !== "undefined") {
    window.isPaletteOpen = isPaletteOpen;
    window.openCommandPalette = openCommandPalette;
    window.closeCommandPalette = closeCommandPalette;
    window.toggleCommandPalette = toggleCommandPalette;
    window.updateCommandPaletteResults = updateCommandPaletteResults;
    window.renderCommandPaletteRows = renderCommandPaletteRows;
    window.setPaletteIndex = setPaletteIndex;
    window.navigatePalette = navigatePalette;
    window.executePaletteItemIndex = executePaletteItemIndex;
    window.executePaletteSelected = executePaletteSelected;
}

export {
    isPaletteOpen,
    openCommandPalette,
    closeCommandPalette,
    toggleCommandPalette,
    updateCommandPaletteResults,
    renderCommandPaletteRows,
    setPaletteIndex,
    navigatePalette,
    executePaletteItemIndex,
    executePaletteSelected
};
