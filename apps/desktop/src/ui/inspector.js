/**
 * Task & Core Inspector Slide-Out Drawer.
 * Handles subtask moons, custom tags, dependencies DAG, and update logs.
 */
import { state } from "../core/state.js";
import { escapeHtml, showToast } from "../core/utils.js";
import {
    renderMarkdownToHtml,
    SPEC_TEMPLATES,
    convertMarkdownChecklistToMoons,
    extractChecklistFromMarkdown
} from "./spec-canvas.js";

        /* --- ORBITAL MOONS (SUBTASKS) HANDLERS --- */
        function renderMoonsList(task) {
            const listEl = document.getElementById('inspect-moons-list');
            const badgeEl = document.getElementById('inspect-moons-badge');
            const barEl = document.getElementById('inspect-moons-progressbar');
            if (!listEl) return;

            task.moons = task.moons || [];
            const total = task.moons.length;
            const completed = task.moons.filter(m => m.completed).length;
            const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

            if (badgeEl) {
                badgeEl.innerText = `${completed}/${total} (${pct}%)`;
                if (total === 0) {
                    badgeEl.className = "text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700";
                } else if (completed === total) {
                    badgeEl.className = "text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-950/80 text-emerald-300 border border-emerald-700/60";
                } else {
                    badgeEl.className = "text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-950/80 text-indigo-300 border border-indigo-700/60";
                }
            }

            if (barEl) {
                barEl.style.width = `${pct}%`;
            }

            if (total === 0) {
                listEl.innerHTML = `<div class="text-[11px] text-slate-500 italic p-3 text-center bg-slate-900/40 rounded-lg border border-slate-800">No moons orbiting this task yet. Break down this task below or use AI Breakdown.</div>`;
                return;
            }

            listEl.innerHTML = task.moons.map(m => {
                const isDone = !!m.completed;
                const safeTitle = escapeHtml(m.title || 'Untitled Moon');
                return `
                    <div class="flex items-center justify-between p-2 rounded bg-slate-900/90 border border-slate-700/70 hover:border-slate-600 transition-colors group">
                        <label class="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0 mr-2">
                            <input type="checkbox" class="moon-toggle-checkbox w-4 h-4 rounded bg-slate-800 border-slate-600 text-indigo-500 focus:ring-indigo-500 focus:ring-offset-0 cursor-pointer" data-task-id="${escapeHtml(task.id)}" data-moon-id="${escapeHtml(m.id)}" ${isDone ? 'checked' : ''}>
                            <span class="text-xs ${isDone ? 'line-through text-slate-400' : 'text-slate-200'} truncate">${safeTitle}</span>
                        </label>
                        <button type="button" data-task-id="${escapeHtml(task.id)}" data-moon-id="${escapeHtml(m.id)}" class="moon-delete-btn text-slate-500 hover:text-rose-400 transition-colors text-xs p-1 opacity-0 group-hover:opacity-100" title="Delete Moon">
                            <i class="fa-solid fa-trash-can"></i>
                        </button>
                    </div>
                `;
            }).join('');
            if (!listEl._delegatedMoonListeners) {
                listEl._delegatedMoonListeners = true;
                listEl.addEventListener('change', (e) => {
                    const cb = e.target.closest('.moon-toggle-checkbox');
                    if (!cb) return;
                    toggleMoonInInspector(cb.dataset.taskId, cb.dataset.moonId);
                });
                listEl.addEventListener('click', (e) => {
                    const btn = e.target.closest('.moon-delete-btn');
                    if (!btn) return;
                    deleteMoon(btn.dataset.taskId, btn.dataset.moonId);
                });
            }
        }

        function addMoonFromInput() {
            const input = document.getElementById('inspect-new-moon-title');
            if (!input) return;
            const title = input.value.trim();
            if (!title) return;

            const id = document.getElementById('inspect-id').value;
            const task = state.tasks.find(t => t.id === id);
            if (!task) return;

            task.moons = task.moons || [];
            const newMoon = {
                id: 'moon_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
                title: title,
                completed: false,
                createdAt: new Date().toISOString()
            };
            task.moons.push(newMoon);

            task.updates = task.updates || [];
            task.updates.push({
                date: new Date().toISOString(),
                text: `Added moon subtask "${title}".`
            });

            input.value = '';
            input.focus();

            saveWorkspace();
            renderMoonsList(task);
            restartSimulation();
            if (isListView) renderListView();
            showToast(`Moon "${title}" spawned.`, "fa-moon", "text-indigo-400");
        }

        function toggleMoonInInspector(taskId, moonId) {
            const task = state.tasks.find(t => t.id === taskId);
            if (!task || !task.moons) return;
            const moon = task.moons.find(m => m.id === moonId);
            if (!moon) return;

            moon.completed = !moon.completed;

            task.updates = task.updates || [];
            task.updates.push({
                date: new Date().toISOString(),
                text: `Moon "${moon.title}" marked as ${moon.completed ? 'Completed' : 'Pending'}.`
            });

            const doneCount = task.moons.filter(m => m.completed).length;
            const totalCount = task.moons.length;

            if (moon.completed && doneCount === totalCount) {
                showToast(`🌕 All moons completed for "${task.title}"!`, "fa-moon", "text-emerald-400");
            } else {
                showToast(`Moon ${moon.completed ? 'Completed' : 'Pending'}: "${moon.title}"`, "fa-moon", moon.completed ? "text-emerald-400" : "text-indigo-300");
            }

            saveWorkspace();
            renderMoonsList(task);
            restartSimulation();
            if (isListView) renderListView();
        }

        function toggleMoonOnCanvas(taskId, moonId) {
            const task = state.tasks.find(t => t.id === taskId);
            if (!task || !task.moons) return;
            const moon = task.moons.find(m => m.id === moonId);
            if (!moon) return;

            moon.completed = !moon.completed;

            task.updates = task.updates || [];
            task.updates.push({
                date: new Date().toISOString(),
                text: `Moon "${moon.title}" marked as ${moon.completed ? 'Completed' : 'Pending'}.`
            });

            const doneCount = task.moons.filter(m => m.completed).length;
            const totalCount = task.moons.length;

            if (moon.completed && doneCount === totalCount) {
                showToast(`🌕 All moons completed for "${task.title}"!`, "fa-moon", "text-emerald-400");
            } else {
                showToast(`Moon ${moon.completed ? 'Completed' : 'Pending'}: "${moon.title}"`, "fa-moon", moon.completed ? "text-emerald-400" : "text-indigo-300");
            }

            saveWorkspace();
            restartSimulation();
            if (isListView) renderListView();

            const panel = document.getElementById('inspector-panel');
            if (!panel.classList.contains('hidden') && document.getElementById('inspect-id').value === taskId) {
                renderMoonsList(task);
            }
        }

        function deleteMoon(taskId, moonId) {
            const task = state.tasks.find(t => t.id === taskId);
            if (!task || !task.moons) return;
            const moon = task.moons.find(m => m.id === moonId);
            const moonTitle = moon ? moon.title : 'subtask';

            task.moons = task.moons.filter(m => m.id !== moonId);
            task.updates = task.updates || [];
            task.updates.push({
                date: new Date().toISOString(),
                text: `Deleted moon subtask "${moonTitle}".`
            });

            saveWorkspace();
            renderMoonsList(task);
            restartSimulation();
            if (isListView) renderListView();
            showToast(`Moon "${moonTitle}" deleted.`, "fa-trash-can", "text-slate-400");
        }

        async function autoGenerateMoonsWithAI() {
            const id = document.getElementById('inspect-id').value;
            const task = state.tasks.find(t => t.id === id);
            if (!task) return;

            const apiKey = getGeminiApiKey();
            if (isAppOffline() || !apiKey) {
                const moonTitles = generateChecklistMoonsLocally(task.title, task.desc, task.type);
                task.moons = task.moons || [];
                moonTitles.forEach(title => {
                    task.moons.push({
                        id: 'moon_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
                        title: title,
                        completed: false,
                        createdAt: new Date().toISOString()
                    });
                });
                task.updates = task.updates || [];
                task.updates.push({
                    date: new Date().toISOString(),
                    text: `Generated ${moonTitles.length} subtask moons via Local Celestial Heuristics.`
                });
                saveWorkspace();
                renderMoonsList(task);
                restartSimulation();
                if (isListView) renderListView();
                showToast(isAppOffline() ? `✨ Spawned ${moonTitles.length} subtask moons (Offline Mode)` : `✨ Spawned ${moonTitles.length} subtask moons`, "fa-moon", "text-indigo-400");
                return;
            }

            const btn = document.getElementById('btn-auto-moons');
            const origHtml = btn.innerHTML;
            btn.disabled = true;
            btn.classList.add('opacity-50');
            btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin text-indigo-300"></i> Spawning...`;

            try {
                const prompt = `You are an expert Agile project manager and technical architect. Break down the following task into 3 to 5 clear, concrete, high-value subtasks (called "moons").
Task Title: "${task.title}"
Task Category: "${task.category || 'General'}"
Description: "${task.desc || 'No description provided'}"
Task Type: "${task.type || 'Task'}"

Rules:
1. Return ONLY a valid JSON array of strings, where each string is a concise, actionable subtask name (max 8 words each).
2. Do not wrap in markdown fences or comments.
Example: ["Set up database migration", "Write REST endpoints", "Add unit tests", "Update Swagger docs"]`;

                const model = getGeminiModel();
                const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
                const payload = {
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: {
                        responseMimeType: "application/json"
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
                    const moonTitles = JSON.parse(jsonText);
                    if (Array.isArray(moonTitles) && moonTitles.length > 0) {
                        task.moons = task.moons || [];
                        moonTitles.forEach(title => {
                            if (typeof title === 'string' && title.trim()) {
                                task.moons.push({
                                    id: 'moon_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
                                    title: title.trim(),
                                    completed: false,
                                    createdAt: new Date().toISOString()
                                });
                            }
                        });

                        task.updates = task.updates || [];
                        task.updates.push({
                            date: new Date().toISOString(),
                            text: `Generated ${moonTitles.length} moons via AI breakdown.`
                        });

                        saveWorkspace();
                        renderMoonsList(task);
                        restartSimulation();
                        if (isListView) renderListView();
                        showToast(`Generated ${moonTitles.length} orbital moons!`, "fa-moon", "text-indigo-400");
                    } else {
                        throw new Error("Invalid list format received");
                    }
                } else {
                    throw new Error("Invalid API response format");
                }
            } catch (err) {
                console.error("AI Moon Breakdown Error, using local breakdown:", err);
                const fallbackMoons = typeof window.generateChecklistMoonsLocally === 'function' ? window.generateChecklistMoonsLocally(task.title, task.desc) : null;
                if (Array.isArray(fallbackMoons) && fallbackMoons.length > 0) {
                    if (!task.moons) task.moons = [];
                    fallbackMoons.forEach(title => task.moons.push({ id: 'moon-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4), title, completed: false }));
                    saveWorkspace();
                    renderMoonsList(task);
                    restartSimulation();
                    if (isListView) renderListView();
                    showToast(`Offline/AI fallback added ${fallbackMoons.length} checklist moons`, "fa-moon", "text-amber-400");
                } else {
                    showToast(`Failed to generate moons: ${err.message}`, "fa-triangle-exclamation", "text-red-400");
                }
            } finally {
                btn.disabled = false;
                btn.classList.remove('opacity-50');
                btn.innerHTML = origHtml;
            }
        }

        /* --- CUSTOM TAGS (INSPECTOR) --- */
        function renderInspectTags(task) {
            const container = document.getElementById('inspect-tags-container');
            if (!container) return;
            task.tags = Array.isArray(task.tags) ? task.tags : [];
            if (task.tags.length === 0) {
                container.innerHTML = `<span class="text-[11px] text-slate-500 italic">No tags added.</span>`;
                return;
            }
            container.innerHTML = task.tags.map(tag => {
                const safeTag = escapeHtml(tag || '');
                return `
                    <span class="inspect-tag-badge inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-950/80 text-sky-300 border border-sky-600/50 shadow-sm" data-tag="${safeTag}">
                        <i class="fa-solid fa-tag text-[9px] text-sky-400"></i> ${safeTag}
                        <button type="button" class="remove-tag-btn text-slate-400 hover:text-rose-400 ml-0.5 transition-colors" title="Remove tag">
                            <i class="fa-solid fa-xmark text-[9px]"></i>
                        </button>
                    </span>
                `;
            }).join('');
            if (!container._delegatedTagClick) {
                container._delegatedTagClick = true;
                container.addEventListener('click', (e) => {
                    const btn = e.target.closest('.remove-tag-btn');
                    if (!btn) return;
                    const badge = btn.closest('.inspect-tag-badge');
                    if (badge) removeInspectTag(badge.getAttribute('data-tag'));
                });
            }
        }

        function addTagFromInput() {
            const input = document.getElementById('inspect-new-tag');
            if (!input) return;
            const raw = input.value.trim();
            if (!raw) return;
            const pieces = raw.split(',').map(s => s.trim().toLowerCase()).filter(s => s.length > 0);
            if (pieces.length === 0) return;

            const container = document.getElementById('inspect-tags-container');
            const existing = Array.from(container.querySelectorAll('.inspect-tag-badge')).map(el => el.getAttribute('data-tag'));
            
            pieces.forEach(p => {
                if (!existing.includes(p)) {
                    existing.push(p);
                }
            });

            const id = document.getElementById('inspect-id').value;
            const task = state.tasks.find(t => t.id === id);
            if (task) {
                task.tags = existing;
                renderInspectTags(task);
            }
            input.value = '';
        }

        function removeInspectTag(tagToRemove) {
            const id = document.getElementById('inspect-id').value;
            const task = state.tasks.find(t => t.id === id);
            if (task && Array.isArray(task.tags)) {
                task.tags = task.tags.filter(t => t !== tagToRemove);
                renderInspectTags(task);
            }
        }

        /* --- PHASE 4: SPEC CANVAS CONTROLLER --- */
        let currentSpecTab = 'edit';
        let isSpecWide = false;

        function switchSpecTab(tab, shouldFocus = false) {
            currentSpecTab = tab;
            const editBtn = document.getElementById('spec-tab-edit');
            const prevBtn = document.getElementById('spec-tab-preview');
            const toolbar = document.getElementById('spec-toolbar');
            const textarea = document.getElementById('inspect-desc');
            const previewEl = document.getElementById('inspect-desc-preview');
            const banner = document.getElementById('spec-moons-promote-banner');
            const textEl = document.getElementById('spec-moons-promote-text');

            if (tab === 'edit') {
                if (editBtn) {
                    editBtn.className = "px-2.5 py-1 rounded-md font-medium text-white bg-slate-800 transition-all flex items-center gap-1 shadow-sm";
                }
                if (prevBtn) {
                    prevBtn.className = "px-2.5 py-1 rounded-md font-medium text-slate-400 hover:text-slate-200 transition-all flex items-center gap-1";
                }
                if (toolbar) toolbar.classList.remove('hidden');
                if (textarea) {
                    textarea.classList.remove('hidden');
                    if (shouldFocus) textarea.focus();
                }
                if (previewEl) previewEl.classList.add('hidden');
                if (banner) banner.classList.add('hidden');
            } else {
                if (editBtn) {
                    editBtn.className = "px-2.5 py-1 rounded-md font-medium text-slate-400 hover:text-slate-200 transition-all flex items-center gap-1";
                }
                if (prevBtn) {
                    prevBtn.className = "px-2.5 py-1 rounded-md font-medium text-white bg-slate-800 transition-all flex items-center gap-1 shadow-sm";
                }
                if (toolbar) toolbar.classList.add('hidden');
                if (textarea) textarea.classList.add('hidden');
                if (previewEl) {
                    previewEl.classList.remove('hidden');
                    const raw = textarea ? textarea.value : '';
                    previewEl.innerHTML = renderMarkdownToHtml(raw);
                }

                // Check for checklist items in preview
                const raw = textarea ? textarea.value : '';
                const items = extractChecklistFromMarkdown(raw);
                if (banner && textEl) {
                    if (items.length > 0) {
                        banner.classList.remove('hidden');
                        textEl.textContent = `${items.length} checklist item(s) found in spec.`;
                    } else {
                        banner.classList.add('hidden');
                    }
                }
            }
        }

        function toggleSpecWideMode() {
            isSpecWide = !isSpecWide;
            const card = document.getElementById('inspect-modal-card');
            const btn = document.getElementById('btn-toggle-spec-wide');
            if (!card) return;

            if (isSpecWide) {
                card.classList.add('spec-wide-modal');
                if (btn) {
                    btn.innerHTML = '<i class="fa-solid fa-down-left-and-up-right-to-center text-xs text-sky-400"></i>';
                    btn.title = "Standard Modal View (Alt+Enter)";
                }
            } else {
                card.classList.remove('spec-wide-modal');
                if (btn) {
                    btn.innerHTML = '<i class="fa-solid fa-up-right-and-down-left-from-center text-xs"></i>';
                    btn.title = "Toggle Wide Spec Canvas (Alt+Enter)";
                }
            }
        }

        function formatSpec(action) {
            const ta = document.getElementById('inspect-desc');
            if (!ta) return;
            const start = ta.selectionStart || 0;
            const end = ta.selectionEnd || 0;
            const text = ta.value || '';
            const selected = text.substring(start, end);

            let before = '', after = '', insertText = selected;

            switch (action) {
                case 'bold':
                    before = '**'; after = '**';
                    insertText = selected || 'bold text';
                    break;
                case 'italic':
                    before = '*'; after = '*';
                    insertText = selected || 'italic text';
                    break;
                case 'code':
                    before = '`'; after = '`';
                    insertText = selected || 'code';
                    break;
                case 'codeblock':
                    before = '```bash\n'; after = '\n```';
                    insertText = selected || '# curl command or script here';
                    break;
                case 'checklist':
                    before = '\n- [ ] '; after = '';
                    insertText = selected || 'Action item';
                    break;
                case 'quote':
                    before = '\n> '; after = '';
                    insertText = selected || 'Quote or note';
                    break;
                case 'table':
                    before = '\n| Item | Description | Status |\n| :--- | :--- | :--- |\n| ';
                    after = ' | Details | Complete |\n';
                    insertText = selected || 'Feature A';
                    break;
            }

            const replacement = before + insertText + after;
            ta.value = text.substring(0, start) + replacement + text.substring(end);
            ta.focus();
            const newCursor = start + before.length + insertText.length;
            ta.setSelectionRange(newCursor, newCursor);
        }

        function insertSpecTemplate(templateKey) {
            if (!templateKey || !SPEC_TEMPLATES[templateKey]) return;
            const ta = document.getElementById('inspect-desc');
            if (!ta) return;
            const template = SPEC_TEMPLATES[templateKey];
            if (ta.value.trim().length > 0) {
                ta.value = ta.value + '\n\n---\n\n' + template;
            } else {
                ta.value = template;
            }
            ta.focus();
            showToast(`Template inserted: ${templateKey.toUpperCase()}`, "fa-file-lines", "text-sky-400");
        }

        function handlePromoteChecklistToMoons() {
            const id = document.getElementById('inspect-id').value;
            const task = state.tasks.find(t => t.id === id);
            if (!task) return;

            convertMarkdownChecklistToMoons(task, () => {
                saveWorkspace();
                renderMoonsList(task);
                restartSimulation();
                if (typeof isListView !== 'undefined' && isListView && typeof renderListView === 'function') {
                    renderListView();
                }
            });

            const banner = document.getElementById('spec-moons-promote-banner');
            if (banner) banner.classList.add('hidden');
        }

        function isInspectorDirty() {
            const idEl = document.getElementById('inspect-id');
            const typeEl = document.getElementById('inspect-type');
            if (!idEl || !typeEl) return false;
            const id = idEl.value;
            const type = typeEl.value;
            const item = type === 'task' ? state.tasks.find(t => t.id === id) : state.cores.find(c => c.id === id);
            if (!item) return false;

            const valOf = (elId) => document.getElementById(elId)?.value ?? '';
            if (valOf('inspect-desc') !== (item.desc || '')) return true;
            if (valOf('inspect-title').trim() !== (item.title || '').trim()) return true;
            if (valOf('inspect-category') !== (item.category || '')) return true;
            if (valOf('inspect-progress-status') !== (item.status || '')) return true;
            if (valOf('inspect-owner') !== (item.owner || '')) return true;
            if (valOf('inspect-stakeholder') !== (item.stakeholder || '')) return true;
            if (valOf('inspect-review-date') !== (item.reviewDate || '')) return true;
            if (valOf('inspect-end-date') !== (item.endDate || '')) return true;
            if (String(valOf('inspect-val-amount')) !== String(item.valAmount || '')) return true;
            if (valOf('inspect-val-unit') !== (item.valUnit || '')) return true;
            if (valOf('inspect-val-type') !== (item.valType || '')) return true;

            if (type === 'task') {
                if (valOf('inspect-git-branch').trim() !== (item.gitBranch || '')) return true;
                if (valOf('inspect-git-commit').trim() !== (item.gitCommit || '')) return true;
                const phaseEl = document.getElementById('inspect-phase');
                if (phaseEl && phaseEl.value !== (item.phase || 'outer')) return true;
                const taskTypeEl = document.getElementById('inspect-task-type');
                if (taskTypeEl && taskTypeEl.value !== (item.type || 'Task')) return true;
                if (String(valOf('oei-time')) !== String(item.oeiTime || 1)) return true;
                if (String(valOf('oei-comp')) !== String(item.oeiComp || 1)) return true;
                if (String(valOf('oei-coord')) !== String(item.oeiCoord || 1)) return true;
                const selectedCores = Array.from(document.querySelectorAll('.inspect-core-check:checked')).map(cb => cb.value).sort();
                const existingCores = (Array.isArray(item.coreIds) ? [...item.coreIds] : []).sort();
                if (JSON.stringify(selectedCores) !== JSON.stringify(existingCores)) return true;
                const activeDeps = (typeof activeInspectDependencies !== 'undefined' ? Array.from(activeInspectDependencies) : []).sort();
                const existingDeps = (Array.isArray(item.dependsOn) ? [...item.dependsOn] : []).sort();
                if (JSON.stringify(activeDeps) !== JSON.stringify(existingDeps)) return true;
            } else {
                const linked = Array.from(document.querySelectorAll('.inspect-core-link-check:checked')).map(cb => cb.value).sort();
                const existingLinked = (Array.isArray(item.linkedCores) ? [...item.linkedCores] : []).sort();
                if (JSON.stringify(linked) !== JSON.stringify(existingLinked)) return true;
            }
            return false;
        }

        function closeInspector(autoSaveIfDirty = true) { 
            if (typeof closeCelestialDatePicker === 'function') closeCelestialDatePicker();
            const panel = document.getElementById('inspector-panel');
            if (!panel || panel.classList.contains('hidden')) return;

            if (autoSaveIfDirty && isInspectorDirty()) {
                saveInspection(true); // silent auto-save to protect work
            }

            panel.classList.add('hidden'); 
            if (typeof window !== 'undefined') window.lastOpenedId = null;
            if (document.activeElement && typeof document.activeElement.blur === 'function') {
                document.activeElement.blur();
            }
            highlightNode(null, false);
        }

        function saveInspection(silent = false) {
            const id = document.getElementById('inspect-id').value;
            const type = document.getElementById('inspect-type').value;
            const item = type === 'task' ? state.tasks.find(t => t.id === id) : state.cores.find(c => c.id === id);
            if (!item) return;

            let selectedCoreIds = null;
            let newDependsOn = null;
            if (type === 'task') {
                selectedCoreIds = Array.from(document.querySelectorAll('.inspect-core-check:checked')).map(cb => cb.value);
                if (selectedCoreIds.length === 0) { showToast("Task needs a core.", "fa-warning", "text-red-400"); return; }
                newDependsOn = Array.from(activeInspectDependencies);
                if (wouldCreateCycle(item.id, newDependsOn)) {
                    showToast("Cannot save: Adding these prerequisites creates a dependency cycle.", "fa-ban", "text-red-400");
                    return;
                }
            }

            const preSaveBlocked = new Map(state.tasks.map(t => [t.id, isTaskBlocked(t)]));

            item.title = document.getElementById('inspect-title').value.trim() || item.title;
            item.category = document.getElementById('inspect-category').value;
            item.desc = document.getElementById('inspect-desc').value;
            const prevStatus = item.status;
            item.status = document.getElementById('inspect-progress-status').value;
            if (item.status !== 'Completed' && item.sprintCompleted) {
                delete item.sprintCompleted;
            }
            if (type === 'task') {
                if (item.status === 'Completed') {
                    if (prevStatus !== 'Completed') {
                        item.absorbed = true;
                        item.absorbedAt = new Date().toISOString();
                        item.sprintCompleted = (state.sprint && state.sprint.number) ? state.sprint.number : null;
                        const parentCore = state.cores.find(c => item.coreIds && item.coreIds.includes(c.id));
                        if (parentCore) {
                            item.iteration = item.iteration || parentCore.currentIteration || 1;
                            if (typeof window !== 'undefined' && typeof window.triggerAccretionImpactRipple === 'function') {
                                window.triggerAccretionImpactRipple(parentCore);
                            }
                        }
                    }
                } else {
                    item.absorbed = false;
                    delete item.absorbedAt;
                }
            }
            item.owner = document.getElementById('inspect-owner').value;
            item.stakeholder = document.getElementById('inspect-stakeholder').value;
            item.reviewDate = document.getElementById('inspect-review-date').value;
            item.endDate = document.getElementById('inspect-end-date').value;
            item.valAmount = document.getElementById('inspect-val-amount').value;
            item.valUnit = document.getElementById('inspect-val-unit').value;
            item.valType = document.getElementById('inspect-val-type').value;

            if (type === 'task') {
                item.lastTouchedAt = new Date().toISOString();
                item.phase = document.getElementById('inspect-phase').value;
                item.type = document.getElementById('inspect-task-type').value;
                item.oeiTime = parseInt(document.getElementById('oei-time').value);
                item.oeiComp = parseInt(document.getElementById('oei-comp').value);
                item.oeiCoord = parseInt(document.getElementById('oei-coord').value);
                const oeiData = calculateOEI();
                item.oeiFib = oeiData.fib;
                item.coreIds = selectedCoreIds;
                item.dependsOn = newDependsOn;

                item.tags = Array.from(document.querySelectorAll('#inspect-tags-container .inspect-tag-badge'))
                    .map(el => el.getAttribute('data-tag'))
                    .filter(Boolean);

                const branchEl = document.getElementById('inspect-git-branch');
                if (branchEl) item.gitBranch = branchEl.value.trim() || null;
                const commitEl = document.getElementById('inspect-git-commit');
                if (commitEl) item.gitCommit = commitEl.value.trim() || null;

            } else {
                const oldLinks = item.linkedCores || [];
                const newLinks = Array.from(document.querySelectorAll('.inspect-core-link-check:checked')).map(cb => cb.value);
                
                const added = newLinks.filter(id => !oldLinks.includes(id));
                const removed = oldLinks.filter(id => !newLinks.includes(id));
                item.linkedCores = newLinks;

                added.forEach(linkId => {
                    const c = state.cores.find(core => core.id === linkId);
                    if (c) {
                        if (!c.linkedCores) c.linkedCores = [];
                        if (!c.linkedCores.includes(item.id)) c.linkedCores.push(item.id);
                    }
                });
                removed.forEach(linkId => {
                    const c = state.cores.find(core => core.id === linkId);
                    if (c && c.linkedCores) {
                        c.linkedCores = c.linkedCores.filter(id => id !== item.id);
                    }
                });
            }

            const unblockedTasks = evaluateTaskUnblocking(preSaveBlocked);

            saveWorkspace(); updateCoreUILists(); restartSimulation(0.05); if(isListView) renderListView(); 
            if (!silent) {
                closeInspector(false);
                showToast("Saved.", "fa-save", "text-sky-400");
            }

            triggerUnblockPing(unblockedTasks);
        }

        function initiateDelete() {
            pendingDeleteId = document.getElementById('inspect-id').value;
            pendingDeleteType = document.getElementById('inspect-type').value;
            pendingDeleteOrphans = [];

            let titleStr = document.getElementById('inspect-title').value || "Unnamed Item";
            let html = `<p>Are you sure you want to delete <strong>${escapeHtml(titleStr)}</strong>?</p>`;

            if (pendingDeleteType === 'core') {
                const orphanTasks = state.tasks.filter(t => Array.isArray(t.coreIds) && t.coreIds.length === 1 && t.coreIds[0] === pendingDeleteId);
                pendingDeleteOrphans = orphanTasks;
                
                if (orphanTasks.length > 0) {
                    html += `<div class="bg-rose-950/40 p-3 rounded border border-rose-900/60 mt-3 text-rose-200">
                        <p class="font-bold mb-1"><i class="fa-solid fa-link-slash mr-1"></i> Cascading Delete Warning</p>
                        <p class="mb-2 text-xs">This core is the only anchor for ${orphanTasks.length} orbiter(s). They will also be deleted:</p>
                        <ul class="list-disc pl-5 text-xs text-rose-300">`;
                    
                    const maxDisplay = 5;
                    orphanTasks.slice(0, maxDisplay).forEach(t => { html += `<li>${escapeHtml(t.title)}</li>`; });
                    if (orphanTasks.length > maxDisplay) html += `<li>...and ${orphanTasks.length - maxDisplay} more.</li>`;
                    html += `</ul></div>`;
                }
            }

            document.getElementById('delete-modal-title').innerText = `Delete ${pendingDeleteType === 'core' ? 'Core' : 'Orbiter'}`;
            document.getElementById('delete-modal-body').innerHTML = html;
            
            const modal = document.getElementById('delete-confirm-modal');
            modal.classList.remove('hidden');
            setTimeout(() => document.getElementById('delete-modal-content').classList.remove('scale-95'), 10);
        }

        function cancelDelete() {
            document.getElementById('delete-modal-content').classList.add('scale-95');
            setTimeout(() => document.getElementById('delete-confirm-modal').classList.add('hidden'), 200);
            pendingDeleteId = null;
            pendingDeleteType = null;
            pendingDeleteOrphans = [];
        }

        function executeDelete() {
            apogeeUndoSnapshot = JSON.stringify({ cores: state.cores, tasks: state.tasks, sprint: state.sprint, sprintHistory: state.sprintHistory });
            const preSaveBlocked = new Map(state.tasks.map(t => [t.id, isTaskBlocked(t)]));
            const wasCore = (pendingDeleteType === 'core');

            let msg = "";
            if (wasCore) {
                const coreName = state.cores.find(c => c.id === pendingDeleteId)?.title || "Core";
                state.cores = state.cores.filter(c => c.id !== pendingDeleteId);
                
                state.cores.forEach(c => {
                    if (c.linkedCores) c.linkedCores = c.linkedCores.filter(id => id !== pendingDeleteId);
                });

                state.tasks = state.tasks.filter(t => {
                    t.coreIds = (Array.isArray(t.coreIds) ? t.coreIds : []).filter(cid => cid !== pendingDeleteId);
                    return t.coreIds.length > 0;
                });

                const remainingIds = new Set(state.tasks.map(t => t.id));
                state.tasks.forEach(t => {
                    if (t.dependsOn) {
                        t.dependsOn = t.dependsOn.filter(depId => remainingIds.has(depId));
                    }
                });

                msg = `Deleted '${escapeHtml(coreName)}'`;
                if(pendingDeleteOrphans.length > 0) msg += ` and ${pendingDeleteOrphans.length} orphaned task(s).`;

            } else {
                const taskName = state.tasks.find(t => t.id === pendingDeleteId)?.title || "Task";
                state.tasks = state.tasks.filter(t => t.id !== pendingDeleteId);
                
                state.tasks.forEach(t => {
                    if (t.dependsOn && t.dependsOn.includes(pendingDeleteId)) {
                        t.dependsOn = t.dependsOn.filter(id => id !== pendingDeleteId);
                    }
                });
                msg = `Deleted task '${escapeHtml(taskName)}'.`;
            }

            // If a core and its orbits were deleted leaving the workspace empty, reset sprint to Sprint 1
            if (state.cores.length === 0 && state.tasks.length === 0) {
                state.sprint = createDefaultSprint();
                state.sprintHistory = [];
                updateSprintUI();
            }

            cancelDelete();
            closeInspector();
            
            const unblockedTasks = evaluateTaskUnblocking(preSaveBlocked);
            
            saveWorkspace();
            updateCoreUILists();
            restartSimulation();
            if(isListView) renderListView();

            const container = document.getElementById('toast-container');
            const toast = document.createElement('div');
            toast.className = `toast-enter bg-slate-800 border border-slate-600 text-white px-4 py-3 rounded shadow-lg flex items-center justify-between gap-4`;
            toast.innerHTML = `
                <div class="flex items-center gap-3">
                    <i class="fa-solid fa-trash text-slate-400 text-lg"></i>
                    <span class="text-sm font-medium">${msg}</span>
                </div>
                <button onclick="triggerUndo(this)" class="bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold px-3 py-1.5 rounded transition-colors border border-slate-500 flex items-center gap-1 shrink-0">
                    <i class="fa-solid fa-rotate-left"></i> Undo
                </button>
            `;
            container.appendChild(toast);
            
            requestAnimationFrame(() => {
                toast.classList.remove('toast-enter');
                toast.classList.add('toast-active');
            });

            if(apogeeUndoTimeout) clearTimeout(apogeeUndoTimeout);
            apogeeUndoTimeout = setTimeout(() => {
                apogeeUndoSnapshot = null;
                toast.classList.replace('toast-active', 'toast-leave');
                setTimeout(() => toast.remove(), 300);
            }, 6000);

            triggerUnblockPing(unblockedTasks);
            if (wasCore) setTimeout(zoomToFit, 100);
        }

        function triggerUndo(btnElement) {
            if(apogeeUndoSnapshot) {
                const parsed = JSON.parse(apogeeUndoSnapshot);
                state.cores = parsed.cores;
                state.tasks = parsed.tasks;
                if (parsed.sprint) state.sprint = parsed.sprint;
                if (parsed.sprintHistory) state.sprintHistory = parsed.sprintHistory;
                updateSprintUI();
                apogeeUndoSnapshot = null;
                if(apogeeUndoTimeout) clearTimeout(apogeeUndoTimeout);
                
                saveWorkspace();
                updateCoreUILists();
                restartSimulation();
                if(isListView) renderListView();
                showToast("Action undone successfully.", "fa-rotate-left", "text-emerald-400");
                
                const toast = btnElement.closest('div.flex.items-center.justify-between');
                if(toast) {
                    toast.classList.replace('toast-active', 'toast-leave');
                    setTimeout(() => toast.remove(), 300);
                }
                setTimeout(zoomToFit, 100);
            }
        }

        function renderUpdatesList(item) {
            const listEl = document.getElementById('inspect-updates-list');
            if (!item.updates || item.updates.length === 0) { listEl.innerHTML = '<span class="text-slate-500 italic">No updates yet.</span>'; return; }
            listEl.innerHTML = item.updates.map(u => `<div class="bg-slate-900 p-2 rounded border border-slate-700"><span class="text-sky-400 font-bold block mb-1">${new Date(u.date).toLocaleString([], {dateStyle:'short', timeStyle:'short'})}</span>${escapeHtml(u.text)}</div>`).join("");
            listEl.scrollTop = listEl.scrollHeight;
        }

        function addUpdateLog() {
            const textEl = document.getElementById('inspect-new-update');
            const text = textEl.value.trim();
            if (!text) return;
            const id = document.getElementById('inspect-id').value;
            const item = document.getElementById('inspect-type').value === 'task' ? state.tasks.find(t => t.id === id) : state.cores.find(c => c.id === id);
            if (item) {
                if (!item.updates) item.updates = [];
                item.updates.push({ date: new Date().toISOString(), text });
                textEl.value = ''; saveWorkspace(); renderUpdatesList(item);
            }
        }

        function openWorkflowSettings() {
            closeAllNavModals();
            const modal = document.getElementById('workflow-settings-modal');
            if (modal) modal.classList.remove('hidden');
            const catIn = document.getElementById('new-category-input');
            const statIn = document.getElementById('new-status-input');
            const typeIn = document.getElementById('new-type-input');
            if (catIn) catIn.value = '';
            if (statIn) statIn.value = '';
            if (typeIn) typeIn.value = '';
            switchWorkflowTab((typeof currentWorkflowTab !== 'undefined' ? currentWorkflowTab : (typeof window !== 'undefined' ? window.currentWorkflowTab : null)) || 'structures');
        }

        function closeWorkflowSettings() {
            const modal = document.getElementById('workflow-settings-modal');
            if (!modal || modal.classList.contains('hidden')) return;
            modal.classList.add('hidden');
            updateWorkflowDropdowns();
            restartSimulation();
            if (typeof isListView !== 'undefined' && isListView && typeof renderListView === 'function') {
                renderListView();
            }
        }

        function handleWorkflowTypeIconChange(selectEl) {
            const previewEl = document.getElementById('new-type-icon-preview');
            if (selectEl.value === 'custom') {
                const applyCustomIcon = (customIcon) => {
                    if (customIcon && customIcon.trim()) {
                        let clean = customIcon.trim().replace(/[^a-z0-9-]/gi, '').toLowerCase();
                        if (!clean) clean = 'clipboard-list';
                        if (!clean.startsWith('fa-')) clean = 'fa-' + clean;
                        let opt = Array.from(selectEl.options).find(o => o.value === clean);
                        if (!opt) {
                            opt = document.createElement('option');
                            opt.value = clean;
                            opt.textContent = clean;
                            selectEl.insertBefore(opt, selectEl.lastElementChild);
                        }
                        selectEl.value = clean;
                        if (previewEl) previewEl.className = `fa-solid ${clean}`;
                    } else {
                        selectEl.value = 'fa-clipboard-list';
                        if (previewEl) previewEl.className = 'fa-solid fa-clipboard-list';
                    }
                };
                const openPromptFn = (typeof window !== 'undefined' && typeof window.openCelestialPrompt === 'function') ? window.openCelestialPrompt : null;
                if (openPromptFn) {
                    openPromptFn({
                        title: 'Custom FontAwesome Icon',
                        subtitle: 'Enter a FontAwesome v6 solid icon class',
                        label: 'Enter FontAwesome icon class (e.g. fa-compass, fa-database, fa-bell):',
                        icon: 'fa-icons',
                        defaultValue: 'fa-compass',
                        placeholder: 'fa-compass',
                        confirmText: 'Apply Icon',
                        confirmIcon: 'fa-check',
                        closeModals: false,
                        onConfirm: applyCustomIcon,
                        onCancel: () => applyCustomIcon(null)
                    });
                }
            } else {
                if (previewEl) previewEl.className = `fa-solid ${selectEl.value}`;
            }
        }

        function renderWorkflowSettingsLists() {
            if (!state.workflow) {
                state.workflow = {
                    categories: ['Engineering', 'Design', 'Marketing', 'Product'],
                    statuses: ['Not Started', 'In Progress', 'On Hold', 'Blocked', 'Completed', 'Cancelled'],
                    types: [
                        { name: 'Task', icon: 'fa-clipboard-list' },
                        { name: 'Bug', icon: 'fa-bug' },
                        { name: 'Feature', icon: 'fa-star' },
                        { name: 'Story', icon: 'fa-book-open' }
                    ]
                };
            }
            if (!Array.isArray(state.workflow.categories)) state.workflow.categories = ['Engineering', 'Design', 'Marketing', 'Product'];
            if (!Array.isArray(state.workflow.statuses)) state.workflow.statuses = ['Not Started', 'In Progress', 'On Hold', 'Blocked', 'Completed', 'Cancelled'];
            if (!Array.isArray(state.workflow.types)) state.workflow.types = [
                { name: 'Task', icon: 'fa-clipboard-list' },
                { name: 'Bug', icon: 'fa-bug' },
                { name: 'Feature', icon: 'fa-star' },
                { name: 'Story', icon: 'fa-book-open' }
            ];

            const catCount = document.getElementById('settings-categories-count');
            const statCount = document.getElementById('settings-statuses-count');
            const typeCount = document.getElementById('settings-types-count');
            if (catCount) catCount.textContent = state.workflow.categories.length;
            if (statCount) statCount.textContent = state.workflow.statuses.length;
            if (typeCount) typeCount.textContent = state.workflow.types.length;

            const escapeTxt = (t) => String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');

            const isOnlyCat = state.workflow.categories.length <= 1;
            const catList = document.getElementById('settings-categories-list');
            if (catList) {
                catList.innerHTML = state.workflow.categories.map((c, i) => 
                    `<div class="group flex items-center justify-between bg-slate-900/80 hover:bg-slate-900 px-3 py-2 rounded-lg border border-slate-700/60 hover:border-slate-600 transition-colors text-xs">
                        <div class="flex items-center gap-2 min-w-0 flex-1 mr-2">
                            <span class="w-2 h-2 rounded-full bg-sky-400 shrink-0"></span>
                            <span class="text-slate-200 font-medium truncate" title="${escapeTxt(c)}">${escapeTxt(c)}</span>
                        </div>
                        ${isOnlyCat ? `<span class="text-[10px] text-slate-500 italic px-1 shrink-0" title="At least one category is required">Required</span>` : `<button onclick="removeWorkflowItem('categories', ${i})" title="Remove category" class="text-slate-400 hover:text-rose-400 p-1 rounded hover:bg-rose-500/10 transition-colors shrink-0"><i class="fa-solid fa-trash-can text-xs"></i></button>`}
                    </div>`
                ).join('') || '<div class="text-center py-6 text-slate-500 text-xs italic">No categories</div>';
            }

            const isOnlyStat = state.workflow.statuses.length <= 1;
            const statusColors = {
                'Completed': 'bg-emerald-400',
                'In Progress': 'bg-sky-400',
                'Blocked': 'bg-rose-400',
                'On Hold': 'bg-amber-400',
                'Cancelled': 'bg-slate-500',
                'Not Started': 'bg-slate-400'
            };
            const statList = document.getElementById('settings-statuses-list');
            if (statList) {
                statList.innerHTML = state.workflow.statuses.map((s, i) => {
                    const dotColor = statusColors[s] || 'bg-indigo-400';
                    return `<div class="group flex items-center justify-between bg-slate-900/80 hover:bg-slate-900 px-3 py-2 rounded-lg border border-slate-700/60 hover:border-slate-600 transition-colors text-xs">
                        <div class="flex items-center gap-2 min-w-0 flex-1 mr-2">
                            <span class="w-2 h-2 rounded-full ${dotColor} shrink-0"></span>
                            <span class="text-slate-200 font-medium truncate" title="${escapeTxt(s)}">${escapeTxt(s)}</span>
                        </div>
                        ${isOnlyStat ? `<span class="text-[10px] text-slate-500 italic px-1 shrink-0" title="At least one status is required">Required</span>` : `<button onclick="removeWorkflowItem('statuses', ${i})" title="Remove status" class="text-slate-400 hover:text-rose-400 p-1 rounded hover:bg-rose-500/10 transition-colors shrink-0"><i class="fa-solid fa-trash-can text-xs"></i></button>`}
                    </div>`;
                }).join('') || '<div class="text-center py-6 text-slate-500 text-xs italic">No statuses</div>';
            }

            const isOnlyType = state.workflow.types.length <= 1;
            const typeList = document.getElementById('settings-types-list');
            if (typeList) {
                typeList.innerHTML = state.workflow.types.map((t, i) => 
                    `<div class="group flex items-center justify-between bg-slate-900/80 hover:bg-slate-900 px-3 py-2 rounded-lg border border-slate-700/60 hover:border-slate-600 transition-colors text-xs">
                        <div class="flex items-center gap-2.5 min-w-0 flex-1 mr-2">
                            <div class="w-6 h-6 rounded bg-slate-800 border border-slate-700 flex items-center justify-center text-sky-400 shrink-0">
                                <i class="fa-solid ${escapeTxt(t.icon || 'fa-tag')} text-xs"></i>
                            </div>
                            <span class="text-slate-200 font-medium truncate" title="${escapeTxt(t.name)}">${escapeTxt(t.name)}</span>
                        </div>
                        ${isOnlyType ? `<span class="text-[10px] text-slate-500 italic px-1 shrink-0" title="At least one task type is required">Required</span>` : `<button onclick="removeWorkflowItem('types', ${i})" title="Remove task type" class="text-slate-400 hover:text-rose-400 p-1 rounded hover:bg-rose-500/10 transition-colors shrink-0"><i class="fa-solid fa-trash-can text-xs"></i></button>`}
                    </div>`
                ).join('') || '<div class="text-center py-6 text-slate-500 text-xs italic">No task types</div>';
            }
        }

        function addWorkflowItem(listName, inputId) {
            const input = document.getElementById(inputId);
            const val = input ? input.value.trim() : '';
            const label = listName === 'categories' ? 'Category' : 'Status';
            if (!val) {
                showToast(`Please enter a ${label.toLowerCase()} name.`, "fa-triangle-exclamation", "text-amber-400");
                return;
            }
            if (state.workflow[listName].some(item => item.toLowerCase() === val.toLowerCase())) {
                showToast(`${label} "${val}" already exists.`, "fa-triangle-exclamation", "text-amber-400");
                return;
            }
            state.workflow[listName].push(val);
            if (input) input.value = '';
            saveWorkspace();
            renderWorkflowSettingsLists();
            updateWorkflowDropdowns();
            showToast(`${label} "${val}" added.`, "fa-check", "text-emerald-400");
        }
        
        function addTypeItem() {
            const nameInput = document.getElementById('new-type-input');
            const iconSelect = document.getElementById('new-type-icon');
            const name = nameInput ? nameInput.value.trim() : '';
            let icon = iconSelect ? iconSelect.value.trim() : 'fa-clipboard-list';
            if (!icon || icon === 'custom') icon = 'fa-clipboard-list';
            
            if (!name) {
                showToast("Please enter a task type name.", "fa-triangle-exclamation", "text-amber-400");
                return;
            }
            if (state.workflow.types.some(t => t.name.toLowerCase() === name.toLowerCase())) {
                showToast(`Task type "${name}" already exists.`, "fa-triangle-exclamation", "text-amber-400");
                return;
            }
            state.workflow.types.push({ name, icon });
            if (nameInput) nameInput.value = '';
            saveWorkspace();
            renderWorkflowSettingsLists();
            updateWorkflowDropdowns();
            showToast(`Task type "${name}" added.`, "fa-check", "text-emerald-400");
        }

        function removeWorkflowItem(listName, index) {
            const label = listName === 'categories' ? 'category' : listName === 'statuses' ? 'status' : 'task type';
            if (state.workflow[listName].length <= 1) {
                showToast(`Cannot remove the only remaining ${label}.`, "fa-triangle-exclamation", "text-amber-400");
                return;
            }
            const removed = state.workflow[listName].splice(index, 1)[0];
            const removedName = typeof removed === 'object' ? removed.name : removed;
            saveWorkspace();
            renderWorkflowSettingsLists();
            updateWorkflowDropdowns();
            showToast(`Removed ${label} "${removedName}".`, "fa-trash-can", "text-slate-400");
        }

        function resetWorkflowDefaults() {
            const performReset = () => {
                state.workflow = {
                    categories: ['Engineering', 'Design', 'Marketing', 'Product'],
                    statuses: ['Not Started', 'In Progress', 'On Hold', 'Blocked', 'Completed', 'Cancelled'],
                    types: [
                        { name: 'Task', icon: 'fa-clipboard-list' },
                        { name: 'Bug', icon: 'fa-bug' },
                        { name: 'Feature', icon: 'fa-star' },
                        { name: 'Story', icon: 'fa-book-open' }
                    ]
                };
                saveWorkspace();
                renderWorkflowSettingsLists();
                updateWorkflowDropdowns();
                showToast("Workflow settings reset to defaults.", "fa-arrow-rotate-left", "text-sky-400");
            };

            if (typeof window !== 'undefined' && typeof window.openCelestialConfirm === 'function') {
                window.openCelestialConfirm({
                    title: 'Reset Workflow Defaults',
                    subtitle: 'WORKFLOW CUSTOMISER',
                    message: 'Reset categories, statuses, and task types to default settings?',
                    icon: 'fa-arrow-rotate-left',
                    confirmText: 'Reset Defaults',
                    confirmIcon: 'fa-arrow-rotate-left',
                    danger: true,
                    onConfirm: performReset
                });
                return;
            }
            if (!confirm("Reset categories, statuses, and task types to default settings?")) return;
            performReset();
        }


if (typeof window !== "undefined") {
    window.renderMoonsList = renderMoonsList;
    window.addMoonFromInput = addMoonFromInput;
    window.toggleMoonInInspector = toggleMoonInInspector;
    window.toggleMoonOnCanvas = toggleMoonOnCanvas;
    window.deleteMoon = deleteMoon;
    window.autoGenerateMoonsWithAI = autoGenerateMoonsWithAI;
    window.renderInspectTags = renderInspectTags;
    window.addTagFromInput = addTagFromInput;
    window.removeInspectTag = removeInspectTag;
    window.closeInspector = closeInspector;
    window.saveInspection = saveInspection;
    window.initiateDelete = initiateDelete;
    window.cancelDelete = cancelDelete;
    window.executeDelete = executeDelete;
    window.triggerUndo = triggerUndo;
    window.renderUpdatesList = renderUpdatesList;
    window.addUpdateLog = addUpdateLog;
    window.openWorkflowSettings = openWorkflowSettings;
    window.closeWorkflowSettings = closeWorkflowSettings;
    window.handleWorkflowTypeIconChange = handleWorkflowTypeIconChange;
    window.renderWorkflowSettingsLists = renderWorkflowSettingsLists;
    window.addWorkflowItem = addWorkflowItem;
    window.addTypeItem = addTypeItem;
    window.removeWorkflowItem = removeWorkflowItem;
    window.resetWorkflowDefaults = resetWorkflowDefaults;
    window.switchSpecTab = switchSpecTab;
    window.toggleSpecWideMode = toggleSpecWideMode;
    window.formatSpec = formatSpec;
    window.insertSpecTemplate = insertSpecTemplate;
    window.handlePromoteChecklistToMoons = handlePromoteChecklistToMoons;
    window.isInspectorDirty = isInspectorDirty;
}

export {
    renderMoonsList,
    addMoonFromInput,
    toggleMoonInInspector,
    toggleMoonOnCanvas,
    deleteMoon,
    autoGenerateMoonsWithAI,
    renderInspectTags,
    addTagFromInput,
    removeInspectTag,
    closeInspector,
    saveInspection,
    initiateDelete,
    cancelDelete,
    executeDelete,
    triggerUndo,
    renderUpdatesList,
    addUpdateLog,
    openWorkflowSettings,
    closeWorkflowSettings,
    handleWorkflowTypeIconChange,
    renderWorkflowSettingsLists,
    addWorkflowItem,
    addTypeItem,
    removeWorkflowItem,
    resetWorkflowDefaults,
    switchSpecTab,
    toggleSpecWideMode,
    formatSpec,
    insertSpecTemplate,
    handlePromoteChecklistToMoons,
    isInspectorDirty
};

