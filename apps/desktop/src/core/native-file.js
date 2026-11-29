/**
 * Native .apogee JSON File Manager & Desktop Bridge.
 */
import { state } from "./state.js";
import { escapeHtml, showToast } from "./utils.js";
import { isDesktopApp, checkIsTauri, getTauriInvoker } from "../bridge/platform.js";
import { canonicalJsonStringify, updateGitBadge } from "../sync/git-sync.js";

let currentWorkspaceName = 'Default';
let activeFilePath = null;
let workspaceFilePaths = new Map();
let activeFileHandle = null;
let workspaceFileHandles = new Map();
let autoSaveApogeeDiskTimeout = null;
let pendingAutoSave = null;
let isWritingFileHandle = false;

function setWorkspaceFilePathEntry(ws, pathVal) {
    if (pathVal) workspaceFilePaths.set(ws, pathVal);
    else workspaceFilePaths.delete(ws);
    if (typeof window !== 'undefined' && window.workspaceFilePaths) {
        if (pathVal) window.workspaceFilePaths.set(ws, pathVal);
        else window.workspaceFilePaths.delete(ws);
    }
}
function getWorkspaceFilePathEntry(ws) {
    return workspaceFilePaths.get(ws) || (typeof window !== 'undefined' && window.workspaceFilePaths ? window.workspaceFilePaths.get(ws) : null) || null;
}
function setWorkspaceFileHandleEntry(ws, handle) {
    if (handle) workspaceFileHandles.set(ws, handle);
    else workspaceFileHandles.delete(ws);
    if (typeof window !== 'undefined' && window.workspaceFileHandles) {
        if (handle) window.workspaceFileHandles.set(ws, handle);
        else window.workspaceFileHandles.delete(ws);
    }
}
function getWorkspaceFileHandleEntry(ws) {
    return workspaceFileHandles.get(ws) || (typeof window !== 'undefined' && window.workspaceFileHandles ? window.workspaceFileHandles.get(ws) : null) || null;
}

function clearCanvasSvgGroups() {
    if (typeof window === 'undefined') return;
    const selectors = [
        ['coreGroup', '.core-node-group'],
        ['orbitGroup', '.core-orbits'],
        ['taskGroup', '.task-node-group'],
        ['taskLinkGroup', '.task-connector'],
        ['taskPulseGroup', '.task-pulse'],
        ['coreLinkGroup', '.core-connector'],
        ['multiCoreLinkGroup', '.multi-core-connector'],
        ['clusterGroup', '.cluster-node-group'],
        ['linkGroup', '.link']
    ];
    selectors.forEach(([groupKey, itemSel]) => {
        const grp = window[groupKey];
        if (grp && typeof grp.selectAll === 'function') {
            grp.selectAll(itemSel).interrupt().remove();
        }
    });
}

function getActiveWorkspaceName() {

    return (typeof window !== 'undefined' && window.currentWorkspaceName) 
        ? window.currentWorkspaceName 
        : (typeof getCurrentWorkspaceName === 'function' ? getCurrentWorkspaceName() : currentWorkspaceName);
}

