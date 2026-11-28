/**
 * Mission Telemetry & Reporting Suite.
 * Flow metrics, coordination drag diagnostics, blocker radars, and crew capacity constellation.
 */

import { state } from "../core/state.js";
import { escapeHtml, showToast } from "../core/utils.js";
import { orbitRadii } from "../core/constants.js";
import { saveExportAsset } from "../core/native-file.js";

        /* --- MISSION TELEMETRY & REPORTING SUITE --- */
        let currentDashTab = 'mission';
        let velocityTierChartInstance = null;
        let crewCategoryChartInstance = null;

        function openDashboard() {
            closeAllNavModals();
            document.getElementById('dashboard-modal').classList.remove('hidden');
            switchDashTab(currentDashTab || 'mission');
        }

        function closeDashboard() {
            document.getElementById('dashboard-modal').classList.add('hidden');
            if (velocityTierChartInstance) {
                velocityTierChartInstance.destroy();
                velocityTierChartInstance = null;
                if (typeof window !== 'undefined') window.velocityTierChartInstance = null;
            }
            if (crewCategoryChartInstance) {
                crewCategoryChartInstance.destroy();
                crewCategoryChartInstance = null;
                if (typeof window !== 'undefined') window.crewCategoryChartInstance = null;
            }
        }

        function switchDashTab(tab) {
            currentDashTab = tab;
            const tabs = ['mission', 'velocity', 'radar', 'crew'];
            tabs.forEach(t => {
                const btn = document.getElementById(`dash-tab-${t}`);
                const panel = document.getElementById(`dash-panel-${t}`);
                if (btn) {
                    if (t === tab) {
                        btn.className = "px-3 py-1.5 text-xs font-bold rounded-md bg-sky-600 text-white shadow transition-all flex items-center gap-1.5";
                    } else {
                        btn.className = "px-3 py-1.5 text-xs font-bold rounded-md text-slate-400 hover:text-white transition-all flex items-center gap-1.5";
                    }
                }
                if (panel) {
                    panel.classList.toggle('hidden', t !== tab);
                    panel.classList.toggle('block', t === tab);
                }
            });

            if (tab === 'mission') renderMissionControlTab();
            else if (tab === 'velocity') renderOrbitalFlowTab();
            else if (tab === 'radar') renderBlockerRadarTab();
            else if (tab === 'crew') renderCrewConstellationTab();
        }

        /* --- TAB 1: MISSION CONTROL (EXECUTIVE HEALTH & VALUE) --- */
        function renderMissionControlTab() {
            const cores = (state.cores || []).filter(c => c.status !== 'Archived');
            const coreIds = new Set(cores.map(c => c.id));
            const tasks = (state.tasks || []).filter(t => t.status !== 'Archived' && t.status !== 'Cancelled' && (!Array.isArray(t.coreIds) || t.coreIds.length === 0 || t.coreIds.some(cid => coreIds.has(cid))));

            // 1. RAG Delivery Confidence
            let onTrack = 0, atRisk = 0, critical = 0;
            cores.forEach(c => {
                const health = getCoreHealth(c);
                if (health === 'red') critical++;
                else if (health === 'amber') atRisk++;
                else onTrack++;
            });
            const totalCores = cores.length;
            const confidenceScore = totalCores > 0 ? Math.round(((onTrack * 1.0) + (atRisk * 0.5)) / totalCores * 100) : 100;
            const confColor = confidenceScore >= 75 ? 'text-emerald-400' : (confidenceScore >= 50 ? 'text-amber-400' : 'text-rose-400');
            const confBorder = confidenceScore >= 75 ? 'border-emerald-700/50' : (confidenceScore >= 50 ? 'border-amber-700/50' : 'border-rose-700/50');
            const confBadge = confidenceScore >= 75 ? 'bg-emerald-900/30 text-emerald-400 border-emerald-700/50' : (confidenceScore >= 50 ? 'bg-amber-900/30 text-amber-400 border-amber-700/50' : 'bg-rose-900/30 text-rose-400 border-rose-700/50');
            const confStatus = confidenceScore >= 75 ? 'On Track' : (confidenceScore >= 50 ? 'At Risk' : 'Critical Friction');

            // 2. Financial & Time Capital (grouped per currency so £/$/€/¥ are never summed blindly)
            const currencyBuckets = {};
            let hoursSaved = 0, hoursSpent = 0;

            const fmtCurrencyAmt = (sym, val) => {
                const absStr = Math.round(Math.abs(val) * 100) / 100;
                return `${val < 0 ? '-' : ''}${sym}${absStr.toLocaleString()}`;
            };

            tasks.forEach(t => {
                const amt = parseFloat(t.valAmount) || 0;
                if (!amt) return;
                const unit = t.valUnit || '£';
                if (['£', '$', '€', '¥'].includes(unit)) {
                    if (!currencyBuckets[unit]) currencyBuckets[unit] = { saved: 0, spent: 0 };
                    if (t.valType === 'Saved') currencyBuckets[unit].saved += amt;
                    else currencyBuckets[unit].spent += amt;
                } else if (unit === 'Hours' || unit === 'Days') {
                    const h = unit === 'Days' ? amt * 8 : amt;
                    if (t.valType === 'Saved') hoursSaved += h;
                    else hoursSpent += h;
                }
            });

            const symbols = Object.keys(currencyBuckets);
            const primarySymbol = symbols[0] || '£';
            const primaryBucket = currencyBuckets[primarySymbol] || { saved: 0, spent: 0 };
            const currSaved = primaryBucket.saved;
            const currSpent = primaryBucket.spent;
            const netCurr = currSaved - currSpent;
            const extraCurrenciesHtml = symbols.length > 1
                ? `<div class="text-[10px] text-slate-400 mt-0.5 truncate">${symbols.map(s => `${fmtCurrencyAmt(s, currencyBuckets[s].saved - currencyBuckets[s].spent)}`).join(' • ')}</div>`
                : '';

            const roundH = (v) => Math.round(v * 10) / 10;
            hoursSaved = roundH(hoursSaved);
            hoursSpent = roundH(hoursSpent);
            const netHours = roundH(hoursSaved - hoursSpent);

            // 3. OEi Points & Completion
            let totalPoints = 0, completedPoints = 0;
            let completedTasks = 0;
            let totalMoons = 0, completedMoons = 0;
            tasks.forEach(t => {
                const pts = parseInt(t.oeiFib) || 1;
                totalPoints += pts;
                if (t.status === 'Completed') {
                    completedPoints += pts;
                    completedTasks++;
                }
                if (t.moons && t.moons.length > 0) {
                    totalMoons += t.moons.length;
                    completedMoons += t.moons.filter(m => m.completed).length;
                }
            });
            const pointsCompletionRate = totalPoints > 0 ? Math.round((completedPoints / totalPoints) * 100) : 0;

            // KPI Cards Render
            document.getElementById('mission-kpis').innerHTML = `
                <div class="bg-slate-800/80 border ${confBorder} p-4 rounded-xl shadow flex flex-col justify-between">
                    <div class="flex items-center justify-between">
                        <span class="text-slate-400 text-xs uppercase font-bold tracking-wider">Delivery Confidence</span>
                        <span class="px-2 py-0.5 rounded text-[10px] font-bold border ${confBadge}">${confStatus}</span>
                    </div>
                    <div class="my-2">
                        <div class="text-3xl font-bold tabular-nums ${confColor}">${confidenceScore}%</div>
                        <div class="text-[11px] text-slate-400 mt-1">${onTrack} On Track • ${atRisk} At Risk • ${critical} Overdue</div>
                    </div>
                    <div class="w-full bg-slate-700/80 rounded-full h-1.5 overflow-hidden">
                        <div class="h-full ${confidenceScore >= 75 ? 'bg-emerald-500' : (confidenceScore >= 50 ? 'bg-amber-500' : 'bg-rose-500')}" style="width: ${confidenceScore}%"></div>
                    </div>
                </div>

                <div class="bg-slate-800/80 border border-slate-700 p-4 rounded-xl shadow flex flex-col justify-between">
                    <div class="flex items-center justify-between">
                        <span class="text-slate-400 text-xs uppercase font-bold tracking-wider">Net Financial Capital</span>
                        <i class="fa-solid fa-coins text-xs ${netCurr >= 0 ? 'text-emerald-400' : 'text-rose-400'}"></i>
                    </div>
                    <div class="my-2">
                        <div class="text-3xl font-bold tabular-nums ${netCurr >= 0 ? 'text-emerald-300' : 'text-rose-400'}">${netCurr > 0 ? '+' : ''}${fmtCurrencyAmt(primarySymbol, netCurr)}</div>
                        <div class="text-[11px] text-slate-400 mt-1">${fmtCurrencyAmt(primarySymbol, currSaved)} Saved • ${fmtCurrencyAmt(primarySymbol, currSpent)} Spent</div>
                        ${extraCurrenciesHtml}
                    </div>
                    <div class="text-[10px] text-slate-500">Yield tracked across active & completed tasks</div>
                </div>

                <div class="bg-slate-800/80 border border-slate-700 p-4 rounded-xl shadow flex flex-col justify-between">
                    <div class="flex items-center justify-between">
                        <span class="text-slate-400 text-xs uppercase font-bold tracking-wider">Time Capital Generated</span>
                        <i class="fa-solid fa-hourglass-half text-xs text-sky-400"></i>
                    </div>
                    <div class="my-2">
                        <div class="text-3xl font-bold tabular-nums ${netHours >= 0 ? 'text-sky-300' : 'text-slate-300'}">${netHours > 0 ? '+' : ''}${netHours} hrs</div>
                        <div class="text-[11px] text-slate-400 mt-1">${hoursSaved}h Automated/Saved • ${hoursSpent}h Debt</div>
                    </div>
                    <div class="text-[10px] text-slate-500">Net operational hours returned to team</div>
                </div>

                <div class="bg-slate-800/80 border border-slate-700 p-4 rounded-xl shadow flex flex-col justify-between">
                    <div class="flex items-center justify-between">
                        <span class="text-slate-400 text-xs uppercase font-bold tracking-wider">Mission Velocity</span>
                        <span class="text-[10px] tabular-nums text-sky-400 font-bold">${pointsCompletionRate}% Pts Burned</span>
                    </div>
                    <div class="my-2">
                        <div class="text-3xl font-bold tabular-nums text-white">${completedPoints} <span class="text-sm font-normal text-slate-400">/ ${totalPoints} pts</span></div>
                        <div class="text-[11px] text-slate-400 mt-1">${completedTasks} of ${tasks.length} tasks completed${totalMoons > 0 ? ` • ${completedMoons}/${totalMoons} moons (${Math.round(completedMoons/totalMoons*100)}%)` : ''}</div>
                    </div>
                    <div class="w-full bg-slate-700/80 rounded-full h-1.5 overflow-hidden">
                        <div class="h-full bg-sky-500 transition-all duration-500" style="width: ${pointsCompletionRate}%"></div>
                    </div>
                </div>
            `;

            // Blocker Escalation Banner
            const blockedTasks = tasks.filter(t => t.status !== 'Completed' && (t.status === 'Blocked' || isTaskBlocked(t)));
            const banner = document.getElementById('mission-blocker-banner');
            if (blockedTasks.length > 0) {
                banner.className = "bg-rose-950/40 border border-rose-600/60 rounded-xl p-3.5 flex items-center justify-between shadow-lg text-xs";
                banner.innerHTML = `
                    <div class="flex items-center gap-3">
                        <div class="w-8 h-8 rounded-lg bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0">
                            <i class="fa-solid fa-triangle-exclamation"></i>
                        </div>
                        <div>
                            <span class="font-bold text-rose-300">${blockedTasks.length} Active Blocker${blockedTasks.length > 1 ? 's' : ''} Require Attention</span>
                            <div class="text-slate-300 text-[11px] truncate max-w-xl">Impacted: ${blockedTasks.slice(0, 3).map(b => escapeHtml(b.title)).join(' • ')}${blockedTasks.length > 3 ? ` (+${blockedTasks.length - 3} more)` : ''}</div>
                        </div>
                    </div>
                    <button onclick="switchDashTab('radar')" class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition-colors shrink-0 shadow">
                        Open Blocker Radar
                    </button>
                `;
            } else {
                banner.className = "hidden";
            }

            // Core Milestone Cards
            let coresHTML = '';
            cores.forEach(core => {
                const coreTasks = tasks.filter(t => t.coreIds && t.coreIds.includes(core.id));
                const total = coreTasks.length;
                const completed = coreTasks.filter(t => t.status === 'Completed').length;
                const corePoints = coreTasks.reduce((acc, t) => acc + (parseInt(t.oeiFib) || 1), 0);
                const completedCorePts = coreTasks.filter(t => t.status === 'Completed').reduce((acc, t) => acc + (parseInt(t.oeiFib) || 1), 0);

                let blockedCount = 0;
                let onHoldCount = 0;
                let innerCount = 0, middleCount = 0, outerCount = 0;

                coreTasks.forEach(t => {
                    if (t.status !== 'Completed' && t.status !== 'Cancelled') {
                        if (t.status === 'Blocked' || isTaskBlocked(t)) blockedCount++;
                        if (t.status === 'On Hold') onHoldCount++;
                    }
                    if (t.phase === 'inner') innerCount++;
                    else if (t.phase === 'middle') middleCount++;
                    else outerCount++;
                });

                const health = getCoreHealth(core);
                let ragBorder = health === 'red' ? 'border-l-rose-500' : (health === 'amber' ? 'border-l-amber-500' : 'border-l-emerald-500');
                let ragBadge = health === 'red' ? 'bg-rose-900/50 text-rose-400 border-rose-700/50' : (health === 'amber' ? 'bg-amber-900/50 text-amber-400 border-amber-700/50' : 'bg-emerald-900/50 text-emerald-400 border-emerald-700/50');
                let ragText = health === 'red' ? 'Overdue' : (health === 'amber' ? 'At Risk' : 'On Track');

                const progressPct = total > 0 ? Math.round((completed / total) * 100) : 0;

                let badgesHTML = '';
                if (blockedCount > 0) badgesHTML += `<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-900/50 text-rose-400 border border-rose-700/50"><i class="fa-solid fa-lock mr-1"></i>${blockedCount}</span>`;
                if (onHoldCount > 0) badgesHTML += `<span class="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-700/50 text-slate-300 border border-slate-600/50"><i class="fa-solid fa-circle-pause mr-1"></i>${onHoldCount}</span>`;

                let taskTableRows = '';
                if (total > 0) {
                    coreTasks.forEach(item => {
                        let statusColor = item.status === 'Completed' ? 'text-emerald-400' : (item.status === 'Blocked' ? 'text-rose-400' : (item.status === 'In Progress' ? 'text-sky-400' : 'text-slate-300'));
                        let valueStr = item.valAmount ? `<span class="tabular-nums">${escapeHtml(item.valAmount)} ${escapeHtml(item.valUnit)}</span> <span class="text-[10px] ${item.valType === 'Saved' ? 'text-emerald-400' : 'text-rose-400'} uppercase ml-1">(${escapeHtml(item.valType)})</span>` : '--';
                        let oeiStr = item.oeiFib ? `<span class="font-bold text-sky-300">${item.oeiFib} pts</span> <span class="text-[10px] text-slate-500">(T:${item.oeiTime||1} C:${item.oeiComp||1} X:${item.oeiCoord||1})</span>` : '--';
                        let phaseBadge = item.phase === 'inner' ? `<span class="px-1.5 py-0.5 rounded text-[10px] bg-sky-950 text-sky-400 border border-sky-800">Inner</span>` : (item.phase === 'middle' ? `<span class="px-1.5 py-0.5 rounded text-[10px] bg-amber-950 text-amber-400 border border-amber-800">Middle</span>` : `<span class="px-1.5 py-0.5 rounded text-[10px] bg-slate-800 text-slate-400 border border-slate-700">Outer</span>`);

                        let moonCell = '';
                        if (item.moons && item.moons.length > 0) {
                            const done = item.moons.filter(m => m.completed).length;
                            moonCell = `<span class="ml-1.5 text-[9px] px-1.5 py-0.5 rounded bg-indigo-950/80 text-indigo-300 border border-indigo-800/60 tabular-nums"><i class="fa-solid fa-moon text-[7px] mr-1"></i>${done}/${item.moons.length}</span>`;
                        }

                        taskTableRows += `<tr class="hover:bg-slate-800/50 transition-colors border-t border-slate-700/50">
                            <td class="px-4 py-2.5">${phaseBadge}</td>
                            <td class="px-4 py-2.5 font-semibold text-white text-xs">${escapeHtml(item.title)}${moonCell}</td>
                            <td class="px-4 py-2.5 text-xs text-sky-300">${escapeHtml(item.category || '--')}</td>
                            <td class="px-4 py-2.5 text-xs font-bold ${statusColor}">${escapeHtml(item.status || 'Planned')}</td>
                            <td class="px-4 py-2.5 text-xs text-slate-300">${escapeHtml(item.owner || '--')}</td>
                            <td class="px-4 py-2.5 text-xs">${valueStr}</td>
                            <td class="px-4 py-2.5 text-xs">${oeiStr}</td>
                            <td class="px-4 py-2.5 text-xs"><button type="button" data-task-id="${escapeHtml(item.id)}" class="mission-inspect-btn text-slate-400 hover:text-white px-2 py-1 bg-slate-800 rounded hover:bg-slate-700"><i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i></button></td>
                        </tr>`;
                    });
                } else {
                    taskTableRows = `<tr><td colspan="8" class="px-4 py-4 text-center text-xs text-slate-500 italic">No tasks linked to this Core yet.</td></tr>`;
                }

                coresHTML += `
                    <div class="bg-slate-800/80 border border-slate-700 border-l-4 ${ragBorder} rounded-xl shadow overflow-hidden transition-all">
                        <div class="mission-toggle-core p-4 flex flex-wrap items-center justify-between gap-4 cursor-pointer hover:bg-slate-700/30 transition-colors" data-core-id="${escapeHtml(core.id)}">
                            <div class="w-72">
                                <h4 class="text-white font-bold text-sm truncate">${escapeHtml(core.title)}</h4>
                                <div class="text-[11px] text-slate-400 mt-0.5 flex items-center gap-2">
                                    <span class="text-sky-300 font-semibold">${escapeHtml(core.category || 'General')}</span>
                                    <span>•</span>
                                    <span>${core.endDate ? '<i class="fa-regular fa-calendar mr-1"></i>' + escapeHtml(core.endDate) : 'No deadline'}</span>
                                </div>
                            </div>
                            
                            <div class="flex items-center gap-4 flex-1 min-w-[200px] max-w-sm">
                                <div class="w-full">
                                    <div class="flex justify-between text-[11px] text-slate-300 font-semibold mb-1">
                                        <span>${completed}/${total} Tasks (${progressPct}%)</span>
                                        <span class="text-sky-400 tabular-nums">${completedCorePts}/${corePoints} pts</span>
                                    </div>
                                    <div class="w-full bg-slate-700/80 rounded-full h-2 overflow-hidden">
                                        <div class="bg-sky-500 h-full rounded-full transition-all duration-500" style="width: ${progressPct}%"></div>
                                    </div>
                                </div>
                            </div>

                            <div class="flex items-center gap-3 shrink-0">
                                <div class="flex items-center gap-1 text-[10px] tabular-nums font-semibold text-slate-300">
                                    <span class="px-1.5 py-0.5 rounded bg-sky-950/80 text-sky-400 border border-sky-800/80" title="Inner (Active Sprint)">I:${innerCount}</span>
                                    <span class="px-1.5 py-0.5 rounded bg-amber-950/80 text-amber-400 border border-amber-800/80" title="Middle (Up Next)">M:${middleCount}</span>
                                    <span class="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700" title="Outer (Backlog)">O:${outerCount}</span>
                                </div>
                                ${badgesHTML}
                                <span class="px-2.5 py-1 rounded text-[10px] font-bold uppercase tracking-wider border ${ragBadge}">${ragText}</span>
                                <i class="fa-solid fa-chevron-down text-slate-400 text-xs transition-transform duration-200 chevron-icon"></i>
                            </div>
                        </div>

                        <div id="core-tasks-${escapeHtml(core.id)}" class="core-tasks-dropdown hidden bg-slate-900/60 border-t border-slate-700/80">
                            <table class="w-full text-left text-xs text-slate-300">
                                <thead class="bg-slate-900/90 text-slate-400 uppercase text-[10px] font-semibold tracking-wider">
                                    <tr>
                                        <th class="px-4 py-2">Orbit</th>
                                        <th class="px-4 py-2">Task</th>
                                        <th class="px-4 py-2">Category</th>
                                        <th class="px-4 py-2">Status</th>
                                        <th class="px-4 py-2">Owner</th>
                                        <th class="px-4 py-2">Value</th>
                                        <th class="px-4 py-2">OEi Effort</th>
                                        <th class="px-4 py-2">Action</th>
                                    </tr>
                                </thead>
                                <tbody>${taskTableRows}</tbody>
                            </table>
                        </div>
                    </div>
                `;
            });
            const missionCoresList = document.getElementById('mission-cores-list');
            missionCoresList.innerHTML = coresHTML || `<div class="p-6 text-center text-slate-500 italic text-sm">No cores configured in this workspace.</div>`;
            if (!missionCoresList._delegatedMissionClick) {
                missionCoresList._delegatedMissionClick = true;
                missionCoresList.addEventListener('click', (e) => {
                    const inspectBtn = e.target.closest('.mission-inspect-btn');
                    if (inspectBtn) {
                        e.stopPropagation();
                        const task = state.tasks.find(t => t.id === inspectBtn.dataset.taskId);
                        if (task && typeof openInspector === 'function') openInspector(task, 'task');
                        return;
                    }
                    const header = e.target.closest('.mission-toggle-core');
                    if (header) {
                        toggleCoreTasks(header.dataset.coreId, header);
                    }
                });
            }
        }

        /* --- TAB 2: ORBITAL FLOW & VELOCITY --- */
        function renderOrbitalFlowTab() {
            const activeCoreIds = new Set((state.cores || []).filter(c => c.status !== 'Archived').map(c => c.id));
            const tasks = (state.tasks || []).filter(t => t.status !== 'Archived' && t.status !== 'Cancelled' && (!Array.isArray(t.coreIds) || t.coreIds.length === 0 || t.coreIds.some(cid => activeCoreIds.has(cid))));
            
            // Flow Pipeline counts and points
            const outerTasks = tasks.filter(t => t.phase === 'outer' && t.status !== 'Completed');
            const middleTasks = tasks.filter(t => t.phase === 'middle' && t.status !== 'Completed');
            const innerTasks = tasks.filter(t => t.phase === 'inner' && t.status !== 'Completed');
            const completedTasks = tasks.filter(t => t.status === 'Completed');

            const outerPts = outerTasks.reduce((acc, t) => acc + (parseInt(t.oeiFib) || 1), 0);
            const middlePts = middleTasks.reduce((acc, t) => acc + (parseInt(t.oeiFib) || 1), 0);
            const innerPts = innerTasks.reduce((acc, t) => acc + (parseInt(t.oeiFib) || 1), 0);
            const completedPts = completedTasks.reduce((acc, t) => acc + (parseInt(t.oeiFib) || 1), 0);

            document.getElementById('velocity-flow-funnel').innerHTML = `
                <div class="bg-slate-800/80 border border-slate-700/80 p-4 rounded-xl shadow relative overflow-hidden">
                    <div class="text-[10px] text-slate-400 uppercase font-bold tracking-wider mb-1 flex items-center justify-between">
                        <span>1. Outer Orbit (Backlog)</span>
                        <i class="fa-solid fa-satellite text-slate-500"></i>
                    </div>
                    <div class="text-2xl font-bold tabular-nums text-slate-200">${outerTasks.length} <span class="text-xs font-normal text-slate-400">tasks</span></div>
                    <div class="text-xs tabular-nums text-slate-400 mt-1">${outerPts} OEi points</div>
                </div>

                <div class="bg-slate-800/80 border border-amber-700/50 p-4 rounded-xl shadow relative overflow-hidden">
                    <div class="text-[10px] text-amber-400 uppercase font-bold tracking-wider mb-1 flex items-center justify-between">
                        <span>2. Middle Orbit (Up Next)</span>
                        <i class="fa-solid fa-clock text-amber-400"></i>
                    </div>
                    <div class="text-2xl font-bold tabular-nums text-amber-300">${middleTasks.length} <span class="text-xs font-normal text-slate-400">tasks</span></div>
                    <div class="text-xs tabular-nums text-slate-400 mt-1">${middlePts} OEi points</div>
                </div>

                <div class="bg-slate-800/80 border border-sky-700/50 p-4 rounded-xl shadow relative overflow-hidden">
                    <div class="text-[10px] text-sky-400 uppercase font-bold tracking-wider mb-1 flex items-center justify-between">
                        <span>3. Inner Orbit (Active)</span>
                        <i class="fa-solid fa-fire text-sky-400"></i>
                    </div>
                    <div class="text-2xl font-bold tabular-nums text-sky-300">${innerTasks.length} <span class="text-xs font-normal text-slate-400">tasks</span></div>
                    <div class="text-xs tabular-nums text-slate-400 mt-1">${innerPts} OEi points in flight</div>
                </div>

                <div class="bg-slate-800/80 border border-emerald-700/50 p-4 rounded-xl shadow relative overflow-hidden">
                    <div class="text-[10px] text-emerald-400 uppercase font-bold tracking-wider mb-1 flex items-center justify-between">
                        <span>4. Core (Completed)</span>
                        <i class="fa-solid fa-circle-check text-emerald-400"></i>
                    </div>
                    <div class="text-2xl font-bold tabular-nums text-emerald-300">${completedTasks.length} <span class="text-xs font-normal text-slate-400">tasks</span></div>
                    <div class="text-xs tabular-nums text-emerald-400 mt-1">${completedPts} OEi points delivered</div>
                </div>
            `;

            // WIP Saturation Gauge (Inner Orbit)
            const targetCapacity = (state.sprint && parseInt(state.sprint.targetPoints, 10)) || 40;
            const saturationPct = Math.min(Math.round((innerPts / targetCapacity) * 100), 150);
            const gaugeStrokeColor = saturationPct > 105 ? '#f43f5e' : (saturationPct > 80 ? '#38bdf8' : '#10b981');
            const circumference = 2 * Math.PI * 45; 
            const strokeDashoffset = circumference - (Math.min(saturationPct, 100) / 100) * circumference;

            document.getElementById('velocity-wip-gauge').innerHTML = `
                <div class="relative flex items-center justify-center">
                    <svg viewBox="0 0 120 120" class="w-32 h-32 transform -rotate-90">
                        <circle cx="60" cy="60" r="45" fill="none" stroke="#334155" stroke-width="8" opacity="0.3"/>
                        <circle cx="60" cy="60" r="45" fill="none" stroke="${gaugeStrokeColor}" stroke-width="8" 
                                stroke-dasharray="${circumference}" stroke-dashoffset="${strokeDashoffset}" 
                                stroke-linecap="round" class="transition-all duration-700"/>
                    </svg>
                    <div class="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                        <span class="text-2xl font-bold text-white tabular-nums">${innerPts}</span>
                        <span class="text-[10px] text-slate-400">/ ${targetCapacity} pts</span>
                    </div>
                </div>
            `;

            const statusEl = document.getElementById('velocity-wip-status');
            if (saturationPct > 105) {
                statusEl.innerHTML = `<span class="text-rose-400 font-bold"><i class="fa-solid fa-triangle-exclamation mr-1"></i> Orbit Congestion Alert (${saturationPct}%)</span>`;
            } else if (saturationPct >= 80) {
                statusEl.innerHTML = `<span class="text-sky-400 font-bold"><i class="fa-solid fa-check-circle mr-1"></i> Orbital Equilibrium (${saturationPct}%)</span>`;
            } else {
                statusEl.innerHTML = `<span class="text-emerald-400 font-bold"><i class="fa-solid fa-gauge mr-1"></i> Stable Trajectory (${saturationPct}%)</span>`;
            }

            // Velocity Distribution by Tier Chart
            const tiers = [
                { name: 'Low Orbit', fib: 1 },
                { name: 'Stable Orbit', fib: 2 },
                { name: 'Escape Velocity', fib: 3 },
                { name: 'Deep Space', fib: 5 },
                { name: 'Interstellar', fib: 8 },
                { name: 'Beyond Heliopause', fib: 13 }
            ];

            const completedTiers = tiers.map(t => tasks.filter(x => x.status === 'Completed' && (parseInt(x.oeiFib) || 1) === t.fib).length);
            const activeTiers = tiers.map(t => tasks.filter(x => x.status !== 'Completed' && (parseInt(x.oeiFib) || 1) === t.fib).length);

            if (velocityTierChartInstance) {
                velocityTierChartInstance.destroy();
                velocityTierChartInstance = null;
            }
            const velCanvas = document.getElementById('velocityTierChart');
            if (typeof Chart !== 'undefined' && velCanvas) {
                const existing = typeof Chart.getChart === 'function' ? Chart.getChart(velCanvas) : null;
                if (existing) existing.destroy();
                const chartThemeAcc = (typeof getAllThemes === 'function' && getAllThemes()[state.theme] && getAllThemes()[state.theme].accent) || '#38bdf8';
                const ctx = velCanvas.getContext('2d');
                if (ctx) {
                    velocityTierChartInstance = new Chart(ctx, {
                        type: 'bar',
                        data: {
                            labels: tiers.map(t => `${t.name} (${t.fib}pt)`),
                            datasets: [
                                { label: 'Completed Tasks', data: completedTiers, backgroundColor: '#10b981', borderRadius: 4 },
                                { label: 'In-Flight Tasks', data: activeTiers, backgroundColor: chartThemeAcc, borderRadius: 4 }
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
                                y: { ticks: { color: (typeof getComputedStyle === 'function' ? getComputedStyle(document.documentElement).getPropertyValue('--theme-text-muted').trim() : '') || '#94a3b8', stepSize: 1 }, grid: { color: 'rgba(148, 163, 184, 0.18)' }, title: { display: true, text: 'Task Count', color: (typeof getComputedStyle === 'function' ? getComputedStyle(document.documentElement).getPropertyValue('--theme-text-muted').trim() : '') || '#94a3b8' } }
                            }
                        }
                    });
                    if (typeof window !== 'undefined') window.velocityTierChartInstance = velocityTierChartInstance;
                }
            }

            // Render the Sprint Burndown & Historical Velocity chart
            renderSprintBurndownChart();
        }

        /* --- TAB 3: BLOCKER & RISK RADAR --- */
        function renderBlockerRadarTab() {
            const activeCoreIds = new Set((state.cores || []).filter(c => c.status !== 'Archived').map(c => c.id));
            const tasks = (state.tasks || []).filter(t => t.status !== 'Archived' && t.status !== 'Cancelled' && (!Array.isArray(t.coreIds) || t.coreIds.length === 0 || t.coreIds.some(cid => activeCoreIds.has(cid))));

            // 1. Coordination Drag Diagnostic (T vs C vs X)
            let totalT = 0, totalC = 0, totalX = 0;
            const activeTasks = tasks.filter(t => t.status !== 'Completed');
            activeTasks.forEach(t => {
                totalT += (parseInt(t.oeiTime) || 1);
                totalC += (parseInt(t.oeiComp) || 1);
                totalX += (parseInt(t.oeiCoord) || 1);
            });
            const sumTCX = totalT + totalC + totalX;
            const cdiPct = sumTCX > 0 ? Math.round((totalX / sumTCX) * 100) : 0;
            const tPct = sumTCX > 0 ? Math.round((totalT / sumTCX) * 100) : 0;
            const cPct = sumTCX > 0 ? Math.round((totalC / sumTCX) * 100) : 0;
            const xPct = sumTCX > 0 ? Math.round((totalX / sumTCX) * 100) : 0;

            document.getElementById('radar-cdi-meter').innerHTML = `
                <div class="flex justify-between items-center text-xs tabular-nums font-bold mb-1.5">
                    <span class="text-sky-300">Time: ${tPct}%</span>
                    <span class="text-emerald-300">Complexity: ${cPct}%</span>
                    <span class="${cdiPct > 35 ? 'text-rose-400' : 'text-amber-300'}">Coordination (Drag): ${xPct}%</span>
                </div>
                <div class="w-full bg-slate-900 rounded-full h-3 flex overflow-hidden border border-slate-700 shadow-inner">
                    <div class="bg-sky-500 h-full" style="width: ${tPct}%" title="Time: ${totalT} pts"></div>
                    <div class="bg-emerald-500 h-full" style="width: ${cPct}%" title="Complexity: ${totalC} pts"></div>
                    <div class="${cdiPct > 35 ? 'bg-rose-500' : 'bg-amber-500'} h-full" style="width: ${xPct}%" title="Coordination Drag: ${totalX} pts"></div>
                </div>
            `;

            const insightEl = document.getElementById('radar-cdi-insight');
            if (cdiPct > 35) {
                insightEl.innerHTML = `
                    <div class="flex items-start gap-2 text-rose-300">
                        <i class="fa-solid fa-triangle-exclamation text-rose-400 mt-0.5"></i>
                        <div>
                            <strong>High Coordination Drag (${cdiPct}%):</strong>
                            Tasks are primarily bottlenecked by cross-team signoffs, approvals, and meetings rather than engineering difficulty. Consider splitting dependency chains.
                        </div>
                    </div>
                `;
            } else {
                insightEl.innerHTML = `
                    <div class="flex items-start gap-2 text-emerald-300">
                        <i class="fa-solid fa-check text-emerald-400 mt-0.5"></i>
                        <div>
                            <strong>Healthy Flow Dynamic (${cdiPct}% Drag):</strong>
                            Team momentum is governed by direct execution and technical problem solving. Bureaucratic friction is low.
                        </div>
                    </div>
                `;
            }

            // 2. Supermassive Blocker Leaderboard
            const blockerMap = new Map();
            tasks.forEach(t => {
                if (t.dependsOn && t.dependsOn.length > 0 && t.status !== 'Completed') {
                    t.dependsOn.forEach(depId => {
                        const prereq = tasks.find(x => x.id === depId);
                        if (prereq && prereq.status !== 'Completed') {
                            if (!blockerMap.has(depId)) {
                                blockerMap.set(depId, { task: prereq, blockedItems: [], blockedPts: 0 });
                            }
                            const entry = blockerMap.get(depId);
                            entry.blockedItems.push(t);
                            entry.blockedPts += (parseInt(t.oeiFib) || 1);
                        }
                    });
                }
            });

            const rankedBlockers = Array.from(blockerMap.values()).sort((a, b) => b.blockedPts - a.blockedPts);
            const blockersListEl = document.getElementById('radar-blockers-list');
            if (rankedBlockers.length > 0) {
                blockersListEl.innerHTML = rankedBlockers.map(b => `
                    <div class="p-3 bg-slate-900/80 border border-rose-800/50 rounded-lg flex items-center justify-between gap-3 hover:bg-slate-900 transition-colors">
                        <div class="truncate">
                            <div class="flex items-center gap-2">
                                <span class="px-1.5 py-0.5 rounded text-[9px] font-bold ${b.blockedItems.length >= 3 ? 'bg-purple-950 text-purple-300 border border-purple-600' : 'bg-rose-950 text-rose-400 border border-rose-700'} uppercase flex items-center gap-1">
                                    <i class="fa-solid fa-atom text-[8px]"></i>
                                    ${b.blockedItems.length >= 3 ? 'Supermassive Well' : 'Blocker Well'} • Locking ${b.blockedItems.length} Task${b.blockedItems.length>1?'s':''}
                                </span>
                                <span class="font-bold text-white text-xs truncate">${escapeHtml(b.task.title)}</span>
                            </div>
                            <div class="text-[11px] text-slate-400 mt-1">
                                Assigned to: <span class="text-slate-200">${escapeHtml(b.task.owner || 'Unassigned')}</span> • Orbit: <span class="text-sky-300 font-semibold text-[10px] uppercase">${escapeHtml(b.task.phase || 'inner')}</span>
                            </div>
                        </div>
                        <div class="flex items-center gap-2 shrink-0">
                            <div class="text-right mr-1">
                                <span class="text-sm font-bold tabular-nums text-rose-400">${b.blockedPts} pts</span>
                                <div class="text-[10px] text-slate-500">Gravitational Drag</div>
                            </div>
                            <button type="button" data-radar-action="locate" data-task-id="${escapeHtml(b.task.id)}" title="Fly camera to Gravitational Well" class="radar-action-btn text-xs bg-rose-950/70 hover:bg-rose-900 border border-rose-700/60 text-rose-300 hover:text-white px-2 py-1 rounded shadow transition-all flex items-center gap-1">
                                <i class="fa-solid fa-crosshairs text-[10px]"></i> Locate
                            </button>
                            <button type="button" data-radar-action="resolve" data-task-id="${escapeHtml(b.task.id)}" class="radar-action-btn text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white px-2.5 py-1 rounded shadow transition-colors">
                                Resolve
                            </button>
                        </div>
                    </div>
                `).join('');
            } else {
                blockersListEl.innerHTML = `
                    <div class="p-8 text-center text-slate-400 text-xs italic flex flex-col items-center justify-center">
                        <i class="fa-solid fa-shield-check text-2xl text-emerald-400 mb-2"></i>
                        All dependency paths are clear. Zero active gravitational blockers!
                    </div>
                `;
            }
            if (blockersListEl && !blockersListEl._delegatedRadarClick) {
                blockersListEl._delegatedRadarClick = true;
                blockersListEl.addEventListener('click', (e) => {
                    const btn = e.target.closest('.radar-action-btn');
                    if (!btn) return;
                    const tid = btn.dataset.taskId;
                    if (btn.dataset.radarAction === 'locate' && typeof window.focusNodeOnCanvas === 'function') {
                        window.focusNodeOnCanvas(tid);
                    } else if (btn.dataset.radarAction === 'resolve') {
                        const t = state.tasks.find(x => x.id === tid);
                        if (t && typeof openInspector === 'function') openInspector(t, 'task');
                    }
                });
            }

            // 3. Event Horizon (Overdue & Due Soon)
            const urgentItems = tasks.filter(t => t.status !== 'Completed' && getUrgencyClass(t));
            const deadlinesListEl = document.getElementById('radar-deadlines-list');
            if (urgentItems.length > 0) {
                deadlinesListEl.innerHTML = urgentItems.map(t => {
                    const urg = getUrgencyClass(t);
                    const isOverdue = urg === 'urgency-overdue';
                    return `
                        <div class="p-2.5 bg-slate-900/80 border ${isOverdue ? 'border-rose-700/60' : 'border-amber-700/60'} rounded-lg flex items-center justify-between text-xs">
                            <div class="truncate">
                                <div class="font-bold text-white truncate">${escapeHtml(t.title)}</div>
                                <div class="text-[10px] text-slate-400">${escapeHtml(t.owner || 'Unassigned')} • Due: <span class="${isOverdue ? 'text-rose-400' : 'text-amber-400'}">${escapeHtml(t.endDate || t.reviewDate)}</span></div>
                            </div>
                            <span class="px-2 py-0.5 rounded text-[10px] font-bold ${isOverdue ? 'bg-rose-900/60 text-rose-300' : 'bg-amber-900/60 text-amber-300'} uppercase shrink-0">
                                ${isOverdue ? 'Overdue' : 'Due Soon'}
                            </span>
                        </div>
                    `;
                }).join('');
            } else {
                deadlinesListEl.innerHTML = `<div class="p-4 text-center text-slate-500 italic text-xs">No overdue or imminent deadlines within 72h.</div>`;
            }

            // 4. Stale Satellites (On Hold in Inner Orbit)
            const staleItems = tasks.filter(t => t.phase === 'inner' && t.status === 'On Hold');
            const staleListEl = document.getElementById('radar-stale-list');
            if (staleItems.length > 0) {
                staleListEl.innerHTML = staleItems.map(t => `
                    <div class="p-2.5 bg-slate-900/80 border border-slate-700 rounded-lg flex items-center justify-between text-xs">
                        <div class="truncate">
                            <div class="font-bold text-slate-200 truncate">${escapeHtml(t.title)}</div>
                            <div class="text-[10px] text-slate-400">${escapeHtml(t.owner || 'Unassigned')} • Paused in Inner Orbit</div>
                        </div>
                        <button type="button" data-task-id="${escapeHtml(t.id)}" class="radar-stale-inspect-btn text-[11px] text-sky-400 hover:underline shrink-0">Inspect</button>
                    </div>
                `).join('');
            } else {
                staleListEl.innerHTML = `<div class="p-4 text-center text-slate-500 italic text-xs">No paused work in Inner Orbit. Flow is clean.</div>`;
            }
            if (staleListEl && !staleListEl._delegatedStaleClick) {
                staleListEl._delegatedStaleClick = true;
                staleListEl.addEventListener('click', (e) => {
                    const btn = e.target.closest('.radar-stale-inspect-btn');
                    if (!btn) return;
                    const t = state.tasks.find(x => x.id === btn.dataset.taskId);
                    if (t && typeof openInspector === 'function') openInspector(t, 'task');
                });
            }
        }

        /* --- TAB 4: CREW & CAPACITY CONSTELLATION --- */
        function renderCrewConstellationTab() {
            const activeCoreIds = new Set((state.cores || []).filter(c => c.status !== 'Archived').map(c => c.id));
            const tasks = (state.tasks || []).filter(t => t.status !== 'Archived' && t.status !== 'Cancelled' && (!Array.isArray(t.coreIds) || t.coreIds.length === 0 || t.coreIds.some(cid => activeCoreIds.has(cid))));
            const workloads = {};

            tasks.filter(t => t.status !== 'Completed').forEach(t => {
                const owner = t.owner && t.owner.trim() !== '' ? t.owner.trim() : 'Unassigned';
                if (!workloads[owner]) {
                    workloads[owner] = { owner, innerPts: 0, middlePts: 0, outerPts: 0, totalPts: 0, taskCount: 0 };
                }
                const pts = parseInt(t.oeiFib) || 1;
                if (t.phase === 'inner') workloads[owner].innerPts += pts;
                else if (t.phase === 'middle') workloads[owner].middlePts += pts;
                else workloads[owner].outerPts += pts;
                workloads[owner].totalPts += pts;
                workloads[owner].taskCount++;
            });

            const workloadArray = Object.values(workloads).sort((a, b) => b.innerPts - a.innerPts);
            const workloadListEl = document.getElementById('crew-workload-list');

            if (workloadArray.length > 0) {
                workloadListEl.innerHTML = workloadArray.map(w => {
                    const isOverburdened = w.innerPts > 15;
                    const maxPts = Math.max(...workloadArray.map(x => x.totalPts)) || 1;
                    const innerWidth = Math.round((w.innerPts / maxPts) * 100);
                    const middleWidth = Math.round((w.middlePts / maxPts) * 100);
                    const outerWidth = Math.round((w.outerPts / maxPts) * 100);

                    return `
                        <div class="p-3 bg-slate-900/80 border ${isOverburdened ? 'border-rose-700/60' : 'border-slate-700/70'} rounded-xl shadow-inner">
                            <div class="flex items-center justify-between mb-1.5 text-xs">
                                <div class="flex items-center gap-2">
                                    <span class="font-bold text-white">${escapeHtml(w.owner)}</span>
                                    ${isOverburdened ? `<span class="bg-rose-950/80 text-rose-300 border border-rose-700/70 text-[10px] font-bold px-1.5 py-0.2 rounded-full"><i class="fa-solid fa-triangle-exclamation mr-1"></i>Overburden (${w.innerPts} Inner pts)</span>` : ''}
                                </div>
                                <span class="tabular-nums text-slate-400 font-semibold">${w.totalPts} pts • ${w.taskCount} tasks</span>
                            </div>
                            <div class="w-full bg-slate-800 rounded-full h-2.5 flex overflow-hidden">
                                <div class="bg-sky-400 h-full" style="width: ${innerWidth}%" title="Inner (Sprint): ${w.innerPts} pts"></div>
                                <div class="bg-amber-400 h-full" style="width: ${middleWidth}%" title="Middle (Queued): ${w.middlePts} pts"></div>
                                <div class="bg-slate-500 h-full" style="width: ${outerWidth}%" title="Outer (Backlog): ${w.outerPts} pts"></div>
                            </div>
                        </div>
                    `;
                }).join('');
            } else {
                workloadListEl.innerHTML = `<div class="p-6 text-center text-slate-500 italic text-xs">No active tasks with assigned owners.</div>`;
            }

            // Category Investment Donut
            const categories = {};
            tasks.forEach(t => {
                const cat = t.category || 'General';
                categories[cat] = (categories[cat] || 0) + (parseInt(t.oeiFib) || 1);
            });

            const catLabels = Object.keys(categories);
            const catData = Object.values(categories);
            const catColors = ['#38bdf8', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#64748b', '#06b6d4'];

            if (crewCategoryChartInstance) {
                crewCategoryChartInstance.destroy();
                crewCategoryChartInstance = null;
            }
            const catCanvas = document.getElementById('crewCategoryChart');
            if (typeof Chart !== 'undefined' && catCanvas) {
                const existing = typeof Chart.getChart === 'function' ? Chart.getChart(catCanvas) : null;
                if (existing) existing.destroy();
                const catCtx = catCanvas.getContext('2d');
                if (catCtx) {
                    crewCategoryChartInstance = new Chart(catCtx, {
                        type: 'doughnut',
                        data: {
                            labels: catLabels,
                            datasets: [{
                                data: catData,
                                backgroundColor: catLabels.map((_, idx) => catColors[idx % catColors.length]),
                                borderColor: (typeof getComputedStyle === 'function' ? getComputedStyle(document.documentElement).getPropertyValue('--core-fill').trim() : '') || '#0f172a',
                                borderWidth: 2
                            }]
                        },
                        options: {
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: {
                                legend: { position: 'bottom', labels: { color: (typeof getComputedStyle === 'function' ? getComputedStyle(document.documentElement).getPropertyValue('--theme-text').trim() : '') || '#cbd5e1', font: { size: 10 } } }
                            },
                            cutout: '65%'
                        }
                    });
                    if (typeof window !== 'undefined') window.crewCategoryChartInstance = crewCategoryChartInstance;
                }
            }

            // Unassigned satellites
            const unassigned = tasks.filter(t => t.status !== 'Completed' && (!t.owner || t.owner.trim() === '' || t.owner === 'Unassigned'));
            document.getElementById('crew-unassigned-count').innerText = `${unassigned.length} Satellites`;
            const unassignedEl = document.getElementById('crew-unassigned-list');

            if (unassigned.length > 0) {
                unassignedEl.innerHTML = unassigned.map(t => `
                    <div class="p-2 bg-slate-900/80 border border-slate-700/70 rounded-lg flex items-center justify-between text-xs">
                        <div class="truncate mr-2">
                            <div class="font-semibold text-slate-200 truncate">${escapeHtml(t.title)}</div>
                            <div class="text-[10px] text-slate-500">${escapeHtml(t.category || 'General')} • ${t.oeiFib || 1} pts</div>
                        </div>
                        <button type="button" data-task-id="${escapeHtml(t.id)}" class="crew-claim-btn text-xs px-2 py-1 bg-sky-600 hover:bg-sky-500 text-white rounded shrink-0 font-bold">Claim</button>
                    </div>
                `).join('');
            } else {
                unassignedEl.innerHTML = `<div class="col-span-3 p-4 text-center text-slate-500 italic text-xs">All active satellites have designated crew owners!</div>`;
            }
            if (unassignedEl && !unassignedEl._delegatedClaimClick) {
                unassignedEl._delegatedClaimClick = true;
                unassignedEl.addEventListener('click', (e) => {
                    const btn = e.target.closest('.crew-claim-btn');
                    if (!btn) return;
                    const t = state.tasks.find(x => x.id === btn.dataset.taskId);
                    if (t && typeof openInspector === 'function') openInspector(t, 'task');
                });
            }
        }

        async function exportChartPNG() {
            let canvas = null;
            if (currentDashTab === 'velocity') canvas = document.getElementById('velocityTierChart');
            else if (currentDashTab === 'crew') canvas = document.getElementById('crewCategoryChart');
            if (!canvas) {
                showToast("Switch to Orbital Flow or Crew tab to export chart", "fa-info-circle", "text-sky-400");
                return;
            }
            const dataUrl = canvas.toDataURL('image/png', 1.0);
            const b64 = dataUrl.replace(/^data:image\/png;base64,/, '');
            await saveExportAsset({
                filename: `Apogee_${currentDashTab}_${new Date().toISOString().split('T')[0]}.png`,
                content: b64,
                isBase64: true,
                mimeType: 'image/png',
                filterName: 'PNG Image (*.png)',
                extensions: ['png'],
                toastMsg: 'Chart PNG Exported',
                toastIcon: 'fa-image',
                toastColor: 'text-emerald-400'
            });
        }

        function csvCell(val) {
            let s = String(val ?? '');
            if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
            return `"${s.replace(/"/g, '""')}"`;
        }

        async function exportToCSV() {
            let csv = "Type,Title,Category,Status,Phase,Owner,Stakeholder,Value,Unit,Spent/Saved,OEi Score,Moons,Created,End Date,Review Date,Description\n";
            [...state.cores.map(c=>({ ...c, isType: 'Core', phase: 'Center' })), ...state.tasks.map(t=>({ ...t, isType: t.type || 'Task' }))].forEach(i => {
                const moonStr = (i.moons && i.moons.length > 0) ? `${i.moons.filter(m => m.completed).length}/${i.moons.length} Done` : '';
                const row = [
                    csvCell(i.isType), csvCell(i.title), csvCell(i.category||''), csvCell(i.status||''), csvCell(i.phase||''), csvCell(i.owner||''), csvCell(i.stakeholder||''),
                    csvCell(i.valAmount||''), csvCell(i.valUnit||''), csvCell(i.valType||''), csvCell(i.oeiFib||''), csvCell(moonStr), csvCell(i.createdAt ? new Date(i.createdAt).toLocaleDateString() : ''), 
                    csvCell(i.endDate||''), csvCell(i.reviewDate||''), csvCell(i.desc||'')
                ];
                csv += row.join(",") + "\n";
            });
            await saveExportAsset({
                filename: `Apogee_Export_${new Date().toISOString().split('T')[0]}.csv`,
                content: csv,
                isBase64: false,
                mimeType: 'text/csv;charset=utf-8;',
                filterName: 'CSV Spreadsheet (*.csv)',
                extensions: ['csv'],
                toastMsg: 'CSV Exported',
                toastIcon: 'fa-file-excel',
                toastColor: 'text-emerald-400'
            });
        }

        let currentVaultTab = 'cores';

        function switchVaultTab(tab) {
            currentVaultTab = tab;
            const tabCores = document.getElementById('vault-tab-cores');
            const tabTasks = document.getElementById('vault-tab-tasks');
            const coreListEl = document.getElementById('vault-core-list');
            const taskListEl = document.getElementById('vault-task-list');

            if (tab === 'cores') {
                if (tabCores) tabCores.className = "flex-1 py-1 text-xs font-semibold rounded bg-sky-600/30 text-sky-300 border border-sky-500/40 shadow-sm flex items-center justify-center gap-1.5 transition-all";
                if (tabTasks) tabTasks.className = "flex-1 py-1 text-xs font-semibold rounded text-slate-400 hover:text-white border border-transparent flex items-center justify-center gap-1.5 transition-all";
                if (coreListEl) coreListEl.classList.remove('hidden');
                if (taskListEl) taskListEl.classList.add('hidden');
            } else {
                if (tabTasks) tabTasks.className = "flex-1 py-1 text-xs font-semibold rounded bg-purple-600/30 text-purple-300 border border-purple-500/40 shadow-sm flex items-center justify-center gap-1.5 transition-all";
                if (tabCores) tabCores.className = "flex-1 py-1 text-xs font-semibold rounded text-slate-400 hover:text-white border border-transparent flex items-center justify-center gap-1.5 transition-all";
                if (coreListEl) coreListEl.classList.add('hidden');
                if (taskListEl) taskListEl.classList.remove('hidden');
                renderVaultTasksList();
            }
        }

        function renderVaultTasksList() {
            const listEl = document.getElementById('vault-task-list');
            if (!listEl) return;
            const archivedTasks = state.tasks.filter(t => t.status === 'Archived');
            if (archivedTasks.length === 0) {
                listEl.innerHTML = '<div class="text-xs text-slate-500 italic p-3 text-center mt-10">No archived orbiters in vault.</div>';
                return;
            }
            listEl.innerHTML = archivedTasks.map(t => {
                const parentCore = state.cores.find(c => t.coreIds && t.coreIds.includes(c.id));
                const coreTitle = parentCore ? parentCore.title : 'Unassigned';
                return `
                    <button type="button" data-task-id="${escapeHtml(t.id)}" class="vault-task-btn w-full text-left p-3 hover:bg-slate-700/50 rounded transition-colors border border-transparent hover:border-slate-600 group">
                        <div class="flex items-center justify-between gap-1">
                            <div class="font-bold text-slate-200 group-hover:text-white text-sm truncate">${escapeHtml(t.title)}</div>
                            <span class="text-[9px] px-1.5 py-0.2 rounded bg-purple-950 text-purple-300 border border-purple-700/50 shrink-0 uppercase font-semibold">Archived</span>
                        </div>
                        <div class="text-xs text-slate-400 truncate mt-1 flex items-center gap-1.5">
                            <i class="fa-solid fa-anchor text-[10px] text-sky-400"></i> ${escapeHtml(coreTitle)}
                            ${t.oeiFib ? `<span class="text-slate-500">• ${t.oeiFib} pts</span>` : ''}
                        </div>
                    </button>
                `;
            }).join("");
            if (!listEl._delegatedVaultTaskClick) {
                listEl._delegatedVaultTaskClick = true;
                listEl.addEventListener('click', (e) => {
                    const btn = e.target.closest('.vault-task-btn');
                    if (!btn) return;
                    const it = state.tasks.find(x => x.id === btn.dataset.taskId);
                    if (it) openVaultInspector(it, 'task');
                });
            }
        }

        function openVault() {
            closeAllNavModals();
            document.getElementById('vault-modal').classList.remove('hidden');
            const vaultCores = state.cores.filter(c => c.status === 'Completed' || c.status === 'Archived');
            const vaultTasks = state.tasks.filter(t => t.status === 'Archived');
            
            const coresCountEl = document.getElementById('vault-cores-count');
            if (coresCountEl) coresCountEl.textContent = vaultCores.length;
            const tasksCountEl = document.getElementById('vault-tasks-count');
            if (tasksCountEl) tasksCountEl.textContent = vaultTasks.length;

            const listEl = document.getElementById('vault-core-list');
            if(vaultCores.length === 0) {
                listEl.innerHTML = '<div class="text-xs text-slate-500 italic p-3 text-center mt-10">No completed or archived cores found.</div>';
            } else {
                listEl.innerHTML = vaultCores.map(c => `
                    <button type="button" data-core-id="${escapeHtml(c.id)}" class="vault-core-btn w-full text-left p-3 hover:bg-slate-700/50 rounded transition-colors border border-transparent hover:border-slate-600 group">
                        <div class="font-bold text-slate-200 group-hover:text-white text-sm truncate">${escapeHtml(c.title)}</div>
                        <div class="text-xs text-slate-500 truncate mt-1">${escapeHtml(c.desc || 'No description provided')}</div>
                    </button>
                `).join("");
            }
            if (listEl && !listEl._delegatedVaultCoreClick) {
                listEl._delegatedVaultCoreClick = true;
                listEl.addEventListener('click', (e) => {
                    const btn = e.target.closest('.vault-core-btn');
                    if (!btn) return;
                    renderVaultCanvas(btn.dataset.coreId);
                });
            }
            switchVaultTab(currentVaultTab || 'cores');
        }

        function closeVault() {
            const modal = document.getElementById('vault-modal');
            if (!modal || modal.classList.contains('hidden')) return;
            modal.classList.add('hidden');
            document.getElementById('vault-canvas-container').innerHTML = ''; 
            document.getElementById('vault-canvas-container').classList.add('opacity-0');
            document.getElementById('vault-empty-state').classList.remove('hidden');
            closeVaultInspector();
        }

        function renderVaultCanvas(coreId) {
            document.getElementById('vault-empty-state').classList.add('hidden');
            const container = document.getElementById('vault-canvas-container');
            container.innerHTML = '';
            container.classList.remove('opacity-0');
            
            const core = state.cores.find(c => c.id === coreId);
            const vaultTasks = state.tasks.filter(t => Array.isArray(t.coreIds) && t.coreIds.includes(coreId));
            
            const vw = container.clientWidth;
            const vh = container.clientHeight;
            const cx = vw/2, cy = vh/2;
            
            const vSvg = d3.select("#vault-canvas-container").append("svg").attr("width", "100%").attr("height", "100%");
            const vG = vSvg.append("g").attr("transform", `translate(${cx},${cy})`);
            
            const vZoom = d3.zoom().scaleExtent([0.5, 3]).on("zoom", (e) => vG.attr("transform", e.transform));
            vSvg.call(vZoom).call(vZoom.transform, d3.zoomIdentity.translate(cx, cy).scale(0.8));

            ['inner', 'middle', 'outer'].forEach(phase => {
                const phaseLabels = { 'inner': 'Active', 'middle': 'Up Next', 'outer': 'Backlog' };
                
                vG.append("circle").attr("class", `orbit-ring orbit-ring-${phase}`).attr("r", orbitRadii[phase]);
                vG.append("circle").attr("class", `orbit-marker orbit-marker-${phase}`).attr("r", 4).attr("cx", 0).attr("cy", -orbitRadii[phase]);
                vG.append("text").attr("class", `orbit-label orbit-label-${phase}`).attr("x", 0).attr("y", -orbitRadii[phase] - 8).text(phaseLabels[phase]);
            });

            vaultTasks.forEach((t, i) => {
                const angle = (i / vaultTasks.length) * Math.PI * 2;
                const r = orbitRadii[t.phase];
                const tx = Math.cos(angle) * r;
                const ty = Math.sin(angle) * r;
                
                const tG = vG.append("g").attr("transform", `translate(${tx},${ty})`).style("cursor", "pointer").on("click", () => openVaultInspector(t, 'task'));
                
                let iconStr = t.status === 'Completed' ? 'fa-check text-emerald-400' : getIconForType(t.type);

                const vPalette = (palettes[state.theme] || palettes.default);
                tG.append("circle").attr("r", 20).attr("fill", vPalette[t.phase] || '#0ea5e9').attr("opacity", 0.8).attr("stroke", t.status==='Completed'?'#10b981':'#64748b').attr("stroke-width", 2);
                tG.append("foreignObject").attr("x", -12).attr("y", -12).attr("width", 24).attr("height", 24).append("xhtml:div").style("display", "flex").style("justify-content", "center").style("align-items", "center").style("height", "100%").style("color", "white").style("font-size", "12px").html(`<i class="fa-solid ${escapeHtml(iconStr)}"></i>`);
                tG.append("text").attr("y", 35).attr("text-anchor", "middle").attr("fill", "#94a3b8").attr("font-size", "12px").attr("font-family", "'Space Grotesk', sans-serif").text(t.title);
            });

            const vPalette = (palettes[state.theme] || palettes.default);
            const cG = vG.append("g").style("cursor", "pointer").on("click", () => openVaultInspector(core, 'core'));
            cG.append("circle").attr("r", 40).attr("fill", vPalette.coreFill || "#0f172a").attr("stroke", vPalette.core || "#10b981").attr("stroke-width", 3).style("filter", `drop-shadow(0 0 15px ${vPalette.coreGlow || 'rgba(16, 185, 129, 0.3)'})`);
            cG.append("text").attr("y", 5).attr("text-anchor", "middle").attr("fill", "#f8fafc").attr("font-size", "14px").attr("font-weight", "bold").attr("font-family", "'Space Grotesk', sans-serif").text(core.title);
        }

        function openVaultInspector(data, type) {
            const panel = document.getElementById('vault-inspector');
            panel.classList.remove('hidden');
            setTimeout(() => panel.classList.remove('translate-x-full'), 10);
            
            panel.setAttribute('data-inspect-id', data.id);
            
            document.getElementById('vault-reactivate-btn').style.display = 'flex';
            document.getElementById('vault-inspect-type-label').innerText = type === 'core' ? 'Core' : (data.type || 'Orbiter');
            document.getElementById('vault-inspect-title').innerText = data.title;
            
            const statusEl = document.getElementById('vault-inspect-status');
            statusEl.innerText = data.status || 'Archived';
            statusEl.className = data.status === 'Completed' ? 'font-bold text-green-400' : 'font-bold text-purple-400';

            document.getElementById('vault-inspect-owner').innerText = data.owner || '--';
            document.getElementById('vault-inspect-stakeholder').innerText = data.stakeholder || '--';
            document.getElementById('vault-inspect-created').innerText = data.createdAt ? new Date(data.createdAt).toLocaleDateString() : '--';
            document.getElementById('vault-inspect-review').innerText = data.reviewDate || '--';
            document.getElementById('vault-inspect-end').innerText = data.endDate || '--';
            document.getElementById('vault-inspect-desc').innerText = data.desc || 'No description.';
            
            const logEl = document.getElementById('vault-inspect-log');
            if (!data.updates || data.updates.length === 0) logEl.innerHTML = '<span class="text-slate-500 italic">No history logged.</span>';
            else logEl.innerHTML = data.updates.map(u => `<div class="bg-slate-900/80 p-2 rounded border border-slate-700/50"><span class="text-sky-400 font-bold block mb-1">${new Date(u.date).toLocaleString([],{dateStyle:'short',timeStyle:'short'})}</span>${escapeHtml(u.text)}</div>`).join("");
        }

        function closeVaultInspector() { 
            const panel = document.getElementById('vault-inspector');
            panel.classList.add('translate-x-full');
            setTimeout(() => panel.classList.add('hidden'), 300);
        }

        function reactivateVaultItem(targetId) {
            const id = targetId || document.getElementById('vault-inspector').getAttribute('data-inspect-id');
            const core = state.cores.find(c => c.id === id);
            if (core) {
                core.status = 'In Progress';
                if (!core.updates) core.updates = [];
                core.updates.push({ date: new Date().toISOString(), text: "Project reactivated from Archive Vault." });
                saveWorkspace(); updateCoreUILists(); restartSimulation(); if(isListView) renderListView(); closeVault();
                showToast(`Core "${core.title}" reactivated!`, "fa-arrow-rotate-left", "text-emerald-400");
                setTimeout(zoomToFit, 100);
                return;
            }
            const task = state.tasks.find(t => t.id === id);
            if (task) {
                task.status = 'Not Started';
                task.archivedAt = null;
                task.lastTouchedAt = new Date().toISOString();
                if (!task.updates) task.updates = [];
                task.updates.push({ date: new Date().toISOString(), text: "Satellite restored to canvas from Archive Vault." });
                saveWorkspace(); restartSimulation(); if(isListView) renderListView(); closeVault();
                showToast(`Satellite "${task.title}" restored to canvas!`, "fa-arrow-rotate-left", "text-emerald-400");
                return;
            }
        }

        function openBackup() {
            closeAllNavModals();
            document.getElementById('backup-modal').classList.remove('hidden');
        }
        function closeBackup() { document.getElementById('backup-modal').classList.add('hidden'); }

        async function exportBackupJSON() {
            const backupData = JSON.stringify(state, null, 2);
            await saveExportAsset({
                filename: `Apogee_Backup_${new Date().toISOString().split('T')[0]}.json`,
                content: backupData,
                isBase64: false,
                mimeType: 'application/json',
                filterName: 'JSON Backup (*.json)',
                extensions: ['json'],
                toastMsg: 'JSON Backup Exported',
                toastIcon: 'fa-download',
                toastColor: 'text-emerald-400'
            });
        }

        function exportBackupMarkdown() {
            if (typeof JSZip === 'undefined') {
                showToast("JSZip library failed to load. Cannot export markdown zip.", "fa-triangle-exclamation", "text-red-400");
                return;
            }
            
            const zip = new JSZip();
            const usedFilenames = new Set();
            
            state.cores.forEach(core => {
                const linkedNames = (core.linkedCores || [])
                    .map(id => state.cores.find(c => c.id === id)?.title)
                    .filter(Boolean)
                    .map(name => `\n  - "[[${name}]]"`)
                    .join('');

                const safeCoreTitle = (core.title || 'Untitled Core').replace(/"/g, '\\"');
                let md = `---\n`;
                md += `title: "${safeCoreTitle}"\n`;
                md += `aliases:\n  - "${safeCoreTitle}"\n`;
                md += `category: "${(core.category || '').replace(/"/g, '\\"')}"\n`;
                md += `status: "${(core.status || '').replace(/"/g, '\\"')}"\n`;
                md += `owner: "${(core.owner || '').replace(/"/g, '\\"')}"\n`;
                md += `stakeholder: "${(core.stakeholder || '').replace(/"/g, '\\"')}"\n`;
                md += `createdAt: "${core.createdAt || ''}"\n`;
                md += `endDate: "${core.endDate || ''}"\n`;
                if(core.valAmount) md += `value: "${core.valAmount} ${core.valUnit} (${core.valType})"\n`;
                if(linkedNames) md += `links:${linkedNames}\n`;
                md += `---\n\n`;
                
                md += `# ${core.title}\n\n`;
                if (core.desc) md += `${core.desc}\n\n`;

                const coreTasks = state.tasks.filter(t => t.coreIds && t.coreIds.includes(core.id));
                
                const writeTasks = (phaseName, filterKey) => {
                    const filtered = coreTasks.filter(t => t.phase === filterKey);
                    if(filtered.length === 0) return;
                    md += `## ${phaseName} Orbit\n`;
                    filtered.forEach(t => {
                        const check = t.status === 'Completed' ? '[x]' : '[ ]';
                        const ownerStr = t.owner ? ` (@${t.owner})` : '';
                        const oeiStr = t.oeiFib ? ` [OEi: ${t.oeiFib}]` : '';
                        const depsStr = t.dependsOn && t.dependsOn.length > 0 
                            ? ` [Depends on: ${t.dependsOn.map(did => state.tasks.find(x => x.id === did)?.title).filter(Boolean).map(name => `[[${name}]]`).join(', ')}]` 
                            : '';

                        const otherCoreLinks = (t.coreIds || [])
                            .filter(cid => cid !== core.id)
                            .map(cid => state.cores.find(c => c.id === cid)?.title)
                            .filter(Boolean)
                            .map(name => `[[${name}]]`);
                        const multiCoreStr = otherCoreLinks.length > 0 ? ` [Tethered Cores: ${otherCoreLinks.join(', ')}]` : '';

                        md += `- ${check} [${t.type || 'Task'}] **${t.title}**${ownerStr}${oeiStr}${depsStr}${multiCoreStr}\n`;
                        if(t.desc) {
                            const descLines = t.desc.split('\n').filter(Boolean).map(l => `  - *${l.trim()}*`).join('\n');
                            if (descLines) md += `${descLines}\n`;
                        }
                        if(t.moons && t.moons.length > 0) {
                            t.moons.forEach(m => {
                                const moonCheck = m.completed ? '[x]' : '[ ]';
                                md += `  - ${moonCheck} ${m.title}\n`;
                            });
                        }
                    });
                    md += `\n`;
                };

                writeTasks("Inner", "inner");
                writeTasks("Middle", "middle");
                writeTasks("Outer", "outer");

                let safeName = core.title.replace(/[^a-z0-9]/gi, '_').toLowerCase();
                
                if (usedFilenames.has(safeName)) {
                    safeName = `${safeName}_${core.id}`;
                }
                usedFilenames.add(safeName);

                zip.file(`${safeName}.md`, md);
            });

            zip.generateAsync({ type: "base64" }).then(async function(base64Content) {
                await saveExportAsset({
                    filename: `Apogee_Markdown_Export_${new Date().toISOString().split('T')[0]}.zip`,
                    content: base64Content,
                    isBase64: true,
                    mimeType: 'application/zip',
                    filterName: 'Markdown Archive (*.zip)',
                    extensions: ['zip'],
                    toastMsg: 'Markdown Zip Exported',
                    toastIcon: 'fa-file-zipper',
                    toastColor: 'text-sky-400'
                });
            });
        }

        function handleRestoreFileSelect(event) {
            const file = event.target.files && event.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const content = e.target.result;
                    if (typeof window.loadApogeeFileData === 'function') {
                        window.loadApogeeFileData(content, file.name);
                    } else if (typeof loadApogeeFileData === 'function') {
                        loadApogeeFileData(content, file.name);
                    }
                } catch(err) {
                    console.error("Restore error:", err);
                    showToast("This file doesn't look like a valid Apogee project or backup.", "fa-triangle-exclamation", "text-red-400");
                }
            };
            reader.readAsText(file);
            event.target.value = ''; 
        }

        function cancelRestore() {
            const modal = document.getElementById('restore-confirm-modal');
            if (modal) modal.classList.add('hidden');
            if (typeof window !== 'undefined') window.pendingRestoreData = null;
        }

        function executeRestore() {
            const data = (typeof pendingRestoreData !== 'undefined' && pendingRestoreData) ? pendingRestoreData : (typeof window !== 'undefined' ? window.pendingRestoreData : null);
            if (!data) return;
            Object.keys(state).forEach(k => delete state[k]);
            Object.assign(state, data);
            if (typeof window !== "undefined") {
                window.state = state;
                window.pendingRestoreData = null;
            }
            
            state.cores.forEach((c, i) => {
                if (c.anchorAngle === undefined) {
                    c.anchorAngle = state.cores.length > 1 ? (i / state.cores.length) * 2 * Math.PI : 0;
                }
            });

            if (typeof window.saveWorkspace === 'function') window.saveWorkspace();
            else if (typeof saveWorkspace === 'function') saveWorkspace();

            closeBackup();
            cancelRestore();

            if (typeof window.updateCoreUILists === 'function') window.updateCoreUILists();
            else if (typeof updateCoreUILists === 'function') updateCoreUILists();

            if (typeof window.restartSimulation === 'function') window.restartSimulation();
            else if (typeof restartSimulation === 'function') restartSimulation();

            if (typeof window.isListView !== 'undefined' && window.isListView && typeof window.renderListView === 'function') {
                window.renderListView();
            }
            showToast("Workspace fully restored!", "fa-check-circle", "text-emerald-400");
            setTimeout(() => {
                if (typeof window.zoomToFit === 'function') window.zoomToFit();
                else if (typeof zoomToFit === 'function') zoomToFit();
            }, 100);
        }

        function openOeiHelp() { document.getElementById('oei-help-modal').classList.remove('hidden'); }
        function closeOeiHelp() { document.getElementById('oei-help-modal').classList.add('hidden'); }
        
        function openValueHelp() { document.getElementById('value-help-modal').classList.remove('hidden'); }
        function closeValueHelp() { document.getElementById('value-help-modal').classList.add('hidden'); }



