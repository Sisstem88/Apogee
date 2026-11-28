/**
 * Gravitational Blocker Wells (Spacetime Curvature).
 * Detects prerequisite bottlenecks and handles one-click resolution.
 */

import { state } from "../core/state.js";
import { escapeHtml, showToast } from "../core/utils.js";

        function isTaskBlocked(task) {
            if (!task || task.status === 'Completed' || task.status === 'Cancelled' || task.status === 'Archived') return false;
            if (!task.dependsOn || task.dependsOn.length === 0) return false;
            return task.dependsOn.some(depId => {
                const dep = state.tasks.find(t => t.id === depId);
                return dep && dep.status !== 'Completed' && dep.status !== 'Cancelled' && dep.status !== 'Archived';
            });
        }

        /* --- PHASE 3: GRAVITATIONAL BLOCKER WELLS (SPACETIME CURVATURE) --- */
        function getBlockerWellInfo(taskId) {
            if (!taskId || !state.tasks) {
                return { isWell: false, isSupermassive: false, blockedCount: 0, blockedTasks: [], dragPoints: 0, massMultiplier: 1.0 };
            }
            const task = state.tasks.find(t => t.id === taskId);
            if (!task || task.status === 'Completed' || task.status === 'Cancelled') {
                return { isWell: false, isSupermassive: false, blockedCount: 0, blockedTasks: [], dragPoints: 0, massMultiplier: 1.0 };
            }

            const blockedTasks = state.tasks.filter(child => 
                child.id !== taskId && 
                child.status !== 'Completed' && 
                child.status !== 'Cancelled' && 
                child.dependsOn && 
                child.dependsOn.includes(taskId)
            );

            const blockedCount = blockedTasks.length;
            const isWell = blockedCount >= 2;
            const isSupermassive = blockedCount >= 3;
            const dragPoints = blockedTasks.reduce((sum, t) => sum + (parseInt(t.oeiFib, 10) || 1), 0);

            return {
                isWell,
                isSupermassive,
                blockedCount,
                blockedTasks,
                dragPoints,
                massMultiplier: isSupermassive ? 2.2 : (isWell ? 1.6 : 1.0)
            };
        }

        function triggerWellCollapsePing(task) {
            if (!task || isListView) return;
            const group = d3.select(`#g-${task.id}`);
            if (!group.empty()) {
                group.insert("circle", ":first-child")
                    .attr("class", "well-collapse-ping")
                    .attr("r", 40)
                    .attr("fill", "none")
                    .attr("stroke", "#f43f5e")
                    .attr("stroke-width", 5)
                    .style("pointer-events", "none")
                    .transition()
                    .duration(850)
                    .attr("r", 110)
                    .attr("stroke", "#38bdf8")
                    .style("opacity", 0)
                    .remove();
            }
        }

        function quickResolveBlocker(taskId) {
            const task = state.tasks.find(t => t.id === taskId);
            if (!task) return;
            const preSaveBlocked = new Map(state.tasks.map(t => [t.id, isTaskBlocked(t)]));
            task.status = 'Completed';
            task.sprintCompleted = (state.sprint && state.sprint.number) ? state.sprint.number : null;
            if (!task.updates) task.updates = [];
            task.updates.push({ date: new Date().toISOString(), text: "Resolved Gravitational Blocker Well (marked Completed)." });
            
            const unblockedTasks = evaluateTaskUnblocking(preSaveBlocked);
            triggerWellCollapsePing(task);
            saveWorkspace();
            restartSimulation(0.1);
            if (isListView) renderListView();
            renderInspectorBlockerWell(task);
            triggerUnblockPing(unblockedTasks);
            showToast(`Gravitational Well dissolved! "${task.title}" completed.`, "fa-atom", "text-emerald-400");
        }

        function elevateBlockerToFocus(taskId) {
            const task = state.tasks.find(t => t.id === taskId);
            if (!task) return;
            task.phase = 'inner';
            if (!task.updates) task.updates = [];
            task.updates.push({ date: new Date().toISOString(), text: "Elevated Gravitational Blocker to Focus Orbit (Inner)." });
            saveWorkspace();
            restartSimulation(0.1);
            if (isListView) renderListView();
            renderInspectorBlockerWell(task);
            showToast(`Elevated "${task.title}" to Focus Orbit (Inner)!`, "fa-bullseye", "text-sky-400");
        }

        function toggleBlockerWells(forceState = null) {
            state.blockerWellsEnabled = (forceState !== null) ? forceState : !(state.blockerWellsEnabled !== false);
            const cb = document.getElementById('blocker-wells-toggle');
            if (cb) cb.checked = state.blockerWellsEnabled;
            saveWorkspace();
            if (!isListView) {
                if (typeof restartSimulation === 'function') restartSimulation(0.1);
                else if (typeof window !== 'undefined' && typeof window.restartSimulation === 'function') window.restartSimulation(0.1);
                if (typeof wakeRenderLoop === 'function') wakeRenderLoop();
                else if (typeof window !== 'undefined' && typeof window.wakeRenderLoop === 'function') window.wakeRenderLoop();
            }
            showToast(state.blockerWellsEnabled ? "Spacetime Blocker Wells enabled" : "Spacetime Blocker Wells hidden", "fa-atom", "text-rose-400");
        }


if (typeof window !== "undefined") {
    window.isTaskBlocked = isTaskBlocked;
    window.getBlockerWellInfo = getBlockerWellInfo;
    window.triggerWellCollapsePing = triggerWellCollapsePing;
    window.quickResolveBlocker = quickResolveBlocker;
    window.elevateBlockerToFocus = elevateBlockerToFocus;
    window.toggleBlockerWells = toggleBlockerWells;
}

export {
    isTaskBlocked,
    getBlockerWellInfo,
    triggerWellCollapsePing,
    quickResolveBlocker,
    elevateBlockerToFocus,
    toggleBlockerWells
};