function getDefaultWorkspaceDirectory() {
    if (typeof window !== 'undefined') {
        const candidates = [];
        if (window.activeFilePath) candidates.push(window.activeFilePath);
        const curWs = getActiveWorkspaceName();
        if (curWs) {
            try {
                const cp = localStorage.getItem('apogee_file_path_' + curWs);
                if (cp) candidates.push(cp);
            } catch (e) {}
        }
        const list = (typeof getWorkspacesList === 'function') 
            ? getWorkspacesList() 
            : (window.getWorkspacesList ? window.getWorkspacesList() : []);
        for (const ws of list) {
            try {
                const p = localStorage.getItem('apogee_file_path_' + ws);
                if (p) candidates.push(p);
            } catch (e) {}
        }
        try {
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (k && k.startsWith('apogee_file_path_')) {
                    const p = localStorage.getItem(k);
                    if (p) candidates.push(p);
                }
            }
        } catch (e) {}
        for (const p of candidates) {
            if (p && (p.includes('/') || p.includes('\\'))) {
                const sep = p.includes('/') ? '/' : '\\';
                const dir = p.substring(0, p.lastIndexOf(sep));
                if (dir) return dir;
            }
        }
        if (window.__APOGEE_DEFAULT_DIR__) return window.__APOGEE_DEFAULT_DIR__;
    }
    return '.';
}

        // --- NATIVE .APOGEE FILE MANAGER ENGINE ---
        function getApogeePayload() {
            const cleanCores = state.cores.map(c => ({
                id: c.id, title: c.title, category: c.category, desc: c.desc, status: c.status,
                owner: c.owner, stakeholder: c.stakeholder, createdAt: c.createdAt, endDate: c.endDate,
                reviewDate: c.reviewDate, updates: c.updates, valAmount: c.valAmount, valUnit: c.valUnit,
                valType: c.valType, linkedCores: c.linkedCores || [], anchorAngle: c.anchorAngle,
                currentIteration: c.currentIteration || 1,
                x: c.x, y: c.y, fx: c.fx, fy: c.fy
            }));
            const cleanTasks = state.tasks.map(t => ({
                id: t.id, title: t.title, category: t.category, desc: t.desc, phase: t.phase,
                type: t.type, coreIds: t.coreIds, dependsOn: t.dependsOn || [], tags: t.tags || [],
                status: t.status, owner: t.owner, stakeholder: t.stakeholder, createdAt: t.createdAt,
                lastTouchedAt: t.lastTouchedAt || null, archivedAt: t.archivedAt || null,
                endDate: t.endDate, reviewDate: t.reviewDate, updates: t.updates,
                valAmount: t.valAmount, valUnit: t.valUnit, valType: t.valType,
                oeiTime: t.oeiTime, oeiComp: t.oeiComp, oeiCoord: t.oeiCoord, oeiFib: t.oeiFib,
                sprintCompleted: t.sprintCompleted || null,
                moons: (t.moons || []).map(m => ({ id: m.id, title: m.title, completed: !!m.completed, createdAt: m.createdAt })),
                gitBranch: t.gitBranch || null, gitCommit: t.gitCommit || null,
                absorbed: !!t.absorbed, iteration: t.iteration || 1, absorbedAt: t.absorbedAt || null,
                x: t.x, y: t.y, fx: t.fx, fy: t.fy
            }));

            const wsName = getActiveWorkspaceName();
            return {
                apogeeSignature: "APOGEE_WORKSPACE",
                version: "1.0.0",
                savedAt: new Date().toISOString(),
                workspaceName: wsName,
                state: {
                    cores: cleanCores,
                    tasks: cleanTasks,
                    theme: state.theme,
                    coreCompletionStyle: state.coreCompletionStyle || 'hybrid',
                    orbitalClusteringEnabled: state.orbitalClusteringEnabled !== false,
                    orbitalClusterThreshold: state.orbitalClusterThreshold || 8,
                    animationsEnabled: state.animationsEnabled,
                    animationSpeed: state.animationSpeed,
                    blockerWellsEnabled: state.blockerWellsEnabled !== false,
                    eventHorizonEnabled: state.eventHorizonEnabled !== false,
                    eventHorizonDays: state.eventHorizonDays || 30,
                    keyboardShortcutsEnabled: state.keyboardShortcutsEnabled !== false,
                    sprint: state.sprint,
                    sprintHistory: state.sprintHistory,
                    workflow: state.workflow,
                    taskTemplates: state.taskTemplates,
                    ...(state.specDocuments ? { specDocuments: state.specDocuments } : {}),
                    ...(state.customThemes ? { customThemes: state.customThemes } : {})
                }
            };
        }

        function updateDesktopWindowTitle(filePath) {
            const title = "Apogee";
            document.title = title;
            try {
                if (window.ApogeeDesktop && window.ApogeeDesktop.isTauri) {
                    const win = window.ApogeeDesktop.getCurrentWindow();
                    if (win && win.setTitle) win.setTitle(title);
                } else if (window.__TAURI__ && window.__TAURI__.window) {
                    const win = window.__TAURI__.window.getCurrentWindow();
                    if (win && win.setTitle) win.setTitle(title);
                }
            } catch (e) {}
        }

        function updateDiskSyncUIWithFilePath(filePath) {
            const badge = document.getElementById('disk-sync-badge');
            const unlinkBtn = document.getElementById('btn-unlink-file');
            const fileNameSpan = document.getElementById('disk-file-name');

            if (filePath) {
                const base = filePath.split('/').pop().split('\\').pop();
                if (badge) {
                    badge.className = "text-xs px-2.5 py-1 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-700/60 font-semibold flex items-center gap-1.5 shadow-sm";
                    badge.onclick = null;
                    badge.title = `Direct disk autosave active: ${filePath}`;
                    badge.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span> Linked: ${escapeHtml(base)}`;
                }
                if (unlinkBtn) unlinkBtn.classList.remove('hidden');
                if (fileNameSpan) fileNameSpan.textContent = filePath;
            } else {
                updateDiskSyncUI(null);
            }
            if (typeof window.updateStatus === 'function') window.updateStatus(true);
            else if (typeof updateStatus === 'function') updateStatus(true);
        }

        function buildApogeeFileContent(wsName = getActiveWorkspaceName()) {
            const payload = getApogeePayload();
            payload.workspaceName = wsName;
            const dataString = typeof canonicalJsonStringify === 'function' ? canonicalJsonStringify(payload) : JSON.stringify(payload, null, 2);
            return { payload, dataString };
        }

        async function writeApogeeToFileHandle(handle, dataString) {
            const writable = await handle.createWritable();
            await writable.write(dataString);
            await writable.close();
        }

        async function saveToApogeeFilePath(filePath) {
            const wsName = getActiveWorkspaceName();
            const list = (typeof getWorkspacesList === 'function') 
                ? getWorkspacesList() 
                : (typeof window !== 'undefined' && window.getWorkspacesList ? window.getWorkspacesList() : []);
            
            const thisWsLinked = localStorage.getItem('apogee_file_path_' + wsName);

            // STRICT SECURITY GUARD:
            // Only redirect if this workspace is NOT linked to filePath, but another workspace IS!
            if (thisWsLinked !== filePath) {
                for (const otherWs of list) {
                    if (otherWs !== wsName) {
                        const otherPath = localStorage.getItem('apogee_file_path_' + otherWs);
                        if (otherPath && filePath && otherPath.trim() === filePath.trim()) {
                            console.warn(`[Apogee Guard] Blocked cross-workspace overwrite: Workspace "${wsName}" attempted to write to "${filePath}" owned by "${otherWs}". Redirecting to dedicated workspace file.`);
                            const safeName = (wsName.replace(/[^a-zA-Z0-9_-]/g, '_') || 'workspace') + '.apogee';
                            const baseDir = getDefaultWorkspaceDirectory();
                            filePath = `${baseDir}/${safeName}`;
                            localStorage.setItem('apogee_file_path_' + wsName, filePath);
                            break;
                        }
                    }
                }
            } else {
                // If this workspace is already linked to filePath, clear any stale link on other workspaces
                for (const otherWs of list) {
                    if (otherWs !== wsName) {
                        const otherPath = localStorage.getItem('apogee_file_path_' + otherWs);
                        if (otherPath && filePath && otherPath.trim() === filePath.trim()) {
                            localStorage.removeItem('apogee_file_path_' + otherWs);
                            if (workspaceFilePaths) workspaceFilePaths.delete(otherWs);
                        }
                    }
                }
            }

            const { payload, dataString } = buildApogeeFileContent(wsName);
            const invoker = getTauriInvoker();

            try {
                if (invoker) {
                    await invoker('save_apogee_file', { path: filePath, content: dataString });
                } else {
                    throw new Error("Native desktop filesystem access requires the Apogee desktop app.");
                }

                activeFilePath = filePath;
                if (typeof window !== 'undefined') {
                    window.activeFilePath = filePath;
                    if (typeof setDiskBaseline === 'function') {
                        setDiskBaseline(filePath, dataString, payload);
                    } else if (typeof window.setDiskBaseline === 'function') {
                        window.setDiskBaseline(filePath, dataString, payload);
                    } else {
                        window._lastLoadedDiskContent = dataString;
                        window._lastLoadedDiskObject = payload;
                    }
                }
                workspaceFilePaths.set(wsName, filePath);
                if (typeof window !== 'undefined' && window.workspaceFilePaths) window.workspaceFilePaths.set(wsName, filePath);
                localStorage.setItem('apogee_file_path_' + wsName, filePath);

                updateDiskSyncUIWithFilePath(filePath);
                updateDesktopWindowTitle(filePath);
                if (typeof updateGitBadge === 'function') updateGitBadge(filePath);

                const base = filePath.split('/').pop().split('\\').pop();
                showToast(`Saved to "${base}"!`, "fa-floppy-disk", "text-emerald-400");
                return true;
            } catch (err) {
                console.error("Save to file error:", err);
                showToast(`Failed to save: ${err.message || err}`, "fa-triangle-exclamation", "text-rose-400");
                return false;
            }
        }

        async function quickSaveApogee() {
            const wsName = getActiveWorkspaceName();
            const invoker = getTauriInvoker();

            if (invoker) {
                const currentPath = localStorage.getItem('apogee_file_path_' + wsName) || (workspaceFilePaths && workspaceFilePaths.get(wsName)) || null;
                if (currentPath) {
                    await saveToApogeeFilePath(currentPath);
                } else {
                    await saveApogeeFileAsAction();
                }
                return;
            }

            // Web app mode: write via linked File System Access handle if available & permitted, otherwise Save As / Blob download
            if (activeFileHandle) {
                try {
                    let perm = typeof activeFileHandle.queryPermission === 'function'
                        ? await activeFileHandle.queryPermission({ mode: 'readwrite' })
                        : 'granted';
                    if (perm !== 'granted' && typeof activeFileHandle.requestPermission === 'function') {
                        perm = await activeFileHandle.requestPermission({ mode: 'readwrite' });
                    }
                    if (perm === 'granted') {
                        if (typeof saveWorkspace === 'function') saveWorkspace();
                        else if (typeof window.saveWorkspace === 'function') window.saveWorkspace();
                        const { dataString } = buildApogeeFileContent(wsName);
                        await writeApogeeToFileHandle(activeFileHandle, dataString);
                        updateDiskSyncUI(activeFileHandle, 'active');
                        showToast(`Saved to "${activeFileHandle.name}"`, "fa-floppy-disk", "text-emerald-400");
                        return;
                    }
                } catch (err) {
                    console.warn("Web handle quick-save fallback:", err);
                }
            }

            await saveApogeeFileAsAction();
        }

        async function saveApogeeFileAsAction() {
            const wsName = getActiveWorkspaceName();
            const safeName = (wsName.replace(/[^a-zA-Z0-9_-]/g, '_') || 'workspace') + '.apogee';
            const { dataString } = buildApogeeFileContent(wsName);
            const invoker = getTauriInvoker();

            // 1. If running inside Tauri desktop app
            if (invoker) {
                try {
                    let selected = null;
                    let dialogCompleted = false;
                    // First try our direct native Rust dialog command
                    try {
                        selected = await invoker('pick_apogee_save_file', { defaultName: safeName });
                        dialogCompleted = true;
                    } catch (e) {
                        console.warn("Rust pick_apogee_save_file fallback:", e);
                    }
                    // If Rust command failed to run, try dialog plugin
                    if (!dialogCompleted && window.ApogeeDesktop && window.ApogeeDesktop.dialog && typeof window.ApogeeDesktop.dialog.save === 'function') {
                        try {
                            selected = await window.ApogeeDesktop.dialog.save({
                                defaultPath: safeName,
                                filters: [
                                    { name: 'Apogee Workspace (*.apogee)', extensions: ['apogee'] },
                                    { name: 'JSON Backup (*.json)', extensions: ['json'] }
                                ]
                            });
                            dialogCompleted = true;
                        } catch (de) {
                            console.warn("Plugin dialog.save fallback:", de);
                        }
                    }
                    if (!dialogCompleted) {
                        throw new Error("Desktop dialog unavailable");
                    }
                    if (!selected) return; // User cancelled
                    const targetPath = (selected.endsWith('.apogee') || selected.endsWith('.json')) ? selected : (selected + '.apogee');
                    await saveToApogeeFilePath(targetPath);
                    return;
                } catch (err) {
                    console.warn("Tauri dialog error, falling back:", err);
                }
            }

            // 2. Web browser File System Access API
            if (typeof window.showSaveFilePicker !== 'undefined') {
                try {
                    const handle = await window.showSaveFilePicker({
                        suggestedName: safeName,
                        types: [{
                            description: 'Apogee Workspace (*.apogee)',
                            accept: { 'application/json': ['.apogee', '.json'] }
                        }]
                    });
                    await writeApogeeToFileHandle(handle, dataString);
                    activeFilePath = null;
                    if (typeof window !== 'undefined') window.activeFilePath = null;
                    activeFileHandle = handle;
                    if (typeof window !== 'undefined') window.activeFileHandle = handle;
                    workspaceFileHandles.set(wsName, handle);
                    if (typeof window !== 'undefined' && window.workspaceFileHandles) window.workspaceFileHandles.set(wsName, handle);
                    updateDiskSyncUI(handle, 'active');
                    showToast(`Saved to "${handle.name}"`, "fa-floppy-disk", "text-emerald-400");
                    return;
                } catch (err) {
                    if (err.name === 'AbortError') return;
                }
            }

            // 3. Fallback: Blob download
            const blob = new Blob([dataString], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = safeName;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            showToast(`Exported "${safeName}" to Downloads`, "fa-download", "text-emerald-400");
        }

        async function saveExportAsset({
            filename,
            content,
            isBase64 = false,
            mimeType = 'application/octet-stream',
            filterName = 'Export File',
            extensions = ['txt'],
            toastMsg = 'Export completed',
            toastIcon = 'fa-download',
            toastColor = 'text-emerald-400'
        }) {
            const invoker = getTauriInvoker();
            if (invoker) {
                try {
                    const selected = await invoker('pick_export_save_file', {
                        defaultName: filename,
                        filterName,
                        extensions
                    });
                    if (!selected) return false;
                    const primaryExt = extensions[0] ? `.${extensions[0]}` : '';
                    const lower = selected.toLowerCase();
                    const hasValidExt = extensions.some(ext => lower.endsWith(`.${ext.toLowerCase()}`));
                    const targetPath = hasValidExt ? selected : `${selected}${primaryExt}`;
                    await invoker('save_export_file', { path: targetPath, content, isBase64 });
                    showToast(toastMsg, toastIcon, toastColor);
                    return true;
                } catch (err) {
                    console.error('Desktop export failed:', err);
                    showToast(`Export failed: ${err.message || err}`, 'fa-triangle-exclamation', 'text-red-400');
                    return false;
                }
            }

            let blob;
            if (isBase64) {
                const binary = atob(content);
                const bytes = new Uint8Array(binary.length);
                for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
                blob = new Blob([bytes], { type: mimeType });
            } else {
                blob = new Blob([content], { type: mimeType });
            }
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            showToast(toastMsg, toastIcon, toastColor);
            return true;
        }

        async function openApogeeFileAction() {
            const invoker = getTauriInvoker();

            // 1. Tauri desktop file picker
            if (invoker) {
                try {
                    let selected = null;
                    let dialogCompleted = false;
                    // First try our direct native Rust dialog command
                    try {
                        selected = await invoker('pick_apogee_open_file');
                        dialogCompleted = true;
                    } catch (e) {
                        console.warn("Rust pick_apogee_open_file fallback:", e);
                    }
                    // If Rust command failed to run, try dialog plugin
                    if (!dialogCompleted && window.ApogeeDesktop && window.ApogeeDesktop.dialog && typeof window.ApogeeDesktop.dialog.open === 'function') {
                        try {
                            selected = await window.ApogeeDesktop.dialog.open({
                                multiple: false,
                                filters: [
                                    { name: 'Apogee Project (*.apogee, *.json)', extensions: ['apogee', 'json'] }
                                ]
                            });
                            dialogCompleted = true;
                        } catch (de) {
                            console.warn("Plugin dialog.open fallback:", de);
                        }
                    }
                    if (!dialogCompleted) {
                        throw new Error("Desktop dialog unavailable");
                    }
                    if (!selected) return; // User cancelled
                    const content = await invoker('read_apogee_file', { path: selected });
                    loadApogeeFileData(content, selected);
                    return;
                } catch (err) {
                    console.error("Open file error:", err);
                    showToast(`Failed to open: ${err.message || err}`, "fa-triangle-exclamation", "text-rose-400");
                    return;
                }
            }

            // 2. Web browser fallback
            const input = document.getElementById('restore-file-input');
            if (input) {
                input.click();
            }
        }

        function loadApogeeFileData(contentString, filePath = null) {
            try {
                const parsed = typeof contentString === 'string' ? JSON.parse(contentString) : contentString;
                let targetData = null;
                let projectName = null;

                if (parsed && parsed.apogeeSignature === 'APOGEE_WORKSPACE' && parsed.state) {
                    targetData = parsed.state;
                    projectName = parsed.workspaceName;
                    if (typeof window !== 'undefined' && parsed.savedAt) window._lastLoadedSavedAt = parsed.savedAt;
                } else if (parsed && (parsed.cores || parsed.tasks)) {
                    targetData = parsed;
                } else if (parsed && parsed.data && (parsed.data.cores || parsed.data.tasks)) {
                    targetData = parsed.data;
                    projectName = parsed.workspaceName;
                } else {
                    throw new Error("Unrecognized file structure: Missing Apogee orbital cores or tasks.");
                }

                // Clear any pending outgoing workspace disk timer before mutating workspace globals
                cancelAutoSaveToApogeeFile();

                const rawCores = Array.isArray(targetData.cores) ? targetData.cores : [];
                const rawTasks = Array.isArray(targetData.tasks) ? targetData.tasks : [];

                if (!Array.isArray(targetData.cores) && !Array.isArray(targetData.tasks)) {
                    throw new Error("Corrupt file: Cores and tasks must be lists.");
                }

                if (filePath && !projectName) {
                    projectName = filePath.split('/').pop().split('\\').pop().replace(/\.(apogee|json)$/i, '');
                }

                const activeWs = getActiveWorkspaceName();
                if (projectName && projectName !== activeWs) {
                    const list = typeof getWorkspacesList === 'function' ? getWorkspacesList() : ['Default'];
                    if (!list.includes(projectName)) {
                        list.push(projectName);
                        if (typeof setWorkspacesList === 'function') setWorkspacesList(list);
                    }
                    currentWorkspaceName = projectName;
                    if (typeof window !== 'undefined') window.currentWorkspaceName = projectName;
                    if (typeof setCurrentWorkspaceName === 'function') setCurrentWorkspaceName(projectName);
                }

                // Restore state properties safely
                state.cores = rawCores.map(c => ({
                    ...c,
                    id: c.id || ('core-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5)),
                    title: c.title || 'Untitled Core',
                    status: c.status || 'Not Started',
                    linkedCores: Array.isArray(c.linkedCores) ? c.linkedCores : [],
                    updates: Array.isArray(c.updates) ? c.updates : []
                }));

                state.tasks = rawTasks.map(t => ({
                    ...t,
                    id: t.id || ('task-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5)),
                    title: t.title || 'Untitled Orbiter',
                    phase: t.phase || 'outer',
                    type: t.type || 'Task',
                    status: t.status || 'Not Started',
                    coreIds: Array.isArray(t.coreIds) ? t.coreIds : (t.coreId ? [t.coreId] : (state.cores[0] ? [state.cores[0].id] : [])),
                    dependsOn: Array.isArray(t.dependsOn) ? t.dependsOn : [],
                    tags: Array.isArray(t.tags) ? t.tags : [],
                    updates: Array.isArray(t.updates) ? t.updates : [],
                    moons: Array.isArray(t.moons) ? t.moons : [],
                    fx: null,
                    fy: null
                }));

                state.specDocuments = (targetData.specDocuments && typeof targetData.specDocuments === 'object') ? targetData.specDocuments : {};
                state.customThemes = (targetData.customThemes && typeof targetData.customThemes === 'object') ? targetData.customThemes : {};
                state.focusFilter = null;
                state.orbitalClusteringEnabled = targetData.orbitalClusteringEnabled !== undefined ? targetData.orbitalClusteringEnabled : true;
                state.orbitalClusterThreshold = targetData.orbitalClusterThreshold || 8;
                if (typeof targetData.customThemes === 'object' && targetData.customThemes) {
                    try {
                        const existing = JSON.parse(localStorage.getItem('apogee_custom_themes') || '{}');
                        localStorage.setItem('apogee_custom_themes', JSON.stringify({ ...existing, ...targetData.customThemes }));
                    } catch (e) {}
                }

                // Theme applying & persistence
                const userPreferredTheme = localStorage.getItem('apogee_preferred_theme');
                const themeToApply = (targetData.theme && targetData.theme !== 'default') 
                    ? targetData.theme 
                    : (userPreferredTheme || targetData.theme || state.theme || 'default');
                state.theme = themeToApply;
                try {
                    localStorage.setItem('apogee_preferred_theme', state.theme);
                } catch (e) {}

                if (typeof window.populateThemeDropdown === 'function') window.populateThemeDropdown();
                else if (typeof populateThemeDropdown === 'function') populateThemeDropdown();

                if (typeof window.applyTheme === 'function') window.applyTheme(themeToApply, false);
                else if (typeof applyTheme === 'function') applyTheme(themeToApply, false);

                if (targetData.sprint) state.sprint = targetData.sprint;
                if (targetData.sprintHistory) state.sprintHistory = targetData.sprintHistory;
                if (targetData.workflow) state.workflow = targetData.workflow;
                if (targetData.taskTemplates) state.taskTemplates = targetData.taskTemplates;
                if (targetData.eventHorizonDays !== undefined) state.eventHorizonDays = targetData.eventHorizonDays;

                if (targetData.animationsEnabled !== undefined) {
                    state.animationsEnabled = targetData.animationsEnabled;
                    const at = document.getElementById('animation-toggle');
                    if (at) at.checked = state.animationsEnabled;
                    if (typeof document !== 'undefined' && document.body) {
                        document.body.classList.toggle('animations-disabled', !state.animationsEnabled);
                    }
                }
                if (targetData.animationSpeed !== undefined) {
                    state.animationSpeed = Math.min(1, Math.max(0.1, parseFloat(targetData.animationSpeed) || 1));
                    const as = document.getElementById('animation-speed');
                    if (as) as.value = state.animationSpeed;
                    const sr = document.getElementById('speed-readout');
                    if (sr) sr.innerText = parseFloat(state.animationSpeed).toFixed(1) + 'x';
                }
                if (targetData.blockerWellsEnabled !== undefined) {
                    state.blockerWellsEnabled = targetData.blockerWellsEnabled;
                    const bwToggle = document.getElementById('blocker-wells-toggle');
                    if (bwToggle) bwToggle.checked = state.blockerWellsEnabled;
                }
                if (targetData.eventHorizonEnabled !== undefined) {
                    state.eventHorizonEnabled = targetData.eventHorizonEnabled;
                    const ehToggle = document.getElementById('event-horizon-toggle');
                    if (ehToggle) ehToggle.checked = state.eventHorizonEnabled;
                }
                if (targetData.keyboardShortcutsEnabled !== undefined) {
                    state.keyboardShortcutsEnabled = (targetData.keyboardShortcutsEnabled !== false);
                    const ksToggle = document.getElementById('keyboard-shortcuts-toggle');
                    if (ksToggle) ksToggle.checked = state.keyboardShortcutsEnabled;
                }

                state.coreCompletionStyle = targetData.coreCompletionStyle || 'hybrid';
                if (typeof updateCoreCompletionStyleUI === 'function') updateCoreCompletionStyleUI();
                else if (typeof window !== 'undefined' && typeof window.updateCoreCompletionStyleUI === 'function') window.updateCoreCompletionStyleUI();

                // Synchronize active cores (keep completed cores visible on celestial canvas)
                const activeCores = state.cores.filter(c => c.status !== 'Archived');
                if (typeof window !== 'undefined') {
                    window.activeCores = activeCores;
                    window.activeTasks = state.tasks.filter(t => Array.isArray(t.coreIds) && t.coreIds.some(cid => activeCores.find(c => c.id === cid)) && t.status !== 'Archived' && !t.absorbed);
                }

                state.cores.forEach((c, i) => {
                    if (c.anchorAngle === undefined) {
                        c.anchorAngle = state.cores.length > 1 ? (i / state.cores.length) * 2 * Math.PI : 0;
                    }
                });

                const isDesktopRealPath = !!(filePath && (filePath.includes('/') || filePath.includes('\\')) && getTauriInvoker());
                if (isDesktopRealPath) {
                    const wsName = getActiveWorkspaceName();
                    setActiveFilePath(filePath);
                    if (typeof window !== 'undefined') {
                        if (typeof setDiskBaseline === 'function') {
                            setDiskBaseline(filePath, contentString, targetData ? { apogeeSignature: "APOGEE_WORKSPACE", version: "1.0.0", workspaceName: projectName || wsName, state: targetData } : null);
                        } else if (typeof window.setDiskBaseline === 'function') {
                            window.setDiskBaseline(filePath, contentString, targetData ? { apogeeSignature: "APOGEE_WORKSPACE", version: "1.0.0", workspaceName: projectName || wsName, state: targetData } : null);
                        } else {
                            window._lastLoadedDiskContent = typeof contentString === 'string' ? contentString : JSON.stringify(contentString);
                            try {
                                window._lastLoadedDiskObject = typeof contentString === 'string' ? JSON.parse(contentString) : contentString;
                            } catch (pe) {
                                window._lastLoadedDiskObject = null;
                            }
                        }
                    }
                    setWorkspaceFilePathEntry(wsName, filePath);
                    localStorage.setItem('apogee_file_path_' + wsName, filePath);
                    // Remove any stale duplicate reference from other workspaces
                    const list = (typeof getWorkspacesList === 'function') ? getWorkspacesList() : [];
                    for (const otherWs of list) {
                        if (otherWs !== wsName && localStorage.getItem('apogee_file_path_' + otherWs) === filePath) {
                            localStorage.removeItem('apogee_file_path_' + otherWs);
                            setWorkspaceFilePathEntry(otherWs, null);
                        }
                    }
                    updateDiskSyncUIWithFilePath(filePath);
                    updateDesktopWindowTitle(filePath);
                    if (typeof updateGitBadge === 'function') updateGitBadge(filePath);
                } else {
                    const wsName = getActiveWorkspaceName();
                    setActiveFilePath(null);
                    setActiveFileHandle(null);
                    setWorkspaceFilePathEntry(wsName, null);
                    localStorage.removeItem('apogee_file_path_' + wsName);
                    updateDiskSyncUI(null);
                    updateDesktopWindowTitle(null);
                }

                // Persist loaded data directly to localStorage and IndexedDB (do not invoke saveWorkspace to prevent immediate disk autosave loop)
                const wsName = getActiveWorkspaceName();
                const storageKey = typeof getWorkspaceStorageKey === 'function' ? getWorkspaceStorageKey(wsName) : ('orbitalWorkspace_' + wsName);
                const cleanCores = state.cores.map(c => ({ id: c.id, title: c.title, category: c.category, desc: c.desc, status: c.status, owner: c.owner, stakeholder: c.stakeholder, createdAt: c.createdAt, endDate: c.endDate, reviewDate: c.reviewDate, updates: c.updates, valAmount: c.valAmount, valUnit: c.valUnit, valType: c.valType, linkedCores: c.linkedCores || [], anchorAngle: c.anchorAngle, currentIteration: c.currentIteration || 1, x: c.x, y: c.y, fx: c.fx, fy: c.fy }));
                const cleanTasks = state.tasks.map(t => ({ id: t.id, title: t.title, category: t.category, desc: t.desc, phase: t.phase, type: t.type, coreIds: t.coreIds, dependsOn: t.dependsOn || [], tags: t.tags || [], status: t.status, owner: t.owner, stakeholder: t.stakeholder, createdAt: t.createdAt, lastTouchedAt: t.lastTouchedAt || null, archivedAt: t.archivedAt || null, endDate: t.endDate, reviewDate: t.reviewDate, updates: t.updates, valAmount: t.valAmount, valUnit: t.valUnit, valType: t.valType, oeiTime: t.oeiTime, oeiComp: t.oeiComp, oeiCoord: t.oeiCoord, oeiFib: t.oeiFib, sprintCompleted: t.sprintCompleted || null, moons: (t.moons || []).map(m => ({ id: m.id, title: m.title, completed: !!m.completed, createdAt: m.createdAt })), gitBranch: t.gitBranch || null, gitCommit: t.gitCommit || null, absorbed: !!t.absorbed, iteration: t.iteration || 1, absorbedAt: t.absorbedAt || null, x: t.x, y: t.y, fx: t.fx, fy: t.fy }));
                const persistedObj = { cores: cleanCores, tasks: cleanTasks, theme: state.theme, coreCompletionStyle: state.coreCompletionStyle || 'hybrid', orbitalClusteringEnabled: state.orbitalClusteringEnabled !== false, orbitalClusterThreshold: state.orbitalClusterThreshold || 8, animationsEnabled: state.animationsEnabled, animationSpeed: state.animationSpeed, blockerWellsEnabled: state.blockerWellsEnabled !== false, eventHorizonEnabled: state.eventHorizonEnabled !== false, eventHorizonDays: state.eventHorizonDays || 30, keyboardShortcutsEnabled: state.keyboardShortcutsEnabled !== false, sprint: state.sprint, sprintHistory: state.sprintHistory, workflow: state.workflow, taskTemplates: state.taskTemplates, ...(state.specDocuments ? { specDocuments: state.specDocuments } : {}), ...(state.customThemes ? { customThemes: state.customThemes } : {}) };
                const dataString = JSON.stringify(persistedObj);
                try {
                    localStorage.setItem(storageKey, dataString);
                    if (wsName === 'Default') localStorage.setItem('orbitalWorkspace', dataString);
                } catch (e) {
                    console.warn("localStorage quota exceeded on loadApogeeFileData; relying on IndexedDB:", e);
                }
                if (typeof idbSaveWorkspace === 'function') {
                    try { idbSaveWorkspace(wsName, persistedObj); } catch (idbErr) {}
                } else if (typeof window !== 'undefined' && typeof window.idbSaveWorkspace === 'function') {
                    try { window.idbSaveWorkspace(wsName, persistedObj); } catch (idbErr) {}
                }

                // Clean existing SVG canvas nodes to guarantee zero ghost rendering
                clearCanvasSvgGroups();

                if (typeof updateStatus === 'function') updateStatus(true);
                else if (typeof window.updateStatus === 'function') window.updateStatus(true);

                if (typeof window.updateSprintUI === 'function') window.updateSprintUI();
                else if (typeof updateSprintUI === 'function') updateSprintUI();

                if (typeof window.renderWorkspacePills === 'function') window.renderWorkspacePills();
                else if (typeof renderWorkspacePills === 'function') renderWorkspacePills();

                if (typeof window.updateCoreUILists === 'function') window.updateCoreUILists();
                else if (typeof updateCoreUILists === 'function') updateCoreUILists();

                if (typeof window.restartSimulation === 'function') window.restartSimulation();
                else if (typeof restartSimulation === 'function') restartSimulation();

                if (window.isListView && typeof window.renderListView === 'function') window.renderListView();
                else if (typeof isListView !== 'undefined' && isListView && typeof renderListView === 'function') renderListView();

                const doZoom = typeof zoomToFit === 'function' ? zoomToFit : (typeof window !== 'undefined' ? window.zoomToFit : null);
                if (typeof doZoom === 'function') {
                    setTimeout(() => doZoom(650), 60);
                    setTimeout(() => doZoom(400), 250);
                }

                const base = filePath ? filePath.split('/').pop().split('\\').pop() : (projectName || 'Workspace');
                showToast(`Loaded "${base}" successfully!`, "fa-folder-open", "text-emerald-400");

                if (typeof window.closeBackup === 'function') window.closeBackup();
                else if (typeof closeBackup === 'function') closeBackup();

                if (typeof window.closeWorkspaceModal === 'function') window.closeWorkspaceModal();
                else if (typeof closeWorkspaceModal === 'function') closeWorkspaceModal();
            } catch (err) {
                console.error("Load Apogee file error:", err);
                showToast(`Failed to parse file: ${err.message}`, "fa-triangle-exclamation", "text-rose-400");
            }
        }

        async function executeAutoSaveEntry(entry) {
            if (!entry || !entry.filePath) return;
            const { filePath, targetWorkspace, payload, dataString } = entry;
            const currentLinked = localStorage.getItem('apogee_file_path_' + targetWorkspace);
            if (currentLinked !== filePath) {
                return; // Target workspace path changed or unlinked while debouncing
            }

            const list = (typeof getWorkspacesList === 'function')
                ? getWorkspacesList()
                : (typeof window !== 'undefined' && window.getWorkspacesList ? window.getWorkspacesList() : []);
            for (const otherWs of list) {
                if (otherWs !== targetWorkspace) {
                    const otherPath = localStorage.getItem('apogee_file_path_' + otherWs);
                    if (otherPath && filePath && otherPath.trim() === filePath.trim()) {
                        localStorage.removeItem('apogee_file_path_' + otherWs);
                        setWorkspaceFilePathEntry(otherWs, null);
                    }
                }
            }

            const invoker = getTauriInvoker();
            if (invoker) {
                await invoker('save_apogee_file', { path: filePath, content: dataString });
                if (typeof window !== 'undefined') {
                    if (typeof setDiskBaseline === 'function') setDiskBaseline(filePath, dataString, payload);
                    else if (typeof window.setDiskBaseline === 'function') window.setDiskBaseline(filePath, dataString, payload);
                    else {
                        window._lastLoadedDiskContent = dataString;
                        window._lastLoadedDiskObject = payload;
                    }
                }
                if (typeof updateGitBadge === 'function') updateGitBadge(filePath);
            }
        }

        function autoSaveToApogeeFile(filePath, wsName = null) {
            if (!filePath || !getTauriInvoker()) return;
            clearTimeout(autoSaveApogeeDiskTimeout);
            const targetWorkspace = wsName || getActiveWorkspaceName();
            const { payload, dataString } = buildApogeeFileContent(targetWorkspace);
            pendingAutoSave = { filePath, targetWorkspace, payload, dataString };

            autoSaveApogeeDiskTimeout = setTimeout(async () => {
                autoSaveApogeeDiskTimeout = null;
                const entry = pendingAutoSave;
                pendingAutoSave = null;
                try {
                    await executeAutoSaveEntry(entry);
                } catch (err) {
                    console.warn("Autosave to disk error:", err);
                }
            }, 500);
        }

        function cancelAutoSaveToApogeeFile() {
            if (autoSaveApogeeDiskTimeout) {
                clearTimeout(autoSaveApogeeDiskTimeout);
                autoSaveApogeeDiskTimeout = null;
            }
            pendingAutoSave = null;
        }

        async function flushAutoSaveToApogeeFile() {
            if (autoSaveApogeeDiskTimeout) {
                clearTimeout(autoSaveApogeeDiskTimeout);
                autoSaveApogeeDiskTimeout = null;
            }
            const entry = pendingAutoSave;
            pendingAutoSave = null;
            if (entry) {
                try {
                    await executeAutoSaveEntry(entry);
                } catch (err) {
                    console.warn("Flush autosave to disk error:", err);
                }
            }
        }

        function updateDiskSyncUI(handle, status = 'active') {
            const badge = document.getElementById('disk-sync-badge');
            const unlinkBtn = document.getElementById('btn-unlink-file');
            const fileNameSpan = document.getElementById('disk-file-name');

            if (activeFilePath && getTauriInvoker()) {
                updateDiskSyncUIWithFilePath(activeFilePath);
                return;
            }

            if (handle) {
                if (status === 'prompt') {
                    if (badge) {
                        badge.className = "text-xs px-2.5 py-1 rounded-full bg-amber-950/90 text-amber-300 border border-amber-500/70 font-semibold flex items-center gap-1.5 shadow-sm cursor-pointer hover:bg-amber-900 transition-colors";
                        badge.onclick = () => requestDiskPermission();
                        badge.title = `Click to re-authorize disk autosave with "${handle.name}"`;
                        badge.innerHTML = `<span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span> Re-link: ${escapeHtml(handle.name)}`;
                    }
                } else {
                    if (badge) {
                        badge.className = "text-xs px-2.5 py-1 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-700/60 font-semibold flex items-center gap-1.5 shadow-sm";
                        badge.onclick = null;
                        badge.title = `Direct disk autosave active`;
                        badge.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span> Linked to Disk`;
                    }
                }
                if (unlinkBtn) unlinkBtn.classList.remove('hidden');
                if (fileNameSpan) fileNameSpan.textContent = handle.name;
            } else {
                if (badge) {
                    badge.className = "text-xs px-2.5 py-1 rounded-full bg-slate-800 text-slate-400 border border-slate-700 font-semibold flex items-center gap-1.5";
                    badge.onclick = null;
                    badge.title = `No disk file linked`;
                    badge.innerHTML = `<span class="w-2 h-2 rounded-full bg-slate-500"></span> Unlinked`;
                }
                if (unlinkBtn) unlinkBtn.classList.add('hidden');
                if (fileNameSpan) fileNameSpan.textContent = '';
            }
        }

        async function requestDiskPermission() {
            if (!activeFileHandle) return;
            try {
                const status = await activeFileHandle.requestPermission({ mode: 'readwrite' });
                if (status === 'granted') {
                    updateDiskSyncUI(activeFileHandle, 'active');
                    saveWorkspace();
                    showToast(`Disk link re-authorized for "${activeFileHandle.name}"!`, "fa-hard-drive", "text-emerald-400");
                } else {
                    showToast("Disk write permission was not granted.", "fa-triangle-exclamation", "text-amber-400");
                }
            } catch (err) {
                showToast(`Failed to authorize: ${err.message}`, "fa-triangle-exclamation", "text-red-400");
            }
        }

        async function linkLocalFile() {
            if (typeof window.showOpenFilePicker === 'undefined') {
                openApogeeFileAction();
                return;
            }

            try {
                const [handle] = await window.showOpenFilePicker({
                    types: [{
                        description: 'Apogee Workspace (.apogee, .json)',
                        accept: { 'application/json': ['.apogee', '.json'] }
                    }],
                    multiple: false
                });

                if (!handle) return;
                activeFileHandle = handle;
                const wsName = getActiveWorkspaceName();
                workspaceFileHandles.set(wsName, handle);

                if (typeof idbSaveFileHandle === 'function') {
                    idbSaveFileHandle(wsName, handle);
                }

                updateDiskSyncUI(handle, 'active');
                saveWorkspace();
                showToast(`Linked to "${handle.name}".`, "fa-hard-drive", "text-emerald-400");
            } catch (err) {
                if (err.name !== 'AbortError') {
                    showToast(`Failed to link file: ${err.message}`, "fa-triangle-exclamation", "text-red-400");
                }
            }
        }

        function getActiveFilePath() {
            return activeFilePath || (typeof window !== 'undefined' && window.activeFilePath) || null;
        }

        function setActiveFilePath(filePath, syncStorage = true) {
            activeFilePath = filePath;
            if (typeof window !== 'undefined') window.activeFilePath = filePath;
            if (!syncStorage) return;
            const wsName = getActiveWorkspaceName();
            if (filePath) {
                workspaceFilePaths.set(wsName, filePath);
                if (typeof window !== 'undefined' && window.workspaceFilePaths) window.workspaceFilePaths.set(wsName, filePath);
                localStorage.setItem('apogee_file_path_' + wsName, filePath);
            } else {
                workspaceFilePaths.delete(wsName);
                if (typeof window !== 'undefined' && window.workspaceFilePaths) window.workspaceFilePaths.delete(wsName);
                localStorage.removeItem('apogee_file_path_' + wsName);
            }
        }

        function getActiveFileHandle() {
            return activeFileHandle || (typeof window !== 'undefined' && window.activeFileHandle) || null;
        }

        function setActiveFileHandle(handle) {
            activeFileHandle = handle;
            if (typeof window !== 'undefined') window.activeFileHandle = handle;
        }

        async function loadLinkedDesktopFile(filePath = null) {
            const wsName = getActiveWorkspaceName();
            const targetPath = filePath || (workspaceFilePaths && workspaceFilePaths.get(wsName)) || localStorage.getItem('apogee_file_path_' + wsName);
            if (!targetPath) return false;

            const invoker = getTauriInvoker();
            if (!invoker) return false;

            try {
                const content = await invoker('read_apogee_file', { path: targetPath });
                if (content) {
                    loadApogeeFileData(content, targetPath);
                    return true;
                }
            } catch (err) {
                console.warn("Failed to read linked desktop file:", targetPath, err);
            }
            return false;
        }

        function unlinkLocalFile() {
            const wsName = getActiveWorkspaceName();
            activeFileHandle = null;
            activeFilePath = null;
            if (typeof window !== 'undefined') {
                window.activeFileHandle = null;
                window.activeFilePath = null;
            }
            workspaceFileHandles.delete(wsName);
            workspaceFilePaths.delete(wsName);
            localStorage.removeItem('apogee_file_path_' + wsName);

            if (typeof idbDeleteFileHandle === 'function') {
                idbDeleteFileHandle(wsName);
            }

            updateDiskSyncUI(null);
            updateDesktopWindowTitle(null);
            if (typeof window.updateStatus === 'function') window.updateStatus(true);
            else if (typeof updateStatus === 'function') updateStatus(true);
            showToast("Disk file unlinked.", "fa-info-circle", "text-slate-300");
        }

        async function autoSaveToDisk() {
            if (!activeFileHandle || isWritingFileHandle) return;
            isWritingFileHandle = true;
            try {
                const { dataString } = buildApogeeFileContent(getActiveWorkspaceName());
                await writeApogeeToFileHandle(activeFileHandle, dataString);
            } catch (err) {
                console.warn("Disk Autosave Error:", err);
            } finally {
                isWritingFileHandle = false;
            }
        }

        async function desktopMinimizeWindow() {
            if (window.ApogeeDesktop && typeof window.ApogeeDesktop.minimize === 'function') {
                await window.ApogeeDesktop.minimize();
            } else {
                const invoker = getTauriInvoker();
                if (invoker) {
                    try { await invoker('desktop_minimize'); } catch (e) { console.warn("Minimize error:", e); }
                }
            }
        }

        async function desktopMaximizeWindow() {
            if (window.ApogeeDesktop && typeof window.ApogeeDesktop.toggleMaximize === 'function') {
                await window.ApogeeDesktop.toggleMaximize();
            } else {
                const invoker = getTauriInvoker();
                if (invoker) {
                    try { await invoker('desktop_toggle_maximize'); return; } catch (e) { console.warn("Maximize error:", e); }
                }
                try {
                    if (!document.fullscreenElement) {
                        await document.documentElement.requestFullscreen();
                    } else {
                        await document.exitFullscreen();
                    }
                } catch (e) {
                    console.warn("Fullscreen toggle error:", e);
                }
            }
        }

        async function desktopCloseWindow() {
            if (window.ApogeeDesktop && typeof window.ApogeeDesktop.close === 'function') {
                await window.ApogeeDesktop.close();
            } else {
                const invoker = getTauriInvoker();
                if (invoker) {
                    try { await invoker('desktop_close'); return; } catch (e) { console.warn("Close error:", e); }
                }
                try {
                    window.close();
                } catch (e) {
                    console.warn("Close error:", e);
                }
            }
        }

        let _desktopIntegrationInitialized = false;
        async function initDesktopIntegration() {
            const isDesktop = isDesktopApp() || checkIsTauri();
            if (_desktopIntegrationInitialized) return;
            if (isDesktop) _desktopIntegrationInitialized = true;
            let initialPathLoaded = false;
            const invoker = getTauriInvoker();

            if (isDesktop && invoker && typeof window !== 'undefined' && !window.__APOGEE_DEFAULT_DIR__) {
                try {
                    const defaultDir = await invoker('get_default_workspace_dir');
                    if (defaultDir) window.__APOGEE_DEFAULT_DIR__ = defaultDir;
                } catch (e) {
                    console.warn("Could not hydrate default workspace dir:", e);
                }
            }

            if (isDesktop && window.ApogeeDesktop) {
                try {
                    const initialPath = await window.ApogeeDesktop.getInitialOpenFile();
                    if (initialPath) {
                        console.log("Desktop launched with file:", initialPath);
                        await loadLinkedDesktopFile(initialPath);
                        initialPathLoaded = true;
                    }
                } catch (e) {
                    console.warn("Error getting initial open file:", e);
                }

                if (typeof window.ApogeeDesktop.initDesktopEventListeners === 'function') {
                    window.ApogeeDesktop.initDesktopEventListeners(
                        async (filePath) => {
                            console.log("Single-instance forwarded file:", filePath);
                            if (filePath) {
                                showToast("Opening workspace from disk...", "fa-folder-open", "text-sky-400");
                                await loadLinkedDesktopFile(filePath);
                            }
                        }
                    );
                }
            }

            if (!initialPathLoaded && (isDesktop || getTauriInvoker())) {
                const wsName = getActiveWorkspaceName();
                const savedPath = localStorage.getItem('apogee_file_path_' + wsName);
                if (savedPath) {
                    activeFilePath = savedPath;
                    if (typeof window !== 'undefined') window.activeFilePath = savedPath;
                    workspaceFilePaths.set(wsName, savedPath);
                    if (typeof window !== 'undefined' && window.workspaceFilePaths) window.workspaceFilePaths.set(wsName, savedPath);
                    updateDiskSyncUIWithFilePath(savedPath);
                    updateDesktopWindowTitle(savedPath);

                    try {
                        await loadLinkedDesktopFile(savedPath);
                    } catch (e) {
                        console.warn("Auto-load linked desktop file error:", e);
                    }
                }
            }

            // Enable frameless window controls & drag strip in Tauri
            if (isDesktop) {
                const winControls = document.getElementById('desktop-window-controls');
                if (winControls) {
                    winControls.classList.remove('hidden');
                    winControls.classList.add('flex');
                }

                // Auto-sync canvas when window gains focus if disk file was updated (e.g. by git pull, git checkout, or apogee CLI)
                window.addEventListener('focus', async () => {
                    if (typeof checkAndSyncExternalChanges === 'function') {
                        await checkAndSyncExternalChanges();
                    } else if (typeof window.checkAndSyncExternalChanges === 'function') {
                        await window.checkAndSyncExternalChanges();
                    }
                });
            }

            // Window Drag & Drop for .apogee and .json files
            window.addEventListener('dragover', (e) => {
                e.preventDefault();
                e.stopPropagation();
            });

            window.addEventListener('drop', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                    const file = e.dataTransfer.files[0];
                    if (file.name.endsWith('.apogee') || file.name.endsWith('.json')) {
                        const reader = new FileReader();
                        reader.onload = (ev) => {
                            loadApogeeFileData(ev.target.result, file.name);
                        };
                        reader.readAsText(file);
                    }
                }
            });
        }

