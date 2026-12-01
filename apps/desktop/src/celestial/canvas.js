/**
 * D3 Celestial Canvas, Force Simulation & Keplerian Physics Engine.
 * Handles orbital rings, SVG nodes, glowing beams, collision detection, and level of detail.
 */

import { state } from "../core/state.js";
import { escapeHtml, showToast, getCoreIterations } from "../core/utils.js";
import { orbitRadii } from "../core/constants.js";
import { saveWorkspace } from "../core/storage.js";

let coreLinkGroup, multiCoreLinkGroup, taskLinkGroup, taskPulseGroup, orbitGroup, linkGroup, coreGroup, taskGroup, clusterGroup;
let alphaTargetTimer = null;
let activeCores = [];
let activeTasks = [];
let activeClusters = [];
let cachedCoreMap = new Map();
let cachedClusterMap = new Map();
let hoveredTaskId = null;
let lastNodeClickTime = 0;
let lastNodeClickId = null;

function getActiveClusters() {
    return activeClusters;
}

        /* --- CANVAS EMPTY STATE & NAVIGATION HELPERS --- */
        function updateCanvasEmptyState() {
            const el = document.getElementById('canvas-empty-state');
            if (!el) return;
            const hasActiveCores = state.cores && state.cores.some(c => c.status !== 'Archived');
            if (!hasActiveCores && !isListView) {
                el.classList.remove('hidden');
            } else {
                el.classList.add('hidden');
            }
        }

        function focusAddCore() {
            if (typeof window.switchLaunchSubtab === 'function') {
                window.switchLaunchSubtab('core');
            }
            if (typeof window.openTopbarPopover === 'function') {
                window.openTopbarPopover('launch');
            }
            const input = document.getElementById('core-title');
            if (input) {
                setTimeout(() => input.focus(), 60);
            }
        }

        /* --- 4. SEMANTIC LEVEL OF DETAIL (LoD) ENGINE --- */
        let currentLoD = 'normal'; // 'low' | 'normal' | 'high'
        let lodFrameCounter = 0;

        function getTaskLabelDy(d) {
            return (d.moons && d.moons.length > 0)
                ? Math.round(28 + Math.min(d.moons.length * 1.5, 7) + 16)
                : 34;
        }

        function renderTaskTelemetryCardHtml(d) {
            const urgency = getUrgencyClass(d);
            let urgencyHtml = '';
            if (d.status === 'Completed') {
                urgencyHtml = `<span class="inline-flex items-center px-1.5 py-0.5 rounded text-[8px] font-bold leading-none bg-emerald-900/70 text-emerald-300 border border-emerald-600/50 uppercase tracking-wider shrink-0 whitespace-nowrap">Done</span>`;
            } else if (urgency === 'urgency-overdue') {
                urgencyHtml = `<span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[8px] font-bold leading-none bg-rose-900/70 text-rose-300 border border-rose-600/50 uppercase tracking-wider shrink-0 whitespace-nowrap"><i class="fa-solid fa-circle-exclamation"></i>Overdue</span>`;
            } else if (urgency === 'urgency-due-soon') {
                urgencyHtml = `<span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[8px] font-bold leading-none bg-amber-900/70 text-amber-300 border border-amber-600/50 uppercase tracking-wider shrink-0 whitespace-nowrap"><i class="fa-solid fa-clock"></i>Due Soon</span>`;
            } else if (d.status === 'Blocked' || (isTaskBlocked(d) && d.status !== 'Cancelled' && d.status !== 'On Hold')) {
                urgencyHtml = `<span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[8px] font-bold leading-none bg-rose-950/80 text-rose-400 border border-rose-700/60 uppercase tracking-wider shrink-0 whitespace-nowrap"><i class="fa-solid fa-lock"></i>Blocked</span>`;
            } else {
                urgencyHtml = `<span class="inline-flex items-center px-1.5 py-0.5 rounded text-[8px] font-semibold leading-none bg-slate-800 text-slate-300 border border-slate-700 shrink-0 whitespace-nowrap">${escapeHtml(d.status || 'Active')}</span>`;
            }

            const oeiPoints = d.oeiFib || 1;
            const tVal = d.oeiTime || 1;
            const cVal = d.oeiComp || 1;
            const xVal = d.oeiCoord || 1;

            const totalMoons = d.moons ? d.moons.length : 0;
            const doneMoons = d.moons ? d.moons.filter(m => m.completed).length : 0;
            const moonText = totalMoons > 0 ? `<div class="inline-flex items-center gap-1 text-[8px] shrink-0 whitespace-nowrap ${doneMoons === totalMoons ? 'text-emerald-300' : 'text-indigo-300'} font-semibold"><i class="fa-solid fa-moon text-[7px]"></i>${doneMoons}/${totalMoons} Moons</div>` : '';

            const ownerText = d.owner ? `<div class="text-[8px] text-slate-400 truncate max-w-[125px]"><i class="fa-solid fa-user-astronaut text-[7.5px] text-slate-500 mr-1"></i>${escapeHtml(d.owner)}</div>` : '';

            return `
                <div class="telemetry-card-content flex flex-col gap-1 pointer-events-none">
                    <div class="flex items-center justify-between gap-2.5">
                        <span class="text-[9px] font-bold tabular-nums text-sky-300 inline-flex items-center gap-1 whitespace-nowrap">
                            <i class="fa-solid fa-bolt text-[8px] text-sky-400"></i>${oeiPoints} pts
                            <span class="text-[7.5px] text-slate-400 font-normal">(${tVal}T·${cVal}C·${xVal}X)</span>
                        </span>
                        ${urgencyHtml}
                    </div>
                    <div class="flex items-center justify-between gap-3 border-t border-slate-700/50 pt-1">
                        ${ownerText || '<span class="text-[8px] text-slate-500 italic">Unassigned</span>'}
                        ${moonText}
                    </div>
                </div>
            `;
        }

        function updateLoD(scale) {
            const k = (typeof scale === 'number') ? scale : (svg && d3.zoomTransform ? d3.zoomTransform(svg.node()).k : 1);
            const newLoD = k < 0.32 ? 'low' : (k > 1.2 ? 'high' : 'normal');
            
            if (newLoD !== currentLoD) {
                currentLoD = newLoD;
                if (svg) {
                    svg.classed('lod-low', currentLoD === 'low')
                       .classed('lod-normal', currentLoD === 'normal')
                       .classed('lod-high', currentLoD === 'high');
                }
                
                if (taskGroup) {
                    taskGroup.selectAll(".task-node-group").each(function(d) {
                        const grp = d3.select(this);
                        const card = grp.select(".task-telemetry-card");
                        if (currentLoD === 'high') {
                            card.style("display", "block");
                            card.select(".telemetry-card-content-wrapper").html(renderTaskTelemetryCardHtml(d));
                        } else {
                            card.style("display", "none");
                        }
                    });
                }
            }
        }

        function initCanvas() {
            svg = d3.select("#canvas-container").append("svg").attr("width", width).attr("height", height);
            
            const defs = svg.append("defs");
            defs.append("marker")
                .attr("id", "arrow-violet")
                .attr("viewBox", "0 -5 10 10")
                .attr("refX", 8) 
                .attr("refY", 0)
                .attr("markerWidth", 6)
                .attr("markerHeight", 6)
                .attr("orient", "auto")
                .append("path")
                .attr("d", "M0,-5L10,0L0,5")
                .attr("fill", "#a855f7");

            defs.append("marker")
                .attr("id", "arrow-crimson")
                .attr("viewBox", "0 -5 10 10")
                .attr("refX", 8) 
                .attr("refY", 0)
                .attr("markerWidth", 6.5)
                .attr("markerHeight", 6.5)
                .attr("orient", "auto")
                .append("path")
                .attr("d", "M0,-5L10,0L0,5")
                .attr("fill", "#f43f5e");

            // Gravitational Blocker Well radial gradient (standard well)
            const gradWell = defs.append("radialGradient")
                .attr("id", "blocker-well-gradient")
                .attr("cx", "50%").attr("cy", "50%").attr("r", "50%");
            gradWell.append("stop").attr("offset", "0%").attr("stop-color", "#020617").attr("stop-opacity", "0.98");
            gradWell.append("stop").attr("offset", "45%").attr("stop-color", "#4c0519").attr("stop-opacity", "0.85");
            gradWell.append("stop").attr("offset", "75%").attr("stop-color", "#881337").attr("stop-opacity", "0.45");
            gradWell.append("stop").attr("offset", "100%").attr("stop-color", "#be123c").attr("stop-opacity", "0");

            // Supermassive Blocker Well radial gradient (3+ downstream blocked)
            const gradSuper = defs.append("radialGradient")
                .attr("id", "supermassive-well-gradient")
                .attr("cx", "50%").attr("cy", "50%").attr("r", "50%");
            gradSuper.append("stop").attr("offset", "0%").attr("stop-color", "#020617").attr("stop-opacity", "1.0");
            gradSuper.append("stop").attr("offset", "35%").attr("stop-color", "#2e1065").attr("stop-opacity", "0.92");
            gradSuper.append("stop").attr("offset", "70%").attr("stop-color", "#831843").attr("stop-opacity", "0.55");
            gradSuper.append("stop").attr("offset", "100%").attr("stop-color", "#e11d48").attr("stop-opacity", "0"); 

            // Solar Corona radial glow gradient
            const gradCorona = defs.append("radialGradient")
                .attr("id", "corona-glow-gradient")
                .attr("cx", "50%").attr("cy", "50%").attr("r", "50%");
            gradCorona.append("stop").attr("offset", "30%").attr("stop-color", "var(--core-glow, rgba(56, 189, 248, 0.6))").attr("stop-opacity", "0.95");
            gradCorona.append("stop").attr("offset", "60%").attr("stop-color", "var(--core-stroke, #38bdf8)").attr("stop-opacity", "0.45");
            gradCorona.append("stop").attr("offset", "85%").attr("stop-color", "var(--theme-accent, #38bdf8)").attr("stop-opacity", "0.15");
            gradCorona.append("stop").attr("offset", "100%").attr("stop-color", "transparent").attr("stop-opacity", "0");

            // Supernova Pulsar Relativistic Light Beam linear gradient
            const gradPulsar = defs.append("linearGradient")
                .attr("id", "pulsar-beam-gradient")
                .attr("x1", "0%").attr("y1", "0%")
                .attr("x2", "0%").attr("y2", "100%");
            gradPulsar.append("stop").attr("offset", "0%").attr("stop-color", "var(--core-glow, #38bdf8)").attr("stop-opacity", "0.95");
            gradPulsar.append("stop").attr("offset", "25%").attr("stop-color", "var(--core-stroke, #38bdf8)").attr("stop-opacity", "0.65");
            gradPulsar.append("stop").attr("offset", "75%").attr("stop-color", "var(--theme-accent, #38bdf8)").attr("stop-opacity", "0.2");
            gradPulsar.append("stop").attr("offset", "100%").attr("stop-color", "transparent").attr("stop-opacity", "0");

            d3Zoom = d3.zoom().scaleExtent([0.1, 4])
                .filter(event => !event.shiftKey && event.type !== 'dblclick' && !event.button)
                .on("zoom", (e) => {
                    g.attr("transform", e.transform);
                    const hudVal = document.getElementById("hud-zoom-level");
                    if (hudVal) hudVal.textContent = Math.round(e.transform.k * 100) + "%";
                    updateLoD(e.transform.k);
                    if (typeof window.scheduleMinimapUpdate === 'function') window.scheduleMinimapUpdate();
                    else updateMinimap();
                    wakeRenderLoop();
                });
            svg.call(d3Zoom);

            // Double-click on canvas background spawns Quick-Add satellite
            svg.on("dblclick", (e) => {
                if (e.target.closest('.core-node-group') || e.target.closest('.task-node-group')) return;
                handleCanvasDblClick(e);
            });

            // Shift+Drag for marquee multi-select; click on empty canvas deselects & closes menus
            svg.on("mousedown", (e) => {
                if (document.activeElement && document.activeElement !== document.body && typeof document.activeElement.blur === 'function') {
                    document.activeElement.blur();
                }
                if (e.shiftKey && e.button === 0) {
                    isMarqueeSelecting = true;
                    marqueeStart = { x: e.clientX, y: e.clientY };
                    let marquee = svg.select(".selection-marquee");
                    if (marquee.empty()) {
                        svg.append("rect").attr("class", "selection-marquee");
                    }
                } else if (!e.shiftKey && e.button === 0 && !e.target.closest('.core-node-group') && !e.target.closest('.task-node-group')) {
                    if (selectedTaskIds.size > 0) {
                        selectedTaskIds.clear();
                        updateSelectionUI();
                    }
                    closeRadialMenu();
                    closeQuickAdd();
                }
            });

            g = svg.append("g");
            window.g = g;
            coreLinkGroup = g.append("g").attr("class", "core-links");
            window.coreLinkGroup = coreLinkGroup;
            multiCoreLinkGroup = g.append("g").attr("class", "multi-core-links");
            window.multiCoreLinkGroup = multiCoreLinkGroup;
            taskLinkGroup = g.append("g").attr("class", "task-links");
            window.taskLinkGroup = taskLinkGroup;
            taskPulseGroup = g.append("g").attr("class", "task-pulses");
            window.taskPulseGroup = taskPulseGroup;
            orbitGroup = g.append("g").attr("class", "orbits");
            window.orbitGroup = orbitGroup;
            linkGroup = g.append("g").attr("class", "links");
            window.linkGroup = linkGroup;
            coreGroup = g.append("g").attr("class", "cores");
            window.coreGroup = coreGroup;
            taskGroup = g.append("g").attr("class", "tasks");
            window.taskGroup = taskGroup;
            clusterGroup = g.append("g").attr("class", "orbital-clusters");
            window.clusterGroup = clusterGroup;

            simulation = d3.forceSimulation()
                .force("charge", d3.forceManyBody().strength(d => d.isCore ? -300 : -150))
                .force("collide", d3.forceCollide().radius(d => d.collisionRadius || 30).iterations(2));
        }

        function canvasZoomIn() {
            if (!svg || !d3Zoom) return;
            svg.transition().duration(250).call(d3Zoom.scaleBy, 1.25);
        }

        function canvasZoomOut() {
            if (!svg || !d3Zoom) return;
            svg.transition().duration(250).call(d3Zoom.scaleBy, 1 / 1.25);
        }

        function canvasZoomReset() {
            if (!svg || !d3Zoom) return;
            svg.transition().duration(350).call(d3Zoom.scaleTo, 1);
        }

        function canvasZoomFit() {
            zoomToFit();
        }

        function canvasRelaxLayout() {
            const active = state.cores.filter(c => c.status !== 'Archived');
            const anchorRadius = active.length > 1 ? Math.max(460, active.length * 230) : 0;
            active.forEach((c, idx) => {
                const angle = c.anchorAngle !== undefined ? c.anchorAngle : (idx / active.length) * 2 * Math.PI;
                c.anchorAngle = angle;
                c.x = (width / 2) + Math.cos(angle) * anchorRadius;
                c.y = (height / 2) + Math.sin(angle) * anchorRadius;
                c.fx = c.x;
                c.fy = c.y;
            });
            saveWorkspace();
            restartSimulation();
            showToast("Restored orbital balance and cores!", "fa-arrows-rotate", "text-amber-400");
        }

        function toggleCanvasLock(forceValue) {
            if (typeof forceValue === 'boolean') {
                state.isCanvasLocked = forceValue;
            } else {
                state.isCanvasLocked = !state.isCanvasLocked;
            }

            const hudBanner = document.getElementById('canvas-lock-hud');
            const lockBtn = document.getElementById('canvas-lock-btn');
            const lockIcon = document.getElementById('canvas-lock-icon');

            if (state.isCanvasLocked) {
                // Cancel any active drag cleanly so renderLoop sleep state cannot leak
                dragStartPos = null;
                hasDragged = false;
                dragCandidatePhase = null;
                dragCandidateCore = null;
                draggedTaskStartPositions.clear();
                if (typeof d3 !== 'undefined') {
                    d3.selectAll('.orbit-ring').classed('drag-target-inner drag-target-middle drag-target-outer', false);
                    d3.selectAll('.is-dragging').classed('is-dragging', false);
                }
                if (hudBanner) {
                    hudBanner.classList.remove('hidden');
                }
                if (lockBtn) {
                    lockBtn.classList.add('text-amber-400', 'border', 'border-amber-500/40', 'bg-amber-500/10');
                    lockBtn.classList.remove('text-slate-400');
                    lockBtn.setAttribute('title', 'Unlock Canvas (Alt+L)');
                }
                if (lockIcon) {
                    lockIcon.classList.remove('fa-lock-open');
                    lockIcon.classList.add('fa-lock');
                }
                showToast("Canvas Locked (Presentation Mode)", "fa-lock", "text-amber-400");
            } else {
                if (hudBanner) {
                    hudBanner.classList.add('hidden');
                }
                if (lockBtn) {
                    lockBtn.classList.remove('text-amber-400', 'border', 'border-amber-500/40', 'bg-amber-500/10');
                    lockBtn.classList.add('text-slate-400');
                    lockBtn.setAttribute('title', 'Lock Canvas (Alt+L)');
                }
                if (lockIcon) {
                    lockIcon.classList.remove('fa-lock');
                    lockIcon.classList.add('fa-lock-open');
                }
                showToast("Canvas Unlocked", "fa-lock-open", "text-emerald-400");
            }
        }

        /* --- 5. FOCUS ISOLATION FILTERS (Phase 1: Shift+1, Shift+2, Shift+3, Shift+B) --- */
        function setFocusFilter(type) {
            if (!['inner', 'middle', 'outer', 'blockers'].includes(type)) return;
            state.focusFilter = type;
            applyFocusFilter();
            updateFocusFilterHUD();
            
            const labels = {
                inner: 'Active Ring (Inner)',
                middle: 'Up Next Ring (Middle)',
                outer: 'Backlog Ring (Outer)',
                blockers: 'Critical Blocker Path'
            };
            const icons = {
                inner: { icon: 'fa-bullseye', color: 'text-emerald-400' },
                middle: { icon: 'fa-circle-dot', color: 'text-sky-400' },
                outer: { icon: 'fa-inbox', color: 'text-indigo-400' },
                blockers: { icon: 'fa-lock', color: 'text-rose-400' }
            };
            const cfg = icons[type] || { icon: 'fa-bullseye', color: 'text-emerald-400' };
            showToast(`Focus Filter: ${labels[type]}`, cfg.icon, cfg.color);
        }

        function clearFocusFilter() {
            if (!state.focusFilter) return;
            state.focusFilter = null;
            applyFocusFilter();
            updateFocusFilterHUD();
            showToast("Isolation Filter Cleared (All Orbits Visible)", "fa-eye", "text-slate-300");
        }

        function toggleFocusFilter(type) {
            if (state.focusFilter === type) {
                clearFocusFilter();
            } else {
                setFocusFilter(type);
            }
        }

        function updateFocusFilterHUD() {
            const hud = document.getElementById('canvas-filter-hud');
            const label = document.getElementById('canvas-filter-label');
            const ping = document.getElementById('canvas-filter-ping');
            if (!hud) return;

            if (!state.focusFilter) {
                hud.classList.add('hidden');
                return;
            }

            hud.classList.remove('hidden');
            
            const filterConfig = {
                inner: {
                    text: 'Focus: Active Ring (Inner)',
                    icon: 'fa-bullseye',
                    colorClass: 'text-emerald-400',
                    pingClass: 'bg-emerald-400'
                },
                middle: {
                    text: 'Focus: Up Next Ring (Middle)',
                    icon: 'fa-circle-dot',
                    colorClass: 'text-sky-400',
                    pingClass: 'bg-sky-400'
                },
                outer: {
                    text: 'Focus: Backlog Ring (Outer)',
                    icon: 'fa-inbox',
                    colorClass: 'text-indigo-400',
                    pingClass: 'bg-indigo-400'
                },
                blockers: {
                    text: 'Focus: Critical Blocker Path',
                    icon: 'fa-lock',
                    colorClass: 'text-rose-400',
                    pingClass: 'bg-rose-500'
                }
            };

            const cfg = filterConfig[state.focusFilter] || filterConfig.inner;
            if (label) {
                label.innerHTML = `<i class="fa-solid ${cfg.icon} ${cfg.colorClass}"></i> ${escapeHtml(cfg.text)}`;
            }
            if (ping) {
                ping.className = `w-2 h-2 rounded-full ${cfg.pingClass} animate-ping`;
            }
        }

        function applyFocusFilter() {
            if (!svg) return;
            const filter = state.focusFilter;
            
            if (!filter) {
                svg.classed('focus-filter-active', false);
                if (taskGroup) taskGroup.selectAll(".task-node-group").classed("filter-dimmed", false);
                if (orbitGroup) {
                    orbitGroup.selectAll(".orbit-ring").classed("filter-dimmed", false);
                    orbitGroup.selectAll(".core-orbits").classed("filter-dimmed", false);
                }
                if (taskLinkGroup) taskLinkGroup.selectAll(".task-connector").classed("filter-dimmed", false);
                if (taskPulseGroup) taskPulseGroup.selectAll(".task-pulse").classed("filter-dimmed", false);
                if (clusterGroup) clusterGroup.selectAll(".cluster-node-group").classed("filter-dimmed", false);
                return;
            }

            svg.classed('focus-filter-active', true);

            // Build blocker set if filter is 'blockers'
            let blockerTaskIds = new Set();
            if (filter === 'blockers') {
                activeTasks.forEach(t => {
                    const isBlocked = (typeof isTaskBlocked === 'function') && isTaskBlocked(t);
                    const isWell = (typeof getBlockerWellInfo === 'function') && getBlockerWellInfo(t.id).isWell;
                    const isExplicitBlocked = t.status === 'Blocked';
                    const hasDependencies = (t.dependsOn && t.dependsOn.length > 0);
                    const isBlockingOthers = activeTasks.some(other => (other.dependsOn || []).includes(t.id));

                    if (isBlocked || isWell || isExplicitBlocked || hasDependencies || isBlockingOthers) {
                        blockerTaskIds.add(t.id);
                    }
                });
            }

            // Filter Tasks
            if (taskGroup) {
                taskGroup.selectAll(".task-node-group").each(function(t) {
                    let isMatch = false;
                    if (filter === 'inner') isMatch = (t.phase === 'inner');
                    else if (filter === 'middle') isMatch = (t.phase === 'middle');
                    else if (filter === 'outer') isMatch = (t.phase === 'outer');
                    else if (filter === 'blockers') isMatch = blockerTaskIds.has(t.id);

                    d3.select(this).classed("filter-dimmed", !isMatch);
                });
            }

            // Filter Orbit Rings
            if (orbitGroup) {
                orbitGroup.selectAll(".orbit-ring").each(function() {
                    const ringEl = d3.select(this);
                    let isMatch = true;
                    if (filter === 'inner') isMatch = ringEl.classed('orbit-inner');
                    else if (filter === 'middle') isMatch = ringEl.classed('orbit-middle');
                    else if (filter === 'outer') isMatch = ringEl.classed('orbit-outer');
                    else if (filter === 'blockers') isMatch = true;
                    ringEl.classed("filter-dimmed", !isMatch);
                });
            }

            // Filter Connectors
            if (taskLinkGroup) {
                taskLinkGroup.selectAll(".task-connector").each(function(d) {
                    let isMatch = false;
                    if (filter === 'blockers') {
                        const sMatch = d.source && blockerTaskIds.has(d.source.id);
                        const tMatch = d.target && blockerTaskIds.has(d.target.id);
                        isMatch = (sMatch || tMatch);
                    } else {
                        const sMatch = d.source && d.source.phase === filter;
                        const tMatch = d.target && d.target.phase === filter;
                        isMatch = (sMatch && tMatch);
                    }
                    d3.select(this).classed("filter-dimmed", !isMatch);
                });
            }

            if (taskPulseGroup) {
                taskPulseGroup.selectAll(".task-pulse").each(function(d) {
                    let isMatch = false;
                    if (filter === 'blockers') {
                        const sMatch = d.source && blockerTaskIds.has(d.source.id);
                        const tMatch = d.target && blockerTaskIds.has(d.target.id);
                        isMatch = (sMatch || tMatch);
                    } else {
                        const sMatch = d.source && d.source.phase === filter;
                        const tMatch = d.target && d.target.phase === filter;
                        isMatch = (sMatch && tMatch);
                    }
                    d3.select(this).classed("filter-dimmed", !isMatch);
                });
            }

            // Filter Clusters
            if (clusterGroup) {
                clusterGroup.selectAll(".cluster-node-group").each(function(cl) {
                    let isMatch = false;
                    if (filter === 'blockers') {
                        isMatch = cl.tasks.some(t => blockerTaskIds.has(t.id));
                    } else {
                        isMatch = (cl.phase === filter);
                    }
                    d3.select(this).classed("filter-dimmed", !isMatch);
                });
            }
        }

        /* --- 6. ORBITAL CLUSTERING ENGINE & POPOVER (Phase 1: Alt+C) --- */
        function toggleOrbitalClustering(forceValue) {
            if (typeof forceValue === 'boolean') {
                state.orbitalClusteringEnabled = forceValue;
            } else {
                state.orbitalClusteringEnabled = (state.orbitalClusteringEnabled === false);
            }
            
            closeClusterPopover();
            
            const btn = document.getElementById('canvas-cluster-btn');
            if (btn) {
                if (state.orbitalClusteringEnabled !== false) {
                    btn.classList.add('text-sky-400');
                    btn.classList.remove('text-slate-400');
                    btn.setAttribute('title', 'Orbital Clustering Active (Alt+C to disable)');
                } else {
                    btn.classList.remove('text-sky-400');
                    btn.classList.add('text-slate-400');
                    btn.setAttribute('title', 'Orbital Clustering Disabled (Alt+C to enable)');
                }
            }
            
            restartSimulation(0.3);
            showToast(state.orbitalClusteringEnabled !== false ? "Orbital Clustering Enabled (>8 Orbiters Grouped)" : "Orbital Clustering Disabled (All Satellites Expanded)", "fa-boxes-stacked", "text-sky-400");
        }

        function openClusterPopover(cluster, clientX, clientY) {
            const popover = document.getElementById('orbital-cluster-popover');
            const titleEl = document.getElementById('cluster-popover-title');
            const listEl = document.getElementById('cluster-popover-list');
            if (!popover || !listEl) return;

            if (titleEl) {
                titleEl.textContent = `${cluster.phaseLabel} Orbit Cluster (${cluster.tasks.length} Orbiters)`;
            }

            listEl.innerHTML = cluster.tasks.map(t => {
                const urgency = (typeof getUrgencyClass === 'function') ? getUrgencyClass(t) : '';
                let badgeHtml = '';
                if (t.status === 'Completed') {
                    badgeHtml = `<span class="px-1.5 py-0.5 rounded text-[8px] bg-emerald-950 text-emerald-300 border border-emerald-700/60 font-semibold">Done</span>`;
                } else if (urgency === 'urgency-overdue') {
                    badgeHtml = `<span class="px-1.5 py-0.5 rounded text-[8px] bg-rose-950 text-rose-300 border border-rose-700/60 font-semibold">Overdue</span>`;
                } else if ((typeof isTaskBlocked === 'function') && isTaskBlocked(t)) {
                    badgeHtml = `<span class="px-1.5 py-0.5 rounded text-[8px] bg-rose-950 text-rose-300 border border-rose-700/60 font-semibold">Blocked</span>`;
                } else {
                    badgeHtml = `<span class="px-1.5 py-0.5 rounded text-[8px] bg-slate-800 text-slate-300 border border-slate-700">${escapeHtml(t.status || 'Active')}</span>`;
                }

                const pts = t.oeiFib || 1;

                return `
                    <div class="p-2 rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 flex items-center justify-between gap-2 transition-colors">
                        <div class="flex flex-col min-w-0 flex-1">
                            <span class="text-xs font-semibold text-slate-100 truncate">${escapeHtml(t.title || 'Untitled')}</span>
                            <div class="flex items-center gap-1.5 text-[10px] text-slate-400 mt-0.5">
                                <span class="tabular-nums font-medium text-sky-400">${pts} pts</span>
                                <span>•</span>
                                <span>${escapeHtml(t.type || 'Task')}</span>
                            </div>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                            ${badgeHtml}
                            <button type="button" data-cluster-task-id="${escapeHtml(t.id)}" class="cluster-inspect-btn p-1.5 rounded bg-slate-700 hover:bg-sky-600 text-slate-300 hover:text-white transition-colors cursor-pointer" title="Inspect Orbiter">
                                <i class="fa-solid fa-arrow-right text-[10px]"></i>
                            </button>
                        </div>
                    </div>
                `;
            }).join('');
            if (!listEl._delegatedClusterClick) {
                listEl._delegatedClusterClick = true;
                listEl.addEventListener('click', (e) => {
                    const btn = e.target.closest('.cluster-inspect-btn');
                    if (btn) openInspectorForClusteredTask(btn.dataset.clusterTaskId);
                });
            }

            // Position popover safely inside viewport
            const posX = Math.min(window.innerWidth - 340, Math.max(20, (clientX || window.innerWidth / 2) - 160));
            const posY = Math.min(window.innerHeight - 320, Math.max(60, (clientY || window.innerHeight / 2) - 80));
            popover.style.left = `${posX}px`;
            popover.style.top = `${posY}px`;
            popover.classList.remove('hidden');
        }

        function closeClusterPopover() {
            const popover = document.getElementById('orbital-cluster-popover');
            if (popover) popover.classList.add('hidden');
        }

        function openInspectorForClusteredTask(taskId) {
            closeClusterPopover();
            const task = state.tasks.find(t => t.id === taskId);
            if (task && typeof openInspector === 'function') {
                openInspector(task, 'task');
            }
        }

        function focusNodeOnCanvas(nodeId) {
            if (!nodeId) return;
            const task = (state.tasks || []).find(t => t.id === nodeId);
            const core = !task ? (state.cores || []).find(c => c.id === nodeId) : null;
            const target = task || core;
            if (!target) {
                showToast("Target node not found in workspace", "fa-circle-info", "text-slate-400");
                return;
            }

            if (typeof window.closeDashboard === 'function') {
                const dash = document.getElementById('analytics-modal');
                if (dash && !dash.classList.contains('hidden')) window.closeDashboard();
            }
            if (isListView && typeof toggleListView === 'function') {
                toggleListView(false);
            }

            const parentCore = task && Array.isArray(task.coreIds) && task.coreIds.length > 0
                ? state.cores.find(c => c.id === task.coreIds[0])
                : null;
            if (soloCoreId && parentCore && parentCore.id !== soloCoreId && typeof exitSoloCore === 'function') {
                exitSoloCore();
            } else if (soloCoreId && core && core.id !== soloCoreId && typeof exitSoloCore === 'function') {
                exitSoloCore();
            }

            const tx = (target.fx !== undefined && target.fx !== null && !isNaN(target.fx))
                ? target.fx
                : (!isNaN(target.x) && target.x !== undefined ? target.x : (parentCore ? (parentCore.x || width / 2) : width / 2));
            const ty = (target.fy !== undefined && target.fy !== null && !isNaN(target.fy))
                ? target.fy
                : (!isNaN(target.y) && target.y !== undefined ? target.y : (parentCore ? (parentCore.y || height / 2) : height / 2));

            if (svg && d3Zoom) {
                const topOffset = 52;
                const centerX = Math.max(400, width) / 2;
                const centerY = topOffset + Math.max(300, height - topOffset) / 2;
                const targetScale = 1.1;
                svg.transition().duration(600).ease(d3.easeCubicOut).call(
                    d3Zoom.transform,
                    d3.zoomIdentity.translate(centerX - targetScale * tx, centerY - targetScale * ty).scale(targetScale)
                );
                wakeRenderLoop();
            }

            const nodeEl = document.getElementById(`g-${target.id}`);
            if (nodeEl && typeof d3 !== 'undefined') {
                d3.select(nodeEl).classed('highlight', true);
                setTimeout(() => d3.select(nodeEl).classed('highlight', false), 2200);
            }
            if (typeof openInspector === 'function') {
                openInspector(target, task ? 'task' : 'core');
            }
        }

        function zoomToFit(duration = 750) {
            if (isListView) return;
            if (!svg || !d3Zoom) return;
            let targetCores = state.cores.filter(c => c.status !== 'Archived');
            if (targetCores.length === 0) targetCores = state.cores;

            const topOffset = 52;
            const availWidth = Math.max(400, width);
            const availHeight = Math.max(300, height - topOffset);
            const centerX = availWidth / 2;
            const centerY = topOffset + availHeight / 2;
            const animDuration = typeof duration === 'number' ? duration : 750;

            if (targetCores.length === 0) {
                svg.transition().duration(animDuration).call(
                    d3Zoom.transform,
                    d3.zoomIdentity.translate(centerX - (width / 2), centerY - (height / 2)).scale(1)
                );
                return;
            }

            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

            targetCores.forEach(c => {
                const cx = (c.fx !== undefined && c.fx !== null && !isNaN(c.fx)) ? c.fx : (!isNaN(c.x) && c.x !== undefined && c.x !== null ? c.x : (c.anchorX || width/2));
                const cy = (c.fy !== undefined && c.fy !== null && !isNaN(c.fy)) ? c.fy : (!isNaN(c.y) && c.y !== undefined && c.y !== null ? c.y : (c.anchorY || height/2));
                const r = c.collisionRadius || orbitRadii.outer + 50;

                if (cx - r < minX) minX = cx - r;
                if (cx + r > maxX) maxX = cx + r;
                if (cy - r < minY) minY = cy - r;
                if (cy + r > maxY) maxY = cy + r;
            });

            const dx = maxX - minX;
            const dy = maxY - minY;
            const midX = (minX + maxX) / 2;
            const midY = (minY + maxY) / 2;

            const effDx = dx || 800;
            const effDy = dy || 800;

            const scale = Math.max(0.15, Math.min(1.15, 0.85 / Math.max(effDx / availWidth, effDy / availHeight)));
            const translate = [centerX - scale * midX, centerY - scale * midY];

            svg.transition().duration(animDuration).call(
                d3Zoom.transform, 
                d3.zoomIdentity.translate(translate[0], translate[1]).scale(scale)
            );
        }

        /* --- ACCRETION & CORONA IGNITION ENGINE --- */
        function triggerAccretionImpactRipple(core) {
            if (!g || !core) return;
            const ripple = g.append("circle")
                .attr("class", "accretion-ripple")
                .attr("cx", core.x || (width / 2))
                .attr("cy", core.y || (height / 2))
                .attr("r", 40)
                .attr("fill", "none")
                .attr("stroke", "var(--theme-accent, #38bdf8)")
                .attr("stroke-width", 3)
                .attr("opacity", 1);
                
            ripple.transition()
                .duration(450)
                .ease(d3.easeQuadOut)
                .attr("r", 65)
                .attr("stroke-width", 0.5)
                .attr("opacity", 0)
                .remove();
        }

        function triggerCoronaIgnitionPulse(core) {
            if (!g || !core) return;
            showToast(`🌟 Stellar Core Sealed: "${core.title}" achieved 100% completion!`, "fa-sun", "text-amber-400");
            
            const pulse = g.append("circle")
                .attr("class", "corona-ignition-pulse")
                .attr("cx", core.x || (width / 2))
                .attr("cy", core.y || (height / 2))
                .attr("r", 40)
                .attr("fill", "none")
                .attr("stroke", "var(--core-stroke, #38bdf8)")
                .attr("stroke-width", 6)
                .attr("opacity", 1);
                
            pulse.transition()
                .duration(1000)
                .ease(d3.easeCubicOut)
                .attr("r", 120)
                .attr("stroke-width", 0.5)
                .attr("opacity", 0)
                .remove();
        }

        function animateAccretionSpiral(task, targetCore, onFinish) {
            if (!g || !task || !targetCore) {
                if (onFinish) onFinish();
                return;
            }
            
            const startX = task.x || (width / 2);
            const startY = task.y || (height / 2);
            const targetX = targetCore.x || (width / 2);
            const targetY = targetCore.y || (height / 2);
            
            const dx = startX - targetX;
            const dy = startY - targetY;
            const startRadius = Math.hypot(dx, dy) || 120;
            const startAngle = Math.atan2(dy, dx);
            
            const ghost = g.append("g")
                .attr("class", "accretion-ghost-node")
                .attr("transform", `translate(${startX}, ${startY})`);
                
            ghost.append("circle")
                .attr("r", 14)
                .attr("fill", "var(--theme-accent, #38bdf8)")
                .attr("fill-opacity", 0.92)
                .attr("stroke", "#ffffff")
                .attr("stroke-width", 2)
                .style("filter", "drop-shadow(0 0 10px var(--core-glow, rgba(56,189,248,0.85)))");
                
            ghost.append("text")
                .attr("text-anchor", "middle")
                .attr("dy", "0.35em")
                .attr("fill", "#ffffff")
                .attr("font-size", "10px")
                .attr("font-family", "FontAwesome, sans-serif")
                .text("\uf00c");
                
            const startTime = performance.now();
            const duration = 650;
            
            function step(now) {
                const elapsed = now - startTime;
                const progress = Math.min(1, elapsed / duration);
                const ease = progress < 0.5 ? 4 * progress * progress * progress : 1 - Math.pow(-2 * progress + 2, 3) / 2;
                
                const curCoreX = targetCore.x || targetX;
                const curCoreY = targetCore.y || targetY;
                
                const curR = startRadius * (1 - ease) + 38 * ease;
                const curAngle = startAngle + (ease * 3 * Math.PI);
                
                const curX = curCoreX + Math.cos(curAngle) * curR;
                const curY = curCoreY + Math.sin(curAngle) * curR;
                const curScale = 1 - (ease * 0.5);
                const curOpacity = progress > 0.8 ? (1 - progress) / 0.2 : 1;
                
                ghost.attr("transform", `translate(${curX}, ${curY}) scale(${curScale})`)
                     .attr("opacity", curOpacity);
                     
                if (progress < 1) {
                    requestAnimationFrame(step);
                } else {
                    ghost.remove();
                    triggerAccretionImpactRipple(targetCore);
                    if (onFinish) onFinish();
                }
            }
            
            requestAnimationFrame(step);
        }

        function absorbTaskIntoCore(taskId, options = {}) {
            const task = (state.tasks || []).find(t => t.id === taskId);
            if (!task) return;
            
            task.status = 'Completed';
            task.lastTouchedAt = new Date().toISOString();
            
            const primaryCoreId = (task.coreIds && task.coreIds[0]) || null;
            const targetCore = primaryCoreId ? (state.cores || []).find(c => c.id === primaryCoreId) : null;
            
            if (targetCore) {
                task.iteration = task.iteration || targetCore.currentIteration || 1;
            } else {
                task.iteration = task.iteration || 1;
            }
            
            const shouldAnimate = state.animationsEnabled !== false && !options.instant && targetCore && task.x !== undefined;
            
            if (!shouldAnimate) {
                task.absorbed = true;
                task.absorbedAt = new Date().toISOString();
                if (targetCore) {
                    const iterInfo = typeof getCoreIterations === 'function' ? getCoreIterations(targetCore, state.tasks) : null;
                    if (iterInfo && iterInfo.isCoreCompleted && iterInfo.totalTasks > 0) {
                        triggerCoronaIgnitionPulse(targetCore);
                    }
                }
                saveWorkspace();
                restartSimulation(0.1);
                if (options.onComplete) options.onComplete();
                return;
            }
            
            animateAccretionSpiral(task, targetCore, () => {
                task.absorbed = true;
                task.absorbedAt = new Date().toISOString();
                
                const iterInfo = typeof getCoreIterations === 'function' ? getCoreIterations(targetCore, state.tasks) : null;
                if (iterInfo && iterInfo.isCoreCompleted && iterInfo.totalTasks > 0) {
                    triggerCoronaIgnitionPulse(targetCore);
                }
                
                saveWorkspace();
                restartSimulation(0.1);
                if (options.onComplete) options.onComplete();
            });
        }

        function restartSimulation(alphaTarget = 0.3) {
            if (isListView) return;
            if (!coreLinkGroup || !multiCoreLinkGroup || !taskLinkGroup || !taskPulseGroup || !coreGroup || !orbitGroup || !taskGroup) {
                return;
            }

            activeCores = (state.cores || []).filter(c => c.status !== 'Archived');
            activeTasks = (state.tasks || []).filter(t => 
                Array.isArray(t.coreIds) && 
                t.coreIds.some(cid => activeCores.find(c => c.id === cid)) && 
                t.status !== 'Archived' &&
                !(t.status === 'Completed' && t.absorbed !== false)
            );
            cachedCoreMap = new Map(activeCores.map(c => [c.id, c]));
            activeTasks.forEach(t => {
                t._cachedDecay = getTaskDecayInfo(t);
            });
            if (typeof window !== 'undefined') {
                window.activeCores = activeCores;
                window.activeTasks = activeTasks;
            }
            const coreLinks = [];
            const taskLinks = [];
            
            const anchorRadius = activeCores.length > 1 ? Math.max(460, activeCores.length * 230) : 0;
            
            activeCores.forEach((core) => {
                core.isCore = true;
                if (core.anchorAngle === undefined) {
                    let usedAngles = activeCores.filter(c => c.anchorAngle !== undefined).map(c => c.anchorAngle).sort((a,b)=>a-b);
                    if (usedAngles.length === 0) {
                        core.anchorAngle = 0;
                    } else if (usedAngles.length === 1) {
                        core.anchorAngle = usedAngles[0] + Math.PI;
                    } else {
                        let maxGap = 0;
                        let bestAngle = 0;
                        for (let i = 0; i < usedAngles.length; i++) {
                            let a1 = usedAngles[i];
                            let a2 = usedAngles[(i + 1) % usedAngles.length];
                            let gap = a2 - a1;
                            if (gap <= 0) gap += 2 * Math.PI;
                            if (gap > maxGap) {
                                maxGap = gap;
                                bestAngle = a1 + gap / 2;
                            }
                        }
                        core.anchorAngle = bestAngle % (2 * Math.PI);
                    }
                }
                
                core.anchorX = (width / 2) + Math.cos(core.anchorAngle) * anchorRadius;
                core.anchorY = (height / 2) + Math.sin(core.anchorAngle) * anchorRadius;

                if (core.x === undefined || core.x === null || isNaN(core.x)) {
                    core.x = core.anchorX;
                    core.y = core.anchorY;
                }
                if (core.fx === undefined || core.fx === null || isNaN(core.fx)) {
                    core.fx = core.x;
                    core.fy = core.y;
                }
            });

            // Anti-stacking protection: If multiple active cores exist and any two cores are stacked on top of each other (< 150px apart),
            // automatically separate them along their natural orbital anchor angles so each core maintains full visibility and its own space.
            if (activeCores.length > 1) {
                let hasStackedCores = false;
                for (let i = 0; i < activeCores.length; i++) {
                    for (let j = i + 1; j < activeCores.length; j++) {
                        const d = Math.hypot((activeCores[i].x || 0) - (activeCores[j].x || 0), (activeCores[i].y || 0) - (activeCores[j].y || 0));
                        if (d < 150) {
                            hasStackedCores = true;
                            break;
                        }
                    }
                    if (hasStackedCores) break;
                }

                if (hasStackedCores) {
                    activeCores.forEach(core => {
                        core.x = core.anchorX;
                        core.y = core.anchorY;
                        core.fx = core.x;
                        core.fy = core.y;
                    });
                }
            }

            activeClusters = [];
            activeCores.forEach(core => {
                ['inner', 'middle', 'outer'].forEach(phase => {
                    const phaseTasks = activeTasks.filter(t => t.coreIds && t.coreIds[0] === core.id && t.phase === phase);
                    phaseTasks.sort((a, b) => a.id.localeCompare(b.id)); 
                    
                    const n = phaseTasks.length;
                    let effectiveRadius = orbitRadii[phase];
                    
                    const clusterThreshold = state.orbitalClusterThreshold || 8;
                    const shouldCluster = (state.orbitalClusteringEnabled !== false) && (n > clusterThreshold);

                    if (shouldCluster) {
                        // Prioritize primary tasks to keep individually visible (top 6)
                        const prioritized = [...phaseTasks].sort((a, b) => {
                            const aSel = (selectedTaskIds && selectedTaskIds.has(a.id)) ? 1 : 0;
                            const bSel = (selectedTaskIds && selectedTaskIds.has(b.id)) ? 1 : 0;
                            if (aSel !== bSel) return bSel - aSel;

                            const aUrg = getUrgencyClass(a) ? 1 : 0;
                            const bUrg = getUrgencyClass(b) ? 1 : 0;
                            if (aUrg !== bUrg) return bUrg - aUrg;

                            const aBlock = (isTaskBlocked(a) || getBlockerWellInfo(a.id).isWell || a.status === 'Blocked') ? 1 : 0;
                            const bBlock = (isTaskBlocked(b) || getBlockerWellInfo(b.id).isWell || b.status === 'Blocked') ? 1 : 0;
                            if (aBlock !== bBlock) return bBlock - aBlock;

                            const aPts = a.oeiFib || 1;
                            const bPts = b.oeiFib || 1;
                            if (aPts !== bPts) return bPts - aPts;

                            return a.id.localeCompare(b.id);
                        });

                        const primaryCount = 6;
                        const primaryTasks = prioritized.slice(0, primaryCount);
                        const clusteredTasks = prioritized.slice(primaryCount);

                        effectiveRadius += 30;

                        const totalSlots = primaryTasks.length + 1;
                        primaryTasks.forEach((t, i) => {
                            t._isClustered = false;
                            t.effectiveRadius = effectiveRadius;
                            t.idealAngleOffset = (i / totalSlots) * 2 * Math.PI;
                        });

                        const clusterAngle = (primaryTasks.length / totalSlots) * 2 * Math.PI;
                        clusteredTasks.forEach(t => {
                            t._isClustered = true;
                            t.effectiveRadius = effectiveRadius;
                            t.idealAngleOffset = clusterAngle;
                        });

                        const clusterId = `cluster-${core.id}-${phase}`;
                        activeClusters.push({
                            id: clusterId,
                            coreId: core.id,
                            phase: phase,
                            phaseLabel: phase === 'inner' ? 'Active' : (phase === 'middle' ? 'Up Next' : 'Backlog'),
                            tasks: clusteredTasks,
                            effectiveRadius: effectiveRadius,
                            idealAngleOffset: clusterAngle,
                            x: (core.x || width/2) + Math.cos(clusterAngle) * effectiveRadius,
                            y: (core.y || height/2) + Math.sin(clusterAngle) * effectiveRadius
                        });
                    } else {
                        if (n > 4) {
                            effectiveRadius += (n - 4) * 15;
                        }
                        
                        phaseTasks.forEach((t, i) => {
                            t._isClustered = false;
                            if (t.idealAngleOffset === undefined || t.idealAngleOffset === null) {
                                t.idealAngleOffset = (i / n) * 2 * Math.PI;
                            }
                            t.effectiveRadius = effectiveRadius;
                        });

                        // Orbital Repulsion & Smart Spacing: enforce minimum angular gap to prevent satellites from stacking
                        if (n > 1) {
                            const minAngularGap = (2 * Math.PI) / n * 0.75;
                            phaseTasks.sort((a, b) => {
                                const angA = ((a.idealAngleOffset % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
                                const angB = ((b.idealAngleOffset % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
                                return angA - angB;
                            });
                            for (let i = 1; i < n; i++) {
                                const prev = phaseTasks[i - 1];
                                const cur = phaseTasks[i];
                                let gap = cur.idealAngleOffset - prev.idealAngleOffset;
                                if (gap < minAngularGap) {
                                    cur.idealAngleOffset = prev.idealAngleOffset + minAngularGap;
                                }
                            }
                        }
                    }
                });
            });
            window.activeClusters = activeClusters;
            
            activeTasks.forEach(task => {
                const well = getBlockerWellInfo(task.id);
                const wellBonus = (state.blockerWellsEnabled !== false && well.isWell) ? Math.min(well.blockedCount * 7, 28) : 0;
                task.collisionRadius = 30 + Math.min((task.title || '').length * 2, 40) + wellBonus;
            });

            activeCores.forEach((core) => {
                let maxR = orbitRadii.outer;
                const coreTasks = activeTasks.filter(t => t.coreIds && t.coreIds[0] === core.id);
                coreTasks.forEach(t => {
                    if (t.effectiveRadius > maxR) maxR = t.effectiveRadius;
                });
                if (state.eventHorizonEnabled !== false) maxR += 65;
                core.collisionRadius = maxR + 50; 
            });

            activeTasks.forEach(task => {
                (task.dependsOn || []).forEach(reqId => {
                    const reqTask = activeTasks.find(x => x.id === reqId);
                    if (reqTask && reqTask.status !== 'Completed' && reqTask.status !== 'Cancelled') {
                        const well = getBlockerWellInfo(reqTask.id);
                        taskLinks.push({ 
                            source: reqTask, 
                            target: task, 
                            indexOffset: Math.random(),
                            isBlockerWell: (state.blockerWellsEnabled !== false) && well.isWell
                        });
                    }
                });
            });

            activeCores.forEach(core => {
                if(core.linkedCores) {
                    core.linkedCores.forEach(linkId => {
                        const targetCore = activeCores.find(c => c.id === linkId);
                        if (targetCore && !coreLinks.find(l => (l.source.id === targetCore.id && l.target.id === core.id))) {
                            coreLinks.push({ source: core, target: targetCore });
                        }
                    });
                }
            });
            
            const coreConnectors = coreLinkGroup.selectAll(".core-connector").data(coreLinks, d => `${d.source.id}-${d.target.id}`);
            coreConnectors.exit().transition().duration(500).style("opacity", 0).remove();
            coreConnectors.enter().append("path").attr("class", "core-connector")
                .attr("id", d => `link-${d.source.id}-${d.target.id}`)
                .merge(coreConnectors);

            const multiCoreLinks = [];
            activeTasks.forEach(t => {
                if (t.coreIds && t.coreIds.length > 1) {
                    for (let i = 1; i < t.coreIds.length; i++) {
                        const targetCore = activeCores.find(c => c.id === t.coreIds[i]);
                        if (targetCore) {
                            multiCoreLinks.push({
                                id: `mc-${t.id}-${targetCore.id}`,
                                source: t,
                                target: targetCore,
                                taskId: t.id,
                                coreId: targetCore.id
                            });
                        }
                    }
                }
            });

            const multiCoreConnectors = multiCoreLinkGroup.selectAll(".multi-core-connector").data(multiCoreLinks, d => d.id);
            multiCoreConnectors.exit().transition().duration(500).style("opacity", 0).remove();
            const multiCoreConnectorsEnter = multiCoreConnectors.enter().append("path")
                .attr("class", "multi-core-connector")
                .attr("id", d => `mclink-${d.source.id}-${d.target.id}`);
            multiCoreConnectorsEnter.merge(multiCoreConnectors);

            const taskConnectors = taskLinkGroup.selectAll(".task-connector").data(taskLinks, d => `${d.source.id}-${d.target.id}`);
            taskConnectors.exit().transition().duration(500).style("opacity", 0).remove();
            const taskConnectorsEnter = taskConnectors.enter().append("path").attr("class", "task-connector")
                .attr("id", d => `tlink-${d.source.id}-${d.target.id}`);
            taskConnectorsEnter.merge(taskConnectors)
                .attr("class", d => `task-connector ${d.isBlockerWell ? 'blocker-well-conduit' : ''}`)
                .attr("marker-end", d => d.isBlockerWell ? "url(#arrow-crimson)" : "url(#arrow-violet)");

            const taskPulses = taskPulseGroup.selectAll(".task-pulse").data(taskLinks, d => `${d.source.id}-${d.target.id}`);
            taskPulses.exit().transition().duration(500).style("opacity", 0).remove();
            const taskPulsesEnter = taskPulses.enter().append("circle").attr("class", "task-pulse").attr("r", 2.5);
            taskPulsesEnter.merge(taskPulses)
                .attr("class", d => `task-pulse ${d.isBlockerWell ? 'blocker-well-pulse-dot' : ''}`)
                .attr("r", d => d.isBlockerWell ? 3.5 : 2.5);

        function handleCoreNodeClick(e, d) {
            const now = Date.now();
            if (lastNodeClickId === d.id && (now - lastNodeClickTime) < 150) return;
            lastNodeClickTime = now;
            lastNodeClickId = d.id;
            openInspector(d, 'core');
        }

        function handleTaskNodeClick(e, d) {
            if (e && e.stopPropagation) e.stopPropagation();
            if (document.activeElement && document.activeElement.tagName === 'BUTTON' && typeof document.activeElement.blur === 'function') {
                document.activeElement.blur();
            }
            const now = Date.now();
            if (lastNodeClickId === d.id && (now - lastNodeClickTime) < 150) return;
            lastNodeClickTime = now;
            lastNodeClickId = d.id;

            if (e && e.shiftKey) {
                if (selectedTaskIds.has(d.id)) {
                    selectedTaskIds.delete(d.id);
                } else {
                    selectedTaskIds.add(d.id);
                }
                updateSelectionUI();
                return;
            }
            selectedTaskIds.clear();
            selectedTaskIds.add(d.id);
            updateSelectionUI();
        }

        function handleTaskNodeDblClick(e, d) {
            if (e && e.stopPropagation) e.stopPropagation();
            selectedTaskIds.clear();
            selectedTaskIds.add(d.id);
            updateSelectionUI();
            openInspector(d, 'task');
        }

        const coreNodes = coreGroup.selectAll(".core-node-group").data(activeCores, d => d.id);
        coreNodes.exit().transition().duration(800).attr("transform", d => `translate(${d.x},${d.y}) scale(0.001)`).style("opacity", 0).remove();
        
        const coreEnter = coreNodes.enter().append("g").attr("class", "core-node-group")
            .attr("id", d => `g-${d.id}`)
            .attr("transform", d => `translate(${d.x || width/2},${d.y || height/2})`)
            .call(d3.drag().clickDistance(16).on("start", dragstarted).on("drag", dragged).on("end", dragended))
            .on("click", (e, d) => handleCoreNodeClick(e, d))
            .on("contextmenu", (e, d) => { e.preventDefault(); e.stopPropagation(); openRadialMenu(d, 'core', e.clientX, e.clientY); })
            .on("mouseenter", (e, d) => highlightNode(d.id, true, 'core'))
            .on("mouseleave", (e, d) => highlightNode(null, false, 'core'));

            const activePalette = (typeof getAllThemes === 'function' ? getAllThemes()[state.theme] : palettes[state.theme]) || palettes.default;

            // 1. Completion Visual Layer (Solar Prominence, Supernova Pulsar, Dyson Swarm, and Hybrid)
            const completionGroup = coreEnter.append("g").attr("class", "core-completion-layer core-corona-container").style("display", "none").style("opacity", 0);

            // Layer A: Solar Prominence & Corona
            const coronaSubGroup = completionGroup.append("g").attr("class", "layer-corona");
            coronaSubGroup.append("circle").attr("class", "core-corona-halo").attr("r", 72).attr("cx", 0).attr("cy", 0);
            const flaresGroup = coronaSubGroup.append("g").attr("class", "core-corona-flares");
            for (let i = 0; i < 16; i++) {
                const angle = (i / 16) * 360;
                const rayLen = (i % 2 === 0) ? 28 : 18;
                flaresGroup.append("line")
                    .attr("class", "corona-ray")
                    .attr("x1", 0).attr("y1", -42)
                    .attr("x2", 0).attr("y2", -(42 + rayLen))
                    .attr("transform", `rotate(${angle})`);
            }
            const loopsGroup = coronaSubGroup.append("g").attr("class", "core-coronal-loops");
            [0, 90, 180, 270].forEach(deg => {
                loopsGroup.append("path")
                    .attr("class", "coronal-loop")
                    .attr("d", "M -16 -41 C -32 -68, 12 -74, 22 -38")
                    .attr("transform", `rotate(${deg})`);
            });

            // Layer B: Supernova Pulsar Relativistic Sweeping Beams
            const pulsarSubGroup = completionGroup.append("g").attr("class", "layer-pulsar");
            const pulsarRotator = pulsarSubGroup.append("g").attr("class", "pulsar-beam-rotator");
            pulsarRotator.append("path")
                .attr("class", "pulsar-beam-cone")
                .attr("d", "M -6 -35 L -34 -155 L 34 -155 L 6 -35 Z")
                .attr("fill", "url(#pulsar-beam-gradient)");
            pulsarRotator.append("path")
                .attr("class", "pulsar-beam-cone")
                .attr("d", "M -6 35 L -34 155 L 34 155 L 6 35 Z")
                .attr("fill", "url(#pulsar-beam-gradient)");
            pulsarRotator.append("line")
                .attr("class", "pulsar-jet-line")
                .attr("x1", 0).attr("y1", -36)
                .attr("x2", 0).attr("y2", -165);
            pulsarRotator.append("line")
                .attr("class", "pulsar-jet-line")
                .attr("x1", 0).attr("y1", 36)
                .attr("x2", 0).attr("y2", 165);
            pulsarRotator.append("circle")
                .attr("class", "pulsar-polar-spark")
                .attr("cx", 0).attr("cy", -40).attr("r", 3);
            pulsarRotator.append("circle")
                .attr("class", "pulsar-polar-spark")
                .attr("cx", 0).attr("cy", 40).attr("r", 3);

            // Layer C: Dyson Swarm Engineering Matrix
            const dysonSubGroup = completionGroup.append("g").attr("class", "layer-dyson");
            dysonSubGroup.append("polygon")
                .attr("class", "dyson-hex-shield")
                .attr("points", "0,-84 72,-42 72,42 0,84 -72,42 -72,-42");
            dysonSubGroup.append("circle")
                .attr("class", "dyson-ring-inner")
                .attr("r", 58).attr("cx", 0).attr("cy", 0);
            dysonSubGroup.append("circle")
                .attr("class", "dyson-ring-outer")
                .attr("r", 76).attr("cx", 0).attr("cy", 0);
            const collectorsGroup = dysonSubGroup.append("g").attr("class", "dyson-collectors-group");
            for (let i = 0; i < 6; i++) {
                const angle = (i / 6) * 360;
                collectorsGroup.append("polygon")
                    .attr("class", "dyson-collector-node")
                    .attr("points", "0,-5 5,0 0,5 -5,0")
                    .attr("transform", `rotate(${angle}) translate(0, -76)`);
            }

            // 2. Concentric Iteration Rings Layer
            coreEnter.append("g").attr("class", "core-iteration-rings");

            // 3. Central Core Body
            coreEnter.append("circle").attr("class", "core-node core-glow").attr("r", 40).attr("fill", activePalette.coreFill || "#0f172a").attr("stroke", activePalette.core || activePalette.accent || "#38bdf8").attr("stroke-width", 3);
            coreEnter.append("text").attr("class", "node-label").attr("dy", "0.3em");
            
            const coreUpdate = coreEnter.merge(coreNodes);
            coreUpdate.select("text").text(d => d.title);

            coreUpdate.each(function(d) {
                const group = d3.select(this);
                const iterData = typeof getCoreIterations === 'function' ? getCoreIterations(d, state.tasks) : { isCoreCompleted: false, iterations: [], currentIteration: 1, totalTasks: 0 };
                const isCompleted = iterData.isCoreCompleted && iterData.totalTasks > 0;
                const completionLayer = group.select(".core-completion-layer");
                const selectedStyle = state.coreCompletionStyle || 'hybrid';
                
                // 1. Update Core Completion Styles
                if (isCompleted) {
                    completionLayer.style("display", "block")
                                   .style("opacity", 1);
                    
                    const showCorona = (selectedStyle === 'solar' || selectedStyle === 'hybrid');
                    const showPulsar = (selectedStyle === 'pulsar' || selectedStyle === 'hybrid');
                    const showDyson = (selectedStyle === 'dyson' || selectedStyle === 'hybrid');

                    const layerCorona = completionLayer.select(".layer-corona");
                    layerCorona.style("display", showCorona ? "block" : "none");
                    if (showCorona) {
                        layerCorona.select(".core-corona-halo").attr("fill", "url(#corona-glow-gradient)");
                        layerCorona.selectAll(".corona-ray").attr("stroke", activePalette.core || activePalette.accent || "#38bdf8");
                        layerCorona.selectAll(".coronal-loop").attr("stroke", activePalette.accent || activePalette.core || "#38bdf8");
                    }

                    const layerPulsar = completionLayer.select(".layer-pulsar");
                    layerPulsar.style("display", showPulsar ? "block" : "none");
                    if (showPulsar) {
                        layerPulsar.selectAll(".pulsar-jet-line").attr("stroke", activePalette.accent || "#38bdf8");
                        layerPulsar.selectAll(".pulsar-polar-spark").attr("fill", activePalette.core || "#ffffff");
                    }

                    const layerDyson = completionLayer.select(".layer-dyson");
                    layerDyson.style("display", showDyson ? "block" : "none");
                    if (showDyson) {
                        layerDyson.select(".dyson-hex-shield").attr("stroke", activePalette.core || "#38bdf8");
                        layerDyson.select(".dyson-ring-inner").attr("stroke", activePalette.core || "#38bdf8");
                        layerDyson.select(".dyson-ring-outer").attr("stroke", activePalette.accent || "#38bdf8");
                        layerDyson.selectAll(".dyson-collector-node")
                            .attr("fill", activePalette.accent || "#38bdf8")
                            .attr("stroke", activePalette.bg || "#0f172a");
                    }
                } else {
                    completionLayer.style("display", "none")
                                   .style("opacity", 0);
                }
                
                // 2. Update Concentric Iteration Rings
                const ringsLayer = group.select(".core-iteration-rings");
                const ringData = (iterData.iterations && iterData.iterations.length > 0) ? iterData.iterations : [];
                
                const rings = ringsLayer.selectAll(".iteration-ring-group")
                    .data(ringData, it => it.iteration);
                    
                rings.exit().transition().duration(400).style("opacity", 0).remove();
                
                const ringEnter = rings.enter().append("g").attr("class", "iteration-ring-group");
                ringEnter.append("circle").attr("class", "iteration-ring-track");
                ringEnter.append("circle").attr("class", "iteration-ring-progress");
                
                const allRings = ringEnter.merge(rings);
                allRings.each(function(it, idx) {
                    const ringG = d3.select(this);
                    const radius = 45 + (idx * 6);
                    const circum = 2 * Math.PI * radius;
                    const offset = circum * (1 - Math.min(1, Math.max(0, it.progress)));
                    const isSealed = it.isSealed;
                    
                    ringG.select(".iteration-ring-track")
                        .attr("r", radius)
                        .attr("cx", 0).attr("cy", 0)
                        .attr("stroke", isSealed ? (activePalette.core || '#38bdf8') : "rgba(255, 255, 255, 0.12)")
                        .attr("stroke-opacity", isSealed ? 0.35 : 0.15)
                        .attr("stroke-width", isSealed ? 1.8 : 2.2);
                        
                    ringG.select(".iteration-ring-progress")
                        .attr("r", radius)
                        .attr("cx", 0).attr("cy", 0)
                        .attr("stroke", isSealed ? (activePalette.core || '#38bdf8') : (activePalette.accent || '#38bdf8'))
                        .attr("stroke-width", isSealed ? 3.5 : 2.8)
                        .attr("stroke-dasharray", circum)
                        .attr("stroke-dashoffset", offset)
                        .attr("transform", "rotate(-90)")
                        .attr("class", `iteration-ring-progress ${isSealed ? 'iteration-ring-sealed' : ''}`)
                        .style("filter", isSealed ? `drop-shadow(0 0 5px ${activePalette.coreGlow || 'rgba(56,189,248,0.6)'})` : "none");
                });

                // 3. Central Core Body
                group.select("circle.core-node")
                    .attr("stroke", () => {
                        if (iterData.isCoreCompleted && iterData.totalTasks > 0) return activePalette.core || '#10b981';
                        if (d.status === 'Blocked') return '#ef4444';
                        if (d.status === 'On Hold') return '#64748b';
                        if (getUrgencyClass(d)) return null; 
                        return activePalette.core || '#38bdf8';
                    })
                    .attr("stroke-width", (iterData.isCoreCompleted && iterData.totalTasks > 0) ? 3.8 : 3)
                    .attr("fill", activePalette.coreFill || '#0f172a')
                    .attr("class", `core-node core-glow ${getUrgencyClass(d)}`);

                // 4. Hover Tooltip
                let tooltipText = d.title;
                if (iterData.totalTasks > 0) {
                    tooltipText += `\nIteration ${iterData.currentIteration}: ${iterData.completedTasks}/${iterData.totalTasks} absorbed (${Math.round(iterData.overallProgress * 100)}%)`;
                    if (iterData.isCoreCompleted) {
                        const styleNames = {
                            solar: 'Solar Prominence (Living Sun)',
                            pulsar: 'Supernova Pulsar (Cosmic Beacon)',
                            dyson: 'Dyson Swarm (Engineering Matrix)',
                            hybrid: 'Stellar Hybrid (Crown of Creation)'
                        };
                        tooltipText += `\n🌟 Core Complete: ${styleNames[selectedStyle] || 'Stellar Hybrid'}`;
                    }
                }
                group.attr("title", tooltipText);
            });

            const orbits = orbitGroup.selectAll(".core-orbits").data(activeCores, d => d.id);
            orbits.exit().transition().duration(800).attr("transform", d => `translate(${d.x},${d.y}) scale(0.001)`).style("opacity", 0).remove();
            
            const orbitEnter = orbits.enter().append("g").attr("class", "core-orbits orbit-group")
                .attr("transform", d => `translate(${d.x || width/2},${d.y || height/2})`);
            
            ['inner', 'middle', 'outer'].forEach(phase => {
                const phaseLabels = { 'inner': 'Active', 'middle': 'Up Next', 'outer': 'Backlog' };
                
                orbitEnter.append("circle")
                    .attr("class", `orbit-ring orbit-ring-${phase}`);
                
                orbitEnter.append("circle")
                    .attr("class", `orbit-marker orbit-marker-${phase}`)
                    .attr("r", 4)
                    .attr("cx", 0);
                    
                orbitEnter.append("text")
                    .attr("class", `orbit-label orbit-label-${phase}`)
                    .attr("x", 0)
                    .text(phaseLabels[phase]);
            });

            orbitEnter.append("circle")
                .attr("class", "orbit-ring orbit-ring-event-horizon");
            orbitEnter.append("circle")
                .attr("class", "orbit-marker orbit-marker-event-horizon")
                .attr("r", 4)
                .attr("cx", 0);
            orbitEnter.append("text")
                .attr("class", "orbit-label orbit-label-event-horizon")
                .attr("x", 0)
                .text("Event Horizon");

            const orbitUpdate = orbitEnter.merge(orbits);
            ['inner', 'middle', 'outer'].forEach(phase => {
                orbitUpdate.select(`.orbit-ring-${phase}`)
                    .attr("r", d => {
                        const phaseTasks = activeTasks.filter(t => t.coreIds && t.coreIds[0] === d.id && t.phase === phase);
                        let r = orbitRadii[phase];
                        if (phaseTasks.length > 4) r += (phaseTasks.length - 4) * 15;
                        return r;
                    });
                    
                orbitUpdate.select(`.orbit-marker-${phase}`)
                    .attr("cy", d => {
                        const phaseTasks = activeTasks.filter(t => t.coreIds && t.coreIds[0] === d.id && t.phase === phase);
                        let r = orbitRadii[phase];
                        if (phaseTasks.length > 4) r += (phaseTasks.length - 4) * 15;
                        return -r;
                    });
                    
                orbitUpdate.select(`.orbit-label-${phase}`)
                    .attr("y", d => {
                        const phaseTasks = activeTasks.filter(t => t.coreIds && t.coreIds[0] === d.id && t.phase === phase);
                        let r = orbitRadii[phase];
                        if (phaseTasks.length > 4) r += (phaseTasks.length - 4) * 15;
                        return -r - 8;
                    });
            });

            const showEH = state.eventHorizonEnabled !== false;
            orbitUpdate.select(".orbit-ring-event-horizon")
                .style("display", showEH ? "block" : "none")
                .attr("r", d => {
                    const outerTasks = activeTasks.filter(t => t.coreIds && t.coreIds[0] === d.id && t.phase === 'outer');
                    let r = orbitRadii.outer;
                    if (outerTasks.length > 4) r += (outerTasks.length - 4) * 15;
                    return r + 55;
                });
            orbitUpdate.select(".orbit-marker-event-horizon")
                .style("display", showEH ? "block" : "none")
                .attr("cy", d => {
                    const outerTasks = activeTasks.filter(t => t.coreIds && t.coreIds[0] === d.id && t.phase === 'outer');
                    let r = orbitRadii.outer;
                    if (outerTasks.length > 4) r += (outerTasks.length - 4) * 15;
                    return -(r + 55);
                });
            orbitUpdate.select(".orbit-label-event-horizon")
                .style("display", showEH ? "block" : "none")
                .attr("y", d => {
                    const outerTasks = activeTasks.filter(t => t.coreIds && t.coreIds[0] === d.id && t.phase === 'outer');
                    let r = orbitRadii.outer;
                    if (outerTasks.length > 4) r += (outerTasks.length - 4) * 15;
                    return -(r + 55) - 8;
                });

            // Smoothly collapse / hide orbital lanes when core achieves 100% accretion
            orbitUpdate.each(function(d) {
                const group = d3.select(this);
                const iterData = typeof getCoreIterations === 'function' ? getCoreIterations(d, state.tasks) : { isCoreCompleted: false, totalTasks: 0 };
                const isCompleted = iterData.isCoreCompleted && iterData.totalTasks > 0;
                group.classed("core-orbits-collapsed", isCompleted)
                    .style("opacity", isCompleted ? 0 : 1)
                    .style("pointer-events", isCompleted ? "none" : "all");
            });

            const taskNodes = taskGroup.selectAll(".task-node-group").data(activeTasks, d => d.id);
            taskNodes.exit().transition().duration(800).attr("transform", d => `translate(${d.x},${d.y}) scale(0.001)`).style("opacity", 0).remove();
            
            const taskEnter = taskNodes.enter().append("g").attr("class", "task-node-group")
                .attr("id", d => `g-${d.id}`)
                .attr("transform", d => `translate(${d.x || width/2},${d.y || height/2})`)
                .call(d3.drag().clickDistance(16).on("start", dragstarted).on("drag", dragged).on("end", dragended))
                .on("click", (e, d) => handleTaskNodeClick(e, d))
                .on("dblclick", (e, d) => handleTaskNodeDblClick(e, d))
                .on("contextmenu", (e, d) => {
                    e.preventDefault();
                    e.stopPropagation();
                    openRadialMenu(d, 'task', e.clientX, e.clientY);
                })
                .on("mouseenter", (e, d) => {
                    hoveredTaskId = d.id;
                    highlightNode(d.id, true, 'task');
                })
                .on("mouseleave", (e, d) => {
                    if (hoveredTaskId === d.id) {
                        hoveredTaskId = null;
                    }
                    highlightNode(null, false, 'task');
                });

            // Gravitational Blocker Well (Spacetime Curvature Grid & Lensing Well)
            const wellEnter = taskEnter.append("g").attr("class", "task-blocker-well").style("display", "none");
            
            const wellGrid = wellEnter.append("g").attr("class", "blocker-well-grid");
            wellGrid.append("circle").attr("class", "blocker-well-ring-outer").attr("cx", 0).attr("cy", 0).attr("r", 52)
                .attr("fill", "none").attr("stroke", "rgba(225, 29, 72, 0.22)").attr("stroke-width", 1).attr("stroke-dasharray", "4 4");
            wellGrid.append("circle").attr("class", "blocker-well-ring-mid").attr("cx", 0).attr("cy", 0).attr("r", 38)
                .attr("fill", "none").attr("stroke", "rgba(244, 63, 94, 0.35)").attr("stroke-width", 1.2).attr("stroke-dasharray", "2 3");
            wellGrid.append("path").attr("class", "blocker-well-arc")
                .attr("d", "M -48 0 Q -24 -18 0 0 Q 24 18 48 0")
                .attr("fill", "none").attr("stroke", "rgba(225, 29, 72, 0.28)").attr("stroke-width", 1);
            wellGrid.append("path").attr("class", "blocker-well-arc")
                .attr("d", "M 0 -48 Q 18 -24 0 0 Q -18 24 0 48")
                .attr("fill", "none").attr("stroke", "rgba(225, 29, 72, 0.28)").attr("stroke-width", 1);

            wellEnter.append("circle").attr("class", "blocker-well-disc")
                .attr("cx", 0).attr("cy", 0).attr("r", 32)
                .attr("fill", "url(#blocker-well-gradient)")
                .attr("filter", "drop-shadow(0 0 14px rgba(225, 29, 72, 0.75))");

            wellEnter.append("circle").attr("class", "blocker-well-accretion")
                .attr("cx", 0).attr("cy", 0).attr("r", 25)
                .attr("fill", "none")
                .attr("stroke", "rgba(251, 113, 133, 0.8)")
                .attr("stroke-width", 1.8)
                .attr("stroke-dasharray", "8 4");

            // Moon orbit dashed ring
            taskEnter.append("circle").attr("class", "task-moon-orbit")
                .attr("cx", 0).attr("cy", 0)
                .attr("r", 29)
                .attr("fill", "none")
                .attr("stroke", "rgba(129, 140, 248, 0.25)")
                .attr("stroke-dasharray", "2 3")
                .style("display", "none");

            taskEnter.append("circle").attr("class", "task-node").attr("r", 20);
            taskEnter.append("foreignObject").attr("x", -15).attr("y", -15).attr("width", 30).attr("height", 30).append("xhtml:div").attr("class", "task-icon-container");
            taskEnter.append("text").attr("class", "node-label").attr("dy", "35px");
            
            taskEnter.append("foreignObject").attr("class", "task-lock-badge")
                .attr("x", 4).attr("y", -24).attr("width", 16).attr("height", 16)
                .append("xhtml:div").style("font-size", "9px").style("color", "#f8fafc")
                .style("background", "#0f172a").style("border-radius", "50%").style("border", "1.5px solid #ef4444")
                .style("width", "100%").style("height", "100%")
                .style("display", "flex").style("justify-content", "center").style("align-items", "center")
                .html(`<i class="fa-solid fa-lock text-rose-400"></i>`);

            taskEnter.append("foreignObject").attr("class", "task-completed-badge")
                .attr("x", 4).attr("y", -24).attr("width", 16).attr("height", 16)
                .append("xhtml:div").style("font-size", "9px").style("color", "#f8fafc")
                .style("background", "#10b981").style("border-radius", "50%").style("border", "1.5px solid #0f172a")
                .style("width", "100%").style("height", "100%")
                .style("display", "flex").style("justify-content", "center").style("align-items", "center")
                .html(`<i class="fa-solid fa-check"></i>`);

            // Gravitational Blocker Well badge (top-right of satellite)
            taskEnter.append("foreignObject").attr("class", "task-blocker-well-badge")
                .attr("x", 8).attr("y", -24).attr("width", 32).attr("height", 16)
                .style("display", "none")
                .append("xhtml:div").attr("class", "task-blocker-well-badge-content");

            // Layer containing revolving subtask moons
            taskEnter.append("g").attr("class", "task-moons-layer");

            // Moons count micro-pill badge (top-left)
            taskEnter.append("foreignObject").attr("class", "task-moon-badge")
                .attr("x", -25).attr("y", -24).attr("width", 28).attr("height", 16)
                .style("display", "none")
                .append("xhtml:div").attr("class", "task-moon-badge-content");

            // Cosmic Decay frost pill badge (bottom-left)
            taskEnter.append("foreignObject").attr("class", "task-decay-badge")
                .attr("x", -28).attr("y", 12).attr("width", 32).attr("height", 16)
                .style("display", "none")
                .append("xhtml:div").attr("class", "task-decay-badge-content");

            // Full Telemetry Card foreignObject (for LoD >120%)
            taskEnter.append("foreignObject")
                .attr("class", "task-telemetry-card")
                .attr("x", -130).attr("y", 43).attr("width", 260).attr("height", 76)
                .style("display", "none")
                .style("pointer-events", "none")
                .append("xhtml:div").attr("class", "telemetry-card-content-wrapper");
            
            const taskUpdate = taskEnter.merge(taskNodes);
            taskUpdate.classed("clustered-satellite-hidden", d => !!d._isClustered);
            
            taskUpdate.select("circle.task-node")
                .attr("fill", d => {
                    const decay = getTaskDecayInfo(d);
                    if (decay.isDecayed) return decay.isExtreme ? '#0f172a' : '#1e1b4b';
                    if (d.status === 'On Hold') return '#334155';
                    if (isTaskBlocked(d) && d.status !== 'Completed' && d.status !== 'Cancelled' && d.status !== 'Blocked') return '#334155';
                    return activePalette[d.phase] || '#0ea5e9';
                })
                .attr("opacity", d => {
                    const decay = getTaskDecayInfo(d);
                    if (decay.isDecayed) return Math.max(0.5, 0.85 - decay.decayProgress * 0.3);
                    if (d.status === 'Cancelled') return 0.4;
                    if (d.status === 'Completed') return 0.6;
                    if (isTaskBlocked(d) && d.status !== 'Completed' && d.status !== 'Cancelled' && d.status !== 'Blocked' && d.status !== 'On Hold') return 0.7;
                    return 1;
                })
                .attr("stroke", d => {
                    const decay = getTaskDecayInfo(d);
                    if (decay.isDecayed) return decay.isExtreme ? '#818cf8' : '#c084fc';
                    if (d.status === 'Completed') return '#10b981';
                    if (d.status === 'Blocked') return '#ef4444';
                    if (d.status === 'On Hold') return '#64748b';
                    if (getUrgencyClass(d)) return null; 
                    return activePalette.taskStroke || activePalette.accent || activePalette.core || '#38bdf8';
                })
                .attr("stroke-width", d => {
                    const decay = getTaskDecayInfo(d);
                    if (decay.isDecayed) return 1.8;
                    if (d.status === 'Completed') return 2;
                    if (d.status === 'Blocked') return 3;
                    if (d.status === 'On Hold') return 2;
                    if (getUrgencyClass(d)) return null; 
                    return 1.5;
                })
                .attr("stroke-dasharray", d => {
                    const decay = getTaskDecayInfo(d);
                    if (decay.isDecayed) return decay.isExtreme ? "2 4" : "3 3";
                    if (d.status === 'Cancelled') return "4 2";
                    if (isTaskBlocked(d) && d.status !== 'Completed' && d.status !== 'Cancelled' && d.status !== 'Blocked' && d.status !== 'On Hold') return "4 4";
                    return "none";
                })
                .attr("class", d => {
                    const decay = getTaskDecayInfo(d);
                    const decayClass = decay.isDecayed ? (decay.isExtreme ? 'cosmic-decay-extreme' : 'cosmic-decay') : '';
                    return `task-node ${getUrgencyClass(d)} ${decayClass} ${selectedTaskIds.has(d.id) ? 'is-selected' : ''}`;
                });
            
            taskUpdate.select("text.node-label")
                .text(d => d.title)
                .attr("fill", d => d.status === 'Cancelled' ? '#94a3b8' : '#f8fafc')
                .style("text-decoration", d => d.status === 'Cancelled' ? 'line-through' : 'none')
                .attr("dy", d => `${getTaskLabelDy(d)}px`);
                
            taskUpdate.select(".task-icon-container")
                .html(d => {
                    if (d.status === 'Completed') return `<i class="fa-solid fa-check text-emerald-400 font-bold drop-shadow-md"></i>`;
                    if (d.status === 'Blocked') return `<i class="fa-solid fa-triangle-exclamation text-rose-500 font-bold drop-shadow-md"></i>`;
                    if (d.status === 'On Hold') return `<i class="fa-solid fa-circle-pause text-slate-400 font-bold drop-shadow-md"></i>`;
                    return `<i class="fa-solid ${getIconForType(d.type)}"></i>`;
                });

            taskUpdate.select(".task-lock-badge")
                .style("display", d => (isTaskBlocked(d) && d.status !== 'Completed' && d.status !== 'Cancelled' && d.status !== 'Blocked' && d.status !== 'On Hold') ? "flex" : "none");

            taskUpdate.select(".task-completed-badge")
                .style("display", "none"); 

            // Update Moon Orbit Ring
            taskUpdate.select(".task-moon-orbit")
                .style("display", d => (d.moons && d.moons.length > 0) ? "block" : "none")
                .attr("r", d => 28 + Math.min((d.moons?.length || 0) * 1.5, 7))
                .attr("stroke", d => {
                    if (!d.moons || d.moons.length === 0) return "none";
                    const doneCount = d.moons.filter(m => m.completed).length;
                    return doneCount === d.moons.length ? "rgba(16, 185, 129, 0.45)" : "rgba(129, 140, 248, 0.35)";
                });

            // Update Moon Pill Badge
            taskUpdate.select(".task-moon-badge")
                .style("display", d => (d.moons && d.moons.length > 0) ? "block" : "none")
                .select(".task-moon-badge-content")
                .html(d => {
                    if (!d.moons || d.moons.length === 0) return '';
                    const done = d.moons.filter(m => m.completed).length;
                    const total = d.moons.length;
                    const allDone = (done === total);
                    return `<div style="font-size: 8px; font-weight: 700; color: ${allDone ? '#6ee7b7' : '#c7d2fe'}; background: ${allDone ? 'rgba(6,78,59,0.92)' : 'rgba(30,27,75,0.92)'}; border: 1px solid ${allDone ? '#10b981' : '#6366f1'}; border-radius: 9999px; padding: 0 3px; display: flex; align-items: center; justify-content: center; height: 100%; box-shadow: 0 1px 3px rgba(0,0,0,0.5);" title="${done}/${total} Moons Completed">
                        <i class="fa-solid fa-moon mr-0.5" style="font-size: 6.5px;"></i>${done}/${total}
                    </div>`;
                });

            // Update Cosmic Decay frost pill badge
            taskUpdate.select(".task-decay-badge")
                .style("display", d => getTaskDecayInfo(d).isDecayed ? "block" : "none")
                .select(".task-decay-badge-content")
                .html(d => {
                    const decay = getTaskDecayInfo(d);
                    if (!decay.isDecayed) return '';
                    return `<div style="font-size: 8px; font-weight: 800; color: #e9d5ff; background: rgba(88, 28, 135, 0.95); border: 1px solid #c084fc; border-radius: 9999px; padding: 0 4px; display: flex; align-items: center; justify-content: center; gap: 2px; height: 100%; box-shadow: 0 0 6px rgba(192, 132, 252, 0.6);" title="Cosmic Decay: Untouched for ${decay.daysInactive} days">
                        <i class="fa-solid fa-snowflake text-[7px] text-indigo-300"></i>
                        <span>${decay.daysInactive}d</span>
                    </div>`;
                });

            // Update Full Telemetry Card (LoD >120%)
            taskUpdate.select(".task-telemetry-card")
                .attr("x", -130)
                .attr("width", 260)
                .attr("height", 76)
                .attr("y", d => getTaskLabelDy(d) + 9)
                .style("display", currentLoD === 'high' ? "block" : "none")
                .select(".telemetry-card-content-wrapper")
                .html(d => currentLoD === 'high' ? renderTaskTelemetryCardHtml(d) : '');

            // Update Moon dots inside each task's moon layer
            taskUpdate.each(function(taskData) {
                const layer = d3.select(this).select(".task-moons-layer");
                const moonsData = (taskData.moons || []).map((m, i, arr) => ({
                    ...m,
                    index: i,
                    total: arr.length,
                    taskId: taskData.id
                }));

                const moonDots = layer.selectAll(".moon-dot").data(moonsData, m => m.id);
                moonDots.exit().remove();

                const moonEnter = moonDots.enter().append("circle")
                    .attr("class", "moon-dot")
                    .attr("r", 3.5)
                    .attr("stroke", "#0f172a")
                    .attr("stroke-width", 1)
                    .on("click", (e, m) => {
                        e.stopPropagation();
                        e.stopImmediatePropagation();
                        toggleMoonOnCanvas(m.taskId, m.id);
                    });

                moonEnter.append("title");

                const moonAll = moonEnter.merge(moonDots);
                moonAll
                    .attr("fill", m => m.completed ? "#10b981" : "#818cf8");

                moonAll.select("title")
                    .text(m => `Moon: ${m.title} [${m.completed ? '✓ Completed' : '○ Pending'}] (Click to toggle)`);
            });

            // Update Gravitational Blocker Well Spacetime Visuals & Singularity Badge
            taskUpdate.each(function(taskData) {
                const nodeGroup = d3.select(this);
                const wellInfo = getBlockerWellInfo(taskData.id);
                const showWell = (state.blockerWellsEnabled !== false) && wellInfo.isWell;

                const wellEl = nodeGroup.select(".task-blocker-well");
                wellEl.style("display", showWell ? "block" : "none");

                if (showWell) {
                    const scale = wellInfo.isSupermassive ? 1.3 : 1.0;
                    wellEl.attr("transform", `scale(${scale})`);
                    wellEl.select(".blocker-well-disc")
                        .attr("fill", wellInfo.isSupermassive ? "url(#supermassive-well-gradient)" : "url(#blocker-well-gradient)");
                }

                const badgeEl = nodeGroup.select(".task-blocker-well-badge");
                badgeEl.style("display", showWell ? "block" : "none");
                if (showWell) {
                    const isSuper = wellInfo.isSupermassive;
                    const titleText = `${isSuper ? 'Supermassive' : 'Gravitational'} Blocker Well: Locking ${wellInfo.blockedCount} downstream satellites (${wellInfo.dragPoints} pts drag)`;
                    badgeEl.select(".task-blocker-well-badge-content").html(`
                        <div style="font-size: 8px; font-weight: 800; color: #fecdd3; background: ${isSuper ? 'rgba(88, 28, 135, 0.95)' : 'rgba(76, 5, 25, 0.95)'}; border: 1px solid ${isSuper ? '#c084fc' : '#f43f5e'}; border-radius: 9999px; padding: 0 4px; display: flex; align-items: center; justify-content: center; gap: 2px; height: 100%; box-shadow: 0 0 8px ${isSuper ? 'rgba(192, 132, 252, 0.7)' : 'rgba(244, 63, 94, 0.7)'};" title="${escapeHtml(titleText)}">
                            <i class="fa-solid fa-atom text-[8px] text-rose-400"></i>
                            <span>${wellInfo.blockedCount}</span>
                        </div>
                    `);
                }
            });

            // Render Orbital Cluster nodes (Phase 1)
            if (clusterGroup) {
                const clusterNodes = clusterGroup.selectAll(".cluster-node-group").data(activeClusters, d => d.id);
                clusterNodes.exit().transition().duration(400).style("opacity", 0).remove();

                const clusterEnter = clusterNodes.enter().append("g").attr("class", "cluster-node-group")
                    .attr("id", d => `g-${d.id}`)
                    .attr("transform", d => `translate(${d.x},${d.y})`)
                    .on("click", (e, d) => {
                        e.stopPropagation();
                        openClusterPopover(d, e.clientX, e.clientY);
                    });

                clusterEnter.append("circle").attr("class", "cluster-aura")
                    .attr("r", 28)
                    .attr("fill", "none")
                    .attr("stroke", "#38bdf8")
                    .attr("stroke-width", 1.5)
                    .attr("stroke-dasharray", "4 3");

                clusterEnter.append("circle").attr("class", "cluster-node")
                    .attr("r", 20)
                    .attr("fill", "#0f172a")
                    .attr("stroke", "#38bdf8")
                    .attr("stroke-width", 2);

                clusterEnter.append("foreignObject")
                    .attr("x", -15).attr("y", -15).attr("width", 30).attr("height", 30)
                    .append("xhtml:div").attr("class", "w-full h-full flex items-center justify-center text-sky-400 text-xs pointer-events-none")
                    .html(`<i class="fa-solid fa-boxes-stacked"></i>`);

                clusterEnter.append("foreignObject").attr("class", "cluster-badge")
                    .attr("x", -20).attr("y", -28).attr("width", 40).attr("height", 16)
                    .append("xhtml:div").attr("class", "cluster-badge-text text-[9px] tabular-nums font-bold text-sky-200 bg-sky-950/90 border border-sky-500/60 rounded-full px-1 py-0.5 text-center shadow-lg pointer-events-none");

                clusterEnter.append("text").attr("class", "node-label font-display")
                    .attr("dy", "32px")
                    .attr("text-anchor", "middle")
                    .attr("fill", "#94a3b8")
                    .style("font-size", "10px")
                    .style("pointer-events", "none");

                const clusterUpdate = clusterEnter.merge(clusterNodes);
                clusterUpdate.select(".cluster-badge-text").text(d => `+${d.tasks.length}`);
                clusterUpdate.select(".node-label").text(d => `${d.phaseLabel} Cluster`);
            }

            const allNodes = [...activeCores, ...activeTasks];
            simulation.nodes(allNodes);
            
            simulation.force("orbital", alpha => {
                activeTasks.forEach(d => {
                    if (!d.fx && !d.fy && d.coreIds && d.coreIds.length > 0) {
                        for (let i = 1; i < d.coreIds.length; i++) {
                            const coreN = activeCores.find(c => c.id === d.coreIds[i]);
                            if (coreN) {
                                const radius = orbitRadii[d.phase] || 100;
                                const dx = d.x - coreN.x;
                                const dy = d.y - coreN.y;
                                const dist = Math.sqrt(dx * dx + dy * dy);
                                if (dist > 0) {
                                    const k2 = 0.05;
                                    d.vx -= (dx / dist) * k2;
                                    d.vy -= (dy / dist) * k2;
                                }
                            }
                        }
                    } else if (!d.coreIds || d.coreIds.length === 0) {
                        d.vx += ((width / 2) - d.x) * 0.05;
                        d.vy += ((height / 2) - d.y) * 0.05;
                    }
                });
            });
            
            activeTasks.forEach(d => {
                d.vx = 0;
                d.vy = 0;
            });
            cachedClusterMap = new Map((activeClusters || []).map(cl => [`${cl.coreId}_${cl.phase}`, cl]));
            simulation.alphaTarget(Math.min(alphaTarget, 0.1)).restart();
            if (alphaTargetTimer) clearTimeout(alphaTargetTimer);
            alphaTargetTimer = setTimeout(() => {
                alphaTargetTimer = null;
                if (simulation) simulation.alphaTarget(0);
            }, 400);
            wakeRenderLoop();
            
            if (currentSearchQuery) applySearchFilter();
            if (typeof applySoloIsolation === 'function') applySoloIsolation();
            if (typeof applyFocusFilter === 'function') applyFocusFilter();
            updateCanvasEmptyState();
        }

        let isRenderLoopSleeping = false;

        function wakeRenderLoop() {
            if (typeof document !== 'undefined' && document.hidden) {
                isRenderLoopSleeping = true;
                return;
            }
            if (isRenderLoopSleeping || !animationFrameId) {
                isRenderLoopSleeping = false;
                lastFrameTime = Date.now();
                if (animationFrameId) cancelAnimationFrame(animationFrameId);
                animationFrameId = requestAnimationFrame(renderLoop);
            }
        }

        if (typeof document !== 'undefined') {
            document.addEventListener('visibilitychange', () => {
                if (document.hidden) {
                    isRenderLoopSleeping = true;
                    if (animationFrameId) {
                        cancelAnimationFrame(animationFrameId);
                        animationFrameId = null;
                    }
                } else {
                    wakeRenderLoop();
                }
            });
        }

        const OBSERVED_MODAL_IDS = [
            'inspector-panel', 'dashboard-modal', 'vault-modal',
            'workflow-settings-modal', 'workspace-manager-modal',
            'backup-modal', 'ai-settings-modal', 'command-palette-modal',
            'sprint-modal', 'theme-studio-modal', 'briefing-modal',
            'delete-confirm-modal', 'celestial-prompt-modal',
            'github-settings-modal',
            'oei-help-modal', 'value-help-modal', 'git-conflict-modal'
        ];

        function isAnyModalOpen() {
            if (typeof window.isPaletteOpen === 'function' && window.isPaletteOpen()) return true;
            if (typeof isShortcutsOpen === 'function' && isShortcutsOpen()) return true;
            for (let i = 0; i < OBSERVED_MODAL_IDS.length; i++) {
                const el = document.getElementById(OBSERVED_MODAL_IDS[i]);
                if (el && !el.classList.contains('hidden')) return true;
            }
            return false;
        }

        function isFloatingOverlayOpen() {
            if (typeof window !== 'undefined' && typeof window.isTopbarPopoverOpen === 'function' && window.isTopbarPopoverOpen()) {
                return true;
            }
            const overlayIds = [
                'canvas-quick-add', 'radial-context-menu', 'team-activity-drawer',
                'orbital-cluster-popover', 'celestial-datepicker'
            ];
            for (let i = 0; i < overlayIds.length; i++) {
                const el = document.getElementById(overlayIds[i]);
                if (el && !el.classList.contains('hidden')) return true;
            }
            return false;
        }

        function trapFocusInActiveDialog(e) {
            if (e.key !== 'Tab' || typeof document === 'undefined') return false;
            const openDialogs = Array.from(document.querySelectorAll('[role="dialog"][aria-modal="true"]'))
                .filter(el => !el.classList.contains('hidden'));
            if (openDialogs.length === 0) return false;

            openDialogs.sort((a, b) => {
                const za = parseInt(window.getComputedStyle(a).zIndex, 10) || 0;
                const zb = parseInt(window.getComputedStyle(b).zIndex, 10) || 0;
                return za - zb;
            });
            const activeDialog = openDialogs[openDialogs.length - 1];
            const focusable = Array.from(activeDialog.querySelectorAll(
                'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
            )).filter(el => el.getClientRects().length > 0 && window.getComputedStyle(el).visibility !== 'hidden');

            if (focusable.length === 0) return false;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (e.shiftKey) {
                if (document.activeElement === first || !activeDialog.contains(document.activeElement)) {
                    e.preventDefault();
                    last.focus();
                    return true;
                }
            } else {
                if (document.activeElement === last || !activeDialog.contains(document.activeElement)) {
                    e.preventDefault();
                    first.focus();
                    return true;
                }
            }
            return false;
        }

        function renderLoop() {
            if (isListView || (typeof document !== 'undefined' && document.hidden) || isAnyModalOpen()) {
                isRenderLoopSleeping = true;
                animationFrameId = null;
                return;
            }

            const now = Date.now();
            const dt = now - lastFrameTime;
            lastFrameTime = now;

            if (state.animationsEnabled) {
                orbitalTime += dt * 0.0005 * (state.animationSpeed || 1);
            }

            if (now - lastMinimapUpdate > 350) {
                lastMinimapUpdate = now;
                if (typeof scheduleMinimapUpdate === 'function') scheduleMinimapUpdate();
                else updateMinimap();
            }

            activeTasks.forEach(d => {
                if (!d.fx && !d.fy && d.coreIds && d.coreIds.length > 0) {
                    const core0 = (cachedCoreMap && cachedCoreMap.get(d.coreIds[0])) || activeCores.find(c => c.id === d.coreIds[0]);
                    if (core0) {
                        const decay = d._cachedDecay || getTaskDecayInfo(d);
                        let radius = d.effectiveRadius || orbitRadii[d.phase] || 100;
                        let speed = d.phase === 'inner' ? 1.5 : (d.phase === 'middle' ? 1 : 0.5);

                        if (decay.isDecayed) {
                            radius += 20 + (decay.decayProgress * 35);
                            speed = 0.2;
                        }

                        if (hoveredTaskId === d.id && d.x !== undefined && d.y !== undefined) {
                            const curAngle = Math.atan2(d.y - core0.y, d.x - core0.x);
                            d.idealAngleOffset = curAngle - orbitalTime * speed;
                        } else {
                            const offset = d.idealAngleOffset || 0;
                            d.x = core0.x + Math.cos(orbitalTime * speed + offset) * radius;
                            d.y = core0.y + Math.sin(orbitalTime * speed + offset) * radius;
                        }
                        d.vx = 0;
                        d.vy = 0;
                    }
                }
            });

            if (activeClusters && activeClusters.length > 0) {
                activeClusters.forEach(cl => {
                    const core0 = (cachedCoreMap && cachedCoreMap.get(cl.coreId)) || activeCores.find(c => c.id === cl.coreId);
                    if (core0) {
                        const speed = cl.phase === 'inner' ? 1.5 : (cl.phase === 'middle' ? 1 : 0.5);
                        cl.x = core0.x + Math.cos(orbitalTime * speed + cl.idealAngleOffset) * cl.effectiveRadius;
                        cl.y = core0.y + Math.sin(orbitalTime * speed + cl.idealAngleOffset) * cl.effectiveRadius;
                    }
                });
                activeTasks.forEach(d => {
                    if (d._isClustered) {
                        const cid = d.coreIds && d.coreIds[0];
                        const cl = (cachedClusterMap && cachedClusterMap.get(`${cid}_${d.phase}`)) || activeClusters.find(c => c.phase === d.phase && c.coreId === cid);
                        if (cl) {
                            d.x = cl.x;
                            d.y = cl.y;
                        }
                    }
                });
            }

            lodFrameCounter++;
            const shouldUpdateConnectors = (currentLoD !== 'low') || (lodFrameCounter % 3 === 0);

            if (shouldUpdateConnectors) {
                coreLinkGroup.selectAll(".core-connector").attr("d", d => {
                    const dx = d.target.x - d.source.x;
                    const dy = d.target.y - d.source.y;
                    const dr = Math.sqrt(dx * dx + dy * dy) * 1.5; 
                    return `M${d.source.x},${d.source.y}A${dr},${dr} 0 0,1 ${d.target.x},${d.target.y}`;
                });

                multiCoreLinkGroup.selectAll(".multi-core-connector").attr("d", d => {
                    const s = d.source;
                    const t = d.target;
                    if (!s || !t || s.x === undefined || s.y === undefined || t.x === undefined || t.y === undefined) return "";
                    const dx = t.x - s.x;
                    const dy = t.y - s.y;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist < 1) return "";

                    const clampedOffset = Math.max(12, Math.min(dist * 0.18, 55));
                    const nx = -dy / dist;
                    const ny = dx / dist;
                    const cx = s.x + dx / 2 + nx * clampedOffset;
                    const cy = s.y + dy / 2 + ny * clampedOffset;

                    const angleTarget = Math.atan2(t.y - cy, t.x - cx);
                    const endX = t.x - Math.cos(angleTarget) * 40;
                    const endY = t.y - Math.sin(angleTarget) * 40;

                    return `M${s.x},${s.y}Q${cx},${cy} ${endX},${endY}`;
                }).style("stroke-dashoffset", () => state.animationsEnabled ? -orbitalTime * 35 : 0);

                taskLinkGroup.selectAll(".task-connector").attr("d", d => {
                    const s = d.source;
                    const t = d.target;
                    const dx = t.x - s.x;
                    const dy = t.y - s.y;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist < 1) return ""; 

                    const clampedOffset = Math.max(15, Math.min(dist * 0.25, 120));
                    
                    const nx = -dy / dist;
                    const ny = dx / dist;

                    const cx = s.x + dx / 2 + nx * clampedOffset;
                    const cy = s.y + dy / 2 + ny * clampedOffset;

                    const angleSource = Math.atan2(cy - s.y, cx - s.x);
                    const angleTarget = Math.atan2(t.y - cy, t.x - cx);

                    const rSource = 20; 
                    const rTarget = 26; 

                    const startX = s.x + Math.cos(angleSource) * rSource;
                    const startY = s.y + Math.sin(angleSource) * rSource;

                    const endX = t.x - Math.cos(angleTarget) * rTarget;
                    const endY = t.y - Math.sin(angleTarget) * rTarget;

                    d.curve = { startX, startY, cx, cy, endX, endY };

                    return `M${startX},${startY}Q${cx},${cy} ${endX},${endY}`;
                });
            }

            taskPulseGroup.selectAll(".task-pulse")
                .style("display", state.animationsEnabled && currentLoD !== 'low' ? "block" : "none")
                .attr("cx", d => {
                    if (!d.curve) return -9999;
                    let progress = ((orbitalTime * 2.0) + (d.indexOffset || 0)) % 1;
                    const inv = 1 - progress;
                    return inv*inv * d.curve.startX + 2*inv*progress * d.curve.cx + progress*progress * d.curve.endX;
                })
                .attr("cy", d => {
                    if (!d.curve) return -9999;
                    let progress = ((orbitalTime * 2.0) + (d.indexOffset || 0)) % 1;
                    const inv = 1 - progress;
                    return inv*inv * d.curve.startY + 2*inv*progress * d.curve.cy + progress*progress * d.curve.endY;
                });

            // Update rotating positions of revolving subtask moons around each task (bypassed at LoD <50%)
            if (currentLoD !== 'low') {
                taskGroup.selectAll(".task-node-group").each(function(taskData) {
                    const layer = d3.select(this).select(".task-moons-layer");
                    const totalMoons = taskData.moons ? taskData.moons.length : 0;
                    if (totalMoons === 0) return;

                    const orbitR = 28 + Math.min(totalMoons * 1.5, 7);
                    const moonSpeed = 2.0; 

                    layer.selectAll(".moon-dot").each(function(moonData) {
                        const baseAngle = (moonData.index / totalMoons) * 2 * Math.PI;
                        const curAngle = baseAngle + (orbitalTime * moonSpeed);
                        const mx = Math.cos(curAngle) * orbitR;
                        const my = Math.sin(curAngle) * orbitR;
                        d3.select(this).attr("cx", mx).attr("cy", my);
                    });
                });
            }

            coreGroup.selectAll(".core-node-group").attr("transform", d => `translate(${d.x},${d.y})`);
            orbitGroup.selectAll(".core-orbits").attr("transform", d => `translate(${d.x},${d.y})`);
            taskGroup.selectAll(".task-node-group").attr("transform", d => `translate(${d.x},${d.y})`);
            if (clusterGroup) clusterGroup.selectAll(".cluster-node-group").attr("transform", d => `translate(${d.x},${d.y})`);

            // Adaptive Render Loop Sleep Controller:
            // When animations are disabled and D3 simulation has settled (alpha < 0.005)
            // with no active node dragging, pause the render loop to achieve 0% CPU idle usage.
            const isPhysicsSettled = !simulation || simulation.alpha() < 0.005;
            if (!state.animationsEnabled && isPhysicsSettled && !hasDragged && !dragStartPos) {
                isRenderLoopSleeping = true;
                animationFrameId = null;
                return;
            }

            animationFrameId = requestAnimationFrame(renderLoop);
        }

        let dragStartPos = null;
        let hasDragged = false;
        let dragCandidatePhase = null;
        let dragCandidateCore = null;

        function dragstarted(e, d) { 
            if (state.isCanvasLocked) return;
            wakeRenderLoop();
            if (e.sourceEvent && e.sourceEvent.target && e.sourceEvent.target.closest && e.sourceEvent.target.closest('.moon-dot')) {
                return;
            }
            dragStartPos = { x: e.x, y: e.y };
            hasDragged = false;
            dragCandidatePhase = d.phase || 'middle';
            dragCandidateCore = null;

            draggedTaskStartPositions.clear();
            if (!d.isCore && selectedTaskIds.has(d.id) && selectedTaskIds.size > 1) {
                selectedTaskIds.forEach(id => {
                    const t = state.tasks.find(x => x.id === id);
                    if (t) {
                        draggedTaskStartPositions.set(id, { x: t.x || width / 2, y: t.y || height / 2 });
                    }
                });
            }
        }

        function dragged(e, d) { 
            if (state.isCanvasLocked) return;
            if (e.sourceEvent && e.sourceEvent.target && e.sourceEvent.target.closest && e.sourceEvent.target.closest('.moon-dot')) {
                return;
            }
            if (!hasDragged) {
                const dist = dragStartPos ? Math.hypot(e.x - dragStartPos.x, e.y - dragStartPos.y) : 0;
                if (dist < 6) return;
                hasDragged = true;
                if (!e.active) simulation.alphaTarget(0.3).restart();
                if (!d.isCore) {
                    d3.select(this).classed('is-dragging', true);
                }
            }

            d.fx = e.x; 
            d.fy = e.y; 
            if (d.isCore) {
                d.x = e.x;
                d.y = e.y;
                return;
            }

            if (draggedTaskStartPositions.size > 0 && dragStartPos) {
                const dx = e.x - dragStartPos.x;
                const dy = e.y - dragStartPos.y;
                draggedTaskStartPositions.forEach((pos, id) => {
                    const t = state.tasks.find(x => x.id === id);
                    if (t) {
                        t.fx = pos.x + dx;
                        t.fy = pos.y + dy;
                    }
                });
            }

            if (!d.isCore && hasDragged) {
                // Find closest active core to cursor
                let closestCore = null;
                let minDist = Infinity;
                activeCores.forEach(c => {
                    const cx = c.fx !== undefined && c.fx !== null ? c.fx : (c.x || width/2);
                    const cy = c.fy !== undefined && c.fy !== null ? c.fy : (c.y || height/2);
                    const dist = Math.hypot(e.x - cx, e.y - cy);
                    if (dist < minDist) {
                        minDist = dist;
                        closestCore = c;
                    }
                });

                if (closestCore) {
                    dragCandidateCore = closestCore;
                    let targetPhase = 'outer';
                    if (minDist < 240) {
                        targetPhase = 'inner';
                    } else if (minDist < 400) {
                        targetPhase = 'middle';
                    } else {
                        targetPhase = 'outer';
                    }
                    dragCandidatePhase = targetPhase;

                    // Highlight the target orbit ring
                    d3.selectAll('.orbit-ring').classed('drag-target-inner drag-target-middle drag-target-outer', false);
                    const coreOrbits = d3.selectAll('.core-orbits').filter(c => c.id === closestCore.id);
                    coreOrbits.select(`.orbit-ring-${targetPhase}`).classed(`drag-target-${targetPhase}`, true);
                }
            }
        }

        function dragended(e, d) { 
            if (state.isCanvasLocked) {
                dragStartPos = null;
                hasDragged = false;
                dragCandidatePhase = null;
                dragCandidateCore = null;
                d3.selectAll('.orbit-ring').classed('drag-target-inner drag-target-middle drag-target-outer', false);
                d3.select(this).classed('is-dragging', false);
                return;
            }
            if (e.sourceEvent && e.sourceEvent.target && e.sourceEvent.target.closest && e.sourceEvent.target.closest('.moon-dot')) {
                dragStartPos = null;
                hasDragged = false;
                return;
            }
            d3.selectAll('.orbit-ring').classed('drag-target-inner drag-target-middle drag-target-outer', false);
            d3.select(this).classed('is-dragging', false);

            if (!hasDragged) {
                if (!d.isCore) {
                    d.fx = null;
                    d.fy = null;
                }
                dragStartPos = null;
                hasDragged = false;
                dragCandidatePhase = null;
                dragCandidateCore = null;
                const srcEvt = e.sourceEvent;
                if (!srcEvt || srcEvt.button === 0 || srcEvt.button === undefined) {
                    if (d.isCore) {
                        handleCoreNodeClick(srcEvt || e, d);
                    } else {
                        handleTaskNodeClick(srcEvt || e, d);
                    }
                }
                return;
            }

            if (!e.active) simulation.alphaTarget(0); 

            if (d.isCore) {
                d.fx = d.x;
                d.fy = d.y;
                d.anchorAngle = Math.atan2(d.y - (height / 2), d.x - (width / 2));
            } else { 
                d.fx = null; 
                d.fy = null; 

                if (draggedTaskStartPositions.size > 0) {
                    draggedTaskStartPositions.forEach((pos, id) => {
                        const t = state.tasks.find(x => x.id === id);
                        if (t) { t.fx = null; t.fy = null; }
                    });
                }
                
                if (dragCandidateCore && dragCandidatePhase) {
                    const phaseNames = { inner: 'Inner (Active)', middle: 'Middle (Up Next)', outer: 'Outer (Backlog)' };
                    const tasksToUpdate = draggedTaskStartPositions.size > 0 
                        ? Array.from(draggedTaskStartPositions.keys()).map(id => state.tasks.find(x => x.id === id)).filter(Boolean)
                        : [d];

                    tasksToUpdate.forEach(taskItem => {
                        const oldPhase = taskItem.phase;
                        const oldCoreId = taskItem.coreIds && taskItem.coreIds[0];
                        taskItem.phase = dragCandidatePhase;
                        if (oldCoreId !== dragCandidateCore.id) {
                            taskItem.coreIds = [dragCandidateCore.id];
                        }
                        taskItem.updates = taskItem.updates || [];
                        taskItem.updates.push({
                            date: new Date().toISOString(),
                            text: `Shifted to "${dragCandidateCore.title}" in ${phaseNames[dragCandidatePhase]}.`
                        });

                        const speed = taskItem.phase === 'inner' ? 1.5 : (taskItem.phase === 'middle' ? 1 : 0.5);
                        const dropAngle = Math.atan2(e.y - (dragCandidateCore.y || height/2), e.x - (dragCandidateCore.x || width/2));
                        taskItem.idealAngleOffset = dropAngle - orbitalTime * speed;
                    });

                    if (tasksToUpdate.length > 1) {
                        showToast(`Shifted ${tasksToUpdate.length} tasks to ${phaseNames[dragCandidatePhase]}!`, "fa-rocket", "text-sky-400");
                    } else {
                        showToast(`Shifted to ${phaseNames[dragCandidatePhase]}!`, "fa-rocket", "text-sky-400");
                    }
                }
                draggedTaskStartPositions.clear();
            } 

            saveWorkspace(); 
            restartSimulation();
            if (isListView) renderListView();

            dragStartPos = null;
            hasDragged = false;
            dragCandidatePhase = null;
            dragCandidateCore = null;
        }

        function setupEventListeners() {
            document.getElementById('view-mode-toggle').addEventListener('change', (e) => toggleListView(e.target.checked));
            document.getElementById('theme-select').addEventListener('change', (e) => { applyTheme(e.target.value); });
            document.getElementById('animation-toggle').addEventListener('change', (e) => {
                state.animationsEnabled = e.target.checked;
                if (typeof document !== 'undefined' && document.body) {
                    document.body.classList.toggle('animations-disabled', !state.animationsEnabled);
                }
                saveWorkspace();
                wakeRenderLoop();
            });

            if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
                const modalObserver = new MutationObserver(() => {
                    if (!isAnyModalOpen()) wakeRenderLoop();
                });
                OBSERVED_MODAL_IDS.forEach(id => {
                    const el = document.getElementById(id);
                    if (el) modalObserver.observe(el, { attributes: true, attributeFilter: ['class'] });
                });
            }
            document.getElementById('animation-speed').addEventListener('input', (e) => { 
                state.animationSpeed = Math.min(1, Math.max(0.1, parseFloat(e.target.value) || 0.1)); 
                document.getElementById('speed-readout').innerText = state.animationSpeed.toFixed(1) + 'x';
                saveWorkspace(); 
                wakeRenderLoop();
            });

            const bwToggle = document.getElementById('blocker-wells-toggle');
            if (bwToggle) {
                bwToggle.addEventListener('change', (e) => {
                    state.blockerWellsEnabled = e.target.checked;
                    saveWorkspace();
                    if (!isListView) {
                        restartSimulation(0.1);
                        wakeRenderLoop();
                    }
                });
            }

            const ehToggle = document.getElementById('event-horizon-toggle');
            if (ehToggle) {
                ehToggle.addEventListener('change', (e) => {
                    toggleEventHorizon(e.target.checked);
                });
            }
            
            const wsSearchInput = document.getElementById('workspace-search');
            if (wsSearchInput) {
                wsSearchInput.addEventListener('input', (e) => {
                    currentSearchQuery = e.target.value;
                    applySearchFilter();
                });
                wsSearchInput.addEventListener('keydown', (e) => {
                    if (e.key === 'Escape') {
                        e.preventDefault();
                        e.stopPropagation();
                        wsSearchInput.blur();
                    }
                });
            }
            
            document.getElementById('clear-search-btn').addEventListener('click', () => {
                document.getElementById('workspace-search').value = '';
                currentSearchQuery = '';
                applySearchFilter();
            });
            
            document.getElementById('task-template-select').addEventListener('change', (e) => {
                const templateId = e.target.value;
                const titleInput = document.getElementById('task-title');
                const typeSelect = document.getElementById('task-create-type');
                const catSelect = document.getElementById('task-category');
                const phaseSelect = document.getElementById('task-phase');

                if (!templateId) {
                    titleInput.placeholder = "E.g., Design API Schema";
                    return;
                }

                const tmpl = (state.taskTemplates || []).find(t => t.id === templateId);
                if (tmpl) {
                    titleInput.placeholder = tmpl.placeholder || "E.g., Design API Schema";
                    if (tmpl.type && Array.from(typeSelect.options).some(opt => opt.value === tmpl.type)) {
                        typeSelect.value = tmpl.type;
                    }
                    if (tmpl.category && Array.from(catSelect.options).some(opt => opt.value === tmpl.category)) {
                        catSelect.value = tmpl.category;
                    }
                    if (tmpl.phase && phaseSelect) {
                        phaseSelect.value = tmpl.phase;
                    }
                    let toastDetails = [];
                    if (tmpl.oeiFib) toastDetails.push(`${tmpl.oeiFib} pts`);
                    if (tmpl.defaultMoons && tmpl.defaultMoons.length > 0) toastDetails.push(`${tmpl.defaultMoons.length} moons`);
                    showToast(`Applied blueprint: "${tmpl.name}"${toastDetails.length ? ' (' + toastDetails.join(', ') + ')' : ''}`, "fa-clipboard-list", "text-sky-400");
                }
            });

            document.querySelectorAll('.oei-calc').forEach(el => el.addEventListener('change', calculateOEI));

            document.getElementById('add-core-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const title = document.getElementById('core-title').value.trim();
                const descEl = document.getElementById('core-desc');
                const desc = (descEl?.value || '').trim();
                const category = document.getElementById('core-category').value;
                if (!title) return;
                
                const newCoreId = 'core-' + Date.now();
                
                let newAngle = 0;
                const activeCoresList = state.cores.filter(c => c.status !== 'Archived');
                if (activeCoresList.length === 1) {
                    newAngle = activeCoresList[0].anchorAngle + Math.PI;
                } else if (activeCoresList.length > 1) {
                    let angles = activeCoresList.map(c => c.anchorAngle).sort((a, b) => a - b);
                    let maxGap = 0;
                    let bestAngle = 0;
                    for (let i = 0; i < angles.length; i++) {
                        let a1 = angles[i];
                        let a2 = angles[(i + 1) % angles.length];
                        let gap = a2 - a1;
                        if (gap <= 0) gap += 2 * Math.PI;
                        if (gap > maxGap) {
                            maxGap = gap;
                            bestAngle = a1 + gap / 2;
                        }
                    }
                    newAngle = bestAngle % (2 * Math.PI);
                }

                state.cores.push({ id: newCoreId, title, category, desc, status: 'Not Started', createdAt: new Date().toISOString(), updates: [], linkedCores: [], anchorAngle: newAngle });
                document.getElementById('core-title').value = '';
                if (descEl) descEl.value = '';
                
                const useAI = document.getElementById('core-ai-gen').checked;
                
                if (useAI) {
                    document.getElementById('core-ai-gen').checked = false; 
                    const apiKey = getGeminiApiKey();
                    if (isAppOffline() || !apiKey) {
                        const localTasks = generateKickoffTasksLocally(title, category, desc);
                        localTasks.forEach((t, i) => {
                            state.tasks.push({
                                id: 'task-' + Date.now() + '-' + i,
                                title: t.title,
                                category: category,
                                desc: t.desc || '',
                                phase: t.phase,
                                type: t.type,
                                coreIds: [newCoreId],
                                dependsOn: [],
                                tags: [],
                                status: 'Not Started',
                                owner: '',
                                stakeholder: '',
                                createdAt: new Date().toISOString(),
                                updates: [{ date: new Date().toISOString(), text: 'Satellite spawned via Local Celestial Heuristics.' }],
                                moons: [],
                                oeiTime: t.oeiFib || 2,
                                oeiComp: t.oeiFib || 2,
                                oeiCoord: 1,
                                oeiFib: t.oeiFib || 2
                            });
                        });
                        if (typeof saveWorkspace === 'function') saveWorkspace();
                        else if (typeof window.saveWorkspace === 'function') window.saveWorkspace();

                        if (typeof window.updateCoreUILists === 'function') window.updateCoreUILists();
                        else if (typeof updateCoreUILists === 'function') updateCoreUILists();

                        if (typeof restartSimulation === 'function') restartSimulation();
                        else if (typeof window.restartSimulation === 'function') window.restartSimulation();

                        if (window.isListView && typeof window.renderListView === 'function') window.renderListView();
                        else if (typeof isListView !== 'undefined' && isListView && typeof renderListView === 'function') renderListView();

                        const doZoom = typeof zoomToFit === 'function' ? zoomToFit : (typeof window !== 'undefined' ? window.zoomToFit : null);
                        if (typeof doZoom === 'function') setTimeout(doZoom, 100);
                        if (typeof window.closeTopbarPopover === 'function') window.closeTopbarPopover();
                        showToast(isAppOffline() ? "✨ Satellites created via Local Heuristics (Offline Mode)" : "✨ Satellites created via Local Heuristics", "fa-satellite-dish", "text-amber-300");
                        return;
                    }

                    const btn = document.getElementById('btn-submit-core');
                    const originalBtnHtml = btn.innerHTML;
                    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Generating Tasks...';
                    btn.disabled = true;
                    btn.classList.add('opacity-70');
                    showToast("✨ AI is generating starting tasks...", "fa-wand-magic-sparkles", "text-sky-400");
                    
                    try {
                        const descSection = desc ? ` Description / Brief: "${desc}".` : '';
                        const prompt = `Create a new epic core/project. Title: "${title}". Category: "${category}".${descSection} Generate 3 to 7 realistic, specific starting tasks to kick off this project based on the title and description. Return ONLY a valid JSON array of objects matching this exact schema: [ { "title": "string", "desc": "string (concise 1-sentence actionable detail)", "type": "string (Must be Task, Bug, Feature, or Story)", "phase": "string (Must be inner, middle, or outer)" } ]. Do not include markdown formatting.`;
                        
                        const schema = {
                            type: "ARRAY",
                            items: {
                                type: "OBJECT",
                                properties: {
                                    "title": { "type": "STRING" },
                                    "desc": { "type": "STRING", "description": "Concise actionable detail for this task" },
                                    "type": { "type": "STRING", "description": "Must be 'Task', 'Bug', 'Feature', or 'Story'" },
                                    "phase": { "type": "STRING", "description": "Must be 'inner', 'middle', or 'outer'" }
                                }
                            }
                        };
                        
                        const model = getGeminiModel();
                        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
                        const payload = {
                            contents: [{ parts: [{ text: prompt }] }],
                            generationConfig: {
                                responseMimeType: "application/json",
                                responseSchema: schema
                            }
                        };

                        const fetchFn = (typeof window !== 'undefined' && window.fetchWithTimeout) ? window.fetchWithTimeout : fetch;
                        const response = await fetchFn(apiUrl, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'x-goog-api-key': apiKey
                            },
                            body: JSON.stringify(payload)
                        });

                        if (!response.ok) {
                            const errData = await response.json().catch(() => ({}));
                            throw new Error(errData?.error?.message || `HTTP ${response.status}`);
                        }

                        const result = await response.json();
                        const rawPart = result?.candidates?.[0]?.content?.parts?.[0]?.text;
                        if (typeof rawPart === 'string' && rawPart.trim()) {
                            let jsonText = rawPart.trim();
                            if (jsonText.startsWith("```")) {
                                jsonText = jsonText.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim();
                            }
                            const generatedTasks = JSON.parse(jsonText);
                            
                            generatedTasks.forEach((t, i) => {
                                const safePhase = ['inner', 'middle', 'outer'].includes(t.phase) ? t.phase : 'middle';
                                const safeType = state.workflow.types.some(wt => wt.name === t.type) ? t.type : (state.workflow.types[0]?.name || 'Task');
                                
                                state.tasks.push({ 
                                    id: 'task-' + Date.now() + i, 
                                    title: t.title || 'Auto-generated Task', 
                                    category: category, 
                                    desc: (t.desc && t.desc.trim()) ? t.desc.trim() : 'Task auto-generated by Apogee AI.', 
                                    phase: safePhase, 
                                    type: safeType, 
                                    coreIds: [newCoreId],
                                    dependsOn: [], 
                                    status: 'Not Started', 
                                    createdAt: new Date().toISOString(), 
                                    updates: [],
                                    moons: []
                                });
                            });
                            showToast(`AI successfully mapped ${generatedTasks.length} tasks!`, "fa-check", "text-green-400");
                        } else {
                            throw new Error("Invalid API response");
                        }
                    } catch (err) {
                        console.error("AI Generation Error, falling back to local kickoff tasks:", err);
                        const fallbackTasks = (typeof window.generateKickoffTasksLocally === 'function') ? window.generateKickoffTasksLocally(title, category, desc) : [];
                        if (fallbackTasks.length > 0) {
                            fallbackTasks.forEach((t, idx) => {
                                state.tasks.push({
                                    id: 'task-' + Date.now() + '-' + idx + '-' + Math.random().toString(36).substr(2, 4),
                                    title: t.title || 'Kickoff Task',
                                    category,
                                    desc: t.desc || 'Auto-generated kickoff task.',
                                    phase: t.phase || 'outer',
                                    type: t.type || 'Task',
                                    coreIds: [newCoreId],
                                    dependsOn: [],
                                    status: 'Not Started',
                                    createdAt: new Date().toISOString(),
                                    updates: [],
                                    moons: []
                                });
                            });
                            showToast(`AI offline fallback added ${fallbackTasks.length} kickoff tasks!`, "fa-wand-magic-sparkles", "text-amber-400");
                        } else {
                            showToast(`AI task generation failed: ${err.message}`, "fa-triangle-exclamation", "text-red-400");
                        }
                    } finally {
                        btn.innerHTML = originalBtnHtml;
                        btn.disabled = false;
                        btn.classList.remove('opacity-70');
                    }
                } else {
                    showToast("Core created.", "fa-bullseye", "text-sky-400");
                }
                
                if (typeof saveWorkspace === 'function') saveWorkspace(); 
                else if (typeof window.saveWorkspace === 'function') window.saveWorkspace();

                if (typeof window.updateCoreUILists === 'function') window.updateCoreUILists(); 
                else if (typeof updateCoreUILists === 'function') updateCoreUILists();

                if (typeof restartSimulation === 'function') restartSimulation(); 
                else if (typeof window.restartSimulation === 'function') window.restartSimulation();

                if (window.isListView && typeof window.renderListView === 'function') window.renderListView(); 
                else if (typeof isListView !== 'undefined' && isListView && typeof renderListView === 'function') renderListView();

                const doZoom = typeof zoomToFit === 'function' ? zoomToFit : (typeof window !== 'undefined' ? window.zoomToFit : null);
                if (typeof doZoom === 'function') setTimeout(doZoom, 100);
                if (typeof window.closeTopbarPopover === 'function') window.closeTopbarPopover();
            });

            document.getElementById('add-task-form').addEventListener('submit', (e) => {
                e.preventDefault();
                const title = document.getElementById('task-title').value.trim();
                const category = document.getElementById('task-category').value;
                const phase = document.getElementById('task-phase').value;
                const type = document.getElementById('task-create-type').value;
                let coreIds = Array.from(document.querySelectorAll('.form-core-check:checked')).map(cb => cb.value);
                if (coreIds.length === 0) {
                    const active = (state.cores || []).filter(c => c.status !== 'Archived');
                    if (active.length > 0) {
                        coreIds = [active[0].id];
                        if (typeof window.updateCoreUILists === 'function') window.updateCoreUILists();
                    }
                }
                if (!title || coreIds.length === 0) { showToast("Requires title and at least 1 core.", "fa-warning", "text-red-400"); return; }
                
                const templateId = document.getElementById('task-template-select').value;
                const tmpl = templateId ? (state.taskTemplates || []).find(t => t.id === templateId) : null;
                const now = new Date().toISOString();

                const newTask = { 
                    id: 'task-' + Date.now(), 
                    title, 
                    category, 
                    desc: tmpl && tmpl.descriptionTemplate ? tmpl.descriptionTemplate : '', 
                    phase, 
                    type, 
                    coreIds, 
                    dependsOn: [], 
                    status: 'Not Started', 
                    createdAt: now, 
                    lastTouchedAt: now,
                    iteration: 1,
                    updates: [{ date: now, text: `Launched into ${phase} orbit.` }], 
                    moons: [] 
                };

                const parentCore = (coreIds && coreIds.length > 0) ? state.cores.find(c => c.id === coreIds[0]) : null;
                if (parentCore) {
                    const iterInfo = typeof getCoreIterations === 'function' ? getCoreIterations(parentCore, state.tasks) : null;
                    if (iterInfo && iterInfo.isCoreCompleted && iterInfo.totalTasks > 0) {
                        parentCore.currentIteration = (parentCore.currentIteration || 1) + 1;
                        parentCore.status = 'In Progress';
                        newTask.iteration = parentCore.currentIteration;
                        showToast(`🌟 Core "${parentCore.title}" reopened for Iteration ${parentCore.currentIteration}!`, "fa-arrows-rotate", "text-sky-400");
                    } else {
                        newTask.iteration = parentCore.currentIteration || 1;
                    }
                }

                if (tmpl && tmpl.oei) {
                    newTask.oei = { ...tmpl.oei };
                    newTask.oeiFib = tmpl.oeiFib || getFibonacciFromOEI(tmpl.oei.time, tmpl.oei.comp, tmpl.oei.coord);
                    newTask.oeiTime = tmpl.oei.time;
                    newTask.oeiComp = tmpl.oei.comp;
                    newTask.oeiCoord = tmpl.oei.coord;
                } else {
                    newTask.oeiTime = 1;
                    newTask.oeiComp = 1;
                    newTask.oeiCoord = 1;
                    newTask.oeiFib = 1;
                }

                if (tmpl && Array.isArray(tmpl.defaultMoons) && tmpl.defaultMoons.length > 0) {
                    newTask.moons = tmpl.defaultMoons.map((m, idx) => ({
                        id: 'moon-' + Date.now() + '-' + idx,
                        title: typeof m === 'string' ? m : (m.title || 'Subtask'),
                        completed: false
                    }));
                }

                state.tasks.push(newTask);
                document.getElementById('task-title').value = '';
                document.getElementById('task-template-select').value = '';
                document.getElementById('task-title').placeholder = 'E.g., Design API Schema';
                if (typeof saveWorkspace === 'function') saveWorkspace(); 
                else if (typeof window.saveWorkspace === 'function') window.saveWorkspace();

                if (typeof restartSimulation === 'function') restartSimulation(); 
                else if (typeof window.restartSimulation === 'function') window.restartSimulation();

                if (typeof window.updateCoreUILists === 'function') window.updateCoreUILists();
                else if (typeof updateCoreUILists === 'function') updateCoreUILists();

                if (window.isListView && typeof window.renderListView === 'function') window.renderListView(); 
                else if (typeof isListView !== 'undefined' && isListView && typeof renderListView === 'function') renderListView();
                if (typeof window.closeTopbarPopover === 'function') window.closeTopbarPopover();
                showToast(`Task launched into ${phase} orbit.`, "fa-rocket", "text-sky-400");
            });

            let windowResizeTimeout = null;
            window.addEventListener('resize', () => {
                width = window.innerWidth;
                height = window.innerHeight;
                if (svg) {
                    svg.attr("width", width).attr("height", height);
                }
                clearTimeout(windowResizeTimeout);
                windowResizeTimeout = setTimeout(() => {
                    if (!isListView && typeof zoomToFit === 'function') {
                        zoomToFit(200);
                    }
                }, 100);
            });

            window.addEventListener('mousemove', (e) => {
                if (isMarqueeSelecting && marqueeStart && svg) {
                    const x = Math.min(e.clientX, marqueeStart.x);
                    const y = Math.min(e.clientY, marqueeStart.y);
                    const w = Math.abs(e.clientX - marqueeStart.x);
                    const h = Math.abs(e.clientY - marqueeStart.y);
                    svg.select(".selection-marquee")
                        .attr("x", x).attr("y", y).attr("width", w).attr("height", h).style("display", "block");
                }
            });

            window.addEventListener('mouseup', (e) => {
                if (isMarqueeSelecting && marqueeStart && svg) {
                    isMarqueeSelecting = false;
                    svg.select(".selection-marquee").style("display", "none");
                    const minX = Math.min(e.clientX, marqueeStart.x);
                    const maxX = Math.max(e.clientX, marqueeStart.x);
                    const minY = Math.min(e.clientY, marqueeStart.y);
                    const maxY = Math.max(e.clientY, marqueeStart.y);
                    if (maxX - minX > 6 || maxY - minY > 6) {
                        activeTasks.forEach(task => {
                            if (task._isClustered) return;
                            const el = document.getElementById(`g-${task.id}`);
                            if (!el || el.classList.contains('clustered-satellite-hidden')) return;
                            const rect = el.getBoundingClientRect();
                            if (rect.width === 0 && rect.height === 0) return;
                            const cx = rect.left + rect.width / 2;
                            const cy = rect.top + rect.height / 2;
                            if (cx >= minX && cx <= maxX && cy >= minY && cy <= maxY) {
                                selectedTaskIds.add(task.id);
                            }
                        });
                        updateSelectionUI();
                    }
                    marqueeStart = null;
                }
            });

            window.addEventListener('click', (e) => {
                const radialMenu = document.getElementById('radial-context-menu');
                if (radialMenu && !radialMenu.classList.contains('hidden') && !e.target.closest('#radial-context-menu')) {
                    closeRadialMenu();
                }
                const quickAdd = document.getElementById('canvas-quick-add');
                if (quickAdd && !quickAdd.classList.contains('hidden') && !e.target.closest('#canvas-quick-add')) {
                    closeQuickAdd();
                }
            });

            const cmdInput = document.getElementById('command-palette-input');
            if (cmdInput) {
                cmdInput.addEventListener('input', (e) => updateCommandPaletteResults(e.target.value));
                cmdInput.addEventListener('keydown', (e) => {
                    if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        navigatePalette(1);
                    } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        navigatePalette(-1);
                    } else if (e.key === 'Enter') {
                        e.preventDefault();
                        executePaletteSelected();
                    } else if (e.key === 'Escape') {
                        e.preventDefault();
                        closeCommandPalette();
                    }
                });
            }

            // Universal Keyboard Event Router with Strict Input Isolation
            window.addEventListener('keydown', (e) => {
                // Keep Tab focus trapped inside the topmost visible modal dialog
                if (trapFocusInActiveDialog(e)) return;

                // Tier 1: Universal Shortcuts
                if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
                    e.preventDefault();
                    if (typeof toggleCommandPalette === 'function') {
                        toggleCommandPalette();
                    }
                    return;
                }

                // Alt+L: Toggle Canvas Lock (Presentation & Review Mode)
                if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'l' || e.key === 'L')) {
                    e.preventDefault();
                    toggleCanvasLock();
                    return;
                }

                // Tier 1 Spec Canvas Shortcuts: Ctrl+E (Toggle Edit/Preview), Alt+Enter (Toggle Wide Mode)
                const inspectPanel = document.getElementById('inspector-panel');
                const isInspectorOpen = inspectPanel && !inspectPanel.classList.contains('hidden');
                if (isInspectorOpen) {
                    if ((e.ctrlKey || e.metaKey) && (e.key === 'e' || e.key === 'E')) {
                        e.preventDefault();
                        const editBtn = document.getElementById('spec-tab-edit');
                        const isEditActive = editBtn && editBtn.classList.contains('bg-slate-800');
                        if (typeof switchSpecTab === 'function') {
                            switchSpecTab(isEditActive ? 'preview' : 'edit');
                        }
                        return;
                    }
                    if (e.altKey && e.key === 'Enter') {
                        e.preventDefault();
                        if (typeof toggleSpecWideMode === 'function') {
                            toggleSpecWideMode();
                        }
                        return;
                    }
                }

                // File Shortcuts: Ctrl+S (Save), Ctrl+Shift+S (Save As), Ctrl+O (Open)
                if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 's' || e.key === 'S')) {
                    e.preventDefault();
                    if (typeof quickSaveApogee === 'function') quickSaveApogee();
                    return;
                }
                if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 's' || e.key === 'S')) {
                    e.preventDefault();
                    if (typeof saveApogeeFileAsAction === 'function') saveApogeeFileAsAction();
                    return;
                }
                if ((e.ctrlKey || e.metaKey) && (e.key === 'o' || e.key === 'O')) {
                    e.preventDefault();
                    if (typeof openApogeeFileAction === 'function') openApogeeFileAction();
                    return;
                }

                // Desktop Window Shortcuts (Tauri Mode)
                if (typeof isDesktopApp === 'function' && isDesktopApp()) {
                    if ((e.ctrlKey || e.metaKey) && (e.key === 'q' || e.key === 'Q')) {
                        e.preventDefault();
                        if (typeof desktopCloseWindow === 'function') desktopCloseWindow();
                        return;
                    }
                }

                // Tier 2: Universal Escape key listener
                if (e.key === 'Escape') {
                    if (typeof isCelestialDatePickerOpen === 'function' && isCelestialDatePickerOpen()) {
                        closeCelestialDatePicker();
                        e.stopPropagation();
                        e.preventDefault();
                        return;
                    }
                    if (typeof isPaletteOpen === 'function' && isPaletteOpen()) {
                        closeCommandPalette();
                        return;
                    }
                    if (typeof isShortcutsOpen === 'function' && isShortcutsOpen()) {
                        closeShortcutsModal();
                        return;
                    }

                    const closeById = (id, fn) => {
                        const el = document.getElementById(id);
                        if (el && !el.classList.contains('hidden')) {
                            if (typeof fn === 'function') fn();
                            else el.classList.add('hidden');
                            return true;
                        }
                        return false;
                    };

                    const modalList = [
                        { id: 'git-conflict-modal', close: () => { if (typeof window.closeGitConflictModal === 'function') window.closeGitConflictModal(); else document.getElementById('git-conflict-modal')?.classList.add('hidden'); } },
                        { id: 'delete-confirm-modal', close: () => { if (typeof window.cancelDelete === 'function') window.cancelDelete(); else document.getElementById('delete-confirm-modal')?.classList.add('hidden'); } },
                        { id: 'celestial-prompt-modal', close: () => { if (typeof closeCelestialPrompt === 'function') closeCelestialPrompt(false); } },
                        { id: 'oei-help-modal', close: () => { if (typeof window.closeOeiHelp === 'function') window.closeOeiHelp(); else document.getElementById('oei-help-modal')?.classList.add('hidden'); } },
                        { id: 'value-help-modal', close: () => { if (typeof window.closeValueHelp === 'function') window.closeValueHelp(); else document.getElementById('value-help-modal')?.classList.add('hidden'); } },
                        { id: 'github-settings-modal', close: () => { if (typeof window.closeGitHubSettingsModal === 'function') window.closeGitHubSettingsModal(); else document.getElementById('github-settings-modal')?.classList.add('hidden'); } },
                        { id: 'workflow-settings-modal', close: closeWorkflowSettings },
                        { id: 'sprint-modal', close: closeSprintModal },
                        { id: 'dashboard-modal', close: closeDashboard },
                        { id: 'briefing-modal', close: closeBriefingModal },
                        { id: 'ai-settings-modal', close: closeAiSettings },
                        { id: 'backup-modal', close: closeBackup },
                        { id: 'vault-modal', close: closeVault },
                        { id: 'workspace-manager-modal', close: closeWorkspaceModal },
                        { id: 'theme-studio-modal', close: closeThemeStudioModal }
                    ];
                    for (const m of modalList) {
                        if (closeById(m.id, m.close)) {
                            wakeRenderLoop();
                            return;
                        }
                    }

                    const drawerEl = document.getElementById('team-activity-drawer');
                    if (drawerEl && !drawerEl.classList.contains('hidden')) {
                        if (typeof window.toggleTeamActivityDrawer === 'function') window.toggleTeamActivityDrawer(false);
                        else drawerEl.classList.add('hidden');
                        return;
                    }

                    const radialEl = document.getElementById('radial-context-menu');
                    if (radialEl && !radialEl.classList.contains('hidden')) { closeRadialMenu(); return; }

                    const quickAddEl = document.getElementById('canvas-quick-add');
                    if (quickAddEl && !quickAddEl.classList.contains('hidden')) { closeQuickAdd(); return; }

                    const inspectorEl = document.getElementById('inspector-panel');
                    if (inspectorEl && !inspectorEl.classList.contains('hidden')) { closeInspector(); return; }

                    if (typeof window.isTopbarPopoverOpen === 'function' && window.isTopbarPopoverOpen() && typeof window.closeTopbarPopover === 'function') {
                        window.closeTopbarPopover();
                        if (document.activeElement && document.activeElement !== document.body && typeof document.activeElement.blur === 'function') {
                            document.activeElement.blur();
                        }
                        return;
                    }

                    const clusterEl = document.getElementById('orbital-cluster-popover');
                    if (clusterEl && !clusterEl.classList.contains('hidden') && typeof closeClusterPopover === 'function') {
                        closeClusterPopover();
                        return;
                    }

                    if (state.focusFilter) {
                        clearFocusFilter();
                        return;
                    }

                    if (selectedTaskIds && selectedTaskIds.size > 0) {
                        clearSelection();
                        return;
                    }

                    if (document.activeElement && document.activeElement !== document.body && typeof document.activeElement.blur === 'function') {
                        document.activeElement.blur();
                    }

                    if (typeof soloCoreId !== 'undefined' && soloCoreId) {
                        exitSoloCore();
                        return;
                    }
                    return;
                }

                // Tier 3: Guarded Canvas Shortcuts
                // If keyboard shortcuts are toggled off in Workspace Settings, do nothing
                if (state.keyboardShortcutsEnabled === false) return;

                // STRICT INPUT GUARD: If user is typing in ANY input, textarea, select, or contenteditable, STOP!
                if (isTypingContext(e.target) || isTypingContext(document.activeElement)) {
                    return;
                }

                // If any modal, palette, or floating popover overlay is open, do not trigger canvas shortcuts
                if (isAnyModalOpen() || isFloatingOverlayOpen()) {
                    return;
                }

                // Alt+[ / Alt+]: Cycle through open workspaces cleanly without hijacking native Tab navigation
                if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === '[' || e.key === ']' || e.code === 'BracketLeft' || e.code === 'BracketRight')) {
                    e.preventDefault();
                    if (typeof cycleWorkspace === 'function') {
                        const dir = (e.key === '[' || e.code === 'BracketLeft') ? -1 : 1;
                        cycleWorkspace(dir);
                    }
                    return;
                }

                // Shift+1, Shift+2, Shift+3: Focus Isolation Filters
                // 1, 2, 3: Snap selected satellite to orbit (1: Inner/Focus, 2: Middle/Up-Next, 3: Outer/Backlog)
                if (e.key === '1' || e.code === 'Digit1' || e.code === 'Numpad1') {
                    e.preventDefault();
                    if (e.shiftKey) {
                        toggleFocusFilter('inner');
                        return;
                    }
                    if (state.isCanvasLocked) {
                        showToast('Canvas is locked (Alt+L to unlock)', 'fa-lock', 'text-amber-400');
                        return;
                    }
                    if (typeof window.snapSelectedTaskOrbit === 'function') window.snapSelectedTaskOrbit('inner');
                    else if (typeof snapSelectedTaskOrbit === 'function') snapSelectedTaskOrbit('inner');
                    return;
                }
                if (e.key === '2' || e.code === 'Digit2' || e.code === 'Numpad2') {
                    e.preventDefault();
                    if (e.shiftKey) {
                        toggleFocusFilter('middle');
                        return;
                    }
                    if (state.isCanvasLocked) {
                        showToast('Canvas is locked (Alt+L to unlock)', 'fa-lock', 'text-amber-400');
                        return;
                    }
                    if (typeof window.snapSelectedTaskOrbit === 'function') window.snapSelectedTaskOrbit('middle');
                    else if (typeof snapSelectedTaskOrbit === 'function') snapSelectedTaskOrbit('middle');
                    return;
                }
                if (e.key === '3' || e.code === 'Digit3' || e.code === 'Numpad3') {
                    e.preventDefault();
                    if (e.shiftKey) {
                        toggleFocusFilter('outer');
                        return;
                    }
                    if (state.isCanvasLocked) {
                        showToast('Canvas is locked (Alt+L to unlock)', 'fa-lock', 'text-amber-400');
                        return;
                    }
                    if (typeof window.snapSelectedTaskOrbit === 'function') window.snapSelectedTaskOrbit('outer');
                    else if (typeof snapSelectedTaskOrbit === 'function') snapSelectedTaskOrbit('outer');
                    return;
                }

                // Space: Open Quick Radial HUD on selected satellite (canvas view only)
                if (e.key === ' ' || e.code === 'Space') {
                    if (!isListView && !e.ctrlKey && !e.metaKey && !e.altKey) {
                        e.preventDefault();
                        if (typeof window.openSelectedTaskQuickHUD === 'function') window.openSelectedTaskQuickHUD();
                        else if (typeof openSelectedTaskQuickHUD === 'function') openSelectedTaskQuickHUD();
                        return;
                    }
                }

                // N: Open Launch popover to Add Orbiter
                if (e.key === 'n' || e.key === 'N') {
                    if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
                        e.preventDefault();
                        if (typeof window.switchLaunchSubtab === 'function') window.switchLaunchSubtab('task');
                        if (typeof window.openTopbarPopover === 'function') window.openTopbarPopover('launch');
                        const titleEl = document.getElementById('task-title');
                        if (titleEl) setTimeout(() => titleEl.focus(), 50);
                        return;
                    }
                }

                // + / = and -: Zoom In / Zoom Out
                if (e.key === '+' || e.key === '=') {
                    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
                        e.preventDefault();
                        canvasZoomIn();
                        return;
                    }
                }
                if (e.key === '-' || e.key === '_') {
                    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
                        e.preventDefault();
                        canvasZoomOut();
                        return;
                    }
                }

                // Alt+C: Toggle Orbital Clustering (Phase 1)
                if (e.altKey && (e.key === 'c' || e.key === 'C')) {
                    e.preventDefault();
                    toggleOrbitalClustering();
                    return;
                }

                // C: Toggle Status (In Progress / Completed)
                if (e.key === 'c' || e.key === 'C') {
                    if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
                        e.preventDefault();
                        if (state.isCanvasLocked) {
                            showToast('Canvas is locked (Alt+L to unlock)', 'fa-lock', 'text-amber-400');
                            return;
                        }
                        if (typeof window.toggleSelectedTaskCompletion === 'function') {
                            window.toggleSelectedTaskCompletion();
                        } else if (typeof toggleSelectedTaskCompletion === 'function') {
                            toggleSelectedTaskCompletion();
                        }
                        return;
                    }
                }

                // Enter: Inspect / Edit Selected Orbiter
                if (e.key === 'Enter') {
                    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
                        const selectedTaskIds = window.selectedTaskIds || new Set();
                        if (selectedTaskIds.size > 0) {
                            e.preventDefault();
                            if (typeof window.openSelectedTaskInspector === 'function') {
                                window.openSelectedTaskInspector();
                            } else if (typeof openSelectedTaskInspector === 'function') {
                                openSelectedTaskInspector();
                            }
                            return;
                        }
                    }
                }

                // Delete / Backspace: Delete Selected Orbiter(s)
                if (e.key === 'Delete' || e.key === 'Backspace') {
                    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
                        const selectedTaskIds = window.selectedTaskIds || new Set();
                        if (selectedTaskIds.size > 0) {
                            e.preventDefault();
                            if (state.isCanvasLocked) {
                                showToast('Canvas is locked (Alt+L to unlock)', 'fa-lock', 'text-amber-400');
                                return;
                            }
                            if (typeof window.batchDeleteSelected === 'function') {
                                window.batchDeleteSelected();
                            } else if (typeof batchDeleteSelected === 'function') {
                                batchDeleteSelected();
                            }
                            return;
                        }
                    }
                }

                // /: Focus Workspace Search
                if (e.key === '/' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
                    e.preventDefault();
                    if (typeof window.focusWorkspaceSearch === 'function') {
                        window.focusWorkspaceSearch();
                    } else if (typeof focusWorkspaceSearch === 'function') {
                        focusWorkspaceSearch();
                    }
                    return;
                }

                // J / K: cycle selected satellite on canvas
                if (e.key === 'j' || e.key === 'J') {
                    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
                        e.preventDefault();
                        if (typeof window.cycleSelectedTask === 'function') window.cycleSelectedTask(1);
                        else if (typeof cycleSelectedTask === 'function') cycleSelectedTask(1);
                        return;
                    }
                }
                if (e.key === 'k' || e.key === 'K') {
                    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
                        e.preventDefault();
                        if (typeof window.cycleSelectedTask === 'function') window.cycleSelectedTask(-1);
                        else if (typeof cycleSelectedTask === 'function') cycleSelectedTask(-1);
                        return;
                    }
                }

                // L: Toggle Canvas / List View
                if (e.key === 'l' || e.key === 'L') {
                    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
                        e.preventDefault();
                        if (typeof window.toggleListView === 'function') window.toggleListView();
                        return;
                    }
                }

                // Ctrl+B: Toggle Sidebar
                if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'B')) {
                    e.preventDefault();
                    if (typeof window.toggleSidebar === 'function') window.toggleSidebar();
                    return;
                }

                // Z: Zoom to fit universe
                if (e.key === 'z' || e.key === 'Z') {
                    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
                        e.preventDefault();
                        if (typeof window.zoomToFit === 'function') window.zoomToFit();
                        return;
                    }
                }

                // S: Sprint Orbit Ceremony
                if (e.key === 's' || e.key === 'S') {
                    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
                        e.preventDefault();
                        if (typeof window.openSprintModal === 'function') window.openSprintModal();
                        return;
                    }
                }

                // M: Mission Analytics Dashboard
                if (e.key === 'm' || e.key === 'M') {
                    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
                        e.preventDefault();
                        if (typeof window.openDashboard === 'function') window.openDashboard();
                        return;
                    }
                }

                // Shift+B: Critical Blocker Path Isolation
                // B: Morning Standup Briefing
                if (e.key === 'b' || e.key === 'B') {
                    if (e.shiftKey) {
                        e.preventDefault();
                        toggleFocusFilter('blockers');
                        return;
                    }
                    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
                        e.preventDefault();
                        if (typeof window.openExecutiveBriefing === 'function') window.openExecutiveBriefing();
                        return;
                    }
                }

                // ?: Show Keyboard Shortcuts Guide
                if (e.key === '?' || (e.shiftKey && e.key === '/')) {
                    e.preventDefault();
                    if (typeof window.openShortcutsModal === 'function') window.openShortcutsModal();
                    return;
                }
            });
        }

