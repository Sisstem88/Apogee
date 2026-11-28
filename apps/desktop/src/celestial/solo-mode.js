/**
 * Core Isolation & Solo Mode.
 * Enables single-core focus, spotlight masking, and camera navigation.
 */

import { state } from "../core/state.js";
import { escapeHtml, showToast } from "../core/utils.js";

        /* --- 6. CORE ISOLATION / SOLO MODE --- */
        let soloCoreId = null;

        function updateSoloCoreButtonUI(coreId) {
            const btn = document.getElementById('btn-solo-core');
            if (!btn) return;
            const isSolo = (soloCoreId === coreId);
            if (isSolo) {
                btn.className = "w-full py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-md bg-amber-950/70 text-amber-300 border border-amber-500/70 hover:bg-amber-900/80 hover:text-white cursor-pointer";
                btn.innerHTML = `<i class="fa-solid fa-eye-slash text-amber-400"></i> Exit Solo Mode (Currently Isolated)`;
            } else {
                btn.className = "w-full py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-md bg-sky-950/60 text-sky-300 border border-sky-500/50 hover:bg-sky-900/70 hover:text-white cursor-pointer";
                btn.innerHTML = `<i class="fa-solid fa-crosshairs text-sky-400"></i> Solo Core Focus`;
            }
        }

        function handleSoloCoreToggle(coreId) {
            if (!coreId) return;
            if (soloCoreId === coreId) {
                exitSoloCore();
            } else {
                enterSoloCore(coreId);
            }
            updateSoloCoreButtonUI(coreId);
        }

        function enterSoloCore(coreId) {
            if (!coreId) return;
            const core = state.cores.find(c => c.id === coreId);
            if (!core) return;

            soloCoreId = coreId;
            if (typeof window !== 'undefined') window.soloCoreId = soloCoreId;

            if (isListView) {
                toggleListView(false);
            }

            // Close inspectors / menus if appropriate
            closeRadialMenu();
            closeQuickAdd();

            // Focus and frame camera on the solo core and its 3 orbital rings
            const targetX = (core.fx !== undefined && core.fx !== null && !isNaN(core.fx)) ? core.fx : (core.x || width / 2);
            const targetY = (core.fy !== undefined && core.fy !== null && !isNaN(core.fy)) ? core.fy : (core.y || height / 2);

            const topOffset = 52;
            const availWidth = Math.max(400, width);
            const availHeight = Math.max(300, height - topOffset);
            const centerX = availWidth / 2;
            const centerY = topOffset + availHeight / 2;
            const targetScale = Math.min(1.0, Math.max(0.65, Math.min(availWidth, availHeight) / 820));

            if (svg && d3Zoom) {
                svg.transition().duration(650).ease(d3.easeCubicOut).call(
                    d3Zoom.transform,
                    d3.zoomIdentity.translate(centerX - targetScale * targetX, centerY - targetScale * targetY).scale(targetScale)
                );
                wakeRenderLoop();
            }

            // Apply isolation filtering
            applySoloIsolation();

            // Update Solo HUD Pill
            const hud = document.getElementById('canvas-solo-hud');
            const titleEl = document.getElementById('solo-core-title');
            if (hud) hud.classList.remove('hidden');
            if (titleEl) titleEl.textContent = core.title || 'Core';

            updateSoloCoreButtonUI(coreId);
            showToast(`Solo Mode: Focused on "${core.title}"`, "fa-crosshairs", "text-sky-400");
        }

        function exitSoloCore() {
            if (!soloCoreId) return;
            soloCoreId = null;
            if (typeof window !== 'undefined') window.soloCoreId = null;

            applySoloIsolation();

            const hud = document.getElementById('canvas-solo-hud');
            if (hud) hud.classList.add('hidden');

            const inspectId = document.getElementById('inspect-id')?.value;
            if (inspectId) updateSoloCoreButtonUI(inspectId);

            zoomToFit(650);
            showToast("Exited Solo Mode. All cores visible.", "fa-globe", "text-slate-300");
        }

        function applySoloIsolation() {
            if (!svg) return;

            if (!soloCoreId) {
                svg.classed('solo-active', false);
                if (coreGroup) coreGroup.selectAll(".core-node-group").classed("solo-hidden", false);
                if (orbitGroup) orbitGroup.selectAll(".core-orbits").classed("solo-hidden", false);
                if (taskGroup) taskGroup.selectAll(".task-node-group").classed("solo-hidden", false);
                if (coreLinkGroup) coreLinkGroup.selectAll(".core-connector").classed("solo-hidden", false);
                if (multiCoreLinkGroup) multiCoreLinkGroup.selectAll(".multi-core-connector").classed("solo-hidden", false);
                if (taskLinkGroup) taskLinkGroup.selectAll(".task-connector").classed("solo-hidden", false);
                if (taskPulseGroup) taskPulseGroup.selectAll(".task-pulse").classed("solo-hidden", false);
                const cGroup = (typeof clusterGroup !== 'undefined' ? clusterGroup : (typeof window !== 'undefined' ? window.clusterGroup : null));
                if (cGroup) cGroup.selectAll(".cluster-node-group").classed("solo-hidden", false);
                if (typeof window !== 'undefined' && typeof window.applyFocusFilter === 'function') window.applyFocusFilter();
                return;
            }

            svg.classed('solo-active', true);

            // Isolate Cores: only solo core visible
            if (coreGroup) {
                coreGroup.selectAll(".core-node-group").each(function(c) {
                    const isSolo = (c.id === soloCoreId);
                    d3.select(this).classed("solo-hidden", !isSolo);
                });
            }

            // Isolate Orbit Rings: only solo core's rings visible
            if (orbitGroup) {
                orbitGroup.selectAll(".core-orbits").each(function(c) {
                    const isSolo = (c.id === soloCoreId);
                    d3.select(this).classed("solo-hidden", !isSolo);
                });
            }

            // Isolate Tasks: only tasks belonging to solo core visible
            if (taskGroup) {
                taskGroup.selectAll(".task-node-group").each(function(t) {
                    const isSoloTask = t.coreIds && t.coreIds.includes(soloCoreId);
                    d3.select(this).classed("solo-hidden", !isSoloTask);
                });
            }

            // Isolate Clusters: only clusters belonging to solo core visible
            const cGroup = (typeof clusterGroup !== 'undefined' ? clusterGroup : (typeof window !== 'undefined' ? window.clusterGroup : null));
            if (cGroup) {
                cGroup.selectAll(".cluster-node-group").each(function(d) {
                    const isSolo = (d.coreId === soloCoreId);
                    d3.select(this).classed("solo-hidden", !isSolo);
                });
            }

            // Inter-core links hidden during solo mode
            if (coreLinkGroup) {
                coreLinkGroup.selectAll(".core-connector").classed("solo-hidden", true);
            }
            if (multiCoreLinkGroup) {
                multiCoreLinkGroup.selectAll(".multi-core-connector").classed("solo-hidden", true);
            }

            // Dependency connectors and pulses: only visible if both tasks are in the solo core
            if (taskLinkGroup) {
                taskLinkGroup.selectAll(".task-connector").each(function(d) {
                    const sIn = d.source && d.source.coreIds && d.source.coreIds.includes(soloCoreId);
                    const tIn = d.target && d.target.coreIds && d.target.coreIds.includes(soloCoreId);
                    d3.select(this).classed("solo-hidden", !(sIn && tIn));
                });
            }

            if (taskPulseGroup) {
                taskPulseGroup.selectAll(".task-pulse").each(function(d) {
                    const sIn = d.source && d.source.coreIds && d.source.coreIds.includes(soloCoreId);
                    const tIn = d.target && d.target.coreIds && d.target.coreIds.includes(soloCoreId);
                    d3.select(this).classed("solo-hidden", !(sIn && tIn));
                });
            }

            if (typeof window !== 'undefined' && typeof window.applyFocusFilter === 'function') {
                window.applyFocusFilter();
            }
        }

        function getIconForType(typeName) {
            const t = state.workflow.types.find(x => x.name === typeName);
            const raw = t ? String(t.icon || '').trim() : '';
            return /^fa-[a-z0-9-]+$/i.test(raw) ? raw : 'fa-clipboard-list';
        }

        function getUrgencyClass(item) {
            if (!item.endDate || item.status === 'Completed' || item.status === 'Cancelled') return '';
            const parts = item.endDate.split('-');
            if (parts.length !== 3) return '';
            
            const end = new Date(parts[0], parts[1] - 1, parts[2]);
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            
            const diffDays = Math.round((end - today) / (1000 * 60 * 60 * 24));
            if (diffDays < 0) return 'urgency-overdue';
            if (diffDays <= 3) return 'urgency-due-soon';
            return '';
        }

        function isTaskBlocked(task) {
            if (!task || task.status === 'Completed' || task.status === 'Cancelled' || task.status === 'Archived') return false;
            if (!task.dependsOn || task.dependsOn.length === 0) return false;
            return task.dependsOn.some(depId => {
                const dep = state.tasks.find(t => t.id === depId);
                return dep && dep.status !== 'Completed' && dep.status !== 'Cancelled' && dep.status !== 'Archived';
            });
        }

        function getCoreHealth(core) {
            if (!core || core.status === 'Completed' || core.status === 'Archived') return 'green';
            let isRed = false;
            let isAmber = false;

            if (getUrgencyClass(core) === 'urgency-overdue') {
                isRed = true;
            }

            const coreTasks = state.tasks.filter(t => t.coreIds && t.coreIds.includes(core.id));
            for (const task of coreTasks) {
                if (task.status === 'Completed' || task.status === 'Cancelled' || task.status === 'Archived') continue;
                
                const urgency = getUrgencyClass(task);
                if (urgency === 'urgency-overdue') {
                    isRed = true;
                }
                
                if (urgency === 'urgency-due-soon' || task.status === 'Blocked' || task.status === 'On Hold' || isTaskBlocked(task)) {
                    isAmber = true;
                }
            }

            if (isRed) return 'red';
            if (isAmber) return 'amber';
            return 'green';
        }

        function wouldCreateCycle(taskId, newDependencyIds) {
            const visited = new Set();
            const recursionStack = new Set();

            function dfs(nodeId) {
                if (recursionStack.has(nodeId)) return true;
                if (visited.has(nodeId)) return false;

                visited.add(nodeId);
                recursionStack.add(nodeId);

                const deps = (nodeId === taskId) ? newDependencyIds : (state.tasks.find(t => t.id === nodeId)?.dependsOn || []);

                for (const depId of deps) {
                    if (dfs(depId)) return true;
                }

                recursionStack.delete(nodeId);
                return false;
            }
            return dfs(taskId);
        }

        function evaluateTaskUnblocking(preSaveBlocked) {
            let newlyUnblocked = [];
            state.tasks.forEach(t => {
                const wasBlocked = preSaveBlocked.get(t.id);
                const isNowBlocked = isTaskBlocked(t);
                
                if (wasBlocked && !isNowBlocked && t.status !== 'Completed' && t.status !== 'Cancelled') {
                    newlyUnblocked.push(t);
                    let promoText = "";
                    
                    if (t.phase === 'outer') {
                        t.phase = 'middle';
                        if(!t.updates) t.updates = [];
                        t.updates.push({ date: new Date().toISOString(), text: "Auto-promoted to Up Next (prerequisites cleared)." });
                        promoText = " and auto-promoted to Up Next";
                    }
                    showToast(`Task '${t.title}' is now unblocked${promoText}.`, "fa-unlock", "text-sky-400");
                }
            });
            return newlyUnblocked;
        }

        function triggerUnblockPing(unblockedTasks) {
            if (!unblockedTasks || unblockedTasks.length === 0 || isListView) return;
            unblockedTasks.forEach(t => {
                const group = d3.select(`#g-${t.id}`);
                if (!group.empty()) {
                    group.insert("circle", ":first-child")
                        .attr("class", "unblock-ping")
                        .attr("r", 20)
                        .attr("fill", "none")
                        .attr("stroke", "#38bdf8") 
                        .attr("stroke-width", 6)
                        .style("pointer-events", "none")
                        .transition()
                        .duration(1000)
                        .attr("r", 50)
                        .style("opacity", 0)
                        .remove();
                }
            });
        }

        function toggleCoreTasks(coreId, headerEl) {
            const dropdownId = `core-tasks-${coreId}`;
            const allDropdowns = document.querySelectorAll('.core-tasks-dropdown');
            const target = document.getElementById(dropdownId);
            const isHidden = target.classList.contains('hidden');
            
            allDropdowns.forEach(el => {
                el.classList.add('hidden');
            });
            document.querySelectorAll('.chevron-icon').forEach(icon => {
                icon.style.transform = 'rotate(0deg)';
            });

            if (isHidden) {
                target.classList.remove('hidden');
                if(headerEl) headerEl.querySelector('.chevron-icon').style.transform = 'rotate(180deg)';
            }
        }

        async function initApp() {
            // 1. Apply user preferred theme early
            try {
                const preferredTheme = localStorage.getItem('apogee_preferred_theme') || state.theme || 'default';
                state.theme = preferredTheme;
                if (typeof populateThemeDropdown === 'function') populateThemeDropdown();
                else if (typeof window.populateThemeDropdown === 'function') window.populateThemeDropdown();

                if (typeof applyTheme === 'function') applyTheme(preferredTheme, false);
                else if (typeof window.applyTheme === 'function') window.applyTheme(preferredTheme, false);
            } catch (te) {
                console.warn("Theme boot init error:", te);
            }

            if (typeof openApogeeDB === 'function') {
                try { await openApogeeDB(); } catch (e) { console.warn("openApogeeDB warning:", e); }
            } else if (typeof window.openApogeeDB === 'function') {
                try { await window.openApogeeDB(); } catch (e) { console.warn("window.openApogeeDB warning:", e); }
            }

            if (typeof initCanvas === 'function') initCanvas();
            else if (typeof window.initCanvas === 'function') window.initCanvas();

            if (typeof updateWorkspaceDropdownUI === 'function') updateWorkspaceDropdownUI();
            else if (typeof window.updateWorkspaceDropdownUI === 'function') window.updateWorkspaceDropdownUI();

            if (typeof loadWorkspace === 'function') {
                try { await loadWorkspace(); } catch (e) { console.warn("loadWorkspace warning:", e); }
            } else if (typeof window.loadWorkspace === 'function') {
                try { await window.loadWorkspace(); } catch (e) { console.warn("window.loadWorkspace warning:", e); }
            }

            if (typeof updateCoreCompletionStyleUI === 'function') updateCoreCompletionStyleUI();
            else if (typeof window !== 'undefined' && typeof window.updateCoreCompletionStyleUI === 'function') window.updateCoreCompletionStyleUI();

            if (typeof setupEventListeners === 'function') setupEventListeners();
            else if (typeof window.setupEventListeners === 'function') window.setupEventListeners();

            if (typeof updateWorkflowDropdowns === 'function') updateWorkflowDropdowns();
            else if (typeof window.updateWorkflowDropdowns === 'function') window.updateWorkflowDropdowns();

            if (typeof updateCoreUILists === 'function') updateCoreUILists();
            else if (typeof window.updateCoreUILists === 'function') window.updateCoreUILists();

            if (typeof updateAiBadge === 'function') updateAiBadge();
            else if (typeof window.updateAiBadge === 'function') window.updateAiBadge();

            if (typeof initSidebar === 'function') initSidebar();
            else if (typeof window.initSidebar === 'function') window.initSidebar();

            if (typeof initOfflineMode === 'function') initOfflineMode();
            else if (typeof window.initOfflineMode === 'function') window.initOfflineMode();

            if (typeof initDesktopIntegration === 'function') {
                try { await initDesktopIntegration(); } catch (e) { console.warn("initDesktopIntegration warning:", e); }
            } else if (typeof window.initDesktopIntegration === 'function') {
                try { await window.initDesktopIntegration(); } catch (e) { console.warn("window.initDesktopIntegration warning:", e); }
            }

            if (typeof initCelestialDatePickerEvents === 'function') initCelestialDatePickerEvents();
            else if (typeof window.initCelestialDatePickerEvents === 'function') window.initCelestialDatePickerEvents();

            if (typeof renderLoop === 'function') renderLoop();
            else if (typeof window.renderLoop === 'function') window.renderLoop();

            setTimeout(() => {
                if (typeof zoomToFit === 'function') zoomToFit();
                else if (typeof window.zoomToFit === 'function') window.zoomToFit();
            }, 100);

            if (typeof window !== 'undefined') window.isFirstLoad = false;
        }