if (typeof window !== "undefined") {
    window.quickSaveApogee = quickSaveApogee;
    window.saveApogeeFileAsAction = saveApogeeFileAsAction;
    window.openApogeeFileAction = openApogeeFileAction;
    window.loadApogeeFileData = loadApogeeFileData;
    window.saveToApogeeFilePath = saveToApogeeFilePath;
    window.getApogeePayload = getApogeePayload;
    window.autoSaveToApogeeFile = autoSaveToApogeeFile;
    window.cancelAutoSaveToApogeeFile = cancelAutoSaveToApogeeFile;
    window.flushAutoSaveToApogeeFile = flushAutoSaveToApogeeFile;
    window.autoSaveToDisk = autoSaveToDisk;
    window.loadLinkedDesktopFile = loadLinkedDesktopFile;
    window.getActiveFilePath = getActiveFilePath;
    window.setActiveFilePath = setActiveFilePath;
    window.getActiveFileHandle = getActiveFileHandle;
    window.setActiveFileHandle = setActiveFileHandle;
    window.setWorkspaceFilePathEntry = setWorkspaceFilePathEntry;
    window.getWorkspaceFilePathEntry = getWorkspaceFilePathEntry;
    window.setWorkspaceFileHandleEntry = setWorkspaceFileHandleEntry;
    window.getWorkspaceFileHandleEntry = getWorkspaceFileHandleEntry;
    window.clearCanvasSvgGroups = clearCanvasSvgGroups;
    window.initDesktopIntegration = initDesktopIntegration;
    window.linkLocalFile = linkLocalFile;
    window.unlinkLocalFile = unlinkLocalFile;
    window.requestDiskPermission = requestDiskPermission;
    window.updateDiskSyncUI = updateDiskSyncUI;
    window.updateDiskSyncUIWithFilePath = updateDiskSyncUIWithFilePath;
    window.desktopMinimizeWindow = desktopMinimizeWindow;
    window.desktopMaximizeWindow = desktopMaximizeWindow;
    window.desktopCloseWindow = desktopCloseWindow;
    window.updateDesktopWindowTitle = updateDesktopWindowTitle;
    window.getDefaultWorkspaceDirectory = getDefaultWorkspaceDirectory;
    window.saveExportAsset = saveExportAsset;
}

export {
    getDefaultWorkspaceDirectory,
    saveExportAsset,
    quickSaveApogee,
    saveApogeeFileAsAction,
    openApogeeFileAction,
    loadApogeeFileData,
    saveToApogeeFilePath,
    getApogeePayload,
    autoSaveToApogeeFile,
    cancelAutoSaveToApogeeFile,
    flushAutoSaveToApogeeFile,
    autoSaveToDisk,
    loadLinkedDesktopFile,
    getActiveFilePath,
    setActiveFilePath,
    getActiveFileHandle,
    setActiveFileHandle,
    setWorkspaceFilePathEntry,
    getWorkspaceFilePathEntry,
    setWorkspaceFileHandleEntry,
    getWorkspaceFileHandleEntry,
    clearCanvasSvgGroups,
    initDesktopIntegration,
    linkLocalFile,
    unlinkLocalFile,
    requestDiskPermission,
    updateDiskSyncUI,
    updateDiskSyncUIWithFilePath,
    updateDesktopWindowTitle,
    desktopMinimizeWindow,
    desktopMaximizeWindow,
    desktopCloseWindow
};

