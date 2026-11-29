/**
 * In-Canvas Quick-Add ("Spawn Satellite").
 */
import { state } from "../core/state.js";
import { escapeHtml, showToast, getCoreIterations } from "../core/utils.js";

let currentQuickAddData = null;

        /* ==========================================================================
           APOGEE ADVANCED EXTENSIONS & INTEGRATIONS
           ========================================================================== */

        /* --- 1. IN-CANVAS QUICK-ADD ("SPAWN SATELLITE") --- */
        function handleCanvasDblClick(e) {
            if (state.isCanvasLocked) {
                showToast("Canvas is locked (Alt+L to unlock)", "fa-lock", "text-amber-400");
                return;
            }
            const gNode = (window.g && typeof window.g.node === 'function') ? window.g.node() : document.querySelector('#canvas-container svg g');
            const [canvasX, canvasY] = (typeof d3 !== 'undefined' && gNode) ? d3.pointer(e, gNode) : [e.clientX, e.clientY];
            
            const activeCores = (state.cores || []).filter(c => c.status !== 'Archived');
            if (activeCores.length === 0) {
                showToast("Create a Core first before launching orbiters.", "fa-triangle-exclamation", "text-amber-400");
                return;
            }

            let nearestCore = null;
            let minDist = Infinity;
            const w = window.width || window.innerWidth || 1200;
            const h = window.height || window.innerHeight || 800;
            activeCores.forEach(c => {
                const cx = c.fx !== undefined && c.fx !== null ? c.fx : (c.x || w / 2);
                const cy = c.fy !== undefined && c.fy !== null ? c.fy : (c.y || h / 2);
                const dist = Math.hypot(canvasX - cx, canvasY - cy);
                if (dist < minDist) {
                    minDist = dist;
                    nearestCore = c;
                }
            });

            if (!nearestCore) return;

            let targetPhase = 'outer';
            if (minDist < 240) targetPhase = 'inner';
            else if (minDist < 400) targetPhase = 'middle';
            else targetPhase = 'outer';

            currentQuickAddData = {
                coreId: nearestCore.id,
                coreTitle: nearestCore.title,
                canvasX,
                canvasY,
                phase: targetPhase
            };

            const modal = document.getElementById('canvas-quick-add');
            const targetInfo = document.getElementById('quick-add-target-info');
            const titleInput = document.getElementById('quick-add-title');
            const typeSelect = document.getElementById('quick-add-type');
            const phaseSelect = document.getElementById('quick-add-phase');
            const templateSelect = document.getElementById('quick-add-template');

            typeSelect.innerHTML = state.workflow.types.map(t => `<option value="${escapeHtml(t.name)}">${escapeHtml(t.name)}</option>`).join('');
            phaseSelect.value = targetPhase;

            if (templateSelect) {
                templateSelect.innerHTML = '<option value="">No Blueprint</option>' + (state.taskTemplates || []).map(t => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join('');
                templateSelect.value = '';
                templateSelect.onchange = function() {
                    const tmplId = this.value;
                    const tmpl = (state.taskTemplates || []).find(t => t.id === tmplId);
                    if (tmpl) {
                        if (tmpl.type && typeSelect) typeSelect.value = tmpl.type;
                        if (tmpl.phase && phaseSelect) phaseSelect.value = tmpl.phase;
                        if (tmpl.placeholder && titleInput) titleInput.placeholder = tmpl.placeholder;
                        showToast(`Applied blueprint: ${tmpl.name}`, "fa-layer-group", "text-sky-400");
                    } else {
                        if (titleInput) titleInput.placeholder = "Task satellite title...";
                    }
                };
            }

            targetInfo.innerHTML = `<i class="fa-solid fa-satellite text-sky-400"></i> Spawn in <strong class="text-white">${escapeHtml(nearestCore.title)}</strong>`;
            titleInput.value = '';
            titleInput.placeholder = "Task satellite title...";

            const posX = Math.min(Math.max(e.clientX, 170), window.innerWidth - 170);
            const posY = Math.min(Math.max(e.clientY, 80), window.innerHeight - 100);
            modal.style.left = `${posX}px`;
            modal.style.top = `${posY}px`;
            modal.classList.remove('hidden');

            setTimeout(() => titleInput.focus(), 50);
        }

        function handleQuickAddKeyDown(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                submitQuickAdd();
            } else if (e.key === 'Escape') {
                closeQuickAdd();
            }
        }

        function closeQuickAdd() {
            const modal = document.getElementById('canvas-quick-add');
            if (modal) modal.classList.add('hidden');
            currentQuickAddData = null;
        }

        function submitQuickAdd() {
            if (!currentQuickAddData) return;
            const titleInput = document.getElementById('quick-add-title');
            const title = (titleInput.value || '').trim();
            if (!title) {
                titleInput.focus();
                return;
            }

            const type = document.getElementById('quick-add-type').value;
            const phase = document.getElementById('quick-add-phase').value;
            const templateSelect = document.getElementById('quick-add-template');
            const tmplId = templateSelect ? templateSelect.value : '';
            const tmpl = tmplId ? (state.taskTemplates || []).find(t => t.id === tmplId) : null;
            const now = new Date().toISOString();

            const newTask = {
                id: 'task-' + Date.now(),
                title,
                category: (tmpl && tmpl.category) ? tmpl.category : (state.workflow.categories[0] || 'Engineering'),
                desc: (tmpl && tmpl.descriptionTemplate) ? tmpl.descriptionTemplate : '',
                phase: phase,
                type: type,
                coreIds: [currentQuickAddData.coreId],
                dependsOn: [],
                tags: [],
                status: 'Not Started',
                owner: '',
                stakeholder: '',
                createdAt: now,
                updates: [{ date: now, text: `Spawned via in-canvas Quick-Add into ${phase} orbit.` }],
                moons: []
            };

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

            const activeCores = (state.cores || []).filter(c => c.status !== 'Archived');
            const core = activeCores.find(c => c.id === currentQuickAddData.coreId) || state.cores.find(c => c.id === currentQuickAddData.coreId);
            const w = window.width || window.innerWidth || 1200;
            const h = window.height || window.innerHeight || 800;
            if (core) {
                const iterInfo = typeof getCoreIterations === 'function' ? getCoreIterations(core, state.tasks) : (typeof window.getCoreIterations === 'function' ? window.getCoreIterations(core, state.tasks) : null);
                if (iterInfo && iterInfo.isCoreCompleted && iterInfo.totalTasks > 0) {
                    core.currentIteration = (core.currentIteration || 1) + 1;
                    core.status = 'In Progress';
                    newTask.iteration = core.currentIteration;
                    showToast(`🌟 Core "${escapeHtml(core.title)}" reopened for Iteration ${core.currentIteration}!`, "fa-arrows-rotate", "text-sky-400");
                } else {
                    newTask.iteration = core.currentIteration || 1;
                }
                const cx = core.x || w / 2;
                const cy = core.y || h / 2;
                const angle = Math.atan2(currentQuickAddData.canvasY - cy, currentQuickAddData.canvasX - cx);
                const speed = phase === 'inner' ? 1.5 : (phase === 'middle' ? 1 : 0.5);
                const orbTime = (typeof window !== 'undefined' && window.orbitalTime !== undefined) ? window.orbitalTime : 0;
                newTask.idealAngleOffset = angle - orbTime * speed;
            } else {
                newTask.iteration = 1;
            }

            state.tasks.push(newTask);
            if (typeof window.saveWorkspace === 'function') window.saveWorkspace();
            else if (typeof saveWorkspace === 'function') saveWorkspace();

            if (typeof window.updateCoreUILists === 'function') window.updateCoreUILists();
            else if (typeof updateCoreUILists === 'function') updateCoreUILists();

            if (typeof window.restartSimulation === 'function') window.restartSimulation(0.1);
            else if (typeof restartSimulation === 'function') restartSimulation(0.1);

            if (typeof window.isListView !== 'undefined' && window.isListView && typeof window.renderListView === 'function') {
                window.renderListView();
            }
            closeQuickAdd();
            showToast(`Spawned "${title}" into ${phase} orbit!`, "fa-satellite", "text-sky-400");
        }


if (typeof window !== "undefined") {
    window.handleCanvasDblClick = handleCanvasDblClick;
    window.handleQuickAddKeyDown = handleQuickAddKeyDown;
    window.closeQuickAdd = closeQuickAdd;
    window.closeQuickAddPopup = closeQuickAdd;
    window.submitQuickAdd = submitQuickAdd;
}
export {
    handleCanvasDblClick,
    handleQuickAddKeyDown,
    closeQuickAdd,
    submitQuickAdd
};

