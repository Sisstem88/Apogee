/**
 * Task Blueprint & Template Manager.
 */
import { state } from "../core/state.js";
import { escapeHtml, showToast } from "../core/utils.js";

        /* --- TASK BLUEPRINT & TEMPLATE MANAGER --- */
        let currentWorkflowTab = 'structures';
        let currentEditingBlueprintId = null;
        let currentBlueprintMoons = [];

        function getFibonacciFromOEI(time, comp, coord) {
            const raw = (parseInt(time) || 1) + (parseInt(comp) || 1) + (parseInt(coord) || 1);
            if (raw >= 21) return 13;
            if (raw >= 17) return 8;
            if (raw >= 12) return 5;
            if (raw >= 8) return 3;
            if (raw >= 5) return 2;
            return 1;
        }

        function ensureTaskTemplates() {
            if (!Array.isArray(state.taskTemplates) || state.taskTemplates.length === 0) {
                state.taskTemplates = [
                    { 
                        id: 'tt-1', 
                        name: 'Bug Report', 
                        type: 'Bug', 
                        category: 'Engineering', 
                        phase: 'inner', 
                        placeholder: 'E.g., Fix login crash on reload...', 
                        oei: { time: 2, comp: 3, coord: 1 }, 
                        oeiFib: 3, 
                        descriptionTemplate: "### Reproduction Steps\n1. \n2. \n\n### Expected vs Actual\n* Expected: \n* Actual: \n",
                        defaultMoons: ['Reproduce locally', 'Fix and verify', 'Add regression test']
                    },
                    { 
                        id: 'tt-2', 
                        name: 'Feature Spike', 
                        type: 'Feature', 
                        category: 'Product', 
                        phase: 'middle', 
                        placeholder: 'E.g., User preference telemetry sync...', 
                        oei: { time: 3, comp: 5, coord: 2 }, 
                        oeiFib: 5, 
                        descriptionTemplate: "### User Goal\n\n### Acceptance Criteria\n- [ ] Core UI implemented\n- [ ] State persisted\n- [ ] Edge cases handled\n",
                        defaultMoons: ['Spec alignment', 'Component build', 'QA signoff']
                    },
                    { 
                        id: 'tt-3', 
                        name: 'Research Spike', 
                        type: 'Story', 
                        category: 'Engineering', 
                        phase: 'outer', 
                        placeholder: 'E.g., Evaluate vector search libraries...', 
                        oei: { time: 2, comp: 2, coord: 1 }, 
                        oeiFib: 2, 
                        descriptionTemplate: "### Research Question\n\n### Candidate Solutions\n* \n\n### Recommendation\n",
                        defaultMoons: ['Prototype benchmarking', 'Document findings']
                    },
                    { 
                        id: 'tt-4', 
                        name: 'Operational Task', 
                        type: 'Task', 
                        category: 'Engineering', 
                        phase: 'middle', 
                        placeholder: 'E.g., Bump dependencies, refresh SSL...', 
                        oei: { time: 1, comp: 1, coord: 1 }, 
                        oeiFib: 1, 
                        descriptionTemplate: "### Task Summary\n",
                        defaultMoons: ['Deploy changes']
                    }
                ];
            }
        }

        function switchWorkflowTab(tabName) {
            currentWorkflowTab = tabName;
            if (typeof window !== 'undefined') window.currentWorkflowTab = tabName;
            const structBtn = document.getElementById('wf-tab-structures-btn');
            const bpBtn = document.getElementById('wf-tab-blueprints-btn');
            const ehBtn = document.getElementById('wf-tab-event-horizon-btn');
            const structPanel = document.getElementById('wf-panel-structures');
            const bpPanel = document.getElementById('wf-panel-blueprints');
            const ehPanel = document.getElementById('wf-panel-event-horizon');

            if (structBtn) structBtn.className = "px-3.5 py-1.5 rounded-lg font-semibold flex items-center gap-2 transition-all text-slate-400 hover:text-slate-200 hover:bg-slate-800 border border-transparent";
            if (bpBtn) bpBtn.className = "px-3.5 py-1.5 rounded-lg font-semibold flex items-center gap-2 transition-all text-slate-400 hover:text-slate-200 hover:bg-slate-800 border border-transparent";
            if (ehBtn) ehBtn.className = "px-3.5 py-1.5 rounded-lg font-semibold flex items-center gap-2 transition-all text-slate-400 hover:text-slate-200 hover:bg-slate-800 border border-transparent";

            if (structPanel) structPanel.classList.add('hidden');
            if (bpPanel) bpPanel.classList.add('hidden');
            if (ehPanel) ehPanel.classList.add('hidden');

            if (tabName === 'structures') {
                if (structBtn) structBtn.className = "px-3.5 py-1.5 rounded-lg font-semibold flex items-center gap-2 transition-all bg-sky-500/20 text-sky-300 border border-sky-500/40 shadow-sm";
                if (structPanel) structPanel.classList.remove('hidden');
                renderWorkflowSettingsLists();
            } else if (tabName === 'blueprints') {
                if (bpBtn) bpBtn.className = "px-3.5 py-1.5 rounded-lg font-semibold flex items-center gap-2 transition-all bg-sky-500/20 text-sky-300 border border-sky-500/40 shadow-sm";
                if (bpPanel) bpPanel.classList.remove('hidden');
                renderBlueprintManager();
            } else if (tabName === 'event-horizon') {
                if (ehBtn) ehBtn.className = "px-3.5 py-1.5 rounded-lg font-semibold flex items-center gap-2 transition-all bg-purple-500/20 text-purple-300 border border-purple-500/40 shadow-sm";
                if (ehPanel) ehPanel.classList.remove('hidden');
                renderEventHorizonSettings();
            }
        }

        function renderEventHorizonSettings() {
            const ehToggle = document.getElementById('eh-settings-toggle');
            if (ehToggle) ehToggle.checked = state.eventHorizonEnabled !== false;

            const thresholdSelect = document.getElementById('eh-threshold-select');
            if (thresholdSelect) thresholdSelect.value = String(state.eventHorizonDays || 30);

            const backlogTasks = state.tasks.filter(t => t.phase === 'outer' && t.status !== 'Completed' && t.status !== 'Cancelled' && t.status !== 'Archived');
            const decayedTasks = backlogTasks.filter(t => getTaskDecayInfo(t).isDecayed);

            const totalEl = document.getElementById('eh-telemetry-total');
            if (totalEl) totalEl.textContent = backlogTasks.length;

            const decayedEl = document.getElementById('eh-telemetry-decayed');
            if (decayedEl) decayedEl.textContent = decayedTasks.length;

            const badge = document.getElementById('settings-decay-badge');
            if (badge) {
                badge.textContent = decayedTasks.length;
                if (decayedTasks.length > 0) {
                    badge.classList.remove('hidden');
                } else {
                    badge.classList.add('hidden');
                }
            }
        }

        function renderBlueprintManager() {
            ensureTaskTemplates();
            const badge = document.getElementById('settings-templates-badge');
            if (badge) badge.textContent = state.taskTemplates.length;

            const listContainer = document.getElementById('settings-blueprints-list');
            if (!listContainer) return;

            if (!currentEditingBlueprintId || !state.taskTemplates.some(t => t.id === currentEditingBlueprintId)) {
                currentEditingBlueprintId = state.taskTemplates[0].id;
            }

            const phaseColors = {
                inner: 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40',
                middle: 'bg-amber-950/80 text-amber-300 border-amber-500/40',
                outer: 'bg-slate-800/80 text-slate-300 border-slate-600/40'
            };

            listContainer.innerHTML = state.taskTemplates.map((t) => {
                const isSelected = t.id === currentEditingBlueprintId;
                const typeIcon = getIconForType(t.type);
                const orbitClass = phaseColors[t.phase || 'middle'] || phaseColors.middle;
                const moonCount = Array.isArray(t.defaultMoons) ? t.defaultMoons.length : 0;
                const fib = t.oeiFib || (t.oei ? getFibonacciFromOEI(t.oei.time, t.oei.comp, t.oei.coord) : 1);

                return `
                    <div data-blueprint-id="${escapeHtml(t.id)}"
                        class="blueprint-select-card p-3 rounded-xl border cursor-pointer transition-all ${isSelected ? 'bg-sky-500/15 border-sky-500/50 shadow-md ring-1 ring-sky-400/20' : 'bg-slate-900/70 border-slate-800 hover:border-slate-700 hover:bg-slate-900'}">
                        <div class="flex items-center justify-between gap-2 mb-1.5">
                            <div class="flex items-center gap-2 min-w-0">
                                <div class="w-6 h-6 rounded-md bg-slate-800 flex items-center justify-center shrink-0 text-sky-400 text-xs">
                                    <i class="fa-solid ${escapeHtml(typeIcon)}"></i>
                                </div>
                                <span class="font-bold text-xs truncate ${isSelected ? 'text-white' : 'text-slate-200'}">${escapeHtml(t.name)}</span>
                            </div>
                            <span class="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded border ${orbitClass} shrink-0">
                                ${escapeHtml((t.phase || 'middle').toUpperCase())}
                            </span>
                        </div>
                        <div class="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                            <span class="bg-slate-800/80 px-1.5 py-0.5 rounded border border-slate-700/60">${escapeHtml(t.category || 'General')}</span>
                            <span class="bg-slate-800/80 px-1.5 py-0.5 rounded border border-slate-700/60 font-semibold text-indigo-300">${fib} pts</span>
                            ${moonCount > 0 ? `<span class="bg-slate-800/80 px-1.5 py-0.5 rounded border border-slate-700/60 text-amber-300"><i class="fa-regular fa-moon text-[9px]"></i> ${moonCount}</span>` : ''}
                        </div>
                    </div>
                `;
            }).join('');
            if (!listContainer._delegatedBpClick) {
                listContainer._delegatedBpClick = true;
                listContainer.addEventListener('click', (e) => {
                    const card = e.target.closest('.blueprint-select-card');
                    if (card) selectBlueprintForEditing(card.dataset.blueprintId);
                });
            }

            renderBlueprintEditorPane();
        }

        function selectBlueprintForEditing(bpId) {
            currentEditingBlueprintId = bpId;
            renderBlueprintManager();
        }

        function renderBlueprintEditorPane() {
            const pane = document.getElementById('blueprint-editor-pane');
            if (!pane) return;

            const tmpl = (state.taskTemplates || []).find(t => t.id === currentEditingBlueprintId);
            if (!tmpl) {
                pane.innerHTML = `
                    <div class="h-full flex flex-col items-center justify-center text-slate-500 py-12">
                        <i class="fa-solid fa-clipboard-list text-3xl mb-2 opacity-40"></i>
                        <p class="text-xs font-medium">Select a blueprint from the list or create a new one.</p>
                    </div>
                `;
                return;
            }

            currentBlueprintMoons = Array.isArray(tmpl.defaultMoons) ? [...tmpl.defaultMoons] : [];

            const oeiTime = tmpl.oei?.time || 1;
            const oeiComp = tmpl.oei?.comp || 1;
            const oeiCoord = tmpl.oei?.coord || 1;
            const currentFib = tmpl.oeiFib || getFibonacciFromOEI(oeiTime, oeiComp, oeiCoord);

            const typeOptions = (state.workflow.types || []).map(t => 
                `<option value="${escapeHtml(t.name)}" ${t.name === tmpl.type ? 'selected' : ''}>${escapeHtml(t.name)}</option>`
            ).join('');

            const catOptions = (state.workflow.categories || []).map(c => 
                `<option value="${escapeHtml(c)}" ${c === tmpl.category ? 'selected' : ''}>${escapeHtml(c)}</option>`
            ).join('');

            pane.innerHTML = `
                <div class="flex items-center justify-between pb-3 border-b border-slate-800 shrink-0">
                    <div>
                        <h3 class="text-sm font-bold text-white flex items-center gap-2">
                            <i class="fa-solid fa-pen-ruler text-sky-400 text-xs"></i>
                            <span>Blueprint: ${escapeHtml(tmpl.name)}</span>
                        </h3>
                        <p class="text-[11px] text-slate-400">Configure default properties, effort estimation, and checklist moons</p>
                    </div>
                    <div class="flex items-center gap-2">
                        <button type="button" onclick="duplicateCurrentBlueprint()" class="px-2.5 py-1 text-xs rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 flex items-center gap-1.5 transition-colors" title="Duplicate Blueprint">
                            <i class="fa-solid fa-copy text-[10px]"></i> Duplicate
                        </button>
                        <button type="button" onclick="deleteCurrentBlueprint()" class="px-2.5 py-1 text-xs rounded-lg bg-rose-950/70 hover:bg-rose-900 text-rose-300 hover:text-white border border-rose-800/60 flex items-center gap-1.5 transition-colors" title="Delete Blueprint">
                            <i class="fa-solid fa-trash-can text-[10px]"></i> Delete
                        </button>
                    </div>
                </div>

                <div class="space-y-4 pt-1">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label class="block text-xs font-semibold text-slate-300 mb-1">Blueprint Name</label>
                            <input type="text" id="bp-field-name" value="${escapeHtml(tmpl.name)}" 
                                class="w-full bg-slate-900/90 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none">
                        </div>
                        <div>
                            <label class="block text-xs font-semibold text-slate-300 mb-1">Target Orbit (Initial Priority)</label>
                            <select id="bp-field-phase" class="w-full bg-slate-900/90 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none">
                                <option value="inner" ${tmpl.phase === 'inner' ? 'selected' : ''}>Inner (Focus / Current Sprint)</option>
                                <option value="middle" ${tmpl.phase === 'middle' ? 'selected' : ''}>Middle (Up Next / Ready)</option>
                                <option value="outer" ${tmpl.phase === 'outer' ? 'selected' : ''}>Outer (Backlog / Orbiting)</option>
                            </select>
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label class="block text-xs font-semibold text-slate-300 mb-1">Default Task Type</label>
                            <select id="bp-field-type" class="w-full bg-slate-900/90 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none">
                                ${typeOptions}
                            </select>
                        </div>
                        <div>
                            <label class="block text-xs font-semibold text-slate-300 mb-1">Default Category</label>
                            <select id="bp-field-category" class="w-full bg-slate-900/90 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none">
                                ${catOptions}
                            </select>
                        </div>
                    </div>

                    <div>
                        <label class="block text-xs font-semibold text-slate-300 mb-1">Title Input Placeholder</label>
                        <input type="text" id="bp-field-placeholder" value="${escapeHtml(tmpl.placeholder || '')}" placeholder="E.g., Fix login crash on reload..." 
                            class="w-full bg-slate-900/90 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none">
                    </div>

                    <!-- OEi Effort Points Preset -->
                    <div class="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2.5">
                        <div class="flex items-center justify-between">
                            <span class="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                                <i class="fa-solid fa-gauge-high text-indigo-400"></i> Preset OEi Effort Score
                            </span>
                            <span id="bp-oei-fib-badge" class="px-2.5 py-0.5 rounded-full text-xs tabular-nums font-bold bg-indigo-950 text-indigo-300 border border-indigo-500/40">
                                ${currentFib} pts
                            </span>
                        </div>
                        <div class="grid grid-cols-3 gap-2.5 text-xs">
                            <div>
                                <label class="block text-[10px] text-slate-400 mb-1 font-medium">Time</label>
                                <select id="bp-oei-time" onchange="updateBlueprintOEIPreview()" class="w-full bg-slate-950 border border-slate-700 rounded-lg p-1.5 text-xs text-white focus:border-sky-500 focus:outline-none">
                                    <option value="1" ${oeiTime == 1 ? 'selected' : ''}>1 (Mins)</option>
                                    <option value="2" ${oeiTime == 2 ? 'selected' : ''}>2 (Hours)</option>
                                    <option value="3" ${oeiTime == 3 ? 'selected' : ''}>3 (Half-day)</option>
                                    <option value="5" ${oeiTime == 5 ? 'selected' : ''}>5 (Days)</option>
                                    <option value="8" ${oeiTime == 8 ? 'selected' : ''}>8 (Week+)</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-[10px] text-slate-400 mb-1 font-medium">Complexity</label>
                                <select id="bp-oei-comp" onchange="updateBlueprintOEIPreview()" class="w-full bg-slate-950 border border-slate-700 rounded-lg p-1.5 text-xs text-white focus:border-sky-500 focus:outline-none">
                                    <option value="1" ${oeiComp == 1 ? 'selected' : ''}>1 (Trivial)</option>
                                    <option value="2" ${oeiComp == 2 ? 'selected' : ''}>2 (Simple)</option>
                                    <option value="3" ${oeiComp == 3 ? 'selected' : ''}>3 (Moderate)</option>
                                    <option value="5" ${oeiComp == 5 ? 'selected' : ''}>5 (Complex)</option>
                                    <option value="8" ${oeiComp == 8 ? 'selected' : ''}>8 (Extreme)</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-[10px] text-slate-400 mb-1 font-medium">Coordination</label>
                                <select id="bp-oei-coord" onchange="updateBlueprintOEIPreview()" class="w-full bg-slate-950 border border-slate-700 rounded-lg p-1.5 text-xs text-white focus:border-sky-500 focus:outline-none">
                                    <option value="1" ${oeiCoord == 1 ? 'selected' : ''}>1 (Solo)</option>
                                    <option value="2" ${oeiCoord == 2 ? 'selected' : ''}>2 (Pair)</option>
                                    <option value="3" ${oeiCoord == 3 ? 'selected' : ''}>3 (Team)</option>
                                    <option value="5" ${oeiCoord == 5 ? 'selected' : ''}>5 (Cross-team)</option>
                                    <option value="8" ${oeiCoord == 8 ? 'selected' : ''}>8 (Org-wide)</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    <!-- Description Template -->
                    <div>
                        <label class="block text-xs font-semibold text-slate-300 mb-1">Description Boilerplate (Markdown)</label>
                        <textarea id="bp-field-desc" rows="4" placeholder="Enter markdown template..." 
                            class="w-full bg-slate-900/90 border border-slate-700 rounded-lg p-2.5 text-xs text-white font-mono focus:border-sky-500 focus:outline-none">${escapeHtml(tmpl.descriptionTemplate || '')}</textarea>
                    </div>

                    <!-- Starter Moons (Subtasks) -->
                    <div class="space-y-2">
                        <label class="block text-xs font-semibold text-slate-300">Starter Subtask Moons (Spawned with Satellite)</label>
                        <div class="flex gap-2">
                            <input type="text" id="bp-new-moon-input" placeholder="Subtask title (e.g., Code review, Unit tests)..." 
                                onkeydown="if(event.key==='Enter'){event.preventDefault();addBlueprintMoon();}"
                                class="flex-1 bg-slate-900/90 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none">
                            <button type="button" onclick="addBlueprintMoon()" class="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-sky-400 text-xs font-semibold rounded-lg border border-slate-700 flex items-center gap-1.5 transition-colors">
                                <i class="fa-solid fa-plus text-[10px]"></i> Add Moon
                            </button>
                        </div>
                        <div id="bp-moons-container" class="flex flex-wrap gap-1.5 pt-1"></div>
                    </div>
                </div>

                <div class="pt-4 mt-3 border-t border-slate-800 flex justify-end">
                    <button type="button" onclick="saveCurrentBlueprint()" class="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-lg text-xs font-semibold transition-colors shadow flex items-center gap-1.5">
                        <i class="fa-solid fa-floppy-disk"></i> Save Blueprint
                    </button>
                </div>
            `;

            renderBlueprintMoonsChips();
        }

        function updateBlueprintOEIPreview() {
            const time = parseInt(document.getElementById('bp-oei-time')?.value) || 1;
            const comp = parseInt(document.getElementById('bp-oei-comp')?.value) || 1;
            const coord = parseInt(document.getElementById('bp-oei-coord')?.value) || 1;
            const fib = getFibonacciFromOEI(time, comp, coord);
            const badge = document.getElementById('bp-oei-fib-badge');
            if (badge) badge.textContent = fib + ' pts';
        }

        function renderBlueprintMoonsChips() {
            const container = document.getElementById('bp-moons-container');
            if (!container) return;

            if (currentBlueprintMoons.length === 0) {
                container.innerHTML = `<span class="text-[11px] text-slate-500 italic">No starter moons defined for this blueprint.</span>`;
                return;
            }

            container.innerHTML = currentBlueprintMoons.map((m, idx) => {
                const title = typeof m === 'string' ? m : (m.title || 'Subtask');
                return `
                    <span class="inline-flex items-center gap-1.5 bg-slate-800/90 border border-slate-700 text-slate-200 text-xs px-2.5 py-1 rounded-full shadow-sm">
                        <i class="fa-regular fa-moon text-[9px] text-sky-400"></i>
                        <span>${escapeHtml(title)}</span>
                        <button type="button" onclick="removeBlueprintMoon(${idx})" class="text-slate-400 hover:text-rose-400 ml-1 transition-colors">
                            <i class="fa-solid fa-xmark text-[10px]"></i>
                        </button>
                    </span>
                `;
            }).join('');
        }

        function addBlueprintMoon() {
            const input = document.getElementById('bp-new-moon-input');
            if (!input) return;
            const val = input.value.trim();
            if (!val) return;
            currentBlueprintMoons.push(val);
            input.value = '';
            renderBlueprintMoonsChips();
        }

        function removeBlueprintMoon(index) {
            if (index >= 0 && index < currentBlueprintMoons.length) {
                currentBlueprintMoons.splice(index, 1);
                renderBlueprintMoonsChips();
            }
        }

        function createNewBlueprintPrompt() {
            const handleCreate = (name) => {
                if (!name || !name.trim()) return;
                ensureTaskTemplates();

                const newBp = {
                    id: 'tt-' + Date.now(),
                    name: name.trim(),
                    type: state.workflow.types[0]?.name || 'Task',
                    category: state.workflow.categories[0] || 'Engineering',
                    phase: 'middle',
                    placeholder: 'E.g., Define implementation steps...',
                    oei: { time: 2, comp: 2, coord: 1 },
                    oeiFib: 2,
                    descriptionTemplate: "### Objective\n\n### Acceptance Criteria\n- [ ] \n",
                    defaultMoons: ['Initial draft', 'Review and finalize']
                };

                state.taskTemplates.push(newBp);
                currentEditingBlueprintId = newBp.id;
                saveWorkspace();
                updateWorkflowDropdowns();
                renderBlueprintManager();
                showToast(`Created blueprint "${newBp.name}".`, "fa-check", "text-emerald-400");
            };

            if (typeof window.openCelestialPrompt === 'function') {
                window.openCelestialPrompt({
                    title: 'New Task Blueprint',
                    subtitle: 'BLUEPRINT ENGINE',
                    label: 'Blueprint Name',
                    placeholder: 'E.g., Bug Triage Protocol',
                    defaultValue: 'New Task Blueprint',
                    confirmText: 'Create Blueprint',
                    icon: 'fa-solid fa-compass-drafting',
                    onConfirm: handleCreate
                });
            }
        }

        function saveCurrentBlueprint() {
            ensureTaskTemplates();
            const tmpl = state.taskTemplates.find(t => t.id === currentEditingBlueprintId);
            if (!tmpl) return;

            const nameIn = document.getElementById('bp-field-name');
            const phaseIn = document.getElementById('bp-field-phase');
            const typeIn = document.getElementById('bp-field-type');
            const catIn = document.getElementById('bp-field-category');
            const placeholderIn = document.getElementById('bp-field-placeholder');
            const descIn = document.getElementById('bp-field-desc');
            const timeIn = document.getElementById('bp-oei-time');
            const compIn = document.getElementById('bp-oei-comp');
            const coordIn = document.getElementById('bp-oei-coord');

            if (nameIn && nameIn.value.trim()) tmpl.name = nameIn.value.trim();
            if (phaseIn) tmpl.phase = phaseIn.value;
            if (typeIn) tmpl.type = typeIn.value;
            if (catIn) tmpl.category = catIn.value;
            if (placeholderIn) tmpl.placeholder = placeholderIn.value.trim();
            if (descIn) tmpl.descriptionTemplate = descIn.value;

            const time = parseInt(timeIn?.value) || 1;
            const comp = parseInt(compIn?.value) || 1;
            const coord = parseInt(coordIn?.value) || 1;
            tmpl.oei = { time, comp, coord };
            tmpl.oeiFib = getFibonacciFromOEI(time, comp, coord);
            tmpl.defaultMoons = [...currentBlueprintMoons];

            saveWorkspace();
            updateWorkflowDropdowns();
            renderBlueprintManager();
            showToast(`Saved blueprint "${tmpl.name}".`, "fa-floppy-disk", "text-sky-400");
        }

        function duplicateCurrentBlueprint() {
            ensureTaskTemplates();
            const tmpl = state.taskTemplates.find(t => t.id === currentEditingBlueprintId);
            if (!tmpl) return;

            const clone = JSON.parse(JSON.stringify(tmpl));
            clone.id = 'tt-' + Date.now();
            clone.name = `${tmpl.name} (Copy)`;

            state.taskTemplates.push(clone);
            currentEditingBlueprintId = clone.id;
            saveWorkspace();
            updateWorkflowDropdowns();
            renderBlueprintManager();
            showToast(`Duplicated blueprint as "${clone.name}".`, "fa-copy", "text-sky-400");
        }

        function deleteCurrentBlueprint() {
            ensureTaskTemplates();
            if (state.taskTemplates.length <= 1) {
                showToast("Cannot delete the only remaining blueprint.", "fa-triangle-exclamation", "text-amber-400");
                return;
            }

            const tmpl = state.taskTemplates.find(t => t.id === currentEditingBlueprintId);
            if (!tmpl) return;

            const performDelete = () => {
                state.taskTemplates = state.taskTemplates.filter(t => t.id !== currentEditingBlueprintId);
                currentEditingBlueprintId = state.taskTemplates[0].id;
                saveWorkspace();
                updateWorkflowDropdowns();
                renderBlueprintManager();
                showToast(`Deleted blueprint "${tmpl.name}".`, "fa-trash-can", "text-rose-400");
            };

            if (typeof window !== 'undefined' && typeof window.openCelestialConfirm === 'function') {
                window.openCelestialConfirm({
                    title: 'Delete Blueprint',
                    subtitle: tmpl.name,
                    message: `Permanently delete blueprint "${tmpl.name}"?`,
                    icon: 'fa-trash-can',
                    confirmText: 'Delete Blueprint',
                    confirmIcon: 'fa-trash-can',
                    danger: true,
                    onConfirm: performDelete
                });
                return;
            }
            if (!confirm(`Permanently delete blueprint "${tmpl.name}"?`)) return;
            performDelete();
        }

        if (typeof window !== "undefined") {
            window.getFibonacciFromOEI = getFibonacciFromOEI;
            window.ensureTaskTemplates = ensureTaskTemplates;
            window.switchWorkflowTab = switchWorkflowTab;
            window.renderEventHorizonSettings = renderEventHorizonSettings;
            window.renderBlueprintManager = renderBlueprintManager;
            window.selectBlueprintForEditing = selectBlueprintForEditing;
            window.renderBlueprintEditorPane = renderBlueprintEditorPane;
            window.updateBlueprintOEIPreview = updateBlueprintOEIPreview;
            window.renderBlueprintMoonsChips = renderBlueprintMoonsChips;
            window.addBlueprintMoon = addBlueprintMoon;
            window.removeBlueprintMoon = removeBlueprintMoon;
            window.createNewBlueprintPrompt = createNewBlueprintPrompt;
            window.saveCurrentBlueprint = saveCurrentBlueprint;
            window.duplicateCurrentBlueprint = duplicateCurrentBlueprint;
            window.deleteCurrentBlueprint = deleteCurrentBlueprint;
        }

export {
    getFibonacciFromOEI,
    ensureTaskTemplates,
    switchWorkflowTab,
    renderEventHorizonSettings,
    renderBlueprintManager,
    selectBlueprintForEditing,
    renderBlueprintEditorPane,
    updateBlueprintOEIPreview,
    renderBlueprintMoonsChips,
    addBlueprintMoon,
    removeBlueprintMoon,
    createNewBlueprintPrompt,
    saveCurrentBlueprint,
    duplicateCurrentBlueprint,
    deleteCurrentBlueprint
};

