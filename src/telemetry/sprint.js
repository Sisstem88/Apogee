/**
 * Sprint Cycles, Ceremonies & Burndown Analytics.
 * Handles sprint lifecycle, velocity historical records, and Chart.js burndown trajectories.
 */

import { state, createDefaultSprint, updateSprintUI } from "../core/state.js";
import { escapeHtml, showToast } from "../core/utils.js";

        /* --- 5. SPRINT CYCLES & CEREMONY --- */
        function openSprintModal() {
            closeAllNavModals();
            state.sprint = state.sprint || createDefaultSprint();
            state.sprintHistory = Array.isArray(state.sprintHistory) ? state.sprintHistory : [];
            updateSprintUI();
            renderSprintModalContent();
            document.getElementById('sprint-modal').classList.remove('hidden');
        }

        function closeSprintModal() {
            document.getElementById('sprint-modal').classList.add('hidden');
        }

        function getCurrentSprintTasks() {
            const sprintNum = state.sprint?.number || 1;
            return (state.tasks || []).filter(t => !t.sprintCompleted || t.sprintCompleted === sprintNum);
        }

        function resetSprintCycle() {
            if (!confirm("Reset sprint cycle back to Sprint 1 for this workspace?")) return;
            state.sprint = createDefaultSprint();
            state.sprintHistory = [];
            if (state.tasks) {
                state.tasks.forEach(t => { delete t.sprintCompleted; });
            }
            saveWorkspace();
            updateSprintUI();
            renderSprintModalContent();
            showToast("Sprint cycle reset to Sprint 1.", "fa-arrow-rotate-left", "text-sky-400");
        }

        function editSprintNumber() {
            const current = state.sprint?.number || 1;
            const openPromptFn = typeof openCelestialPrompt === 'function' ? openCelestialPrompt : (typeof window !== 'undefined' ? window.openCelestialPrompt : null);
            if (typeof openPromptFn === 'function') {
                openPromptFn({
                    title: 'Sprint Cycle',
                    subtitle: 'Set active sprint ceremony number',
                    label: 'Set sprint number:',
                    icon: 'fa-flag-checkered',
                    defaultValue: String(current),
                    placeholder: '1',
                    confirmText: 'Set Sprint',
                    confirmIcon: 'fa-check',
                    onConfirm: (input) => {
                        const num = parseInt(input);
                        if (!isNaN(num) && num >= 1) {
                            state.sprint = state.sprint || createDefaultSprint();
                            state.sprint.number = num;
                            saveWorkspace();
                            updateSprintUI();
                            renderSprintModalContent();
                            showToast(`Sprint number set to Sprint ${num}.`, "fa-check", "text-emerald-400");
                        } else {
                            showToast("Please enter a valid sprint number (1 or greater).", "fa-triangle-exclamation", "text-amber-400");
                        }
                    }
                });
                return;
            }

            const input = prompt("Set sprint number:", current);
            if (input === null) return;
            const num = parseInt(input);
            if (!isNaN(num) && num >= 1) {
                state.sprint = state.sprint || createDefaultSprint();
                state.sprint.number = num;
                saveWorkspace();
                updateSprintUI();
                renderSprintModalContent();
                showToast(`Sprint number set to Sprint ${num}.`, "fa-check", "text-emerald-400");
            } else {
                showToast("Please enter a valid sprint number (1 or greater).", "fa-triangle-exclamation", "text-amber-400");
            }
        }

        function clearSprintHistory() {
            if (!confirm("Clear sprint history log for this workspace?")) return;
            state.sprintHistory = [];
            saveWorkspace();
            renderSprintModalContent();
            showToast("Sprint history cleared.", "fa-trash-can", "text-slate-400");
        }

        function renderSprintModalContent() {
            const container = document.getElementById('sprint-modal-content');
            if (!container) return;

            const tasks = getCurrentSprintTasks();
            const completed = tasks.filter(t => t.status === 'Completed');
            const inFlight = tasks.filter(t => t.status !== 'Completed' && t.status !== 'Cancelled');
            const totalPoints = tasks.reduce((acc, t) => acc + (parseInt(t.oeiFib) || 1), 0);
            const completedPoints = completed.reduce((acc, t) => acc + (parseInt(t.oeiFib) || 1), 0);
            const inFlightPoints = inFlight.reduce((acc, t) => acc + (parseInt(t.oeiFib) || 1), 0);
            const pct = totalPoints > 0 ? Math.round((completedPoints / totalPoints) * 100) : 0;

            let historyRows = '';
            if (state.sprintHistory.length > 0) {
                historyRows = state.sprintHistory.map(h => `
                    <tr class="border-t border-slate-700/60 text-xs">
                        <td class="px-3 py-2 font-bold text-white">Sprint ${h.number}</td>
                        <td class="px-3 py-2 text-slate-400 font-mono text-[11px]">${h.startDate} → ${h.endDate}</td>
                        <td class="px-3 py-2 font-bold text-emerald-400 font-mono">${h.completedPoints || h.velocity || 0} pts</td>
                        <td class="px-3 py-2 text-slate-300">${h.completedCount || 0} done / ${h.rolloverCount || 0} carried</td>
                    </tr>
                `).join('');
            } else {
                historyRows = `<tr><td colspan="4" class="px-3 py-4 text-center text-xs text-slate-500 italic">No historical sprint cycles completed yet.</td></tr>`;
            }

            container.innerHTML = `
                <div class="bg-slate-800/80 border border-indigo-500/40 rounded-xl p-4 space-y-3 shadow-inner">
                    <div class="flex items-center justify-between">
                        <div>
                            <div class="flex items-center gap-2">
                                <span class="text-xs font-bold uppercase tracking-wider text-indigo-300">Active Orbit Cycle</span>
                                <button type="button" onclick="editSprintNumber()" title="Edit Sprint Number" class="text-[10px] text-slate-400 hover:text-sky-300 px-1.5 py-0.5 rounded bg-slate-900/60 hover:bg-slate-900 border border-slate-700/60 transition-colors flex items-center gap-1">
                                    <i class="fa-solid fa-pen text-[9px]"></i> Edit
                                </button>
                            </div>
                            <h3 class="text-lg font-bold font-display text-white">Sprint ${state.sprint.number}</h3>
                        </div>
                        <div class="text-right">
                            <span class="text-xs font-mono text-slate-400">${state.sprint.startDate} to ${state.sprint.endDate}</span>
                            <div class="text-xs font-bold text-sky-400 mt-0.5">${completedPoints} / ${totalPoints} OEi Points (${pct}%)</div>
                        </div>
                    </div>

                    <div class="w-full bg-slate-900 rounded-full h-2.5 overflow-hidden border border-slate-700">
                        <div class="bg-gradient-to-r from-sky-500 to-emerald-500 h-full transition-all duration-500" style="width: ${pct}%"></div>
                    </div>

                    <div class="grid grid-cols-3 gap-2 pt-1 text-center">
                        <div class="bg-slate-900/80 p-2 rounded-lg border border-slate-700/70">
                            <div class="text-xs font-bold text-emerald-400 font-mono text-base">${completed.length}</div>
                            <div class="text-[10px] text-slate-400 uppercase font-semibold">Completed</div>
                        </div>
                        <div class="bg-slate-900/80 p-2 rounded-lg border border-slate-700/70">
                            <div class="text-xs font-bold text-sky-400 font-mono text-base">${inFlight.length}</div>
                            <div class="text-[10px] text-slate-400 uppercase font-semibold">In-Flight</div>
                        </div>
                        <div class="bg-slate-900/80 p-2 rounded-lg border border-slate-700/70">
                            <div class="text-xs font-bold text-amber-400 font-mono text-base">${inFlightPoints}</div>
                            <div class="text-[10px] text-slate-400 uppercase font-semibold">Rollover Pts</div>
                        </div>
                    </div>
                </div>

                <div class="space-y-2">
                    <button type="button" onclick="completeSprintCeremony()" class="w-full bg-gradient-to-r from-indigo-600 hover:from-indigo-500 to-sky-600 hover:to-sky-500 text-white font-bold py-3 px-4 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 hover:scale-[1.01]">
                        <i class="fa-solid fa-flag-checkered text-lg"></i> Complete Orbit Ceremony & Advance to Sprint ${state.sprint.number + 1}
                    </button>
                    <div class="flex items-center justify-between pt-1">
                        <button type="button" onclick="resetSprintCycle()" class="text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 border border-rose-500/30">
                            <i class="fa-solid fa-arrow-rotate-left text-[10px]"></i> Reset to Sprint 1
                        </button>
                        <p class="text-[11px] text-slate-400 text-right leading-relaxed flex-1 ml-3">
                            Completing the orbit logs velocity to history, records points burned, and rolls remaining tasks smoothly into the next cycle.
                        </p>
                    </div>
                </div>

                <div class="space-y-2 pt-2 border-t border-slate-700/80">
                    <div class="flex items-center justify-between">
                        <h4 class="text-xs font-bold font-display text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                            <i class="fa-solid fa-timeline text-indigo-400"></i> Sprint History & Velocity Log
                        </h4>
                        ${state.sprintHistory.length > 0 ? `
                            <button type="button" onclick="clearSprintHistory()" class="text-[10px] text-slate-400 hover:text-rose-400 transition-colors">
                                Clear History
                            </button>
                        ` : ''}
                    </div>
                    <div class="bg-slate-900/90 border border-slate-700 rounded-lg overflow-hidden shadow-inner max-h-48 overflow-y-auto">
                        <table class="w-full text-left">
                            <thead class="bg-slate-950 text-slate-400 text-[10px] uppercase font-semibold sticky top-0">
                                <tr>
                                    <th class="px-3 py-2">Cycle</th>
                                    <th class="px-3 py-2">Timeline</th>
                                    <th class="px-3 py-2">Velocity</th>
                                    <th class="px-3 py-2">Deliverables</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-slate-800">
                                ${historyRows}
                            </tbody>
                        </table>
                    </div>
                </div>
            `;
        }

        function completeSprintCeremony() {
            const tasks = getCurrentSprintTasks();
            const completed = tasks.filter(t => t.status === 'Completed');
            const inFlight = tasks.filter(t => t.status !== 'Completed' && t.status !== 'Cancelled');
            const plannedPoints = tasks.reduce((acc, t) => acc + (parseInt(t.oeiFib) || 1), 0);
            const completedPoints = completed.reduce((acc, t) => acc + (parseInt(t.oeiFib) || 1), 0);

            // Stamp completed tasks with current sprint number so they don't compound into future sprints
            completed.forEach(t => {
                t.sprintCompleted = state.sprint.number;
            });

            state.sprintHistory.push({
                number: state.sprint.number,
                startDate: state.sprint.startDate,
                endDate: new Date().toISOString().split('T')[0],
                plannedPoints,
                completedPoints,
                velocity: completedPoints,
                completedCount: completed.length,
                rolloverCount: inFlight.length
            });

            state.sprint.number += 1;
            state.sprint.startDate = new Date().toISOString().split('T')[0];
            state.sprint.endDate = new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0];
            state.sprint.dailySnapshots = [];

            saveWorkspace();
            updateSprintUI();
            renderSprintModalContent();
            showToast(`Sprint ${state.sprint.number - 1} completed! Advanced to Sprint ${state.sprint.number}.`, "fa-trophy", "text-amber-400");
        }

        /* --- 6. SPRINT BURNDOWN & HISTORICAL VELOCITY CHART --- */
        function renderSprintBurndownChart() {
            const canvas = document.getElementById('sprintBurndownChart');
            if (!canvas || typeof Chart === 'undefined') return;

            if (sprintBurndownChartInstance) {
                sprintBurndownChartInstance.destroy();
                sprintBurndownChartInstance = null;
            }

            state.sprint = state.sprint || createDefaultSprint();
            const tasks = getCurrentSprintTasks();
            const totalPoints = tasks.reduce((acc, t) => acc + (parseInt(t.oeiFib) || 1), 0) || (state.sprint.targetPoints || 40);
            const completedPoints = tasks.filter(t => t.status === 'Completed').reduce((acc, t) => acc + (parseInt(t.oeiFib) || 1), 0);
            const remainingPoints = Math.max(0, totalPoints - completedPoints);

            const days = Array.from({ length: 14 }, (_, i) => `Day ${i + 1}`);
            const idealData = Array.from({ length: 14 }, (_, i) => Math.max(0, Math.round(totalPoints * (1 - i / 13))));

            const actualData = new Array(14).fill(null);
            const sprintStartDate = state.sprint.startDate ? new Date(state.sprint.startDate) : new Date();
            sprintStartDate.setHours(0, 0, 0, 0);
            const sprintStartTime = sprintStartDate.getTime();

            const snapshots = state.sprint.dailySnapshots || [];
            if (snapshots.length > 0) {
                snapshots.forEach(s => {
                    const snapDate = new Date(s.date);
                    snapDate.setHours(0, 0, 0, 0);
                    const dayOffset = Math.floor((snapDate.getTime() - sprintStartTime) / 86400000);
                    if (dayOffset >= 0 && dayOffset < 14) {
                        actualData[dayOffset] = s.remainingPoints;
                    }
                });
            }

            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const currentOffset = Math.min(13, Math.max(0, Math.floor((today.getTime() - sprintStartTime) / 86400000)));
            if (actualData[currentOffset] === null) {
                actualData[currentOffset] = remainingPoints;
            }
            if (actualData[0] === null) {
                actualData[0] = totalPoints;
            }

            const ctx = canvas.getContext('2d');
            sprintBurndownChartInstance = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: days,
                    datasets: [
                        {
                            label: 'Ideal Burndown',
                            data: idealData,
                            borderColor: '#64748b',
                            borderDash: [5, 5],
                            borderWidth: 2,
                            pointRadius: 0,
                            fill: false,
                            tension: 0.1
                        },
                        {
                            label: 'Actual Remaining Points',
                            data: actualData,
                            spanGaps: true,
                            borderColor: ((typeof getAllThemes === 'function' && getAllThemes()[state.theme] && getAllThemes()[state.theme].accent) || '#38bdf8'),
                            backgroundColor: (typeof hexToRgba === 'function' ? hexToRgba((typeof getAllThemes === 'function' && getAllThemes()[state.theme] && getAllThemes()[state.theme].accent) || '#38bdf8', 0.15) : 'rgba(56, 189, 248, 0.1)'),
                            borderWidth: 3,
                            pointBackgroundColor: ((typeof getAllThemes === 'function' && getAllThemes()[state.theme] && getAllThemes()[state.theme].accent) || '#38bdf8'),
                            pointRadius: 4,
                            fill: true,
                            tension: 0.3
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { labels: { color: '#cbd5e1', font: { family: 'ui-sans-serif, system-ui' } } }
                    },
                    scales: {
                        x: { ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { color: 'rgba(51, 65, 85, 0.2)' } },
                        y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(51, 65, 85, 0.2)' }, title: { display: true, text: 'OEi Story Points', color: '#94a3b8' } }
                    }
                }
            });
        }

        function recordDailySprintCheckIn() {
            state.sprint = state.sprint || createDefaultSprint();
            state.sprint.dailySnapshots = state.sprint.dailySnapshots || [];

            const tasks = getCurrentSprintTasks();
            const totalPoints = tasks.reduce((acc, t) => acc + (parseInt(t.oeiFib) || 1), 0);
            const completedPoints = tasks.filter(t => t.status === 'Completed').reduce((acc, t) => acc + (parseInt(t.oeiFib) || 1), 0);
            const remainingPoints = Math.max(0, totalPoints - completedPoints);
            const today = new Date().toISOString().split('T')[0];

            const existingIdx = state.sprint.dailySnapshots.findIndex(s => s.date === today);
            const snapshot = { date: today, remainingPoints, completedPoints };
            if (existingIdx >= 0) {
                state.sprint.dailySnapshots[existingIdx] = snapshot;
            } else {
                state.sprint.dailySnapshots.push(snapshot);
            }

            saveWorkspace();
            renderSprintBurndownChart();
            showToast(`Daily check-in recorded (${remainingPoints} pts remaining).`, "fa-camera", "text-sky-400");
        }


if (typeof window !== "undefined") {
    window.openSprintModal = openSprintModal;
    window.closeSprintModal = closeSprintModal;
    window.getCurrentSprintTasks = getCurrentSprintTasks;
    window.resetSprintCycle = resetSprintCycle;
    window.editSprintNumber = editSprintNumber;
    window.clearSprintHistory = clearSprintHistory;
    window.renderSprintModalContent = renderSprintModalContent;
    window.completeSprintCeremony = completeSprintCeremony;
    window.renderSprintBurndownChart = renderSprintBurndownChart;
    window.recordDailySprintCheckIn = recordDailySprintCheckIn;
}

export {
    openSprintModal,
    closeSprintModal,
    getCurrentSprintTasks,
    resetSprintCycle,
    editSprintNumber,
    clearSprintHistory,
    renderSprintModalContent,
    completeSprintCeremony,
    renderSprintBurndownChart,
    recordDailySprintCheckIn
};

