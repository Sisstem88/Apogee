/**
 * Apogee Git-Backed Team Sync Engine (Phase 3)
 * Provides canonical deterministic JSON formatting,
 * 3-way orbital task & core merging, external change auto-detection,
 * visual conflict inspection, and Git repository status integration.
 */
import { state } from "../core/state.js";
import { showToast, escapeHtml } from "../core/utils.js";
import { getApogeePayload, saveToApogeeFilePath } from "../core/native-file.js";

/**
 * Deterministic canonical JSON serializer.
 * Recursively sorts all object keys alphabetically,
 * stably sorts cores, tasks, moons by id,
 * stably sorts array values (tags, coreIds, dependsOn),
 * producing minimal, clean 1-line diffs in Git.
 */
export function canonicalJsonStringify(obj, indent = 2) {
    function normalize(val, keyContext = '') {
        if (val === null || val === undefined) {
            return null;
        }
        if (typeof val !== 'object') {
            return val;
        }
        if (Array.isArray(val)) {
            let arr = val.map(item => normalize(item, keyContext));
            if (keyContext === 'cores' || keyContext === 'tasks' || keyContext === 'moons') {
                arr.sort((a, b) => {
                    const idA = (a && a.id) ? String(a.id) : '';
                    const idB = (b && b.id) ? String(b.id) : '';
                    return idA.localeCompare(idB);
                });
            } else if (keyContext === 'dependsOn' || keyContext === 'tags' || keyContext === 'linkedCores' || keyContext === 'coreIds') {
                arr.sort((a, b) => String(a).localeCompare(String(b)));
            }
            return arr;
        }
        const sortedObj = {};
        const keys = Object.keys(val).sort();
        for (const k of keys) {
            sortedObj[k] = normalize(val[k], k);
        }
        return sortedObj;
    }

    const normalized = normalize(obj);
    return JSON.stringify(normalized, null, indent) + '\n';
}

/**
 * Three-Way Orbital Merge Engine.
 * Merges Base, Ours (local changes), and Theirs (remote / git pull).
 */
