/**
 * Cosmic Decay & Event Horizon Auto-Pruning.
 * Detects dormant backlog tasks (>30 days) and handles sweeping into Vault.
 */

import { state } from "../core/state.js";
import { escapeHtml, showToast } from "../core/utils.js";

        /* --- PHASE 3.2: COSMIC DECAY & EVENT HORIZON AUTO-PRUNING --- */
        function getTaskDecayInfo(task) {
            if (!task || !state.tasks) {
                return { isDecayed: false, isExtreme: false, daysInactive: 0, decayProgress: 0, thresholdDays: 30 };
            }
            if (state.eventHorizonEnabled === false) {
                return { isDecayed: false, isExtreme: false, daysInactive: 0, decayProgress: 0, thresholdDays: state.eventHorizonDays || 30 };
            }
            // Cosmic decay only affects outer backlog tasks that are active (not completed/cancelled/archived)
            if (task.phase !== 'outer' || task.status === 'Completed' || task.status === 'Cancelled' || task.status === 'Archived') {
                return { isDecayed: false, isExtreme: false, daysInactive: 0, decayProgress: 0, thresholdDays: state.eventHorizonDays || 30 };
            }

            const thresholdDays = parseInt(state.eventHorizonDays, 10) || 30;

            let lastTime = task.createdAt ? new Date(task.createdAt).getTime() : 0;
            if (task.lastTouchedAt) {
                const tTime = new Date(task.lastTouchedAt).getTime();
                if (!isNaN(tTime)) lastTime = Math.max(lastTime, tTime);
            }
            if (task.updates && Array.isArray(task.updates) && task.updates.length > 0) {
                task.updates.forEach(u => {
                    if (u.date) {
                        const ut = new Date(u.date).getTime();
                        if (!isNaN(ut)) lastTime = Math.max(lastTime, ut);
                    }
                });
            }

            if (!lastTime || isNaN(lastTime)) {
                return { isDecayed: false, isExtreme: false, daysInactive: 0, decayProgress: 0, thresholdDays };
            }

            const diffMs = Date.now() - lastTime;
            const daysInactive = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));

            if (daysInactive >= thresholdDays) {
                const decayProgress = Math.min(1.0, (daysInactive - thresholdDays) / Math.max(1, thresholdDays));
                return {
                    isDecayed: true,
                    isExtreme: daysInactive >= (thresholdDays * 2),
                    daysInactive,
                    decayProgress,
                    thresholdDays,
                    lastActivityDate: new Date(lastTime).toISOString()
                };
            }

            return { isDecayed: false, isExtreme: false, daysInactive, decayProgress: 0, thresholdDays };
        }

        function reenergizeTask(taskId) {
            const task = state.tasks.find(t => t.id === taskId);
            if (!task) return;
            const nowIso = new Date().toISOString();
            task.lastTouchedAt = nowIso;
            if (!task.updates) task.updates = [];
            task.updates.push({
                date: nowIso,
                text: "⚡ Re-energized satellite: Restored from Event Horizon back to active orbit."
            });
            saveWorkspace();
            restartSimulation(0.3);
            if (isListView) renderListView();
            renderInspectorEventHorizon(task);
            showToast(`"${task.title}" re-energized!`, "fa-bolt", "text-amber-400");
        }

        function vaporizeTaskToVault(taskId) {
            const task = state.tasks.find(t => t.id === taskId);
            if (!task) return;
            const preSaveBlocked = new Map(state.tasks.map(t => [t.id, isTaskBlocked(t)]));
            task.status = 'Archived';
            task.archivedAt = new Date().toISOString();
            if (!task.updates) task.updates = [];
            task.updates.push({
                date: new Date().toISOString(),
                text: "📦 Archived to Vault via Event Horizon auto-pruning."
            });
            const unblockedTasks = evaluateTaskUnblocking(preSaveBlocked);
            saveWorkspace();
            restartSimulation(0.3);
            if (isListView) renderListView();
            triggerUnblockPing(unblockedTasks);
            showToast(`"${task.title}" archived to Vault.`, "fa-box-archive", "text-purple-400");
        }

        function sweepColdSatellitesToVault() {
            const coldTasks = state.tasks.filter(t => getTaskDecayInfo(t).isDecayed);
            if (coldTasks.length === 0) {
                showToast("No cold orbiters in Event Horizon.", "fa-circle-check", "text-slate-400");
                return 0;
            }
            const count = coldTasks.length;
            const preSaveBlocked = new Map(state.tasks.map(t => [t.id, isTaskBlocked(t)]));
            const nowIso = new Date().toISOString();
            coldTasks.forEach(task => {
                task.status = 'Archived';
                task.archivedAt = nowIso;
                if (!task.updates) task.updates = [];
                task.updates.push({
                    date: nowIso,
                    text: "📦 Bulk archived to Vault via Event Horizon sweep."
                });
            });
            const unblockedTasks = evaluateTaskUnblocking(preSaveBlocked);
            saveWorkspace();
            restartSimulation(0.3);
            if (isListView) renderListView();
            if (typeof renderEventHorizonSettings === 'function') renderEventHorizonSettings();
            triggerUnblockPing(unblockedTasks);
            showToast(`Archived ${count} cold orbiter${count > 1 ? 's' : ''} to Vault.`, "fa-box-archive", "text-purple-400");
            return count;
        }

        function reenergizeAllColdSatellites() {
            const coldTasks = state.tasks.filter(t => getTaskDecayInfo(t).isDecayed);
            if (coldTasks.length === 0) {
                showToast("No cold orbiters to re-energize.", "fa-circle-check", "text-slate-400");
                return 0;
            }
            const count = coldTasks.length;
            const nowIso = new Date().toISOString();
            coldTasks.forEach(task => {
                task.lastTouchedAt = nowIso;
                if (!task.updates) task.updates = [];
                task.updates.push({
                    date: nowIso,
                    text: "⚡ Re-energized satellite: Restored from Event Horizon back to active orbit."
                });
            });
            saveWorkspace();
            restartSimulation(0.3);
            if (isListView) renderListView();
            if (typeof renderEventHorizonSettings === 'function') renderEventHorizonSettings();
            showToast(`Re-energized ${count} satellite${count > 1 ? 's' : ''}!`, "fa-bolt", "text-amber-400");
            return count;
        }

        function toggleEventHorizon(forceState = null) {
            state.eventHorizonEnabled = (forceState !== null) ? forceState : !(state.eventHorizonEnabled !== false);
            const sideToggle = document.getElementById('event-horizon-toggle');
            if (sideToggle) sideToggle.checked = state.eventHorizonEnabled;
            const modalToggle = document.getElementById('eh-settings-toggle');
            if (modalToggle) modalToggle.checked = state.eventHorizonEnabled;
            saveWorkspace();
            restartSimulation(0.2);
            if (isListView) renderListView();
            if (typeof renderEventHorizonSettings === 'function') renderEventHorizonSettings();
            showToast(state.eventHorizonEnabled ? "Event Horizon Auto-Pruning Enabled" : "Event Horizon Disabled", "fa-meteor", "text-purple-400");
        }

        function updateEventHorizonDays(days) {
            const val = parseInt(days, 10);
            if (!isNaN(val) && val > 0) {
                state.eventHorizonDays = val;
                saveWorkspace();
                restartSimulation(0.2);
                if (isListView) renderListView();
                if (typeof renderEventHorizonSettings === 'function') renderEventHorizonSettings();
                showToast(`Decay threshold set to ${val} days`, "fa-clock-rotate-left", "text-purple-400");
            }
        }

        function renderInspectorEventHorizon(task) {
            const card = document.getElementById('inspect-event-horizon-card');
            if (!card) return;
            if (!task || task.status === 'Completed' || task.status === 'Cancelled' || task.status === 'Archived') {
                card.classList.add('hidden');
                card.innerHTML = '';
                return;
            }
            const decay = getTaskDecayInfo(task);
            if (!decay.isDecayed) {
                card.classList.add('hidden');
                card.innerHTML = '';
                return;
            }

            card.classList.remove('hidden');
            card.innerHTML = `
                <div class="p-3.5 bg-gradient-to-br from-indigo-950/90 via-purple-950/80 to-slate-900 border border-purple-500/60 rounded-xl space-y-2.5 shadow-2xl backdrop-blur-md">
                    <div class="flex items-center justify-between gap-2">
                        <div class="flex items-center gap-2 font-bold text-xs text-purple-300">
                            <i class="fa-solid fa-snowflake text-indigo-300 animate-pulse"></i>
                            <span>Cosmic Decay Alert (${decay.daysInactive} Days Untouched)</span>
                        </div>
                        <span class="px-2 py-0.5 rounded-full border text-[10px] font-bold bg-purple-900/60 border-purple-400/50 text-purple-200">
                            Drifting at Event Horizon
                        </span>
                    </div>
                    <p class="text-[11px] text-slate-300 leading-relaxed">
                        This backlog orbiter has remained dormant past the ${decay.thresholdDays}-day decay threshold. You can restore it to active orbit or cleanly archive it to the Vault.
                    </p>
                    <div class="flex items-center gap-2 pt-1">
                        <button type="button" data-decay-action="reenergize" data-task-id="${escapeHtml(task.id)}" class="decay-action-btn flex-1 py-1.5 px-3 bg-amber-600/90 hover:bg-amber-500 text-white rounded-lg text-xs font-bold transition-all shadow flex items-center justify-center gap-1.5 cursor-pointer">
                            <i class="fa-solid fa-bolt text-amber-200"></i> Re-energize Orbit
                        </button>
                        <button type="button" data-decay-action="archive" data-task-id="${escapeHtml(task.id)}" class="decay-action-btn flex-1 py-1.5 px-3 bg-purple-900/90 hover:bg-purple-800 text-white border border-purple-600/60 rounded-lg text-xs font-bold transition-all shadow flex items-center justify-center gap-1.5 cursor-pointer">
                            <i class="fa-solid fa-box-archive text-purple-300"></i> Archive to Vault
                        </button>
                    </div>
                </div>
            `;
            if (!card._delegatedDecayClick) {
                card._delegatedDecayClick = true;
                card.addEventListener('click', (e) => {
                    const btn = e.target.closest('.decay-action-btn');
                    if (!btn) return;
                    const tid = btn.dataset.taskId;
                    if (btn.dataset.decayAction === 'reenergize') reenergizeTask(tid);
                    else if (btn.dataset.decayAction === 'archive') {
                        vaporizeTaskToVault(tid);
                        if (typeof closeInspector === 'function') closeInspector();
                        else if (typeof window !== 'undefined' && typeof window.closeInspector === 'function') window.closeInspector();
                    }
                });
            }
        }

if (typeof window !== "undefined") {
    window.getTaskDecayInfo = getTaskDecayInfo;
    window.reenergizeTask = reenergizeTask;
    window.vaporizeTaskToVault = vaporizeTaskToVault;
    window.sweepColdSatellitesToVault = sweepColdSatellitesToVault;
    window.reenergizeAllColdSatellites = reenergizeAllColdSatellites;
    window.toggleEventHorizon = toggleEventHorizon;
    window.updateEventHorizonDays = updateEventHorizonDays;
    window.renderInspectorEventHorizon = renderInspectorEventHorizon;
}

export {
    getTaskDecayInfo,
    reenergizeTask,
    vaporizeTaskToVault,
    sweepColdSatellitesToVault,
    reenergizeAllColdSatellites,
    toggleEventHorizon,
    updateEventHorizonDays,
    renderInspectorEventHorizon
};