if (typeof window !== "undefined") {
    window.initCanvas = initCanvas;
    window.restartSimulation = restartSimulation;
    window.wakeRenderLoop = wakeRenderLoop;
    window.renderLoop = renderLoop;
    window.canvasZoomIn = canvasZoomIn;
    window.canvasZoomOut = canvasZoomOut;
    window.canvasZoomReset = canvasZoomReset;
    window.canvasZoomFit = canvasZoomFit;
    window.canvasRelaxLayout = canvasRelaxLayout;
    window.toggleCanvasLock = toggleCanvasLock;
    window.zoomToFit = zoomToFit;
    window.updateCanvasEmptyState = updateCanvasEmptyState;
    window.focusAddCore = focusAddCore;
    window.renderTaskTelemetryCardHtml = renderTaskTelemetryCardHtml;
    window.setupEventListeners = setupEventListeners;
    window.updateLoD = updateLoD;
    window.toggleFocusFilter = toggleFocusFilter;
    window.setFocusFilter = setFocusFilter;
    window.clearFocusFilter = clearFocusFilter;
    window.applyFocusFilter = applyFocusFilter;
    window.toggleOrbitalClustering = toggleOrbitalClustering;
    window.openClusterPopover = openClusterPopover;
    window.closeClusterPopover = closeClusterPopover;
    window.openInspectorForClusteredTask = openInspectorForClusteredTask;
    window.focusNodeOnCanvas = focusNodeOnCanvas;
    window.absorbTaskIntoCore = absorbTaskIntoCore;
    window.getActiveClusters = () => activeClusters;
    try {
        Object.defineProperty(window, 'activeClusters', {
            get() { return activeClusters; },
            set(v) { activeClusters = v; },
            configurable: true
        });
    } catch(e) {
        window.activeClusters = activeClusters;
    }
}

export {
    initCanvas,
    restartSimulation,
    wakeRenderLoop,
    renderLoop,
    canvasZoomIn,
    canvasZoomOut,
    canvasZoomReset,
    canvasZoomFit,
    canvasRelaxLayout,
    toggleCanvasLock,
    zoomToFit,
    updateCanvasEmptyState,
    focusAddCore,
    renderTaskTelemetryCardHtml,
    setupEventListeners,
    updateLoD,
    toggleFocusFilter,
    setFocusFilter,
    clearFocusFilter,
    applyFocusFilter,
    toggleOrbitalClustering,
    openClusterPopover,
    closeClusterPopover,
    openInspectorForClusteredTask,
    focusNodeOnCanvas,
    getActiveClusters,
    absorbTaskIntoCore
};
