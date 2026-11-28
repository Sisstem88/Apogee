/**
 * Executive 1-Click Mission Briefing & Standup Export.
 * Generates structured summaries with delivery confidence, capital savings, and blocker registers.
 */

import { state } from "../core/state.js";
import { escapeHtml, showToast } from "../core/utils.js";

        /* --- 7. EXECUTIVE 1-CLICK MISSION BRIEFING --- */
        function openExecutiveBriefing() {
            const cores = (state.cores || []).filter(c => c.status !== 'Archived');
            const activeCoreIds = new Set(cores.map(c => c.id));
            const tasks = (state.tasks || []).filter(t => t.status !== 'Archived' && t.status !== 'Cancelled' && (!Array.isArray(t.coreIds) || t.coreIds.length === 0 || t.coreIds.some(cid => activeCoreIds.has(cid))));
            const wsName = (typeof currentWorkspaceName !== 'undefined' ? currentWorkspaceName : (typeof window !== 'undefined' ? window.currentWorkspaceName : null)) || 'Default Workspace';
            const todayStr = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

            let onTrack = 0, atRisk = 0, critical = 0;
            cores.forEach(c => {
                const health = getCoreHealth(c);
                if (health === 'red') critical++;
                else if (health === 'amber') atRisk++;
                else onTrack++;
            });
            const confPct = cores.length > 0 ? Math.round(((onTrack * 1.0) + (atRisk * 0.5)) / cores.length * 100) : 100;
            const confColor = confPct >= 75 ? 'text-emerald-400' : (confPct >= 50 ? 'text-amber-400' : 'text-rose-400');
            const confStatus = confPct >= 75 ? 'ON TRACK (HEALTHY)' : (confPct >= 50 ? 'AT RISK' : 'CRITICAL FRICTION');

            const totalPoints = tasks.reduce((acc, t) => acc + (parseInt(t.oeiFib) || 1), 0);
            const donePoints = tasks.filter(t => t.status === 'Completed').reduce((acc, t) => acc + (parseInt(t.oeiFib) || 1), 0);
            const blockedTasks = tasks.filter(t => t.status !== 'Completed' && (t.status === 'Blocked' || isTaskBlocked(t)));

            let coresRows = cores.map(c => {
                const cTasks = tasks.filter(t => t.coreIds && t.coreIds.includes(c.id));
                const cDone = cTasks.filter(t => t.status === 'Completed').length;
                const cHealth = getCoreHealth(c);
                const healthBadge = cHealth === 'red' ? '<span class="text-rose-400 font-bold">Overdue</span>' : (cHealth === 'amber' ? '<span class="text-amber-400 font-bold">At Risk</span>' : '<span class="text-emerald-400 font-bold">On Track</span>');
                return `
                    <tr class="border-t border-slate-700/60">
                        <td class="py-2.5 px-3 font-semibold text-white">${escapeHtml(c.title)}</td>
                        <td class="py-2.5 px-3 text-xs text-sky-300">${escapeHtml(c.category || 'General')}</td>
                        <td class="py-2.5 px-3 text-xs">${escapeHtml(c.owner || 'Unassigned')}</td>
                        <td class="py-2.5 px-3 text-xs tabular-nums">${escapeHtml(c.endDate || 'No deadline')}</td>
                        <td class="py-2.5 px-3 text-xs tabular-nums">${cDone}/${cTasks.length} tasks</td>
                        <td class="py-2.5 px-3 text-xs">${healthBadge}</td>
                    </tr>
                `;
            }).join('');

            let blockersHtml = '';
            if (blockedTasks.length > 0) {
                blockersHtml = `
                    <div class="p-4 bg-rose-950/30 border border-rose-800/60 rounded-xl space-y-2">
                        <h4 class="text-xs font-bold uppercase tracking-wider text-rose-400 flex items-center gap-2">
                            <i class="fa-solid fa-triangle-exclamation"></i> Critical Blockers & Delivery Impediments (${blockedTasks.length})
                        </h4>
                        <ul class="list-disc pl-5 text-xs text-rose-200 space-y-1">
                            ${blockedTasks.map(t => `<li><strong>${escapeHtml(t.title)}</strong> — ${t.owner ? 'Owner: ' + escapeHtml(t.owner) : 'Unassigned'} ${t.desc ? '(' + escapeHtml(t.desc) + ')' : ''}</li>`).join('')}
                        </ul>
                    </div>
                `;
            }

            const container = document.getElementById('briefing-body');
            container.innerHTML = `
                <div class="border-b border-slate-700 pb-4 flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <div class="text-xs font-bold uppercase tracking-wider text-sky-400">Executive Mission Briefing</div>
                        <h1 class="text-2xl font-bold text-white mt-0.5">${escapeHtml(wsName)}</h1>
                        <p class="text-xs text-slate-400 mt-1"><i class="fa-regular fa-calendar mr-1"></i> Generated on ${todayStr}</p>
                    </div>
                    <div class="bg-slate-800/90 border border-slate-700 p-3.5 rounded-xl text-right">
                        <div class="text-[10px] uppercase font-bold text-slate-400">Delivery Confidence</div>
                        <div class="text-2xl font-bold tabular-nums ${confColor}">${confPct}%</div>
                        <div class="text-[10px] font-bold ${confColor}">${confStatus}</div>
                    </div>
                </div>

                <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div class="bg-slate-800/80 border border-slate-700 p-3 rounded-xl text-center">
                        <div class="text-[10px] uppercase font-bold text-slate-400">Cores</div>
                        <div class="text-xl font-bold tabular-nums text-white mt-1">${cores.length}</div>
                    </div>
                    <div class="bg-slate-800/80 border border-slate-700 p-3 rounded-xl text-center">
                        <div class="text-[10px] uppercase font-bold text-slate-400">Total Orbiters</div>
                        <div class="text-xl font-bold tabular-nums text-sky-300 mt-1">${tasks.length}</div>
                    </div>
                    <div class="bg-slate-800/80 border border-slate-700 p-3 rounded-xl text-center">
                        <div class="text-[10px] uppercase font-bold text-slate-400">OEi Points Delivered</div>
                        <div class="text-xl font-bold tabular-nums text-emerald-400 mt-1">${donePoints} / ${totalPoints}</div>
                    </div>
                    <div class="bg-slate-800/80 border border-slate-700 p-3 rounded-xl text-center">
                        <div class="text-[10px] uppercase font-bold text-slate-400">Active Friction</div>
                        <div class="text-xl font-bold tabular-nums ${blockedTasks.length > 0 ? 'text-rose-400' : 'text-slate-400'} mt-1">${blockedTasks.length} Blocked</div>
                    </div>
                </div>

                ${blockersHtml}

                <div class="space-y-2">
                    <h3 class="text-xs font-bold uppercase tracking-wider text-slate-300">Core Status & Velocity</h3>
                    <div class="bg-slate-800/60 border border-slate-700 rounded-xl overflow-hidden shadow">
                        <table class="w-full text-left text-xs text-slate-300">
                            <thead class="bg-slate-900 text-slate-400 uppercase font-semibold text-[10px]">
                                <tr>
                                    <th class="py-2.5 px-3">Core Title</th>
                                    <th class="py-2.5 px-3">Category</th>
                                    <th class="py-2.5 px-3">Lead Owner</th>
                                    <th class="py-2.5 px-3">Target Date</th>
                                    <th class="py-2.5 px-3">Progress</th>
                                    <th class="py-2.5 px-3">Trajectory</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-slate-800">
                                ${coresRows || '<tr><td colspan="6" class="p-3 text-center text-slate-500 italic">No Cores defined.</td></tr>'}
                            </tbody>
                        </table>
                    </div>
                </div>
            `;

            document.getElementById('briefing-modal').classList.remove('hidden');
        }

        function closeBriefingModal() {
            document.getElementById('briefing-modal').classList.add('hidden');
        }

        function printBriefing() {
            window.print();
        }

        function copyBriefingMarkdown() {
            const cores = (state.cores || []).filter(c => c.status !== 'Archived');
            const activeCoreIds = new Set(cores.map(c => c.id));
            const tasks = (state.tasks || []).filter(t => t.status !== 'Archived' && t.status !== 'Cancelled' && (!Array.isArray(t.coreIds) || t.coreIds.length === 0 || t.coreIds.some(cid => activeCoreIds.has(cid))));
            const wsName = (typeof currentWorkspaceName !== 'undefined' ? currentWorkspaceName : (typeof window !== 'undefined' ? window.currentWorkspaceName : null)) || 'Default Workspace';
            const todayStr = new Date().toISOString().split('T')[0];

            let md = `# Executive Mission Briefing: ${wsName}\n`;
            md += `*Generated: ${todayStr}*\n\n`;

            const totalPoints = tasks.reduce((acc, t) => acc + (parseInt(t.oeiFib) || 1), 0);
            const donePoints = tasks.filter(t => t.status === 'Completed').reduce((acc, t) => acc + (parseInt(t.oeiFib) || 1), 0);
            const blockedTasks = tasks.filter(t => t.status !== 'Completed' && (t.status === 'Blocked' || isTaskBlocked(t)));

            md += `## Key Metrics\n`;
            md += `- **Total Cores:** ${cores.length}\n`;
            md += `- **Total Orbiters:** ${tasks.length}\n`;
            md += `- **OEi Points Burned:** ${donePoints} / ${totalPoints} (${totalPoints > 0 ? Math.round((donePoints/totalPoints)*100) : 0}%)\n`;
            md += `- **Active Blockers:** ${blockedTasks.length}\n\n`;

            if (blockedTasks.length > 0) {
                md += `## ⚠️ Blockers & Impediments\n`;
                blockedTasks.forEach(t => {
                    md += `- **${t.title}** (Owner: ${t.owner || 'Unassigned'}) ${t.desc ? '- ' + t.desc : ''}\n`;
                });
                md += `\n`;
            }

            md += `## Cores\n`;
            cores.forEach(c => {
                const cTasks = tasks.filter(t => t.coreIds && t.coreIds.includes(c.id));
                const cDone = cTasks.filter(t => t.status === 'Completed').length;
                md += `### ${c.title} [${getCoreHealth(c).toUpperCase()}]\n`;
                md += `- Category: ${c.category || 'General'} | Owner: ${c.owner || 'Unassigned'} | Due: ${c.endDate || 'None'}\n`;
                md += `- Progress: ${cDone}/${cTasks.length} orbiters completed\n\n`;
            });

            navigator.clipboard.writeText(md).then(() => {
                showToast("Mission Briefing copied as Markdown!", "fa-copy", "text-emerald-400");
            }).catch(() => {
                showToast("Failed to copy to clipboard", "fa-triangle-exclamation", "text-red-400");
            });
        }


if (typeof window !== "undefined") {
    window.openExecutiveBriefing = openExecutiveBriefing;
    window.closeBriefingModal = closeBriefingModal;
    window.closeExecutiveBriefing = closeBriefingModal;
    window.printBriefing = printBriefing;
    window.printExecutiveBriefing = printBriefing;
    window.copyBriefingMarkdown = copyBriefingMarkdown;
}

export {
    openExecutiveBriefing,
    closeBriefingModal,
    printBriefing,
    copyBriefingMarkdown
};