if (typeof window !== "undefined") {
    window.updateSoloCoreButtonUI = updateSoloCoreButtonUI;
    window.handleSoloCoreToggle = handleSoloCoreToggle;
    window.enterSoloCore = enterSoloCore;
    window.exitSoloCore = exitSoloCore;
    window.applySoloIsolation = applySoloIsolation;
    window.applySoloMasking = applySoloIsolation;
    window.getIconForType = getIconForType;
    window.getUrgencyClass = getUrgencyClass;
    window.isTaskBlocked = isTaskBlocked;
    window.getCoreHealth = getCoreHealth;
    window.wouldCreateCycle = wouldCreateCycle;
    window.evaluateTaskUnblocking = evaluateTaskUnblocking;
    window.triggerUnblockPing = triggerUnblockPing;
    window.toggleCoreTasks = toggleCoreTasks;
    window.initApp = initApp;
}

export {
    updateSoloCoreButtonUI,
    handleSoloCoreToggle,
    enterSoloCore,
    exitSoloCore,
    applySoloIsolation,
    getIconForType,
    getUrgencyClass,
    isTaskBlocked,
    getCoreHealth,
    wouldCreateCycle,
    evaluateTaskUnblocking,
    triggerUnblockPing,
    toggleCoreTasks,
    initApp
};