export function orbitalThreeWayMerge({ base, ours, theirs }) {
    if (!theirs || !theirs.state) {
        return { merged: ours, conflicts: [], hasChanges: false };
    }

    const baseState = (base && base.state) ? base.state : { cores: [], tasks: [] };
    const ourState = (ours && ours.state) ? ours.state : { cores: [], tasks: [] };
    const theirState = theirs.state;

    const baseCores = Array.isArray(baseState.cores) ? baseState.cores : [];
    const ourCores = Array.isArray(ourState.cores) ? ourState.cores : [];
    const theirCores = Array.isArray(theirState.cores) ? theirState.cores : [];

    const baseTasks = Array.isArray(baseState.tasks) ? baseState.tasks : [];
    const ourTasks = Array.isArray(ourState.tasks) ? ourState.tasks : [];
    const theirTasks = Array.isArray(theirState.tasks) ? theirState.tasks : [];

    const conflicts = [];

    // --- 1. MERGE CORES ---
    const baseCoreMap = new Map(baseCores.map(c => [c.id, c]));
    const ourCoreMap = new Map(ourCores.map(c => [c.id, c]));
    const theirCoreMap = new Map(theirCores.map(c => [c.id, c]));

    const allCoreIds = new Set([...baseCoreMap.keys(), ...ourCoreMap.keys(), ...theirCoreMap.keys()]);
    const mergedCores = [];

    for (const id of allCoreIds) {
        const inBase = baseCoreMap.get(id);
        const inOurs = ourCoreMap.get(id);
        const inTheirs = theirCoreMap.get(id);

        if (!inBase) {
            if (inOurs && inTheirs) {
                mergedCores.push({ ...inTheirs, ...inOurs });
            } else if (inOurs) {
                mergedCores.push({ ...inOurs });
            } else if (inTheirs) {
                mergedCores.push({ ...inTheirs });
            }
        } else {
            if (!inOurs && !inTheirs) {
                continue;
            } else if (!inOurs && inTheirs) {
                const remoteModified = JSON.stringify(inTheirs) !== JSON.stringify(inBase);
                if (remoteModified) {
                    mergedCores.push({ ...inTheirs });
                }
            } else if (inOurs && !inTheirs) {
                const localModified = JSON.stringify(inOurs) !== JSON.stringify(inBase);
                if (localModified) {
                    mergedCores.push({ ...inOurs });
                }
            } else {
                const coreMerged = { ...inBase };
                const allKeys = new Set([...Object.keys(inOurs), ...Object.keys(inTheirs)]);
                for (const k of allKeys) {
                    const bVal = inBase[k];
                    const oVal = inOurs[k];
                    const tVal = inTheirs[k];
                    if (JSON.stringify(oVal) === JSON.stringify(tVal)) {
                        coreMerged[k] = oVal;
                    } else if (JSON.stringify(oVal) === JSON.stringify(bVal)) {
                        coreMerged[k] = tVal;
                    } else if (JSON.stringify(tVal) === JSON.stringify(bVal)) {
                        coreMerged[k] = oVal;
                    } else {
                        if (k === 'updates' && Array.isArray(oVal) && Array.isArray(tVal)) {
                            coreMerged[k] = mergeUpdates(bVal, oVal, tVal);
                        } else if (k === 'linkedCores' && Array.isArray(oVal) && Array.isArray(tVal)) {
                            coreMerged[k] = Array.from(new Set([...(oVal || []), ...(tVal || [])]));
                        } else {
                            coreMerged[k] = oVal !== undefined ? oVal : tVal;
                        }
                    }
                }
                mergedCores.push(coreMerged);
            }
        }
    }

    // --- 2. MERGE TASKS ---
    const baseTaskMap = new Map(baseTasks.map(t => [t.id, t]));
    const ourTaskMap = new Map(ourTasks.map(t => [t.id, t]));
    const theirTaskMap = new Map(theirTasks.map(t => [t.id, t]));

    const allTaskIds = new Set([...baseTaskMap.keys(), ...ourTaskMap.keys(), ...theirTaskMap.keys()]);
    const mergedTasks = [];

    for (const id of allTaskIds) {
        const inBase = baseTaskMap.get(id);
        const inOurs = ourTaskMap.get(id);
        const inTheirs = theirTaskMap.get(id);

        if (!inBase) {
            if (inOurs && inTheirs) {
                const combined = mergeTaskObjects(null, inOurs, inTheirs, conflicts);
                mergedTasks.push(combined);
            } else if (inOurs) {
                mergedTasks.push({ ...inOurs });
            } else if (inTheirs) {
                mergedTasks.push({ ...inTheirs });
            }
        } else {
            if (!inOurs && !inTheirs) {
                continue;
            } else if (!inOurs && inTheirs) {
                const remoteModified = JSON.stringify(inTheirs) !== JSON.stringify(inBase);
                if (remoteModified) {
                    mergedTasks.push({ ...inTheirs });
                }
            } else if (inOurs && !inTheirs) {
                const localModified = JSON.stringify(inOurs) !== JSON.stringify(inBase);
                if (localModified) {
                    mergedTasks.push({ ...inOurs });
                }
            } else {
                const taskMerged = mergeTaskObjects(inBase, inOurs, inTheirs, conflicts);
                mergedTasks.push(taskMerged);
            }
        }
    }

    // --- 3. MERGE WORKFLOW, TEMPLATES, SPRINTS ---
    const mergedState = {
        ...theirState,
        ...ourState,
        cores: mergedCores,
        tasks: mergedTasks,
        theme: ourState.theme || theirState.theme || 'default',
        coreCompletionStyle: ourState.coreCompletionStyle || theirState.coreCompletionStyle || 'hybrid',
        orbitalClusteringEnabled: ourState.orbitalClusteringEnabled !== undefined ? ourState.orbitalClusteringEnabled : (theirState.orbitalClusteringEnabled !== undefined ? theirState.orbitalClusteringEnabled : true),
        orbitalClusterThreshold: ourState.orbitalClusterThreshold || theirState.orbitalClusterThreshold || 8,
        animationsEnabled: ourState.animationsEnabled !== undefined ? ourState.animationsEnabled : theirState.animationsEnabled,
        animationSpeed: ourState.animationSpeed || theirState.animationSpeed || 1,
        blockerWellsEnabled: ourState.blockerWellsEnabled !== false && theirState.blockerWellsEnabled !== false,
        eventHorizonEnabled: ourState.eventHorizonEnabled !== false && theirState.eventHorizonEnabled !== false,
        eventHorizonDays: ourState.eventHorizonDays || theirState.eventHorizonDays || 30,
        keyboardShortcutsEnabled: ourState.keyboardShortcutsEnabled !== false && theirState.keyboardShortcutsEnabled !== false,
        sprint: (theirState.sprint && (theirState.sprint.number || 0) > (ourState.sprint?.number || 0)) ? theirState.sprint : (ourState.sprint || theirState.sprint),
        sprintHistory: mergeSprintHistory(ourState.sprintHistory, theirState.sprintHistory),
        workflow: ourState.workflow || theirState.workflow,
        taskTemplates: ourState.taskTemplates || theirState.taskTemplates,
        specDocuments: { ...(theirState.specDocuments || {}), ...(ourState.specDocuments || {}) },
        customThemes: { ...(theirState.customThemes || {}), ...(ourState.customThemes || {}) }
    };

    const mergedPayload = {
        apogeeSignature: "APOGEE_WORKSPACE",
        version: "1.0.0",
        savedAt: new Date().toISOString(),
        workspaceName: ours.workspaceName || theirs.workspaceName || "Default",
        state: mergedState
    };

    const hasChanges = JSON.stringify(mergedPayload.state) !== JSON.stringify(ourState);

    return {
        merged: mergedPayload,
        conflicts,
        hasChanges
    };
}