if (typeof window !== "undefined") {
    window.openDashboard = openDashboard;
    window.closeDashboard = closeDashboard;
    window.switchDashTab = switchDashTab;
    window.switchDashboardTab = switchDashTab;
    window.renderMissionControlTab = renderMissionControlTab;
    window.renderOrbitalFlowTab = renderOrbitalFlowTab;
    window.renderBlockerRadarTab = renderBlockerRadarTab;
    window.renderCrewConstellationTab = renderCrewConstellationTab;
    window.exportChartPNG = exportChartPNG;
    window.exportToCSV = exportToCSV;
    window.switchVaultTab = switchVaultTab;
    window.renderVaultTasksList = renderVaultTasksList;
    window.openVault = openVault;
    window.closeVault = closeVault;
    window.renderVaultCanvas = renderVaultCanvas;
    window.openVaultInspector = openVaultInspector;
    window.closeVaultInspector = closeVaultInspector;
    window.reactivateVaultItem = reactivateVaultItem;
    window.openBackup = openBackup;
    window.closeBackup = closeBackup;
    window.exportBackupJSON = exportBackupJSON;
    window.exportBackupMarkdown = exportBackupMarkdown;
    window.handleRestoreFileSelect = handleRestoreFileSelect;
    window.cancelRestore = cancelRestore;
    window.executeRestore = executeRestore;
    window.openOeiHelp = openOeiHelp;
    window.closeOeiHelp = closeOeiHelp;
    window.openValueHelp = openValueHelp;
    window.closeValueHelp = closeValueHelp;
}

export {
    openDashboard,
    closeDashboard,
    switchDashTab,
    renderMissionControlTab,
    renderOrbitalFlowTab,
    renderBlockerRadarTab,
    renderCrewConstellationTab,
    exportChartPNG,
    exportToCSV,
    switchVaultTab,
    renderVaultTasksList,
    openVault,
    closeVault,
    renderVaultCanvas,
    openVaultInspector,
    closeVaultInspector,
    reactivateVaultItem,
    openBackup,
    closeBackup,
    exportBackupJSON,
    exportBackupMarkdown,
    handleRestoreFileSelect,
    cancelRestore,
    executeRestore,
    openOeiHelp,
    closeOeiHelp,
    openValueHelp,
    closeValueHelp
};

