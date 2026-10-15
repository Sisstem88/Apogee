/**
 * 6-Way Radial Context Action Menu.
 */
import { state } from "../core/state.js";
import { escapeHtml, showToast } from "../core/utils.js";

        /* --- 2. RADIAL CONTEXT ACTION MENU --- */
        function openRadialMenu(nodeData, type, clientX, clientY) {
            currentRadialNode = { data: nodeData, type };
            const menu = document.getElementById('radial-context-menu');
            const centerIcon = document.getElementById('radial-center-icon');
            const container = document.getElementById('radial-buttons-container');

            if (!menu || !container) return;

            const radius = 64;
            const posX = Math.min(Math.max(clientX, 85), window.innerWidth - 85);
            const posY = Math.min(Math.max(clientY, 85), window.innerHeight - 85);
            menu.style.left = `${posX}px`;
            menu.style.top = `${posY}px`;

            let actions = [];
            if (type === 'task') {
                const well = getBlockerWellInfo(nodeData.id);
                const decay = getTaskDecayInfo(nodeData);
                if (well.isWell) {
                    centerIcon.className = "fa-solid fa-atom text-rose-400 text-xs animate-spin";
                    centerIcon.style.animationDuration = "6s";
                } else if (decay.isDecayed) {
                    centerIcon.className = "fa-solid fa-meteor text-purple-400 text-xs animate-pulse";
                    centerIcon.style.animationDuration = "2s";
                } else {
                    centerIcon.className = "fa-solid fa-satellite text-sky-400 text-xs";
                    centerIcon.style.animationDuration = "";
                }
                const isDone = nodeData.status === 'Completed';
                const isBlocked = nodeData.status === 'Blocked' || isTaskBlocked(nodeData);

                actions = [
                    {
                        icon: isDone ? 'fa-rotate-left' : (well.isWell ? 'fa-atom' : 'fa-check'),
                        color: isDone ? 'text-amber-400' : (well.isWell ? 'text-rose-400' : 'text-emerald-400'),
                        bg: isDone ? 'hover:bg-amber-950/90 border-amber-500/50' : (well.isWell ? 'hover:bg-rose-950/90 border-rose-500/50' : 'hover:bg-emerald-950/90 border-emerald-500/50'),
                        title: isDone ? 'Mark In-Progress' : (well.isWell ? 'Dissolve Well & Mark Completed' : 'Mark Completed'),
                        action: () => {
                            const preSaveBlocked = new Map(state.tasks.map(t => [t.id, isTaskBlocked(t)]));
                            if (isDone) {
                                nodeData.status = 'In Progress';
                                nodeData.absorbed = false;
                                delete nodeData.absorbedAt;
                                if (nodeData.sprintCompleted) delete nodeData.sprintCompleted;
                            } else {
                                if (typeof window.absorbTaskIntoCore === 'function') {
                                    window.absorbTaskIntoCore(nodeData.id);
                                    if (well.isWell) triggerWellCollapsePing(nodeData);
                                    const unblockedTasks = evaluateTaskUnblocking(preSaveBlocked);
                                    triggerUnblockPing(unblockedTasks);
                                    showToast(well.isWell ? `Blocker Well dissolved! "${escapeHtml(nodeData.title)}" absorbed.` : `Task "${escapeHtml(nodeData.title)}" absorbed into core.`, well.isWell ? "fa-atom" : "fa-check", well.isWell ? "text-rose-400" : "text-emerald-400");
                                    return;
                                }
                                nodeData.status = 'Completed';
                                nodeData.absorbed = true;
                                nodeData.absorbedAt = new Date().toISOString();
                                if (well.isWell) triggerWellCollapsePing(nodeData);
                            }
                            const unblockedTasks = evaluateTaskUnblocking(preSaveBlocked);
                            saveWorkspace(); restartSimulation(); if (isListView) renderListView();
                            triggerUnblockPing(unblockedTasks);
                            showToast(well.isWell && !isDone ? `Blocker Well dissolved! "${escapeHtml(nodeData.title)}" completed.` : `Task marked ${nodeData.status}`, well.isWell && !isDone ? "fa-atom" : "fa-check", well.isWell && !isDone ? "text-rose-400" : "text-emerald-400");
                        }
                    },
                    {
                        icon: isBlocked ? 'fa-lock-open' : 'fa-lock',
                        color: isBlocked ? 'text-emerald-400' : 'text-rose-400',
                        bg: 'hover:bg-rose-950/90 border-rose-500/50',
                        title: isBlocked ? 'Unblock Task' : 'Flag as Blocked',
                        action: () => {
                            nodeData.status = isBlocked ? 'In Progress' : 'Blocked';
                            saveWorkspace(); restartSimulation(); if (isListView) renderListView();
                            showToast(isBlocked ? 'Task unblocked' : 'Task marked Blocked', "fa-lock", "text-rose-400");
                        }
                    },
                    {
                        icon: 'fa-arrow-down-long',
                        color: 'text-sky-400',
                        bg: 'hover:bg-sky-950/90 border-sky-500/50',
                        title: 'Shift Inward (Increase Priority)',
                        action: () => {
                            const nextPhase = nodeData.phase === 'outer' ? 'middle' : 'inner';
                            nodeData.phase = nextPhase;
                            saveWorkspace(); restartSimulation(); if (isListView) renderListView();
                            showToast(`Shifted inward to ${nextPhase} orbit`, "fa-arrow-down-long", "text-sky-400");
                        }
                    },
                    {
                        icon: 'fa-arrow-up-long',
                        color: 'text-slate-300',
                        bg: 'hover:bg-slate-800 border-slate-600',
                        title: 'Shift Outward (Backlog)',
                        action: () => {
                            const nextPhase = nodeData.phase === 'inner' ? 'middle' : 'outer';
                            nodeData.phase = nextPhase;
                            saveWorkspace(); restartSimulation(); if (isListView) renderListView();
                            showToast(`Shifted outward to ${nextPhase} orbit`, "fa-arrow-up-long", "text-slate-300");
                        }
                    },
                    {
                        icon: 'fa-pen-to-square',
                        color: 'text-indigo-300',
                        bg: 'hover:bg-indigo-950/90 border-indigo-500/50',
                        title: 'Inspect Details',
                        action: () => {
                            openInspector(nodeData, 'task');
                        }
                    },
                    {
                        icon: 'fa-trash-can',
                        color: 'text-rose-400',
                        bg: 'hover:bg-rose-950/90 border-rose-500/50',
                        title: 'Delete Task',
                        action: () => {
                            openInspector(nodeData, 'task');
                            initiateDelete();
                        }
                    }
                ];

                if (decay.isDecayed) {
                    actions.unshift(
                        {
                            icon: 'fa-bolt',
                            color: 'text-cyan-400',
                            bg: 'hover:bg-cyan-950/90 border-cyan-500/50',
                            title: '⚡ Re-energize Orbit (Reset Decay)',
                            action: () => {
                                reenergizeTask(nodeData.id);
                            }
                        },
                        {
                            icon: 'fa-box-archive',
                            color: 'text-purple-400',
                            bg: 'hover:bg-purple-950/90 border-purple-500/50',
                            title: '📦 Archive to Vault',
                            action: () => {
                                vaporizeTaskToVault(nodeData.id);
                            }
                        }
                    );
                }
            } else {
                centerIcon.className = "fa-solid fa-atom text-sky-400 text-xs";
                actions = [
                    {
                        icon: 'fa-plus',
                        color: 'text-sky-400',
                        bg: 'hover:bg-sky-950/90 border-sky-500/50',
                        title: 'Spawn Satellite',
                        action: () => {
                            handleCanvasDblClick({ clientX, clientY });
                        }
                    },
                    {
                        icon: 'fa-pen-to-square',
                        color: 'text-indigo-300',
                        bg: 'hover:bg-indigo-950/90 border-indigo-500/50',
                        title: 'Inspect Core',
                        action: () => {
                            openInspector(nodeData, 'core');
                        }
                    },
                    {
                        icon: 'fa-arrows-rotate',
                        color: 'text-amber-400',
                        bg: 'hover:bg-amber-950/90 border-amber-500/50',
                        title: 'Unpin Anchor',
                        action: () => {
                            nodeData.fx = null;
                            nodeData.fy = null;
                            restartSimulation(0.1);
                            showToast("Anchor unpinned", "fa-arrows-rotate", "text-amber-400");
                        }
                    },
                    {
                        icon: 'fa-trash-can',
                        color: 'text-rose-400',
                        bg: 'hover:bg-rose-950/90 border-rose-500/50',
                        title: 'Delete Core',
                        action: () => {
                            openInspector(nodeData, 'core');
                            initiateDelete();
                        }
                    }
                ];
            }

            const n = actions.length;
            const r = n > 6 ? 74 : radius;
            container.innerHTML = '';
            actions.forEach((act, i) => {
                const angle = (i / n) * 2 * Math.PI - (Math.PI / 2);
                const btnX = Math.round(Math.cos(angle) * r);
                const btnY = Math.round(Math.sin(angle) * r);

                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `radial-action-btn absolute w-8 h-8 -ml-4 -mt-4 rounded-full bg-slate-900/95 border ${act.bg} shadow-xl backdrop-blur-md flex items-center justify-center cursor-pointer pointer-events-auto transition-all`;
                btn.style.left = `calc(50% + ${btnX}px)`;
                btn.style.top = `calc(50% + ${btnY}px)`;
                btn.title = act.title;
                btn.innerHTML = `<i class="fa-solid ${act.icon} ${act.color} text-xs"></i>`;
                btn.onclick = (ev) => {
                    ev.stopPropagation();
                    closeRadialMenu();
                    act.action();
                };
                container.appendChild(btn);
            });

            menu.classList.remove('hidden');
        }

        function closeRadialMenu() {
            const menu = document.getElementById('radial-context-menu');
            if (menu) menu.classList.add('hidden');
            currentRadialNode = null;
        }


if (typeof window !== "undefined") {
    window.openRadialMenu = openRadialMenu;
    window.closeRadialMenu = closeRadialMenu;
}
export {
    openRadialMenu,
    closeRadialMenu
};