function mergeTaskObjects(base, ours, theirs, conflicts) {
    const result = { ...(base || {}), ...ours };
    const allKeys = new Set([...Object.keys(ours || {}), ...Object.keys(theirs || {})]);

    const ourTime = new Date(ours.lastTouchedAt || ours.createdAt || 0).getTime();
    const theirTime = new Date(theirs.lastTouchedAt || theirs.createdAt || 0).getTime();

    for (const k of allKeys) {
        if (k === 'x' || k === 'y' || k === 'fx' || k === 'fy') {
            result[k] = ours[k] !== undefined ? ours[k] : theirs[k];
            continue;
        }

        const bVal = base ? base[k] : undefined;
        const oVal = ours[k];
        const tVal = theirs[k];

        if (JSON.stringify(oVal) === JSON.stringify(tVal)) {
            result[k] = oVal;
        } else if (bVal !== undefined && JSON.stringify(oVal) === JSON.stringify(bVal)) {
            result[k] = tVal;
        } else if (bVal !== undefined && JSON.stringify(tVal) === JSON.stringify(bVal)) {
            result[k] = oVal;
        } else {
            if (k === 'updates') {
                result[k] = mergeUpdates(bVal, oVal, tVal);
            } else if (k === 'moons') {
                result[k] = mergeMoons(bVal, oVal, tVal);
            } else if (k === 'tags' || k === 'coreIds' || k === 'dependsOn') {
                const set = new Set([...(Array.isArray(oVal) ? oVal : []), ...(Array.isArray(tVal) ? tVal : [])]);
                result[k] = Array.from(set);
            } else {
                // Direct conflict on scalar property (title, desc, status, phase)
                const winner = theirTime > ourTime ? tVal : oVal;
                result[k] = winner;

                if (conflicts && (k === 'title' || k === 'desc' || k === 'status')) {
                    conflicts.push({
                        taskId: ours.id || theirs.id,
                        taskTitle: ours.title || theirs.title,
                        field: k,
                        ourValue: oVal,
                        theirValue: tVal,
                        baseValue: bVal,
                        ourTime: ours.lastTouchedAt || ours.createdAt,
                        theirTime: theirs.lastTouchedAt || theirs.createdAt
                    });
                }
            }
        }
    }

    result.lastTouchedAt = new Date(Math.max(ourTime, theirTime, Date.now())).toISOString();
    return result;
}

