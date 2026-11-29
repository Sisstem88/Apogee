/**
 * Tabular High-Density Flat List View.
 * Displays Cores & Tasks with priority badges, moons, and decay indicators.
 */

import { state } from "../core/state.js";
import { escapeHtml } from "../core/utils.js";

export let isListView = false;

let canvasDisplayTimeout = null;
let listViewDisplayTimeout = null;

export function toggleListView(showList = null) {
    const current = (typeof window !== 'undefined' && typeof window.isListView === 'boolean') ? window.isListView : isListView;
    const target = (typeof showList === 'boolean') ? showList : !current;

    isListView = target;
    if (typeof window !== 'undefined') {
        window.isListView = target;
    }

    const toggle = document.getElementById('view-mode-toggle');
    if (toggle && toggle.checked !== target) {
        toggle.checked = target;
    }

    const orbitBtn = document.getElementById('radar-view-orbit-btn');
    const listBtn = document.getElementById('radar-view-list-btn');
    if (orbitBtn) orbitBtn.classList.toggle('is-active', !target);
    if (listBtn) listBtn.classList.toggle('is-active', target);

    if (canvasDisplayTimeout) clearTimeout(canvasDisplayTimeout);
    if (listViewDisplayTimeout) clearTimeout(listViewDisplayTimeout);

    const hud = document.getElementById('canvas-hud');
    const minimapHud = document.getElementById('minimap-hud');
    const canvasContainer = document.getElementById('canvas-container');
    const listViewContainer = document.getElementById('list-view-container');

    if (target) {
        if (canvasContainer) {
            canvasContainer.style.opacity = '0';
            canvasDisplayTimeout = setTimeout(() => {
                if (window.isListView) {
                    canvasContainer.style.display = 'none';
                }
            }, 300);
        }
        if (listViewContainer) {
            listViewContainer.style.display = 'block';
            listViewDisplayTimeout = setTimeout(() => {
                if (window.isListView) {
                    listViewContainer.style.opacity = '1';
                }
            }, 10);
        }
        if (hud) hud.style.display = 'none';
        if (minimapHud) minimapHud.style.display = 'none';
        if (typeof window.updateCanvasEmptyState === 'function') window.updateCanvasEmptyState();
        renderListView();
    } else {
        if (listViewContainer) {
            listViewContainer.style.opacity = '0';
            listViewDisplayTimeout = setTimeout(() => {
                if (!window.isListView) {
                    listViewContainer.style.display = 'none';
                }
            }, 300);
        }
        if (canvasContainer) {
            canvasContainer.style.display = 'block';
            canvasDisplayTimeout = setTimeout(() => {
                if (!window.isListView) {
                    canvasContainer.style.opacity = '1';
                }
            }, 10);
        }
        if (hud) hud.style.display = 'flex';
        if (minimapHud) minimapHud.style.display = 'flex';
        if (typeof window.updateCanvasEmptyState === 'function') window.updateCanvasEmptyState();
        if (typeof window.restartSimulation === 'function') window.restartSimulation();
        if (typeof window.wakeRenderLoop === 'function') window.wakeRenderLoop();
        if (typeof window.zoomToFit === 'function') setTimeout(window.zoomToFit, 100);
    }
}

