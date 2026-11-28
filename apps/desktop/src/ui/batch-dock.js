/**
 * Multi-Select & Batch Actions Dock.
 */
import { state } from "../core/state.js";
import { escapeHtml, showToast } from "../core/utils.js";

        /* --- 4. MULTI-SELECT & BATCH ACTIONS --- */
        function updateSelectionUI() {
            d3.selectAll('.task-node').classed('is-selected', d => d && selectedTaskIds.has(d.id));
            const dock = document.getElementById('batch-action-dock');
            const countEl = document.getElementById('batch-selected-count');
            if (dock) {
                if (selectedTaskIds.size > 0) {
                    dock.classList.remove('hidden');
                    if (countEl) countEl.textContent = `${selectedTaskIds.size} Selected`;
                } else {
                    dock.classList.add('hidden');
                }
            }
        }

        function clearSelection() {
            selectedTaskIds.clear();
            updateSelectionUI();
        }

        function getActiveTargetTaskIds() {
            if (selectedTaskIds && selectedTaskIds.size > 0) {
                return Array.from(selectedTaskIds);
            }
            const inspectPanel = document.getElementById('inspector-panel');
            if (inspectPanel && !inspectPanel.classList.contains('hidden')) {
                const inspectId = document.getElementById('inspect-id')?.value;
                const inspectType = document.getElementById('inspect-type')?.value;
                if (inspectId && inspectType === 'task') {
                    return [inspectId];
                }
            }
            return [];
        }

        function batchMovePhase(newPhase, customTargetIds = null) {
            const ids = customTargetIds || getActiveTargetTaskIds();
            if (ids.length === 0) {
                showToast("Select a satellite on canvas first, then press 1, 2, or 3.", "fa-hand-pointer", "text-amber-400");
                return;
            }
            const phaseNames = { inner: 'Focus Orbit (Inner)', middle: 'Up Next Orbit (Middle)', outer: 'Backlog Orbit (Outer)' };
            let count = 0;
            ids.forEach(id => {
                const task = state.tasks.find(t => t.id === id);
                if (task) {
                    task.phase = newPhase;
                    task.lastTouchedAt = new Date().toISOString();
                    task.updates = task.updates || [];
                    task.updates.push({ date: new Date().toISOString(), text: `Shifted to ${newPhase} orbit.` });
                    count++;
                }
            });

            // If inspector is open for one of these tasks, sync the dropdown in real time
            const inspectPanel = document.getElementById('inspector-panel');
            if (inspectPanel && !inspectPanel.classList.contains('hidden')) {
                const inspectId = document.getElementById('inspect-id')?.value;
                if (ids.includes(inspectId)) {
                    const phaseSelect = document.getElementById('inspect-phase');
                    if (phaseSelect) phaseSelect.value = newPhase;
                }
            }

            saveWorkspace();
            restartSimulation(0.3);
            wakeRenderLoop();
            if (isListView) renderListView();
            showToast(`Moved ${count} satellite${count > 1 ? 's' : ''} to ${phaseNames[newPhase]}!`, "fa-rocket", "text-sky-400");
        }

        function batchToggleStatus(newStatus) {
            if (selectedTaskIds.size === 0) return;
            const preSaveBlocked = new Map(state.tasks.map(t => [t.id, isTaskBlocked(t)]));
            let count = 0;
            const tasksToAbsorb = [];
            selectedTaskIds.forEach(id => {
                const task = state.tasks.find(t => t.id === id);
                if (task) {
                    const wasDone = task.status === 'Completed';
                    task.status = newStatus;
                    if (newStatus === 'Completed') {
                        if (!wasDone) {
                            tasksToAbsorb.push(task.id);
                        } else {
                            task.absorbed = true;
                            task.absorbedAt = new Date().toISOString();
                        }
                    } else {
                        task.absorbed = false;
                        delete task.absorbedAt;
                        if (task.sprintCompleted) {
                            delete task.sprintCompleted;
                        }
                    }
                    task.updates = task.updates || [];
                    task.updates.push({ date: new Date().toISOString(), text: `Batch status changed to ${newStatus}.` });
                    count++;
                }
            });

            if (tasksToAbsorb.length > 0 && typeof window.absorbTaskIntoCore === 'function') {
                tasksToAbsorb.forEach(taskId => {
                    window.absorbTaskIntoCore(taskId);
                });
            }

            const unblockedTasks = evaluateTaskUnblocking(preSaveBlocked);
            saveWorkspace();
            restartSimulation(0.1);
            if (isListView) renderListView();
            triggerUnblockPing(unblockedTasks);
            showToast(`Marked ${count} tasks as ${newStatus}!`, "fa-check", "text-emerald-400");
        }

        function batchDeleteSelected() {
            if (selectedTaskIds.size === 0) return;
            const count = selectedTaskIds.size;
            const performDelete = () => {
                state.tasks = state.tasks.filter(t => !selectedTaskIds.has(t.id));
                const remainingIds = new Set(state.tasks.map(t => t.id));
                state.tasks.forEach(t => {
                    if (t.dependsOn) {
                        t.dependsOn = t.dependsOn.filter(depId => remainingIds.has(depId));
                    }
                });

                if (state.tasks.length === 0 && state.cores.length === 0) {
                    state.sprint = createDefaultSprint();
                    state.sprintHistory = [];
                    updateSprintUI();
                }
                clearSelection();
                saveWorkspace();
                restartSimulation(0.1);
                if (isListView) renderListView();
                showToast(`Deleted ${count} tasks.`, "fa-trash-can", "text-rose-400");
            };

            if (typeof window !== 'undefined' && typeof window.openCelestialConfirm === 'function') {
                window.openCelestialConfirm({
                    title: 'Delete Selected Tasks',
                    subtitle: `${count} task(s)`,
                    message: `Permanently delete ${count} selected tasks?`,
                    icon: 'fa-trash-can',
                    confirmText: `Delete ${count}`,
                    confirmIcon: 'fa-trash-can',
                    danger: true,
                    onConfirm: performDelete
                });
                return;
            }
            if (!confirm(`Permanently delete ${count} selected tasks?`)) return;
            performDelete();
        }


if (typeof window !== "undefined") {
    window.updateSelectionUI = updateSelectionUI;
    window.getActiveTargetTaskIds = getActiveTargetTaskIds;
    window.batchMovePhase = batchMovePhase;
    window.batchToggleStatus = batchToggleStatus;
    window.batchDeleteSelected = batchDeleteSelected;
    window.clearSelection = clearSelection;
}
export { updateSelectionUI, getActiveTargetTaskIds, batchMovePhase, batchToggleStatus, batchDeleteSelected, clearSelection };