function mergeUpdates(baseArr, ourArr, theirArr) {
    const oList = Array.isArray(ourArr) ? ourArr : [];
    const tList = Array.isArray(theirArr) ? theirArr : [];
    const seen = new Set();
    const merged = [];

    for (const item of [...oList, ...tList]) {
        const key = `${item.date}_${item.text}`;
        if (!seen.has(key)) {
            seen.add(key);
            merged.push(item);
        }
    }
    merged.sort((a, b) => new Date(a.date || 0).getTime() - new Date(b.date || 0).getTime());
    return merged;
}

function mergeMoons(baseArr, ourArr, theirArr) {
    const oList = Array.isArray(ourArr) ? ourArr : [];
    const tList = Array.isArray(theirArr) ? theirArr : [];
    const bMap = new Map((Array.isArray(baseArr) ? baseArr : []).map(m => [m.id, m]));
    const oMap = new Map(oList.map(m => [m.id, m]));
    const tMap = new Map(tList.map(m => [m.id, m]));

    const allMoonIds = new Set([...bMap.keys(), ...oMap.keys(), ...tMap.keys()]);
    const merged = [];

    for (const id of allMoonIds) {
        const inO = oMap.get(id);
        const inT = tMap.get(id);
        const inB = bMap.get(id);

        if (inO && inT) {
            merged.push({
                ...inB,
                ...inT,
                ...inO,
                completed: inO.completed || inT.completed
            });
        } else if (inO) {
            merged.push(inO);
        } else if (inT) {
            merged.push(inT);
        }
    }
    return merged;
}

function mergeSprintHistory(ourHistory, theirHistory) {
    const o = Array.isArray(ourHistory) ? ourHistory : [];
    const t = Array.isArray(theirHistory) ? theirHistory : [];
    const map = new Map();
    for (const s of [...o, ...t]) {
        if (s && s.number) {
            map.set(s.number, s);
        }
    }
    return Array.from(map.values()).sort((a, b) => a.number - b.number);
}

/**
 * Git HUD & External Sync Integration
 */
let activeConflictsList = [];

export async function fetchGitStatus(filePath) {
    if (!filePath || typeof window === 'undefined') return { is_repo: false };
    const invoker = window.__TAURI_INTERNALS__?.invoke || window.__TAURI__?.core?.invoke || window.ApogeeDesktop?.invoke;
    if (!invoker) return { is_repo: false };

    try {
        const info = await invoker('get_git_branch', { filePath });
        return info || { is_repo: false };
    } catch (e) {
        return { is_repo: false };
    }
}

export async function updateGitBadge(filePath) {
    const badge = document.getElementById('git-status-badge');
    const branchLabel = document.getElementById('git-branch-name');
    const syncDot = document.getElementById('git-status-dot');
    if (!badge) return;

    if (!filePath) {
        badge.classList.add('hidden');
        badge.classList.remove('flex');
        return;
    }

    const gitInfo = await fetchGitStatus(filePath);
    if (gitInfo && gitInfo.is_repo) {
        badge.classList.remove('hidden');
        badge.classList.add('flex');
        if (branchLabel) branchLabel.textContent = gitInfo.branch || 'git';
        if (syncDot) {
            if (gitInfo.has_changes) {
                syncDot.className = 'w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse';
                badge.title = `Git Branch: ${gitInfo.branch} (Uncommitted changes on disk. Click to check/sync)`;
            } else {
                syncDot.className = 'w-1.5 h-1.5 rounded-full bg-emerald-400';
                badge.title = `Git Branch: ${gitInfo.branch} (Clean. Click to check/sync)`;
            }
        }
    } else {
        badge.classList.add('hidden');
        badge.classList.remove('flex');
    }
}

