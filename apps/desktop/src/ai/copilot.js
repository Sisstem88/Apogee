/**
 * AI Copilot: Google Gemini API & Local Offline Orbital Heuristics Engine.
 */
import { state } from "../core/state.js";
import { escapeHtml, showToast, getCoreIterations } from "../core/utils.js";
import { getCachedSecret, setSecretValue, fetchWithTimeout, isSessionOnlySecrets, setSessionOnlySecrets, getTauriInvoker } from "../bridge/platform.js";

/* --- GEMINI AI SETTINGS & UTILITIES --- */
function getGeminiApiKey() {
    return getCachedSecret('gemini_api_key') || '';
}

function getGeminiModel() {
    return localStorage.getItem('apogee_gemini_model') || 'gemini-2.5-flash';
}

function openAiSettings() {
    closeAllNavModals();
    const modal = document.getElementById('ai-settings-modal');
    if (!modal) return;
    const key = getGeminiApiKey();
    const model = getGeminiModel();
    document.getElementById('gemini-api-key-input').value = key;
    document.getElementById('gemini-model-select').value = model;
    const sessCb = document.getElementById('gemini-session-only-toggle');
    if (sessCb) {
        sessCb.checked = isSessionOnlySecrets();
        const wrap = sessCb.closest('.web-secret-storage-row');
        if (wrap) wrap.classList.toggle('hidden', !!getTauriInvoker());
    }
    document.getElementById('ai-test-result').classList.add('hidden');
    updateAiBadge();
    modal.classList.remove('hidden');
}

function closeAiSettings() {
    const modal = document.getElementById('ai-settings-modal');
    if (modal) modal.classList.add('hidden');
}

function toggleApiKeyVisibility() {
    const input = document.getElementById('gemini-api-key-input');
    const icon = document.getElementById('api-key-eye-icon');
    if (input.type === 'password') {
        input.type = 'text';
        icon.className = 'fa-solid fa-eye-slash';
    } else {
        input.type = 'password';
        icon.className = 'fa-solid fa-eye';
    }
}

function clearApiKey() {
    const input = document.getElementById('gemini-api-key-input');
    input.value = '';
    input.focus();
}

async function saveAiSettings() {
    const key = document.getElementById('gemini-api-key-input').value.trim();
    const model = document.getElementById('gemini-model-select').value;
    const sessCb = document.getElementById('gemini-session-only-toggle');
    if (sessCb && !getTauriInvoker()) {
        setSessionOnlySecrets(!!sessCb.checked);
    }

    await setSecretValue('gemini_api_key', key || null);
    localStorage.setItem('apogee_gemini_model', model);

    updateAiBadge();
    closeAiSettings();
    showToast(key ? "Gemini AI settings saved!" : "API Key removed.", "fa-wand-magic-sparkles", key ? "text-sky-400" : "text-slate-400");
}

function updateAiBadge() {
    const key = getGeminiApiKey();
    const badge = document.getElementById('ai-key-badge');
    const statusIndicator = document.getElementById('ai-status-indicator');

    if (badge) {
        if (key) {
            badge.className = 'w-2 h-2 rounded-full bg-emerald-400 shadow-sm shadow-emerald-500/50 transition-colors shrink-0';
            badge.title = 'Gemini API key configured';
        } else {
            badge.className = 'w-2 h-2 rounded-full bg-slate-500 transition-colors shrink-0';
            badge.title = 'No Gemini API key configured (Local heuristics active)';
        }
    }
    if (statusIndicator) {
        if (key) {
            statusIndicator.className = 'text-xs px-2.5 py-0.5 rounded-full font-medium bg-emerald-950/70 border border-emerald-700/60 text-emerald-400 flex items-center gap-1.5';
            statusIndicator.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span> Configured';
        } else {
            statusIndicator.className = 'text-xs px-2.5 py-0.5 rounded-full font-medium bg-amber-950/70 border border-amber-700/60 text-amber-400 flex items-center gap-1.5';
            statusIndicator.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span> Not Configured';
        }
    }
}

async function testGeminiConnection() {
    const keyInput = document.getElementById('gemini-api-key-input');
    const modelSelect = document.getElementById('gemini-model-select');
    const resultBox = document.getElementById('ai-test-result');
    const testBtn = document.getElementById('btn-test-ai');

    if (isAppOffline()) {
        if (resultBox) {
            resultBox.className = 'text-xs p-3 rounded-lg border bg-amber-950/40 border-amber-700/60 text-amber-300';
            resultBox.innerHTML = '<i class="fa-solid fa-satellite-dish mr-1.5"></i> Offline / Air-Gapped mode is active. Disable Offline Mode to test the Gemini API.';
            resultBox.classList.remove('hidden');
        }
        return;
    }

    const key = keyInput.value.trim();
    const model = modelSelect.value;

    if (!key) {
        resultBox.className = 'text-xs p-3 rounded-lg border bg-amber-950/40 border-amber-700/60 text-amber-300';
        resultBox.innerHTML = '<i class="fa-solid fa-triangle-exclamation mr-1.5"></i> Please enter an API key first.';
        resultBox.classList.remove('hidden');
        return;
    }

    const originalHtml = testBtn.innerHTML;
    testBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Testing...';
    testBtn.disabled = true;
    resultBox.classList.add('hidden');

    try {
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
        const payload = {
            contents: [{ parts: [{ text: "Respond with the single word 'OK'." }] }]
        };
        const res = await fetchWithTimeout(apiUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': key
            },
            body: JSON.stringify(payload)
        }, 12000);
        const data = await res.json().catch(() => ({}));

        if (res.ok && data.candidates && data.candidates.length > 0) {
            resultBox.className = 'text-xs p-3 rounded-lg border bg-emerald-950/40 border-emerald-700/60 text-emerald-300';
            resultBox.innerHTML = `<i class="fa-solid fa-circle-check mr-1.5"></i> Connected successfully with <strong>${escapeHtml(model)}</strong>!`;
            resultBox.classList.remove('hidden');
        } else {
            const msg = data.error?.message || (res.status + ' ' + res.statusText);
            resultBox.className = 'text-xs p-3 rounded-lg border bg-rose-950/40 border-rose-700/60 text-rose-300';
            resultBox.innerHTML = `<i class="fa-solid fa-circle-xmark mr-1.5"></i> Connection failed: ${escapeHtml(msg)}`;
            resultBox.classList.remove('hidden');
        }
    } catch (err) {
        resultBox.className = 'text-xs p-3 rounded-lg border bg-rose-950/40 border-rose-700/60 text-rose-300';
        resultBox.innerHTML = `<i class="fa-solid fa-circle-xmark mr-1.5"></i> Network error: ${escapeHtml(err?.message || String(err))}`;
        resultBox.classList.remove('hidden');
    } finally {
        testBtn.innerHTML = originalHtml;
        testBtn.disabled = false;
    }
}