export function renderListView() {
    const visibleCores = (state.cores || []).filter(c => c.status !== 'Archived');
    const activeTasksLocal = (state.tasks || []).filter(t => 
        t.status !== 'Archived' && 
        Array.isArray(t.coreIds) && 
        t.coreIds.some(cid => visibleCores.find(c => c.id === cid))
    );

    const currentSearchQuery = (window.currentSearchQuery || '').trim();
    const activeFacet = window.activeFacet || 'all';
    const hasFilter = currentSearchQuery !== '' || activeFacet !== 'all';
    
    const matches = (item, isCore) => {
        if (typeof window.matchesFilter === 'function') {
            return window.matchesFilter(item, isCore);
        }
        return true;
    };

    const displayCores = hasFilter ? visibleCores.filter(c => matches(c, true)) : visibleCores;
    const displayTasks = hasFilter ? activeTasksLocal.filter(t => matches(t, false)) : activeTasksLocal;

    const noCoresMsg = hasFilter ? `No cores matching filters.` : `No active cores found.`;
    const noTasksMsg = hasFilter ? `No tasks matching filters.` : `No active tasks found.`;

    const coresTable = document.getElementById('list-view-cores');
    if (coresTable) {
        coresTable.innerHTML = displayCores.map(c => {
            const urgency = typeof window.getUrgencyClass === 'function' ? window.getUrgencyClass(c) : '';
            const urgencyBadge = urgency === 'urgency-overdue' ? `<span class="ml-2 px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-900/50 text-rose-400 border border-rose-700/50 uppercase tracking-wider"><i class="fa-solid fa-circle-exclamation mr-0.5"></i> Overdue</span>` : (urgency === 'urgency-due-soon' ? `<span class="ml-2 px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-900/50 text-amber-400 border border-amber-700/50 uppercase tracking-wider"><i class="fa-solid fa-clock mr-0.5"></i> Due Soon</span>` : '');
            return `
            <tr class="hover:bg-slate-800/80 transition-colors">
                <td class="px-4 py-3 font-bold text-white flex items-center">${escapeHtml(c.title)}${urgencyBadge}</td>
                <td class="px-4 py-3 text-sky-300 text-xs">${escapeHtml(c.category || '--')}</td>
                <td class="px-4 py-3 text-xs">${escapeHtml(c.status)}</td>
                <td class="px-4 py-3 text-xs">${escapeHtml(c.owner || '--')}</td>
                <td class="px-4 py-3 text-xs">${c.linkedCores ? c.linkedCores.length : 0} links</td>
                <td class="px-4 py-3"><button type="button" data-inspect-type="core" data-inspect-id="${escapeHtml(c.id)}" class="list-inspect-btn text-xs bg-sky-600 hover:bg-sky-500 text-white px-2 py-1 rounded shadow cursor-pointer">Inspect</button></td>
            </tr>
            `;
        }).join('') || `<tr><td colspan="6" class="p-4 text-center text-slate-500 italic text-sm">${noCoresMsg}</td></tr>`;
        if (!coresTable._delegatedInspectClick) {
            coresTable._delegatedInspectClick = true;
            coresTable.addEventListener('click', (e) => {
                const btn = e.target.closest('.list-inspect-btn');
                if (!btn) return;
                const item = state.cores.find(i => i.id === btn.dataset.inspectId);
                if (item && typeof window.openInspector === 'function') window.openInspector(item, 'core');
            });
        }
    }

    const tasksTable = document.getElementById('list-view-tasks');
    if (tasksTable) {
        tasksTable.innerHTML = displayTasks.map(t => {
            let oeiStr = t.oeiFib ? `<span class="font-bold text-blue-300">${Number(t.oeiFib) || escapeHtml(t.oeiFib)} pts</span>` : '--';
            const urgency = typeof window.getUrgencyClass === 'function' ? window.getUrgencyClass(t) : '';
            let badges = '';
            
            if (t.status === 'Completed') {
                badges += `<span class="ml-2 px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-900/50 text-emerald-400 border border-emerald-700/50 uppercase tracking-wider"><i class="fa-solid fa-circle-check mr-0.5"></i> Completed</span>`;
            } else {
                if (urgency === 'urgency-overdue') badges += `<span class="ml-2 px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-900/50 text-rose-400 border border-rose-700/50 uppercase tracking-wider"><i class="fa-solid fa-circle-exclamation mr-0.5"></i> Overdue</span>`;
                if (urgency === 'urgency-due-soon') badges += `<span class="ml-2 px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-900/50 text-amber-400 border border-amber-700/50 uppercase tracking-wider"><i class="fa-solid fa-clock mr-0.5"></i> Due Soon</span>`;
                
                if (t.status === 'On Hold') {
                    badges += `<span class="ml-2 px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-700/50 text-slate-300 border border-slate-600/50 uppercase tracking-wider"><i class="fa-solid fa-circle-pause mr-0.5"></i> On Hold</span>`;
                }
                const isBlocked = typeof window.isTaskBlocked === 'function' && window.isTaskBlocked(t);
                if (isBlocked && t.status !== 'Cancelled' && t.status !== 'Blocked' && t.status !== 'On Hold') {
                    badges += `<span class="ml-2 px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-800 text-rose-400 border border-slate-700 uppercase tracking-wider"><i class="fa-solid fa-lock mr-0.5"></i> Blocked by Dep</span>`;
                }
            }

            let moonBadge = '';
            if (t.moons && t.moons.length > 0) {
                const doneCount = t.moons.filter(m => m.completed).length;
                const allDone = (doneCount === t.moons.length);
                const badgeColor = allDone ? 'bg-emerald-950/70 text-emerald-300 border-emerald-700/50' : 'bg-indigo-950/70 text-indigo-300 border-indigo-700/50';
                moonBadge = `<span class="ml-2 px-1.5 py-0.5 rounded text-[9px] font-bold border ${badgeColor} inline-flex items-center gap-1" title="${doneCount}/${t.moons.length} Moons Completed"><i class="fa-solid fa-moon text-[7px]"></i> ${doneCount}/${t.moons.length}</span>`;
            }

            let decayBadge = '';
            if (typeof window.getTaskDecayInfo === 'function') {
                const decay = window.getTaskDecayInfo(t);
                if (decay && decay.isDecayed) {
                    decayBadge = `<span class="ml-2 px-1.5 py-0.5 rounded text-[9px] font-bold bg-purple-950/70 text-purple-300 border border-purple-700/50 uppercase tracking-wider inline-flex items-center gap-1" title="Cosmic Decay: untouched for ${decay.daysInactive} days"><i class="fa-solid fa-snowflake text-[8px] text-cyan-300"></i> Decayed (${decay.daysInactive}d)</span>`;
                }
            }

            let multiCoreBadge = '';
            if (t.coreIds && t.coreIds.length > 1) {
                const coreNames = t.coreIds.map(cid => state.cores.find(c => c.id === cid)?.title).filter(Boolean);
                multiCoreBadge = `<span class="ml-2 px-1.5 py-0.5 rounded text-[9px] font-bold bg-purple-950/70 text-purple-300 border border-purple-700/50 inline-flex items-center gap-1" title="Shared Cores: ${escapeHtml(coreNames.join(' + '))}"><i class="fa-solid fa-satellite-dish text-[8px] text-purple-300"></i> ${coreNames.length} Cores</span>`;
            }
            
            return `
            <tr class="hover:bg-slate-800/80 transition-colors">
                <td class="px-4 py-3"><span class="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-[10px] uppercase">${escapeHtml(t.type || 'Task')}</span></td>
                <td class="px-4 py-3 font-semibold text-white flex items-center">${escapeHtml(t.title)}${badges}${moonBadge}${decayBadge}${multiCoreBadge}</td>
                <td class="px-4 py-3 text-sky-300 text-xs">${escapeHtml(t.category || '--')}</td>
                <td class="px-4 py-3 text-xs">${escapeHtml(t.status)}</td>
                <td class="px-4 py-3 text-xs capitalize">${escapeHtml(t.phase)}</td>
                <td class="px-4 py-3 text-xs">${oeiStr}</td>
                <td class="px-4 py-3"><button type="button" data-inspect-type="task" data-inspect-id="${escapeHtml(t.id)}" class="list-inspect-btn text-xs bg-sky-600 hover:bg-sky-500 text-white px-2 py-1 rounded shadow cursor-pointer">Inspect</button></td>
            </tr>
            `;
        }).join('') || `<tr><td colspan="7" class="p-4 text-center text-slate-500 italic text-sm">${noTasksMsg}</td></tr>`;
        if (!tasksTable._delegatedInspectClick) {
            tasksTable._delegatedInspectClick = true;
            tasksTable.addEventListener('click', (e) => {
                const btn = e.target.closest('.list-inspect-btn');
                if (!btn) return;
                const item = state.tasks.find(i => i.id === btn.dataset.inspectId);
                if (item && typeof window.openInspector === 'function') window.openInspector(item, 'task');
            });
        }
    }
}

if (typeof window !== "undefined") {
    window.toggleListView = toggleListView;
    window.renderListView = renderListView;
    window.isListView = isListView;
}

export default {
    toggleListView,
    renderListView
};