let lastSyncCheckTimestamp = 0;
let isSyncCheckRunning = false;

export function setDiskBaseline(filePath, contentString, parsedObj = null) {
    if (!filePath || typeof window === 'undefined') return;
    if (!window._lastLoadedDiskContentMap) window._lastLoadedDiskContentMap = new Map();
    if (!window._lastLoadedDiskObjectMap) window._lastLoadedDiskObjectMap = new Map();

    const str = typeof contentString === 'string' ? contentString : JSON.stringify(contentString);
    window._lastLoadedDiskContentMap.set(filePath, str);

    let obj = parsedObj;
    if (!obj) {
        try {
            obj = typeof contentString === 'string' ? JSON.parse(contentString) : contentString;
        } catch (e) {
            obj = null;
        }
    }
    if (obj) {
        window._lastLoadedDiskObjectMap.set(filePath, obj);
    }

    // Keep legacy single-variables in sync with the active workspace file
    window._lastLoadedDiskContent = str;
    window._lastLoadedDiskObject = obj;
}

export function getDiskBaselineContent(filePath) {
    if (!filePath || typeof window === 'undefined') return null;
    if (window._lastLoadedDiskContentMap && window._lastLoadedDiskContentMap.has(filePath)) {
        return window._lastLoadedDiskContentMap.get(filePath);
    }
    return window._lastLoadedDiskContent || null;
}

export function getDiskBaselineObject(filePath) {
    if (!filePath || typeof window === 'undefined') return null;
    if (window._lastLoadedDiskObjectMap && window._lastLoadedDiskObjectMap.has(filePath)) {
        return window._lastLoadedDiskObjectMap.get(filePath);
    }
    return window._lastLoadedDiskObject || null;
}

export async function checkAndSyncExternalChanges(force = false) {
    if (typeof window === 'undefined') return false;
    // Guard 1: Never sync if a workspace switch is currently underway
    if (window._isSwitchingWorkspace) return false;

    // Guard 2: Prevent concurrent sync passes
    if (isSyncCheckRunning) return false;

    // Guard 3: Do not disrupt active text typing
    if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) {
        return false;
    }

    // Guard 4: Debounce focus checks to at most once every 3 seconds unless forced
    const now = Date.now();
    if (!force && (now - lastSyncCheckTimestamp < 3000)) {
        return false;
    }
    lastSyncCheckTimestamp = now;

    const invoker = window.__TAURI_INTERNALS__?.invoke || window.__TAURI__?.core?.invoke || window.ApogeeDesktop?.invoke;
    if (!invoker) return false;

    const currentWs = typeof window.getActiveWorkspaceName === 'function' ? window.getActiveWorkspaceName() : (window.currentWorkspaceName || 'Default');
    const currentPath = window.activeFilePath || localStorage.getItem('apogee_file_path_' + currentWs);
    if (!currentPath) return false;

    isSyncCheckRunning = true;
    try {
        const diskContent = await invoker('read_apogee_file', { path: currentPath });
        if (!diskContent || !diskContent.trim()) return false;

        const lastDisk = getDiskBaselineContent(currentPath);
        if (!lastDisk) {
            // First time recording baseline for this path in current session: establish baseline and exit without merging
            setDiskBaseline(currentPath, diskContent);
            await updateGitBadge(currentPath);
            return false;
        }

        if (diskContent.trim() === lastDisk.trim()) {
            // Unchanged on disk
            return false;
        }

        // External change detected!
        let incomingObj;
        try {
            incomingObj = JSON.parse(diskContent);
        } catch (pe) {
            console.warn("External file modified but invalid JSON, skipping sync until valid.");
            return false;
        }

        // Guard 5: Workspace Name match verification
        if (incomingObj.workspaceName && currentWs && incomingObj.workspaceName !== currentWs) {
            console.warn(`[Apogee Sync Guard] Disk file at "${currentPath}" reports workspaceName="${incomingObj.workspaceName}" which does not match active workspace "${currentWs}". Skipping sync to prevent cross-workspace contamination.`);
            return false;
        }

        // Create safety backup
        try {
            await invoker('save_apogee_file', { path: currentPath + '.sync-bak', content: lastDisk });
        } catch (be) {}

        const ourPayload = getApogeePayload();
        const baseObj = getDiskBaselineObject(currentPath) || ourPayload;

        const { merged, conflicts, hasChanges } = orbitalThreeWayMerge({
            base: baseObj,
            ours: ourPayload,
            theirs: incomingObj
        });

        if (conflicts && conflicts.length > 0) {
            activeConflictsList = conflicts;
            openGitConflictModal(conflicts);
            showToast(`Sync conflict detected on ${conflicts.length} satellite(s)`, "fa-code-merge", "text-amber-400");
            return true;
        }

        if (hasChanges) {
            // Apply merged state smoothly
            state.cores = merged.state.cores;
            state.tasks = merged.state.tasks;
            const canonicalString = canonicalJsonStringify(merged);
            setDiskBaseline(currentPath, canonicalString, merged);

            if (typeof window.restartSimulation === 'function') window.restartSimulation();
            if (typeof window.updateCoreUILists === 'function') window.updateCoreUILists();
            if (typeof window.updateStatus === 'function') window.updateStatus(true);
            if (window.isListView && typeof window.renderListView === 'function') window.renderListView();

            showToast("Synced external changes from disk / Git", "fa-code-branch", "text-emerald-400");
            await updateGitBadge(currentPath);
            return true;
        } else {
            setDiskBaseline(currentPath, diskContent, incomingObj);
            await updateGitBadge(currentPath);
        }
    } catch (err) {
        console.warn("External change check error:", err);
    } finally {
        isSyncCheckRunning = false;
    }
    return false;
}

