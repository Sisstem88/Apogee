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

        function formatLocalYMD(dateObj = new Date()) {
            const y = dateObj.getFullYear();
            const m = String(dateObj.getMonth() + 1).padStart(2, '0');
            const d = String(dateObj.getDate()).padStart(2, '0');
            return `${y}-${m}-${d}`;
        }

        function parseLocalYMDToUtcDayMs(str) {
            if (!str || typeof str !== 'string') {
                const now = new Date();
                return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
            }
            const parts = str.trim().split('-').map(Number);
            if (parts.length === 3 && parts.every(n => Number.isFinite(n))) {
                return Date.UTC(parts[0], parts[1] - 1, parts[2]);
            }
            const d = new Date(str);
            if (!isNaN(d.getTime())) {
                return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
            }
            const now = new Date();
            return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
        }

        function closeSprintModal() {
            document.getElementById('sprint-modal').classList.add('hidden');
            if (sprintBurndownChartInstance) {
                sprintBurndownChartInstance.destroy();
                sprintBurndownChartInstance = null;
            }
        }

        function getCurrentSprintTasks() {
            const sprintNum = state.sprint?.number || 1;
            return (state.tasks || []).filter(t =>
                t.status !== 'Archived' &&
                t.status !== 'Cancelled' &&
                (!t.sprintCompleted || t.sprintCompleted === sprintNum)
            );
        }

        function resetSprintCycle() {
            const performReset = () => {
                state.sprint = createDefaultSprint();
                state.sprintHistory = [];
                if (state.tasks) {
                    state.tasks.forEach(t => { delete t.sprintCompleted; });
                }
                saveWorkspace();
                updateSprintUI();
                renderSprintModalContent();
                showToast("Sprint cycle reset to Sprint 1.", "fa-arrow-rotate-left", "text-sky-400");
            };

            if (typeof window !== 'undefined' && typeof window.openCelestialConfirm === 'function') {
                window.openCelestialConfirm({
                    title: 'Reset Sprint Cycle',
                    subtitle: 'SPRINT CEREMONY',
                    message: 'Reset sprint cycle back to Sprint 1 for this workspace?',
                    icon: 'fa-arrow-rotate-left',
                    confirmText: 'Reset Sprint',
                    confirmIcon: 'fa-arrow-rotate-left',
                    danger: true,
                    onConfirm: performReset
                });
                return;
            }
            if (!confirm("Reset sprint cycle back to Sprint 1 for this workspace?")) return;
            performReset();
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
            }
        }

        function clearSprintHistory() {
            const performClear = () => {
                state.sprintHistory = [];
                saveWorkspace();
                renderSprintModalContent();
                showToast("Sprint history cleared.", "fa-trash-can", "text-slate-400");
            };

            if (typeof window !== 'undefined' && typeof window.openCelestialConfirm === 'function') {
                window.openCelestialConfirm({
                    title: 'Clear Sprint History',
                    subtitle: 'SPRINT LOG',
                    message: 'Clear sprint history log for this workspace?',
                    icon: 'fa-trash-can',
                    confirmText: 'Clear History',
                    confirmIcon: 'fa-trash-can',
                    danger: true,
                    onConfirm: performClear
                });
                return;
            }
            if (!confirm("Clear sprint history log for this workspace?")) return;
            performClear();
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
                        <td class="px-3 py-2 font-bold text-white">Sprint ${escapeHtml(h.number)}</td>
                        <td class="px-3 py-2 text-slate-400 tabular-nums text-[11px]">${escapeHtml(h.startDate)} → ${escapeHtml(h.endDate)}</td>
                        <td class="px-3 py-2 font-bold text-emerald-400 tabular-nums">${h.completedPoints || h.velocity || 0} pts</td>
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
                            <h3 class="text-lg font-bold text-white">Sprint ${escapeHtml(state.sprint.number)}</h3>
                        </div>
                        <div class="text-right">
                            <span class="text-xs tabular-nums text-slate-400">${escapeHtml(state.sprint.startDate)} to ${escapeHtml(state.sprint.endDate)}</span>
                            <div class="text-xs font-bold text-sky-400 mt-0.5 tabular-nums">${completedPoints} / ${totalPoints} OEi Points (${pct}%)</div>
                        </div>
                    </div>

                    <div class="w-full bg-slate-900 rounded-full h-2.5 overflow-hidden border border-slate-700">
                        <div class="bg-gradient-to-r from-sky-500 to-emerald-500 h-full transition-all duration-500" style="width: ${pct}%"></div>
                    </div>

                    <div class="grid grid-cols-3 gap-2 pt-1 text-center">
                        <div class="bg-slate-900/80 p-2 rounded-lg border border-slate-700/70">
                            <div class="font-bold text-emerald-400 tabular-nums text-base">${completed.length}</div>
                            <div class="text-[10px] text-slate-400 uppercase font-semibold">Completed</div>
                        </div>
                        <div class="bg-slate-900/80 p-2 rounded-lg border border-slate-700/70">
                            <div class="font-bold text-sky-400 tabular-nums text-base">${inFlight.length}</div>
                            <div class="text-[10px] text-slate-400 uppercase font-semibold">In-Flight</div>
                        </div>
                        <div class="bg-slate-900/80 p-2 rounded-lg border border-slate-700/70">
                            <div class="font-bold text-amber-400 tabular-nums text-base">${inFlightPoints}</div>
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
                        <h4 class="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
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

            const historyRecord = {
                number: state.sprint.number,
                startDate: state.sprint.startDate,
                endDate: formatLocalYMD(new Date()),
                plannedPoints,
                completedPoints,
                velocity: completedPoints,
                completedCount: completed.length,
                rolloverCount: inFlight.length
            };
            const existingHistIdx = state.sprintHistory.findIndex(h => h && h.number === state.sprint.number);
            if (existingHistIdx >= 0) {
                state.sprintHistory[existingHistIdx] = historyRecord;
            } else {
                state.sprintHistory.push(historyRecord);
            }

            state.sprint.number += 1;
            const nowLocal = new Date();
            state.sprint.startDate = formatLocalYMD(nowLocal);
            const nextEnd = new Date(nowLocal.getFullYear(), nowLocal.getMonth(), nowLocal.getDate() + 14);
            state.sprint.endDate = formatLocalYMD(nextEnd);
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
            const totalPoints = tasks.reduce((acc, t) => acc + (parseInt(t.oeiFib) || 1), 0);
            const completedPoints = tasks.filter(t => t.status === 'Completed').reduce((acc, t) => acc + (parseInt(t.oeiFib) || 1), 0);
            const remainingPoints = Math.max(0, totalPoints - completedPoints);

            const sprintStartMs = parseLocalYMDToUtcDayMs(state.sprint.startDate);
            const sprintEndMs = state.sprint.endDate ? parseLocalYMDToUtcDayMs(state.sprint.endDate) : (sprintStartMs + 13 * 86400000);
            const totalDays = Math.min(60, Math.max(2, Math.round((sprintEndMs - sprintStartMs) / 86400000) + 1));

            const days = Array.from({ length: totalDays }, (_, i) => `Day ${i + 1}`);
            const idealData = Array.from({ length: totalDays }, (_, i) => Math.max(0, Math.round(totalPoints * (1 - i / (totalDays - 1)))));

            const actualData = new Array(totalDays).fill(null);
            const snapshots = state.sprint.dailySnapshots || [];
            if (snapshots.length > 0) {
                snapshots.forEach(s => {
                    const snapMs = parseLocalYMDToUtcDayMs(s.date);
                    const dayOffset = Math.round((snapMs - sprintStartMs) / 86400000);
                    if (dayOffset >= 0 && dayOffset < totalDays) {
                        actualData[dayOffset] = s.remainingPoints;
                    }
                });
            }

            const nowLocal = new Date();
            const todayUtcDayMs = Date.UTC(nowLocal.getFullYear(), nowLocal.getMonth(), nowLocal.getDate());
            const currentOffset = Math.min(totalDays - 1, Math.max(0, Math.round((todayUtcDayMs - sprintStartMs) / 86400000)));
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
                        legend: { labels: { color: (typeof getComputedStyle === 'function' ? getComputedStyle(document.documentElement).getPropertyValue('--theme-text').trim() : '') || '#cbd5e1', font: { family: "'Inter', ui-sans-serif, system-ui, sans-serif" } } }
                    },
                    scales: {
                        x: { ticks: { color: (typeof getComputedStyle === 'function' ? getComputedStyle(document.documentElement).getPropertyValue('--theme-text-muted').trim() : '') || '#94a3b8', font: { size: 10 } }, grid: { color: 'rgba(148, 163, 184, 0.18)' } },
                        y: { ticks: { color: (typeof getComputedStyle === 'function' ? getComputedStyle(document.documentElement).getPropertyValue('--theme-text-muted').trim() : '') || '#94a3b8' }, grid: { color: 'rgba(148, 163, 184, 0.18)' }, title: { display: true, text: 'OEi Story Points', color: (typeof getComputedStyle === 'function' ? getComputedStyle(document.documentElement).getPropertyValue('--theme-text-muted').trim() : '') || '#94a3b8' } }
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
            const today = formatLocalYMD(new Date());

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