function updateCoreUILists() {
    const activeCoresLocal = (state.cores || []).filter(c => c.status !== 'Archived');
    const addList = document.getElementById('core-selection-list');
    if (!addList) return;
    if (activeCoresLocal.length === 0) {
        addList.innerHTML = '<span class="text-xs text-slate-500 italic">Create an active core first.</span>';
        return;
    }
    const currentlyChecked = new Set(Array.from(addList.querySelectorAll('.form-core-check:checked')).map(cb => cb.value));
    addList.innerHTML = activeCoresLocal.map((c, i) => {
        const isChecked = currentlyChecked.size > 0 ? currentlyChecked.has(c.id) : (i === 0);
        return `<label class="cursor-pointer"><input type="checkbox" class="form-core-check sr-only peer" value="${escapeHtml(c.id)}" ${isChecked ? 'checked' : ''}><div class="px-3 py-1 rounded-full text-xs font-semibold bg-slate-800 text-slate-400 border border-slate-600 peer-checked:bg-slate-600 peer-checked:border-slate-400 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-sky-400 transition-all shadow-sm">${escapeHtml(c.title)}</div></label>`;
    }).join("");
}

function updateWorkflowDropdowns() {
    const catHtml = state.workflow.categories.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    const typeHtml = state.workflow.types.map(t => `<option value="${escapeHtml(t.name)}">${escapeHtml(t.name)}</option>`).join('');
    const statHtml = state.workflow.statuses.map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');

    document.getElementById('core-category').innerHTML = catHtml;
    document.getElementById('task-category').innerHTML = catHtml;
    document.getElementById('task-create-type').innerHTML = typeHtml;

    document.getElementById('inspect-category').innerHTML = catHtml;
    document.getElementById('inspect-task-type').innerHTML = typeHtml;
    document.getElementById('inspect-progress-status').innerHTML = statHtml;

    const tmplHtml = '<option value="">No Blueprint</option>' + (state.taskTemplates || []).map(t => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join('');
    const tmplSelect = document.getElementById('task-template-select');
    if (tmplSelect) tmplSelect.innerHTML = tmplHtml;

    const quickTmplSelect = document.getElementById('quick-add-template');
    if (quickTmplSelect) quickTmplSelect.innerHTML = tmplHtml;
    const quickTypeSelect = document.getElementById('quick-add-type');
    if (quickTypeSelect) quickTypeSelect.innerHTML = typeHtml;
}

let highlightRafId = null;
let lastHighlightState = null;

function highlightNode(id, isHovering, type) {
    if (highlightRafId) {
        cancelAnimationFrame(highlightRafId);
        highlightRafId = null;
    }

    if (!isHovering) {
        lastHighlightState = null;
        if (currentSearchQuery) {
            applySearchFilter();
        } else {
            d3.selectAll('.core-node-group').classed('dim', false).classed('highlight', false);
            d3.selectAll('.task-node-group').classed('dim', false).classed('highlight', false);
            d3.selectAll('.core-connector').classed('active', false).classed('dim', false);
            d3.selectAll('.multi-core-connector').classed('active', false).classed('dim', false);
            d3.selectAll('.task-connector').classed('active', false).classed('dim', false);
            d3.selectAll('.task-pulse').classed('active', false).classed('dim', false);
        }
        return;
    }

    if (lastHighlightState === id) return;
    lastHighlightState = id;

    highlightRafId = requestAnimationFrame(() => {
        highlightRafId = null;
        d3.selectAll('.core-node-group').classed('dim', true);
        d3.selectAll('.task-node-group').classed('dim', true);
        d3.selectAll('.core-connector').classed('dim', true).classed('active', false);
        d3.selectAll('.multi-core-connector').classed('dim', true).classed('active', false);
        d3.selectAll('.task-connector').classed('dim', true).classed('active', false);
        d3.selectAll('.task-pulse').classed('dim', true).classed('active', false);

        if (type === 'core') {
            const core = state.cores.find(c => c.id === id);
            if (!core) return;
            const links = core.linkedCores || [];

            d3.select(`#g-${id}`).classed('dim', false).classed('highlight', true);
            links.forEach(lId => d3.select(`#g-${lId}`).classed('dim', false).classed('highlight', true));
            state.cores.forEach(c => {
                if (c.linkedCores && c.linkedCores.includes(id)) d3.select(`#g-${c.id}`).classed('dim', false).classed('highlight', true);
            });

            d3.selectAll('.core-connector').classed('active', d => d.source.id === id || d.target.id === id).classed('dim', d => !(d.source.id === id || d.target.id === id));
            d3.selectAll('.multi-core-connector').classed('active', d => d.target.id === id).classed('dim', d => d.target.id !== id);
            state.tasks.forEach(t => {
                if (t.coreIds && t.coreIds.includes(id)) {
                    d3.select(`#g-${t.id}`).classed('dim', false).classed('highlight', true);
                }
            });
        } else if (type === 'task') {
            const task = state.tasks.find(t => t.id === id);
            if (!task) return;

            d3.select(`#g-${id}`).classed('dim', false).classed('highlight', true);

            (Array.isArray(task.coreIds) ? task.coreIds : []).forEach(cId => {
                d3.select(`#g-${cId}`).classed('dim', false).classed('highlight', true);
                d3.selectAll('.core-connector').filter(d => d.source.id === cId || d.target.id === cId).classed('active', true).classed('dim', false);
            });

            d3.selectAll('.multi-core-connector').classed('active', d => d.source.id === id).classed('dim', d => d.source.id !== id);

            const outgoingDeps = task.dependsOn || [];
            outgoingDeps.forEach(depId => d3.select(`#g-${depId}`).classed('dim', false).classed('highlight', true));

            const incomingDeps = state.tasks.filter(t => (t.dependsOn || []).includes(id)).map(t => t.id);
            incomingDeps.forEach(depId => d3.select(`#g-${depId}`).classed('dim', false).classed('highlight', true));

            d3.selectAll('.task-connector').classed('active', d => d.source.id === id || d.target.id === id).classed('dim', d => !(d.source.id === id || d.target.id === id));
            d3.selectAll('.task-pulse').classed('active', d => d.source.id === id || d.target.id === id).classed('dim', d => !(d.source.id === id || d.target.id === id));
        }
    });
}

let activeFacet = 'all';

function setFilterFacet(facet) {
    activeFacet = facet;
    if (typeof window !== 'undefined') window.activeFacet = facet;
    const buttons = ['all', 'inner', 'blocked', 'urgent'];
    const hoverMap = {
        all: 'hover:text-sky-300',
        inner: 'hover:text-sky-300',
        blocked: 'hover:text-rose-300',
        urgent: 'hover:text-amber-300'
    };
    buttons.forEach(b => {
        const el = document.getElementById(`facet-btn-${b}`);
        if (!el) return;
        if (b === facet) {
            el.className = 'filter-facet-pill bg-sky-500/20 text-sky-300 border border-sky-500/50 shadow-sm';
        } else {
            el.className = `filter-facet-pill bg-slate-800/80 text-slate-400 border border-slate-700 ${hoverMap[b] || 'hover:text-white'} hover:bg-slate-700`;
        }
    });
    applySearchFilter();
}

function matchesFilter(item, isCore) {
    // Check Facet
    if (activeFacet === 'inner') {
        if (!isCore && (item.phase !== 'inner' || item.status === 'Completed' || item.status === 'Cancelled' || item.status === 'Archived')) return false;
        if (isCore) {
            const hasInner = state.tasks.some(t => t.coreIds && t.coreIds.includes(item.id) && t.phase === 'inner' && t.status !== 'Completed' && t.status !== 'Cancelled' && t.status !== 'Archived');
            if (!hasInner) return false;
        }
    } else if (activeFacet === 'blocked') {
        if (item.status === 'Completed' || item.status === 'Cancelled' || item.status === 'Archived') return false;
        const isBlocked = item.status === 'Blocked' || (!isCore && isTaskBlocked(item));
        if (!isBlocked) return false;
    } else if (activeFacet === 'urgent') {
        if (item.status === 'Completed' || item.status === 'Cancelled' || item.status === 'Archived') return false;
        const urgency = getUrgencyClass(item);
        if (!urgency) return false;
    }

    // Check Query (Deep search across title, desc, category, owner, status, type)
    const query = currentSearchQuery.toLowerCase().trim();
    if (!query) return true;

    const fields = [
        item.title || '',
        item.desc || '',
        item.category || '',
        item.owner || '',
        item.status || '',
        item.type || '',
        ...(Array.isArray(item.tags) ? item.tags : [])
    ];
    return fields.some(f => f.toLowerCase().includes(query));
}

function applySearchFilter() {
    const query = currentSearchQuery.toLowerCase().trim();
    const clearBtn = document.getElementById('clear-search-btn');
    const noMatchesEl = document.getElementById('search-no-matches');
    const radarDot = document.getElementById('radar-active-dot');
    const hasFilter = query !== '' || activeFacet !== 'all';

    if (clearBtn) {
        clearBtn.classList.toggle('hidden', query === '');
    }
    if (radarDot) {
        radarDot.classList.toggle('hidden', !hasFilter);
    }

    if (!hasFilter) {
        if (noMatchesEl) noMatchesEl.classList.add('hidden');
        d3.selectAll('.core-node-group').classed('dim', false).classed('highlight', false);
        d3.selectAll('.task-node-group').classed('dim', false).classed('highlight', false);
        d3.selectAll('.core-connector').classed('dim', false).classed('active', false);
        d3.selectAll('.task-connector').classed('dim', false).classed('active', false);
        d3.selectAll('.task-pulse').classed('dim', false).classed('active', false);
        if (isListView) renderListView();
        return;
    }

    let matchCount = 0;

    d3.selectAll('.core-node-group').each(function (d) {
        const isMatch = matchesFilter(d, true);
        if (isMatch) matchCount++;
        d3.select(this).classed('highlight', isMatch).classed('dim', !isMatch);
    });

    d3.selectAll('.task-node-group').each(function (d) {
        const isMatch = matchesFilter(d, false);
        if (isMatch) matchCount++;
        d3.select(this).classed('highlight', isMatch).classed('dim', !isMatch);
    });

    d3.selectAll('.core-connector').classed('dim', true).classed('active', false);
    d3.selectAll('.task-connector').classed('dim', true).classed('active', false);
    d3.selectAll('.task-pulse').classed('dim', true).classed('active', false);

    if (matchCount === 0 && !isListView) {
        if (noMatchesEl) noMatchesEl.classList.remove('hidden');
    } else {
        if (noMatchesEl) noMatchesEl.classList.add('hidden');
    }

    if (isListView) renderListView();
}

function calculateOEI() {
    const time = parseInt(document.getElementById('oei-time').value) || 1;
    const comp = parseInt(document.getElementById('oei-comp').value) || 1;
    const coord = parseInt(document.getElementById('oei-coord').value) || 1;
    const raw = time + comp + coord;
    let fib = 1, icon = '🛰️', name = 'Low Orbit', desc = 'Minutes, one person, easy';

    if (raw >= 21) { fib = 13; icon = '🌌'; name = 'Beyond the Heliopause'; desc = 'Multi-week, project-level — consider splitting it up'; }
    else if (raw >= 17) { fib = 8; icon = '☄️'; name = 'Interstellar'; desc = 'The better part of a week, heavy coordination'; }
    else if (raw >= 12) { fib = 5; icon = '🌑'; name = 'Deep Space'; desc = 'Multi-day, real complexity, several people'; }
    else if (raw >= 8) { fib = 3; icon = '🚀'; name = 'Escape Velocity'; desc = 'Half a day+, a bit of complexity or chasing'; }
    else if (raw >= 5) { fib = 2; icon = '🌍'; name = 'Stable Orbit'; desc = 'A few hours, mostly self-contained'; }

    document.getElementById('oei-raw').innerText = raw;
    document.getElementById('oei-fib-badge').innerText = fib + ' pts';
    document.getElementById('oei-icon').innerText = icon;
    document.getElementById('oei-tier-name').innerText = name;
    document.getElementById('oei-desc').innerText = desc;
    return { raw, fib, name };
}

let lastOpenedId = null;
let lastOpenedTime = 0;

function updateInspectorMultiCoreStatus() {
    const statusEl = document.getElementById('inspect-task-multicore-status');
    if (!statusEl) return;
    const checkedCores = Array.from(document.querySelectorAll('.inspect-core-check:checked')).map(cb => cb.value);
    if (checkedCores.length > 1) {
        const primaryCore = state.cores.find(c => c.id === checkedCores[0]);
        const secondaryCores = checkedCores.slice(1).map(cid => state.cores.find(c => c.id === cid)?.title).filter(Boolean);
        statusEl.innerHTML = `
                    <i class="fa-solid fa-satellite-dish text-purple-400 mt-0.5 shrink-0"></i>
                    <div>
                        <div class="font-bold text-purple-200">Multi-Core Satellite Active</div>
                        <div class="text-[10px] text-slate-300 mt-0.5">
                            Primary Orbit: <span class="text-sky-300 font-semibold">${escapeHtml(primaryCore?.title || 'Core 1')}</span> • Gravitational Tether: <span class="text-purple-300 font-semibold">${escapeHtml(secondaryCores.join(', '))}</span>
                        </div>
                    </div>
                `;
        statusEl.classList.remove('hidden');
    } else {
        statusEl.classList.add('hidden');
    }
}

function openInspector(data, type) {
    if (!data) return;
    const now = Date.now();
    const lastId = (typeof window !== 'undefined' && window.lastOpenedId !== undefined) ? window.lastOpenedId : lastOpenedId;
    const lastTime = (typeof window !== 'undefined' && window.lastOpenedTime !== undefined) ? window.lastOpenedTime : lastOpenedTime;
    if (lastId === data.id && (now - lastTime) < 200) return;
    lastOpenedId = data.id;
    lastOpenedTime = now;
    if (typeof window !== 'undefined') {
        window.lastOpenedId = data.id;
        window.lastOpenedTime = now;
    }

    const panel = document.getElementById('inspector-panel');
    panel.classList.remove('hidden');

    document.getElementById('inspect-id').value = data.id;
    document.getElementById('inspect-type').value = type;
    document.getElementById('inspect-title').value = data.title || '';
    document.getElementById('inspect-category').value = data.category || (state.workflow.categories.length > 0 ? state.workflow.categories[0] : '');
    document.getElementById('inspect-desc').value = data.desc || '';
    document.getElementById('inspect-progress-status').value = data.status || (state.workflow.statuses.length > 0 ? state.workflow.statuses[0] : 'Not Started');
    document.getElementById('inspect-owner').value = data.owner || '';
    document.getElementById('inspect-stakeholder').value = data.stakeholder || '';
    document.getElementById('inspect-review-date').value = data.reviewDate || '';
    document.getElementById('inspect-end-date').value = data.endDate || '';
    document.getElementById('inspect-val-amount').value = data.valAmount || '';
    document.getElementById('inspect-val-unit').value = data.valUnit || 'Hours';
    document.getElementById('inspect-val-type').value = data.valType || 'Spent';
    document.getElementById('inspect-created-date').innerText = `Created: ${data.createdAt ? new Date(data.createdAt).toLocaleDateString() : 'Unknown'}`;

    if (typeof switchSpecTab === 'function') {
        switchSpecTab('edit');
    }
    const gitRow = document.getElementById('inspect-git-row');
    const branchEl = document.getElementById('inspect-git-branch');
    const commitEl = document.getElementById('inspect-git-commit');
    if (type === 'task') {
        if (gitRow) gitRow.classList.remove('hidden');
        if (branchEl) branchEl.value = data.gitBranch || '';
        if (commitEl) commitEl.value = data.gitCommit || '';
    } else {
        if (gitRow) gitRow.classList.add('hidden');
        if (branchEl) branchEl.value = '';
        if (commitEl) commitEl.value = '';
    }

    const authorLabel = document.getElementById('inspect-author-label');
    const modifiedTime = document.getElementById('inspect-modified-time');
    if (authorLabel) {
        const author = (data.lastModifiedBy && data.lastModifiedBy.name) || data.owner || (data.createdBy && data.createdBy.name) || 'Team Member';
        authorLabel.textContent = `Author: ${author}`;
    }
    if (modifiedTime) {
        const lastTime = data.lastTouchedAt || data.createdAt;
        modifiedTime.textContent = lastTime ? ('Modified: ' + new Date(lastTime).toLocaleDateString()) : '';
    }

    if (type === 'task') {
        renderInspectorBlockerWell(data);
        renderInspectorEventHorizon(data);
        activeInspectDependencies = new Set(data.dependsOn || []);
        document.getElementById('inspect-task-fields').classList.remove('hidden');
        document.getElementById('inspect-core-fields').classList.add('hidden');

        document.getElementById('inspect-phase').value = data.phase;
        document.getElementById('inspect-task-type').value = data.type || (state.workflow.types.length > 0 ? state.workflow.types[0].name : '');
        document.getElementById('inspect-task-cores-list').innerHTML = state.cores.filter(c => c.status !== 'Archived').map(c => `<label class="cursor-pointer"><input type="checkbox" onchange="updateInspectorMultiCoreStatus()" class="inspect-core-check sr-only peer" value="${escapeHtml(c.id)}" ${(Array.isArray(data.coreIds) && data.coreIds.includes(c.id)) ? 'checked' : ''}><div class="px-3 py-1 rounded-full text-xs font-semibold bg-slate-800 text-slate-400 border border-slate-600 peer-checked:bg-slate-600 peer-checked:border-slate-400 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-sky-400 transition-all">${escapeHtml(c.title)}</div></label>`).join("");
        updateInspectorMultiCoreStatus();

        document.getElementById('oei-time').value = data.oeiTime || 1;
        document.getElementById('oei-comp').value = data.oeiComp || 1;
        document.getElementById('oei-coord').value = data.oeiCoord || 1;
        calculateOEI();

        document.getElementById('inspect-depends-search').value = '';
        document.getElementById('inspect-depends-search').oninput = () => renderDependsList(data);
        renderDependsList(data);
        renderMoonsList(data);
        const newMoonInput = document.getElementById('inspect-new-moon-title');
        if (newMoonInput) newMoonInput.value = '';
        renderInspectTags(data);
        const newTagInput = document.getElementById('inspect-new-tag');
        if (newTagInput) newTagInput.value = '';

    } else {
        renderInspectorBlockerWell(null);
        renderInspectorEventHorizon(null);
        document.getElementById('inspect-task-fields').classList.add('hidden');
        document.getElementById('inspect-core-fields').classList.remove('hidden');

        const otherCores = state.cores.filter(c => c.id !== data.id && c.status !== 'Archived');
        const links = data.linkedCores || [];
        document.getElementById('inspect-core-links-list').innerHTML = otherCores.map(c => `<label class="cursor-pointer"><input type="checkbox" class="inspect-core-link-check sr-only peer" value="${escapeHtml(c.id)}" ${links.includes(c.id) ? 'checked' : ''}><div class="px-3 py-1 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-400 border border-slate-600 peer-checked:bg-slate-600 peer-checked:border-slate-400 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-sky-400 transition-all">${escapeHtml(c.title)}</div></label>`).join("");
        if (typeof updateSoloCoreButtonUI === 'function') {
            updateSoloCoreButtonUI(data.id);
        }
        renderCoreAccretionList(data);
    }
    renderUpdatesList(data);
}

function renderCoreAccretionList(core) {
    const section = document.getElementById('inspect-core-accretion-section');
    const badge = document.getElementById('inspect-core-iteration-badge');
    const list = document.getElementById('inspect-core-accretion-list');
    if (!section || !badge || !list) return;

    const iterData = typeof getCoreIterations === 'function' ? getCoreIterations(core, state.tasks) : (typeof window.getCoreIterations === 'function' ? window.getCoreIterations(core, state.tasks) : null);
    if (!iterData) return;

    badge.innerHTML = iterData.isCoreCompleted ?
        `<i class="fa-solid fa-sun mr-1 text-amber-400"></i> Corona Sealed (100%)` :
        `<i class="fa-solid fa-arrows-rotate mr-1 text-sky-400"></i> Iteration ${Number(iterData.currentIteration) || 1} (${Math.round(iterData.overallProgress * 100)}%)`;

    if (iterData.iterations.length === 0 || iterData.totalTasks === 0) {
        list.innerHTML = `<div class="text-[11px] text-slate-500 italic p-2 text-center bg-slate-900/50 rounded border border-slate-800">No orbiters assigned to this core yet.</div>`;
        return;
    }

    let html = '';
    iterData.iterations.forEach(it => {
        const isCurrent = (it.iteration === iterData.currentIteration);
        html += `<div class="p-2.5 rounded-lg border ${it.isSealed ? 'bg-amber-950/20 border-amber-500/40' : (isCurrent ? 'bg-sky-950/30 border-sky-500/40' : 'bg-slate-900/50 border-slate-700/60')}">
                    <div class="flex items-center justify-between text-xs mb-1.5">
                        <span class="font-bold flex items-center gap-1.5 ${it.isSealed ? 'text-amber-300' : 'text-sky-300'}">
                            <i class="fa-solid ${it.isSealed ? 'fa-circle-check text-amber-400' : 'fa-circle-notch fa-spin text-sky-400'}"></i>
                            Iteration ${Number(it.iteration) || 1}
                        </span>
                        <span class="text-[10px] tabular-nums text-slate-400">${Number(it.completed) || 0}/${Number(it.total) || 0} Absorbed (${Math.round(it.progress * 100)}%)</span>
                    </div>`;

        if (it.tasks.length === 0) {
            html += `<div class="text-[10px] text-slate-500 italic">No tasks in this iteration.</div>`;
        } else {
            html += `<div class="space-y-1.5 mt-2">`;
            it.tasks.forEach(t => {
                const isAbsorbed = (t.status === 'Completed');
                const pts = Number(t.oeiFib) || 1;
                html += `<div class="flex items-center justify-between gap-2 p-1.5 rounded bg-slate-900/80 border border-slate-800 text-[11px]">
                            <div class="flex items-center gap-1.5 truncate">
                                <i class="fa-solid ${isAbsorbed ? 'fa-circle-check text-emerald-400' : 'fa-circle-dot text-sky-400'} text-[10px]"></i>
                                <span class="truncate ${isAbsorbed ? 'text-slate-300 line-through' : 'text-slate-200'}" title="${escapeHtml(t.title)}">${escapeHtml(t.title)}</span>
                            </div>
                            <div class="flex items-center gap-1 shrink-0">
                                <span class="text-[9px] px-1.5 py-0.5 rounded tabular-nums font-medium bg-slate-800 text-slate-400">${pts}pt</span>
                                ${isAbsorbed ? `
                                <button type="button" data-eject-task-id="${escapeHtml(t.id)}" class="core-eject-btn px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-950/80 text-indigo-300 border border-indigo-600/50 hover:bg-indigo-900 hover:text-white transition-all cursor-pointer" title="Eject back into active orbit">
                                    <i class="fa-solid fa-arrow-up-from-bracket mr-0.5"></i> Eject
                                </button>` : `
                                <span class="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-sky-950 text-sky-300 border border-sky-600/40">In Orbit</span>
                                `}
                            </div>
                        </div>`;
            });
            html += `</div>`;
        }

        html += `</div>`;
    });

    list.innerHTML = html;
    if (!list._delegatedEjectClick) {
        list._delegatedEjectClick = true;
        list.addEventListener('click', (e) => {
            const btn = e.target.closest('.core-eject-btn');
            if (!btn) return;
            ejectTaskFromCore(btn.dataset.ejectTaskId);
        });
    }
}

function ejectTaskFromCore(taskId) {
    const task = (state.tasks || []).find(t => t.id === taskId);
    if (!task) return;
    task.status = 'In Progress';
    task.absorbed = false;
    delete task.absorbedAt;
    task.lastTouchedAt = new Date().toISOString();
    task.updates = task.updates || [];
    task.updates.push({ date: new Date().toISOString(), text: "Ejected from core back into active orbit." });

    const core = state.cores.find(c => task.coreIds && task.coreIds.includes(c.id));
    if (core && core.status === 'Completed') {
        core.status = 'In Progress';
    }

    if (typeof saveWorkspace === 'function') saveWorkspace();
    else if (typeof window !== 'undefined' && typeof window.saveWorkspace === 'function') window.saveWorkspace();

    if (typeof restartSimulation === 'function') restartSimulation(0.1);
    else if (typeof window !== 'undefined' && typeof window.restartSimulation === 'function') window.restartSimulation(0.1);

    if (typeof isListView !== 'undefined' && isListView && typeof renderListView === 'function') renderListView();
    else if (typeof window !== 'undefined' && typeof window.renderListView === 'function' && window.isListView) window.renderListView();

    showToast(`Orbiter "${task.title}" ejected into active orbit!`, "fa-rocket", "text-sky-400");
    if (core) openInspector(core, 'core');
}

if (typeof window !== 'undefined') {
    window.ejectTaskFromCore = ejectTaskFromCore;
}

function renderInspectorBlockerWell(data) {
    const container = document.getElementById('inspect-blocker-well-card');
    if (!container) return;
    if (!data || data.status === 'Completed' || data.status === 'Cancelled') {
        container.classList.add('hidden');
        container.innerHTML = '';
        return;
    }
    const well = getBlockerWellInfo(data.id);
    if (!well.isWell) {
        container.classList.add('hidden');
        container.innerHTML = '';
        return;
    }

    container.classList.remove('hidden');
    const isSuper = well.isSupermassive;
    const badgeBg = isSuper ? 'bg-purple-950/80 border-purple-500/60 text-purple-200' : 'bg-rose-950/80 border-rose-500/60 text-rose-200';
    const iconColor = isSuper ? 'text-purple-400' : 'text-rose-400';

    container.innerHTML = `
                <div class="p-3.5 bg-gradient-to-br from-rose-950/60 via-slate-900/95 to-purple-950/50 border border-rose-500/50 rounded-xl space-y-3 shadow-2xl backdrop-blur-md">
                    <div class="flex items-center justify-between gap-2">
                        <div class="flex items-center gap-2 font-bold text-xs ${iconColor}">
                            <i class="fa-solid fa-atom text-sm animate-spin" style="animation-duration: 8s;"></i>
                            <span>${isSuper ? 'Supermassive Blocker Well' : 'Gravitational Blocker Well'}</span>
                        </div>
                        <span class="px-2 py-0.5 rounded-full border text-[10px] font-bold ${badgeBg}">
                            ${well.blockedCount} Satellites Trapped (${well.dragPoints} pts)
                        </span>
                    </div>
                    <p class="text-[11px] text-slate-300 leading-relaxed">
                        This satellite is a primary bottleneck. It exerts high gravitational drag across your orbital system. Resolving it auto-promotes downstream tasks into free orbits.
                    </p>
                    <div class="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                        ${well.blockedTasks.map(bt => `
                            <div class="flex items-center justify-between text-[11px] bg-slate-950/80 border border-slate-800 rounded px-2.5 py-1.5">
                                <div class="truncate pr-2">
                                    <span class="text-slate-200 font-medium">${escapeHtml(bt.title)}</span>
                                </div>
                                <div class="flex items-center gap-2 shrink-0">
                                    <span class="text-[9px] font-semibold text-sky-400 uppercase tracking-wider">${escapeHtml(bt.phase)} orbit</span>
                                    <button type="button" data-well-action="locate" data-task-id="${escapeHtml(bt.id)}" title="Locate on Canvas" class="well-action-btn text-slate-400 hover:text-white transition-colors">
                                        <i class="fa-solid fa-crosshairs text-[10px]"></i>
                                    </button>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                    <div class="flex items-center gap-2 pt-1">
                        <button type="button" data-well-action="resolve" data-task-id="${escapeHtml(data.id)}" class="well-action-btn flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs py-1.5 px-2.5 rounded-lg shadow-lg transition-all flex items-center justify-center gap-1.5 hover:shadow-emerald-500/25">
                            <i class="fa-solid fa-check"></i> Mark Completed (Dissolve Well)
                        </button>
                        <button type="button" data-well-action="elevate" data-task-id="${escapeHtml(data.id)}" class="well-action-btn bg-slate-800 hover:bg-slate-700 border border-slate-600 text-sky-300 hover:text-sky-200 font-semibold text-xs py-1.5 px-2.5 rounded-lg transition-all flex items-center justify-center gap-1" title="Elevate to Focus Orbit (Inner)">
                            <i class="fa-solid fa-bullseye"></i> Focus
                        </button>
                    </div>
                </div>
            `;
            const containerEl = document.getElementById('inspect-blocker-well-card');
            if (containerEl && !containerEl._delegatedWellClick) {
                containerEl._delegatedWellClick = true;
                containerEl.addEventListener('click', (e) => {
                    const btn = e.target.closest('.well-action-btn');
                    if (!btn) return;
                    const tid = btn.dataset.taskId;
                    const act = btn.dataset.wellAction;
                    if (act === 'locate' && typeof focusNodeOnCanvas === 'function') focusNodeOnCanvas(tid);
                    else if (act === 'resolve' && typeof quickResolveBlocker === 'function') quickResolveBlocker(tid);
                    else if (act === 'elevate' && typeof elevateBlockerToFocus === 'function') elevateBlockerToFocus(tid);
                });
            }
}

function renderDependsList(task) {
    const listEl = document.getElementById('inspect-task-depends-list');
    if (!listEl) return;
    const searchInput = document.getElementById('inspect-depends-search');
    const search = searchInput ? searchInput.value.toLowerCase().trim() : '';

    const otherTasks = state.tasks.filter(t => t.id !== task.id);
    const html = otherTasks.map(t => {
        if (search && !t.title.toLowerCase().includes(search)) return '';
        const isChecked = activeInspectDependencies.has(t.id);
        return `<label class="flex items-center gap-2 cursor-pointer hover:bg-slate-800 p-1.5 rounded transition-colors"><input type="checkbox" class="inspect-depends-check bg-slate-900 border-slate-600 rounded text-sky-500 focus:ring-sky-500 w-3 h-3 cursor-pointer" data-id="${escapeHtml(t.id)}" ${isChecked ? 'checked' : ''}><span class="text-xs text-slate-300 truncate">${escapeHtml(t.title)}</span></label>`;
    }).join('');

    listEl.innerHTML = html || '<span class="text-[10px] text-slate-500 italic p-1">No matching tasks.</span>';

    listEl.querySelectorAll('.inspect-depends-check').forEach(cb => {
        cb.onchange = (e) => {
            const depId = e.target.getAttribute('data-id');
            if (e.target.checked) {
                activeInspectDependencies.add(depId);
            } else {
                activeInspectDependencies.delete(depId);
            }
        };
    });
}

/* --- 9. NATIVE .APOGEE FILE SYSTEM & OFFLINE CO-PILOT ENGINE --- */

// --- OFFLINE MODE ENGINE ---
function isAppOffline() {
    return isOfflineMode || !navigator.onLine;
}

function setOfflineMode(enabled) {
    isOfflineMode = !!enabled;
    localStorage.setItem('apogee_offline_mode', isOfflineMode ? 'true' : 'false');
    updateOfflineUI();
    if (isOfflineMode) {
        showToast("Air-Gapped / Offline Mode Active — Zero network calls, local heuristics active", "fa-satellite-dish", "text-amber-400");
    } else {
        showToast("Online Mode Active — Network connectivity re-enabled", "fa-wifi", "text-emerald-400");
        if (typeof window !== 'undefined' && typeof window.flushOfflineQueue === 'function') {
            window.flushOfflineQueue();
        }
    }
}

function toggleOfflineMode() {
    setOfflineMode(!isOfflineMode);
}

function updateOfflineUI() {
    const offline = isAppOffline();
    const btn = document.getElementById('btn-offline-mode');
    if (btn) {
        if (offline) {
            btn.className = "flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-amber-950/80 text-amber-300 border border-amber-500/50 hover:bg-amber-900 shadow-sm transition-all cursor-pointer";
            btn.innerHTML = `<i class="fa-solid fa-satellite-dish text-[9px] text-amber-400"></i><span class="hidden lg:inline">Offline</span>`;
            btn.title = isOfflineMode ? "Air-Gapped Offline Mode is manually active (Click to toggle Online)" : "Network disconnected (Click to toggle)";
        } else {
            btn.className = "flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-slate-800/80 text-emerald-400 border border-emerald-500/40 hover:bg-slate-700 shadow-sm transition-all cursor-pointer";
            btn.innerHTML = `<i class="fa-solid fa-wifi text-[9px] text-emerald-400"></i><span class="hidden lg:inline">Online</span>`;
            btn.title = "Connected to network (Click to toggle Offline Mode)";
        }
    }
    const settingsToggle = document.getElementById('offline-mode-toggle');
    if (settingsToggle) {
        settingsToggle.checked = isOfflineMode;
    }
    const aiStatusIndicator = document.getElementById('ai-status-indicator');
    if (aiStatusIndicator) {
        if (offline) {
            aiStatusIndicator.textContent = "Offline (Local Heuristics Active)";
            aiStatusIndicator.className = "text-xs px-2.5 py-0.5 rounded-full font-medium bg-amber-950/80 text-amber-300 border border-amber-500/40";
        } else {
            updateAiBadge();
        }
    }
}

let _offlineModeInitialized = false;
function initOfflineMode() {
    if (_offlineModeInitialized) return;
    _offlineModeInitialized = true;
    isOfflineMode = localStorage.getItem('apogee_offline_mode') === 'true';
    updateOfflineUI();
    window.addEventListener('online', () => updateOfflineUI());
    window.addEventListener('offline', () => updateOfflineUI());
}

// --- LOCAL ORBITAL HEURISTICS COPILOT (OFFLINE REPLACEMENT FOR CLOUD AI) ---
function inferTaskTypeFromText(text = '') {
    const low = text.toLowerCase();
    if (/\b(bug|fix|error|crash|broken|issue)\b/.test(low)) return 'Bug';
    if (/\b(feature|build|implement|add|create|api|integration)\b/.test(low)) return 'Feature';
    if (/\b(story|user|research|design|review|plan|scope)\b/.test(low)) return 'Story';
    return 'Task';
}

function generateKickoffTasksLocally(coreTitle, category, coreDesc = '') {
    const cleanTitle = (coreTitle || 'Project Core').trim();
    const cleanDesc = (coreDesc || '').trim();
    const cat = (category || 'Engineering').toLowerCase();

    if (cleanDesc) {
        const rawLines = cleanDesc
            .split(/\r?\n|(?<=[.!?])\s+/)
            .map(l => l.replace(/^[\s*\-•\d.)]+/, '').trim())
            .filter(l => l.length >= 6);

        if (rawLines.length >= 2) {
            const limited = rawLines.slice(0, 6);
            return limited.map((line, idx) => {
                const title = line.length > 78 ? line.slice(0, 75).trimEnd() + '...' : line;
                const phase = idx === 0 ? 'inner' : (idx === limited.length - 1 && limited.length >= 3 ? 'outer' : 'middle');
                return {
                    title,
                    desc: line.length > 78 ? line : `Derived from Core brief for ${cleanTitle}.`,
                    type: inferTaskTypeFromText(line),
                    phase,
                    oeiFib: idx === 0 ? 3 : 2
                };
            });
        }
    }

    const contextNote = cleanDesc ? `Context: ${cleanDesc}` : '';
    if (cat.includes('design')) {
        return [
            { title: `Design System & Component Tokens for ${cleanTitle}`, desc: contextNote, type: 'Task', phase: 'inner', oeiFib: 3 },
            { title: `Wireframes & High-Fidelity Canvas Flow`, desc: contextNote, type: 'Feature', phase: 'middle', oeiFib: 5 },
            { title: `Interactive Micro-Interactions & Transitions`, desc: '', type: 'Task', phase: 'middle', oeiFib: 2 },
            { title: `Accessibility Audit & Design Handoff Review`, desc: '', type: 'Story', phase: 'outer', oeiFib: 2 }
        ];
    } else if (cat.includes('product') || cat.includes('marketing')) {
        return [
            { title: `Scope Definition & Success Metrics for ${cleanTitle}`, desc: contextNote, type: 'Story', phase: 'inner', oeiFib: 3 },
            { title: `Feature Roadmap & User Journey Mapping`, desc: contextNote, type: 'Feature', phase: 'middle', oeiFib: 5 },
            { title: `Stakeholder Alignment & Beta Feedback Strategy`, desc: '', type: 'Task', phase: 'middle', oeiFib: 3 },
            { title: `Launch Announcement & Analytics Instrumentation`, desc: '', type: 'Story', phase: 'outer', oeiFib: 2 }
        ];
    } else {
        return [
            { title: `Foundation & Technical Architecture for ${cleanTitle}`, desc: contextNote, type: 'Feature', phase: 'inner', oeiFib: 5 },
            { title: `Core Logic Implementation & Model Wiring`, desc: contextNote, type: 'Feature', phase: 'middle', oeiFib: 5 },
            { title: `Error Boundaries, Edge Cases & Telemetry`, desc: '', type: 'Task', phase: 'middle', oeiFib: 3 },
            { title: `Automated Regression Suite & Release Verification`, desc: '', type: 'Task', phase: 'outer', oeiFib: 2 }
        ];
    }
}

function estimateTaskOeLocally(title = '', desc = '', type = '') {
    const text = (title + ' ' + desc + ' ' + type).toLowerCase();
    let time = 2, comp = 2, coord = 1;

    if (/refactor|architecture|database|migration|protocol|security|concurrency|engine|infrastructure|kernel|tauri/.test(text)) {
        comp = 5;
        time = 5;
    } else if (/api|integration|backend|algorithm|pipeline|service|auth|filesystem/.test(text)) {
        comp = 3;
        time = 3;
    } else if (/bug|fix|typo|color|css|style|text|button|label|icon/.test(text)) {
        comp = 1;
        time = 1;
    }

    if (/stakeholder|client|meeting|cross-team|review|compliance|launch|release|contract|partner/.test(text)) {
        coord = 5;
    } else if (/align|sync|design review|pr|team|feedback|presentation/.test(text)) {
        coord = 3;
    }

    return { time, comp, coord };
}

function generateChecklistMoonsLocally(title = '', desc = '', type = '') {
    const text = (title + ' ' + desc).toLowerCase();
    if (text.includes('bug') || type === 'Bug') {
        return [
            "Reproduce issue & record telemetry profile",
            "Isolate root cause & prepare fix branch",
            "Write automated regression test",
            "Verify fix across all display viewports"
        ];
    }
    if (text.includes('design') || text.includes('ui') || type === 'Design') {
        return [
            "Research layout patterns & celestial aesthetics",
            "Draft high-fidelity vectors & state variants",
            "Color contrast & dark mode token validation",
            "Implement stylesheet classes & responsive check"
        ];
    }
    return [
        "Review specification & acceptance criteria",
        "Implement primary component functionality",
        "Handle boundary conditions & error fallback",
        "Peer code review & deployment sign-off"
    ];
}


async function autoEstimateOEI() {
    const title = document.getElementById('inspect-title').value || "";
    const desc = document.getElementById('inspect-desc').value || "";
    const type = document.getElementById('inspect-task-type').value || "";

    if (!title) {
        showToast("Please enter a task title first.", "fa-warning", "text-amber-400");
        return;
    }

    const apiKey = getGeminiApiKey();
    const isOffline = typeof window.isAppOffline === 'function' ? window.isAppOffline() : false;
    if (isOffline || !apiKey) {
        const est = estimateTaskOeLocally(title, desc, type);
        document.getElementById('oei-time').value = est.time;
        document.getElementById('oei-comp').value = est.comp;
        document.getElementById('oei-coord').value = est.coord;
        if (typeof window.calculateOEI === 'function') window.calculateOEI();
        showToast(isOffline ? "Estimated OEi with Local Orbital Heuristics (Offline Mode)" : "Estimated OEi with Local Orbital Heuristics", "fa-satellite-dish", "text-amber-300");
        return;
    }

    const btn = document.getElementById('btn-auto-oei');
    const originalHtml = btn.innerHTML;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Thinking...';
    btn.disabled = true;
    btn.classList.add('opacity-50');

    try {
        const prompt = `You are an expert Agile project manager. Estimate the effort for this task. Task Title: '${title}'. Description: '${desc}'. Task Type: '${type}'. Provide realistic estimates for Time, Complexity, and Coordination using ONLY the allowed Fibonacci values: 1, 2, 3, 5, 8. Return ONLY a valid JSON object.`;

        const schema = {
            type: "OBJECT",
            properties: {
                "time": { "type": "INTEGER", "description": "Allowed values: 1, 2, 3, 5, or 8" },
                "comp": { "type": "INTEGER", "description": "Allowed values: 1, 2, 3, 5, or 8" },
                "coord": { "type": "INTEGER", "description": "Allowed values: 1, 2, 3, 5, or 8" }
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

        const response = await fetchWithTimeout(apiUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': apiKey
            },
            body: JSON.stringify(payload)
        }, 15000);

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
            const est = JSON.parse(jsonText);
            if (!est || typeof est !== 'object') throw new Error("Empty estimation object");

            const snapToFib = (val) => {
                const allowed = [1, 2, 3, 5, 8];
                if (allowed.includes(val)) return val;
                return allowed.reduce((prev, curr) => Math.abs(curr - val) < Math.abs(prev - val) ? curr : prev);
            };

            document.getElementById('oei-time').value = snapToFib(est.time || 1);
            document.getElementById('oei-comp').value = snapToFib(est.comp || 1);
            document.getElementById('oei-coord').value = snapToFib(est.coord || 1);

            if (typeof window.calculateOEI === 'function') window.calculateOEI();
            showToast("AI Effort Estimation applied!", "fa-wand-magic-sparkles", "text-sky-400");
        } else {
            throw new Error("Empty or safety-blocked API response");
        }
    } catch (err) {
        console.warn("AI Estimation Error, falling back to local heuristics:", err);
        const est = estimateTaskOeLocally(title, desc, type);
        document.getElementById('oei-time').value = est.time;
        document.getElementById('oei-comp').value = est.comp;
        document.getElementById('oei-coord').value = est.coord;
        if (typeof window.calculateOEI === 'function') window.calculateOEI();
        showToast("Cloud AI unavailable; applied Local Heuristic OEi estimate.", "fa-wand-magic-sparkles", "text-amber-300");
    } finally {
        btn.innerHTML = originalHtml;
        btn.disabled = false;
        btn.classList.remove('opacity-50');
    }
}

if (typeof window !== "undefined") {
    window.getGeminiApiKey = getGeminiApiKey;
    window.getGeminiModel = getGeminiModel;
    window.openAiSettings = openAiSettings;
    window.closeAiSettings = closeAiSettings;
    window.toggleApiKeyVisibility = toggleApiKeyVisibility;
    window.clearApiKey = clearApiKey;
    window.saveAiSettings = saveAiSettings;
    window.updateAiBadge = updateAiBadge;
    window.testGeminiConnection = testGeminiConnection;
    window.testAiConnection = testGeminiConnection;
    window.updateCoreUILists = updateCoreUILists;
    window.updateWorkflowDropdowns = updateWorkflowDropdowns;
    window.highlightNode = highlightNode;
    window.setFilterFacet = setFilterFacet;
    window.matchesFilter = matchesFilter;
    window.applySearchFilter = applySearchFilter;
    window.calculateOEI = calculateOEI;
    window.updateInspectorMultiCoreStatus = updateInspectorMultiCoreStatus;
    window.openInspector = openInspector;
    window.renderInspectorBlockerWell = renderInspectorBlockerWell;
    window.renderDependsList = renderDependsList;
    window.isAppOffline = isAppOffline;
    window.setOfflineMode = setOfflineMode;
    window.toggleOfflineMode = toggleOfflineMode;
    window.updateOfflineUI = updateOfflineUI;
    window.initOfflineMode = initOfflineMode;
    window.generateKickoffTasksLocally = generateKickoffTasksLocally;
    window.estimateTaskOeLocally = estimateTaskOeLocally;
    window.generateChecklistMoonsLocally = generateChecklistMoonsLocally;
    window.autoEstimateOEI = autoEstimateOEI;
}
export {
    getGeminiApiKey,
    getGeminiModel,
    openAiSettings,
    closeAiSettings,
    toggleApiKeyVisibility,
    clearApiKey,
    saveAiSettings,
    updateAiBadge,
    testGeminiConnection,
    updateCoreUILists,
    updateWorkflowDropdowns,
    highlightNode,
    setFilterFacet,
    matchesFilter,
    applySearchFilter,
    calculateOEI,
    updateInspectorMultiCoreStatus,
    openInspector,
    renderInspectorBlockerWell,
    renderDependsList,
    isAppOffline,
    setOfflineMode,
    toggleOfflineMode,
    updateOfflineUI,
    initOfflineMode,
    generateKickoffTasksLocally,
    estimateTaskOeLocally,
    generateChecklistMoonsLocally,
    autoEstimateOEI
};