export async function quickGitSyncAction() {
    showToast("Checking Git & disk status...", "fa-rotate", "text-sky-400");
    const didSync = await checkAndSyncExternalChanges(true);
    const currentPath = window.activeFilePath || localStorage.getItem('apogee_file_path_' + (window.currentWorkspaceName || 'Default'));
    if (currentPath) {
        await updateGitBadge(currentPath);
    }
    if (!didSync) {
        showToast("Workspace is up to date with disk & Git", "fa-check-double", "text-emerald-400");
    }
}

export function openGitConflictModal(conflicts) {
    const modal = document.getElementById('git-conflict-modal');
    const body = document.getElementById('git-conflict-body');
    if (!modal || !body) return;

    body.innerHTML = conflicts.map((c, idx) => `
        <div class="p-4 rounded-xl bg-slate-950/80 border border-amber-500/40 space-y-3 shadow-inner">
            <div class="flex items-center justify-between">
                <span class="text-xs font-bold text-white flex items-center gap-1.5">
                    <i class="fa-solid fa-satellite text-sky-400"></i> ${escapeHtml(c.taskTitle || c.taskId)}
                </span>
                <span class="text-[10px] px-2 py-0.5 rounded-full bg-amber-950 text-amber-300 border border-amber-500/50 font-medium">
                    Conflicting ${escapeHtml(c.field)}
                </span>
            </div>
            <div class="grid grid-cols-2 gap-3 text-xs">
                <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-700/80 space-y-1">
                    <span class="text-[10px] uppercase font-bold text-sky-400 tracking-wider">Your Version (Local)</span>
                    <p class="text-slate-200 line-clamp-3 text-[11px]">${escapeHtml(String(c.ourValue || '(empty)'))}</p>
                </div>
                <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-700/80 space-y-1">
                    <span class="text-[10px] uppercase font-bold text-emerald-400 tracking-wider">Incoming Version (Git)</span>
                    <p class="text-slate-200 line-clamp-3 text-[11px]">${escapeHtml(String(c.theirValue || '(empty)'))}</p>
                </div>
            </div>
            <div class="flex items-center gap-2 pt-1">
                <button type="button" onclick="resolveGitConflict('${c.taskId}', '${c.field}', 'keep_ours')" class="flex-1 py-1.5 px-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-lg transition-colors border border-slate-600">
                    Keep Mine
                </button>
                <button type="button" onclick="resolveGitConflict('${c.taskId}', '${c.field}', 'accept_theirs')" class="flex-1 py-1.5 px-2 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold rounded-lg transition-colors shadow">
                    Accept Incoming
                </button>
                <button type="button" onclick="resolveGitConflict('${c.taskId}', '${c.field}', 'keep_both')" class="flex-1 py-1.5 px-2 bg-indigo-700 hover:bg-indigo-600 text-white text-xs font-bold rounded-lg transition-colors shadow" title="Creates a separate duplicate satellite so zero work is lost">
                    Keep Both
                </button>
            </div>
        </div>
    `).join('');

    modal.classList.remove('hidden');
}

export function closeGitConflictModal() {
    const modal = document.getElementById('git-conflict-modal');
    if (modal) modal.classList.add('hidden');
}

export async function resolveGitConflict(taskId, field, resolution) {
    const conflict = activeConflictsList.find(c => c.taskId === taskId && c.field === field);
    const task = state.tasks.find(t => t.id === taskId);

    if (task && conflict) {
        if (resolution === 'keep_ours') {
            task[field] = conflict.ourValue;
            task.lastTouchedAt = new Date().toISOString();
        } else if (resolution === 'accept_theirs') {
            task[field] = conflict.theirValue;
            task.lastTouchedAt = new Date().toISOString();
        } else if (resolution === 'keep_both') {
            task[field] = conflict.ourValue;
            task.lastTouchedAt = new Date().toISOString();

            const clone = {
                ...task,
                id: 'task-' + Date.now() + '-fork',
                title: `${task.title} (Incoming)`,
                [field]: conflict.theirValue,
                createdAt: new Date().toISOString(),
                lastTouchedAt: new Date().toISOString()
            };
            state.tasks.push(clone);
        }
    }

    activeConflictsList = activeConflictsList.filter(c => !(c.taskId === taskId && c.field === field));
    if (activeConflictsList.length === 0) {
        closeGitConflictModal();
    } else {
        openGitConflictModal(activeConflictsList);
    }

    if (typeof window.restartSimulation === 'function') window.restartSimulation();
    if (typeof window.updateCoreUILists === 'function') window.updateCoreUILists();
    if (typeof window.updateStatus === 'function') window.updateStatus(true);
    if (window.isListView && typeof window.renderListView === 'function') window.renderListView();

    const currentPath = window.activeFilePath || localStorage.getItem('apogee_file_path_' + (window.currentWorkspaceName || 'Default'));
    if (currentPath && typeof saveToApogeeFilePath === 'function') {
        await saveToApogeeFilePath(currentPath);
    }
    showToast("Conflict resolved and changes saved!", "fa-check", "text-emerald-400");
}

// Expose globals for window & CDP tests
if (typeof window !== 'undefined') {
    window.canonicalJsonStringify = canonicalJsonStringify;
    window.orbitalThreeWayMerge = orbitalThreeWayMerge;
    window.fetchGitStatus = fetchGitStatus;
    window.updateGitBadge = updateGitBadge;
    window.setDiskBaseline = setDiskBaseline;
    window.getDiskBaselineContent = getDiskBaselineContent;
    window.getDiskBaselineObject = getDiskBaselineObject;
    window.checkAndSyncExternalChanges = checkAndSyncExternalChanges;
    window.quickGitSyncAction = quickGitSyncAction;
    window.openGitConflictModal = openGitConflictModal;
    window.closeGitConflictModal = closeGitConflictModal;
    window.resolveGitConflict = resolveGitConflict;
}

