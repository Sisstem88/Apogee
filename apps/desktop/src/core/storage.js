/**
 * IndexedDB & LocalStorage Workspace Engine with File System Access API Disk Sync.
 */

import { state, createDefaultSprint, updateSprintUI } from "./state.js";
import { escapeHtml, showToast } from "./utils.js";
import { 
    autoSaveToApogeeFile,
    cancelAutoSaveToApogeeFile,
    flushAutoSaveToApogeeFile,
    autoSaveToDisk, 
    updateDiskSyncUIWithFilePath, 
    updateDiskSyncUI, 
    updateDesktopWindowTitle,
    loadLinkedDesktopFile,
    getDefaultWorkspaceDirectory,
    getActiveFileHandle,
    setActiveFileHandle,
    getActiveFilePath,
    setActiveFilePath,
    setWorkspaceFilePathEntry,
    getWorkspaceFilePathEntry,
    setWorkspaceFileHandleEntry,
    getWorkspaceFileHandleEntry,
    clearCanvasSvgGroups
} from "./native-file.js";

const syncBaselinesCache = new Map();

function idbTxPromise(tx) {
    return new Promise((resolve) => {
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
    });
}

        /* --- INDEXEDDB STATE STORAGE & PERSISTENT FILE HANDLES ENGINE --- */
        let apogeeDB = null;
        let isIdbReady = false;

        function openApogeeDB() {
            return new Promise((resolve) => {
                if (typeof window === 'undefined' || !window.indexedDB) {
                    console.warn("IndexedDB not available in this environment; falling back to pure localStorage.");
                    resolve(null);
                    return;
                }
                try {
                    const req = window.indexedDB.open('ApogeeDB', 2);
                    req.onupgradeneeded = (e) => {
                        const db = e.target.result;
                        if (!db.objectStoreNames.contains('workspaces')) {
                            db.createObjectStore('workspaces', { keyPath: 'name' });
                        }
                        if (!db.objectStoreNames.contains('fileHandles')) {
                            db.createObjectStore('fileHandles', { keyPath: 'workspace' });
                        }
                        if (!db.objectStoreNames.contains('settings')) {
                            db.createObjectStore('settings', { keyPath: 'key' });
                        }
                        if (!db.objectStoreNames.contains('syncBaselines')) {
                            db.createObjectStore('syncBaselines', { keyPath: 'workspace' });
                        }
                    };
                    req.onsuccess = async (e) => {
                        apogeeDB = e.target.result;
                        isIdbReady = true;
                        try {
                            await migrateLocalStorageToIndexedDB(apogeeDB);
                        } catch (me) {
                            console.warn("IDB migration warning:", me);
                        }
                        const curName = currentWorkspaceName || getCurrentWorkspaceName();
                        restoreWorkspaceFileHandle(curName);
                        idbGetSyncBaseline(curName);
                        updateStatus(true);
                        resolve(apogeeDB);
                    };
                    req.onerror = (e) => {
                        console.warn("IndexedDB open error; falling back to pure localStorage:", e);
                        resolve(null);
                    };
                } catch (err) {
                    console.warn("IndexedDB init exception; falling back to pure localStorage:", err);
                    resolve(null);
                }
            });
        }

        async function migrateLocalStorageToIndexedDB(db) {
            if (!db) return;
            try {
                const count = await new Promise((res) => {
                    try {
                        const tx = db.transaction('workspaces', 'readonly');
                        const store = tx.objectStore('workspaces');
                        const countReq = store.count();
                        countReq.onsuccess = () => res(countReq.result);
                        countReq.onerror = () => res(0);
                    } catch (err) {
                        res(0);
                    }
                });

                if (count > 0) return; // Workspaces already present in IDB

                const list = getWorkspacesList();
                const tx = db.transaction(['workspaces', 'settings'], 'readwrite');
                const wsStore = tx.objectStore('workspaces');
                const setStore = tx.objectStore('settings');

                for (const name of list) {
                    const key = getWorkspaceStorageKey(name);
                    const raw = localStorage.getItem(key) || (name === 'Default' ? localStorage.getItem('orbitalWorkspace') : null);
                    if (raw) {
                        try {
                            const parsed = JSON.parse(raw);
                            wsStore.put({
                                name: name,
                                data: parsed,
                                updatedAt: Date.now(),
                                schemaVersion: 1
                            });
                        } catch (pe) {}
                    }
                }

                setStore.put({ key: 'workspacesList', value: list });
                setStore.put({ key: 'currentWorkspace', value: getCurrentWorkspaceName() });
            } catch (err) {
                console.warn("Auto-migration from localStorage to IndexedDB warning:", err);
            }
        }

        async function idbSaveWorkspace(name, dataObj) {
            if (!apogeeDB) return false;
            try {
                const tx = apogeeDB.transaction('workspaces', 'readwrite');
                tx.objectStore('workspaces').put({
                    name: name,
                    data: dataObj,
                    updatedAt: Date.now(),
                    schemaVersion: 1
                });
                return await idbTxPromise(tx);
            } catch (err) {
                console.warn("IndexedDB save workspace warning:", err);
                return false;
            }
        }

        async function idbDeleteWorkspace(name) {
            if (!apogeeDB) return false;
            try {
                const tx = apogeeDB.transaction('workspaces', 'readwrite');
                tx.objectStore('workspaces').delete(name);
                return await idbTxPromise(tx);
            } catch (err) {
                console.warn("IndexedDB delete workspace warning:", err);
                return false;
            }
        }

        function idbGetWorkspace(name) {
            return new Promise((resolve) => {
                if (!apogeeDB) return resolve(null);
                try {
                    const tx = apogeeDB.transaction('workspaces', 'readonly');
                    const store = tx.objectStore('workspaces');
                    const req = store.get(name);
                    req.onsuccess = () => resolve(req.result ? req.result.data : null);
                    req.onerror = () => resolve(null);
                } catch (err) {
                    resolve(null);
                }
            });
        }

        async function idbSaveFileHandle(workspaceName, handle) {
            if (!apogeeDB || !handle) return false;
            try {
                const tx = apogeeDB.transaction('fileHandles', 'readwrite');
                tx.objectStore('fileHandles').put({
                    workspace: workspaceName,
                    handle: handle,
                    fileName: handle.name || '',
                    savedAt: Date.now()
                });
                return await idbTxPromise(tx);
            } catch (err) {
                console.warn("IndexedDB save file handle warning:", err);
                return false;
            }
        }

        async function idbDeleteFileHandle(workspaceName) {
            if (!apogeeDB) return false;
            try {
                const tx = apogeeDB.transaction('fileHandles', 'readwrite');
                tx.objectStore('fileHandles').delete(workspaceName);
                return await idbTxPromise(tx);
            } catch (err) {
                console.warn("IndexedDB delete file handle warning:", err);
                return false;
            }
        }

        async function idbSaveSyncBaseline(workspaceName, basePayload, remoteSha = null) {
            if (!workspaceName) return false;
            const entry = {
                workspace: workspaceName,
                basePayload: basePayload || null,
                remoteSha: remoteSha || null,
                updatedAt: Date.now()
            };
            syncBaselinesCache.set(workspaceName, entry);
            if (!apogeeDB) return false;
            try {
                const tx = apogeeDB.transaction('syncBaselines', 'readwrite');
                tx.objectStore('syncBaselines').put(entry);
                return await idbTxPromise(tx);
            } catch (err) {
                return false;
            }
        }

        function idbGetSyncBaseline(workspaceName) {
            return new Promise((resolve) => {
                if (!apogeeDB || !apogeeDB.objectStoreNames.contains('syncBaselines')) {
                    return resolve(syncBaselinesCache.get(workspaceName) || null);
                }
                try {
                    const tx = apogeeDB.transaction('syncBaselines', 'readonly');
                    const req = tx.objectStore('syncBaselines').get(workspaceName);
                    req.onsuccess = () => {
                        if (req.result) syncBaselinesCache.set(workspaceName, req.result);
                        resolve(req.result || syncBaselinesCache.get(workspaceName) || null);
                    };
                    req.onerror = () => resolve(syncBaselinesCache.get(workspaceName) || null);
                } catch (err) {
                    resolve(syncBaselinesCache.get(workspaceName) || null);
                }
            });
        }

        async function idbDeleteSyncBaseline(workspaceName) {
            syncBaselinesCache.delete(workspaceName);
            if (!apogeeDB || !apogeeDB.objectStoreNames.contains('syncBaselines')) return false;
            try {
                const tx = apogeeDB.transaction('syncBaselines', 'readwrite');
                tx.objectStore('syncBaselines').delete(workspaceName);
                return await idbTxPromise(tx);
            } catch (err) {
                return false;
            }
        }

        function getGitHubSyncBaseline(workspaceName) {
            return syncBaselinesCache.get(workspaceName) || null;
        }

        function setGitHubSyncBaseline(workspaceName, basePayload, remoteSha = null) {
            idbSaveSyncBaseline(workspaceName, basePayload, remoteSha);
        }

        async function restoreWorkspaceFileHandle(workspaceName) {
            if (!apogeeDB) return;
            try {
                const tx = apogeeDB.transaction('fileHandles', 'readonly');
                const req = tx.objectStore('fileHandles').get(workspaceName);
                req.onsuccess = async () => {
                    const rec = req.result;
                    if (rec && rec.handle) {
                        const handle = rec.handle;
                        setWorkspaceFileHandleEntry(workspaceName, handle);
                        if ((currentWorkspaceName || getCurrentWorkspaceName()) === workspaceName) {
                            setActiveFileHandle(handle);
                            try {
                                const perm = await handle.queryPermission({ mode: 'readwrite' });
                                if (perm === 'granted') {
                                    updateDiskSyncUI(handle, 'active');
                                } else {
                                    updateDiskSyncUI(handle, 'prompt');
                                }
                            } catch (e) {
                                updateDiskSyncUI(handle, 'prompt');
                            }
                        }
                    }
                };
            } catch (err) {
                console.warn("Restore file handle error:", err);
            }
        }

        /* --- MULTI-WORKSPACE MANAGEMENT --- */
        let currentWorkspaceName = 'Default';

        function getWorkspacesList() {
            try {
                let list = JSON.parse(localStorage.getItem('apogee_workspaces_list'));
                if (Array.isArray(list) && list.length > 0) {
                    // Clean up legacy auto-injected Workspace 2 demo if present
                    try {
                        const ws2Data = localStorage.getItem('orbitalWorkspace_Workspace%202');
                        if (ws2Data && ws2Data.includes('core-ws2-1')) {
                            localStorage.removeItem('orbitalWorkspace_Workspace%202');
                            list = list.filter(w => w !== 'Workspace 2');
                            localStorage.setItem('apogee_workspaces_list', JSON.stringify(list));
                            if (localStorage.getItem('apogee_current_workspace') === 'Workspace 2') {
                                localStorage.setItem('apogee_current_workspace', 'Default');
                            }
                        }
                    } catch (e) {}
                    return list.length > 0 ? list : ['Default'];
                }
            } catch (e) {}
            const defaultList = ['Default'];
            try { localStorage.setItem('apogee_workspaces_list', JSON.stringify(defaultList)); } catch (e) {}
            return defaultList;
        }

        function setWorkspacesList(list) {
            localStorage.setItem('apogee_workspaces_list', JSON.stringify(list));
            updateWorkspaceDropdownUI();
        }

        function getCurrentWorkspaceName() {
            return localStorage.getItem('apogee_current_workspace') || 'Default';
        }

        function setCurrentWorkspaceName(name) {
            currentWorkspaceName = name;
            if (typeof window !== 'undefined') window.currentWorkspaceName = name;
            localStorage.setItem('apogee_current_workspace', name);
            updateWorkspaceDropdownUI();
        }

        function getWorkspaceStorageKey(name) {
            if (name === 'Default') return 'orbitalWorkspace';
            return 'orbitalWorkspace_' + encodeURIComponent(name);
        }

        function updateWorkspaceDropdownUI() {
            renderWorkspacePills();
        }

        function renderWorkspacePills() {
            const container = document.getElementById('workspace-pills-container');
            if (!container) return;
            const list = getWorkspacesList();
            const current = getCurrentWorkspaceName();

            container.innerHTML = list.map((name, index) => {
                const num = index + 1;
                const isCurrent = name === current;

                if (isCurrent) {
                    return `
                        <button type="button" data-ws-index="${index}" class="workspace-pill-btn w-6 h-6 rounded-full bg-sky-500 text-slate-950 font-bold text-xs flex items-center justify-center shadow-md shadow-sky-500/40 scale-105 transition-all ring-1 ring-sky-300/60" title="Workspace ${num}: ${escapeHtml(name)} (Active)">
                            ${num}
                        </button>
                    `;
                } else {
                    return `
                        <button type="button" data-ws-index="${index}" class="workspace-pill-btn w-6 h-6 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 text-xs font-semibold flex items-center justify-center transition-all" title="Workspace ${num}: ${escapeHtml(name)}">
                            ${num}
                        </button>
                    `;
                }
            }).join('');
            if (!container._delegatedWsClick) {
                container._delegatedWsClick = true;
                container.addEventListener('click', (e) => {
                    const btn = e.target.closest('.workspace-pill-btn');
                    if (!btn) return;
                    const idx = parseInt(btn.dataset.wsIndex, 10);
                    if (!isNaN(idx)) switchWorkspaceByIndex(idx);
                });
            }
        }

        async function switchWorkspaceByIndex(index) {
            const list = getWorkspacesList();
            if (index >= 0 && index < list.length) {
                await switchWorkspace(list[index]);
            }
        }

        async function createNewWorkspace(name) {
            const trimmed = (name || '').trim();
            if (!trimmed) return false;
            const list = getWorkspacesList();
            if (list.includes(trimmed)) {
                showToast("A workspace with this name already exists.", "fa-triangle-exclamation", "text-amber-400");
                return false;
            }
            // 1. Save the previous workspace before switching
            saveWorkspace();

            // 2. Add to workspaces list
            list.push(trimmed);
            setWorkspacesList(list);

            // 3. Establish a dedicated backup file for this workspace named after the workspace
            const safeName = (trimmed.replace(/[^a-zA-Z0-9_-]/g, '_') || 'workspace') + '.apogee';
            const baseDir = (typeof getDefaultWorkspaceDirectory === 'function' && getDefaultWorkspaceDirectory()) || '.';
            const dedicatedFilePath = `${baseDir}/${safeName}`;

            localStorage.setItem('apogee_file_path_' + trimmed, dedicatedFilePath);
            setWorkspaceFilePathEntry(trimmed, dedicatedFilePath);
            setWorkspaceFileHandleEntry(trimmed, null);

            // 4. Set current workspace name
            setCurrentWorkspaceName(trimmed);
            setActiveFilePath(dedicatedFilePath, false);
            setActiveFileHandle(null);

            // 5. Fresh empty state for new workspace
            state.cores = [];
            state.tasks = [];
            state.specDocuments = {};
            state.customThemes = {};
            state.focusFilter = null;
            state.sprint = createDefaultSprint();
            state.sprintHistory = [];
            apogeeUndoSnapshot = null;
            updateSprintUI();

            // 6. Write initial backup file to disk immediately & link disk UI only in desktop mode
            const invoker = typeof getTauriInvoker === 'function' ? getTauriInvoker() : (typeof window !== 'undefined' && window.getTauriInvoker ? window.getTauriInvoker() : null);
            if (invoker) {
                setActiveFilePath(dedicatedFilePath);
                const initialPayload = {
                    apogeeSignature: "APOGEE_WORKSPACE",
                    version: "1.0.0",
                    savedAt: new Date().toISOString(),
                    workspaceName: trimmed,
                    state: {
                        cores: [],
                        tasks: [],
                        theme: state.theme || 'default',
                        sprint: state.sprint,
                        sprintHistory: []
                    }
                };
                try {
                    await invoker('save_apogee_file', { path: dedicatedFilePath, content: JSON.stringify(initialPayload, null, 2) });
                } catch (e) {
                    console.warn("Initial workspace file creation error:", e);
                }
            } else {
                setActiveFilePath(null, false);
            }

            // 7. Save newly created workspace to its own storageKey in localStorage/IndexedDB
            saveWorkspace();
            cancelAutoSaveToApogeeFile();

            // 8. Update disk sync UI badge with dedicated file path only in desktop mode
            if (invoker) {
                if (typeof updateDiskSyncUIWithFilePath === 'function') updateDiskSyncUIWithFilePath(dedicatedFilePath);
                if (typeof updateDesktopWindowTitle === 'function') updateDesktopWindowTitle(dedicatedFilePath);
            } else if (typeof updateDiskSyncUI === 'function') {
                updateDiskSyncUI(null);
            }

            await loadWorkspace(trimmed);
            showToast(invoker ? `Workspace "${trimmed}" created & backed up to "${safeName}"!` : `Workspace "${trimmed}" created!`, "fa-folder-plus", "text-emerald-400");
            return true;
        }

        let activeCelestialPromptResolver = null;
        let lastCelestialPromptFocusEl = null;

        function restoreCelestialPromptFocus() {
            const el = lastCelestialPromptFocusEl;
            lastCelestialPromptFocusEl = null;
            if (el && typeof el.focus === 'function' && document.contains(el)) {
                try { el.focus(); } catch (e) {}
            }
        }

        function closeCelestialPrompt(cancelled = true) {
            const modal = document.getElementById('celestial-prompt-modal');
            if (modal) modal.classList.add('hidden');
            restoreCelestialPromptFocus();
            if (activeCelestialPromptResolver) {
                const resolver = activeCelestialPromptResolver;
                activeCelestialPromptResolver = null;
                if (cancelled && typeof resolver.onCancel === 'function') {
                    resolver.onCancel();
                }
            }
        }

        function submitCelestialPrompt() {
            const input = document.getElementById('celestial-prompt-input');
            const isConfirmOnly = !!(activeCelestialPromptResolver && activeCelestialPromptResolver.hideInput);
            const val = isConfirmOnly ? true : (input ? input.value : '');
            const modal = document.getElementById('celestial-prompt-modal');
            if (modal) modal.classList.add('hidden');
            restoreCelestialPromptFocus();
            if (activeCelestialPromptResolver) {
                const resolver = activeCelestialPromptResolver;
                activeCelestialPromptResolver = null;
                if (typeof resolver.onConfirm === 'function') {
                    resolver.onConfirm(val);
                }
            }
        }

        function openCelestialPrompt({
            title = 'Input Required',
            subtitle = '',
            label = 'Enter value:',
            icon = 'fa-pen-to-square',
            defaultValue = '',
            placeholder = '',
            confirmText = 'Confirm',
            confirmIcon = 'fa-check',
            hideInput = false,
            danger = false,
            closeModals = false,
            onConfirm = null,
            onCancel = null
        } = {}) {
            if (closeModals) {
                closeAllNavModals();
            }

            const modal = document.getElementById('celestial-prompt-modal');
            if (!modal) {
                let res = null;
                try {
                    res = hideInput ? (confirm(label || title) ? true : null) : prompt(label || title, defaultValue);
                } catch (e) {
                    res = null;
                }
                if (res !== null && typeof onConfirm === 'function') onConfirm(res);
                else if (res === null && typeof onCancel === 'function') onCancel();
                return;
            }

            lastCelestialPromptFocusEl = document.activeElement;
            activeCelestialPromptResolver = { onConfirm, onCancel, hideInput };

            const titleEl = document.getElementById('celestial-prompt-title');
            if (titleEl) titleEl.textContent = title;

            const subtitleEl = document.getElementById('celestial-prompt-subtitle');
            if (subtitleEl) {
                if (subtitle) {
                    subtitleEl.textContent = subtitle;
                    subtitleEl.classList.remove('hidden');
                } else {
                    subtitleEl.classList.add('hidden');
                }
            }

            const iconEl = document.getElementById('celestial-prompt-icon');
            if (iconEl) iconEl.className = `fa-solid ${icon}`;

            const iconBadgeEl = document.getElementById('celestial-prompt-icon-badge');
            if (iconBadgeEl) {
                iconBadgeEl.className = danger
                    ? 'w-7 h-7 rounded-lg bg-rose-500/20 border border-rose-400/40 flex items-center justify-center text-rose-400 text-xs'
                    : 'w-7 h-7 rounded-lg bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-400 text-xs';
            }

            const labelEl = document.getElementById('celestial-prompt-label');
            if (labelEl) labelEl.textContent = label;

            const inputEl = document.getElementById('celestial-prompt-input');
            if (inputEl) {
                inputEl.value = defaultValue;
                inputEl.placeholder = placeholder || defaultValue || '';
                inputEl.classList.toggle('hidden', !!hideInput);
            }

            const confirmBtnEl = document.getElementById('celestial-prompt-confirm-btn');
            if (confirmBtnEl) {
                confirmBtnEl.className = danger
                    ? 'px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow cursor-pointer'
                    : 'px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow cursor-pointer';
            }

            const confirmTextEl = document.getElementById('celestial-prompt-confirm-text');
            if (confirmTextEl) confirmTextEl.textContent = confirmText;

            const confirmIconEl = document.getElementById('celestial-prompt-btn-icon');
            if (confirmIconEl) confirmIconEl.className = `fa-solid ${confirmIcon} text-[10px]`;

            modal.classList.remove('hidden');

            if (hideInput) {
                const focusTarget = danger ? document.getElementById('celestial-prompt-cancel-btn') : confirmBtnEl;
                if (focusTarget) setTimeout(() => focusTarget.focus(), 50);
            } else if (inputEl) {
                setTimeout(() => {
                    inputEl.focus();
                    inputEl.select();
                }, 50);
            }
        }

        function openCelestialConfirm({
            title = 'Confirm Action',
            subtitle = '',
            message = 'Are you sure you want to continue?',
            icon = 'fa-triangle-exclamation',
            confirmText = 'Confirm',
            confirmIcon = 'fa-check',
            danger = false,
            onConfirm = null,
            onCancel = null
        } = {}) {
            openCelestialPrompt({
                title,
                subtitle,
                label: message,
                icon,
                confirmText,
                confirmIcon,
                hideInput: true,
                danger,
                onConfirm,
                onCancel
            });
        }

        function createNewWorkspacePrompt() {
            const list = getWorkspacesList();
            let nextNum = list.length + 1;
            while (list.includes(`Workspace ${nextNum}`)) {
                nextNum++;
            }
            const defaultName = `Workspace ${nextNum}`;

            openCelestialPrompt({
                title: 'Create New Workspace',
                subtitle: 'Initialize an isolated celestial project canvas',
                label: 'Enter a name for the new workspace:',
                icon: 'fa-folder-plus',
                defaultValue: defaultName,
                placeholder: `e.g. ${defaultName}, Mobile App, Q4 Roadmap`,
                confirmText: 'Create Workspace',
                confirmIcon: 'fa-plus',
                closeModals: true,
                onConfirm: (name) => {
                    const finalName = (name || '').trim() || defaultName;
                    createNewWorkspace(finalName);
                }
            });
        }

        function closeAllNavModals() {
            if (typeof closeCelestialPrompt === 'function') closeCelestialPrompt(false);
            if (typeof closeDashboard === 'function') closeDashboard();
            if (typeof closeWorkflowSettings === 'function') closeWorkflowSettings();
            if (typeof closeVault === 'function') closeVault();
            if (typeof closeBackup === 'function') closeBackup();
            if (typeof closeAiSettings === 'function') closeAiSettings();
            if (typeof closeWorkspaceModal === 'function') closeWorkspaceModal();
            if (typeof closeSprintModal === 'function') closeSprintModal();
            if (typeof closeBriefingModal === 'function') closeBriefingModal();
            if (typeof closeThemeStudioModal === 'function') closeThemeStudioModal();
            if (typeof closeInspector === 'function') closeInspector();
            if (typeof closeCommandPalette === 'function') closeCommandPalette();
            if (typeof closeShortcutsModal === 'function') closeShortcutsModal();
            if (typeof closeRadialMenu === 'function') closeRadialMenu();
            if (typeof closeQuickAdd === 'function') closeQuickAdd();
            if (document.activeElement && document.activeElement !== document.body && typeof document.activeElement.blur === 'function') {
                document.activeElement.blur();
            }
        }

        function openWorkspaceModal() {
            closeAllNavModals();
            document.getElementById('workspace-manager-modal').classList.remove('hidden');
            renderWorkspacesManageList();
            const ksToggle = document.getElementById('keyboard-shortcuts-toggle');
            if (ksToggle) {
                ksToggle.checked = (state.keyboardShortcutsEnabled !== false);
            }
            const input = document.getElementById('new-workspace-name-input');
            if (input) {
                const list = getWorkspacesList();
                let nextNum = list.length + 1;
                while (list.includes(`Workspace ${nextNum}`)) {
                    nextNum++;
                }
                input.placeholder = `e.g. Workspace ${nextNum}, Mobile App, Q4 Roadmap`;
                setTimeout(() => input.focus(), 50);
            }
        }

        function closeWorkspaceModal() {
            document.getElementById('workspace-manager-modal').classList.add('hidden');
        }

        function toggleKeyboardShortcutsSetting(enable) {
            state.keyboardShortcutsEnabled = !!enable;
            const ksToggle = document.getElementById('keyboard-shortcuts-toggle');
            if (ksToggle) {
                ksToggle.checked = state.keyboardShortcutsEnabled;
            }
            saveWorkspace();
            showToast(state.keyboardShortcutsEnabled ? "Keyboard Shortcuts enabled" : "Keyboard Shortcuts disabled", "fa-keyboard", state.keyboardShortcutsEnabled ? "text-sky-400" : "text-slate-400");
        }

        function updateCoreCompletionStyleUI() {
            const currentStyle = state.coreCompletionStyle || 'hybrid';
            const buttons = document.querySelectorAll('.comp-style-btn');
            buttons.forEach(btn => {
                const s = btn.getAttribute('data-style');
                const isSelected = (s === currentStyle);
                btn.classList.toggle('is-active', isSelected);
                const check = btn.querySelector('.comp-check');
                if (check) {
                    check.classList.toggle('hidden', !isSelected);
                    check.style.display = isSelected ? 'inline-flex' : 'none';
                }
            });
            const badges = document.querySelectorAll('.current-completion-style-badge');
            const styleLabels = {
                hybrid: 'Hybrid',
                solar: 'Solar',
                pulsar: 'Pulsar',
                dyson: 'Dyson'
            };
            badges.forEach(b => {
                b.textContent = styleLabels[currentStyle] || 'Hybrid';
            });
        }

        function setCoreCompletionStyle(style) {
            const valid = ['solar', 'pulsar', 'dyson', 'hybrid'];
            if (!valid.includes(style)) style = 'hybrid';
            state.coreCompletionStyle = style;
            updateCoreCompletionStyleUI();
            saveWorkspace();
            if (typeof restartSimulation === 'function') {
                restartSimulation(0.1);
            } else if (typeof window !== 'undefined' && typeof window.restartSimulation === 'function') {
                window.restartSimulation(0.1);
            }
            const names = {
                solar: 'Solar Prominence',
                pulsar: 'Supernova Pulsar',
                dyson: 'Dyson Swarm',
                hybrid: 'Stellar Hybrid'
            };
            showToast(`Core Style: ${names[style]}`, 'fa-sun', 'text-sky-400');
        }

        function renderWorkspacesManageList() {
            const list = getWorkspacesList();
            const current = getCurrentWorkspaceName();
            const container = document.getElementById('workspaces-manage-list');
            if (!container) return;

            container.innerHTML = list.map((name, index) => {
                const num = index + 1;
                const isCurrent = name === current;
                const safeName = escapeHtml(name);
                return `
                    <div class="flex items-center justify-between p-2.5 rounded-lg border ${isCurrent ? 'bg-sky-950/40 border-sky-500/50' : 'bg-slate-900/60 border-slate-700/70'}">
                        <div class="flex items-center gap-2 truncate">
                            <span class="w-5 h-5 rounded-full ${isCurrent ? 'bg-sky-500 text-slate-950 font-bold' : 'bg-slate-800 text-slate-400 font-semibold'} text-[11px] flex items-center justify-center">${num}</span>
                            <span class="text-xs font-semibold ${isCurrent ? 'text-sky-200' : 'text-slate-300'} truncate">${safeName}</span>
                            ${isCurrent ? '<span class="text-[10px] px-1.5 py-0.2 rounded bg-sky-500/20 text-sky-400 border border-sky-500/30">Active</span>' : ''}
                        </div>
                        <div class="flex items-center gap-1 shrink-0">
                            ${!isCurrent ? `<button type="button" data-ws-action="switch" data-ws-index="${index}" class="ws-manage-btn text-xs px-2.5 py-1 rounded bg-slate-800 hover:bg-sky-600 text-slate-300 hover:text-white transition-colors">Switch</button>` : ''}
                            <button type="button" data-ws-action="duplicate" data-ws-index="${index}" class="ws-manage-btn text-xs p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-sky-400 transition-colors" title="Duplicate"><i class="fa-solid fa-copy"></i></button>
                            ${list.length > 1 ? `<button type="button" data-ws-action="delete" data-ws-index="${index}" class="ws-manage-btn text-xs p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-rose-400 transition-colors" title="Delete"><i class="fa-solid fa-trash-can"></i></button>` : ''}
                        </div>
                    </div>
                `;
            }).join('');
            if (!container._delegatedManageClick) {
                container._delegatedManageClick = true;
                container.addEventListener('click', (e) => {
                    const btn = e.target.closest('.ws-manage-btn');
                    if (!btn) return;
                    const idx = parseInt(btn.dataset.wsIndex, 10);
                    const wsName = getWorkspacesList()[idx];
                    if (!wsName) return;
                    const action = btn.dataset.wsAction;
                    if (action === 'switch') {
                        switchWorkspace(wsName);
                        closeWorkspaceModal();
                    } else if (action === 'duplicate') {
                        duplicateWorkspace(wsName);
                    } else if (action === 'delete') {
                        deleteWorkspaceByName(wsName);
                    }
                });
            }
        }

        function handleCreateWorkspaceSubmit() {
            const input = document.getElementById('new-workspace-name-input');
            const name = (input.value || '').trim();
            if (!name) return;
            if (createNewWorkspace(name)) {
                input.value = '';
                closeWorkspaceModal();
            }
        }

        async function cycleWorkspace(direction = 1) {
            const list = getWorkspacesList();
            if (!list || list.length === 0) return;
            if (list.length === 1) {
                const cur = list[0];
                showToast(`Workspace: "${cur}" (Only 1 workspace exists. Press ⚙️ to create another)`, "fa-layer-group", "text-slate-400");
                return;
            }
            const current = getCurrentWorkspaceName();
            let currentIndex = list.indexOf(current);
            if (currentIndex === -1) currentIndex = 0;

            let nextIndex = currentIndex + direction;
            if (nextIndex >= list.length) {
                nextIndex = 0; // Wraps smoothly to start
            } else if (nextIndex < 0) {
                nextIndex = list.length - 1; // Wraps smoothly to end
            }

            const targetName = list[nextIndex];
            await switchWorkspace(targetName);
        }

        async function switchWorkspace(targetName) {
            if (!targetName) return;
            if (targetName === currentWorkspaceName) {
                // If user selects the active workspace, auto-align to its cores
                if (!isListView) {
                    zoomToFit(600);
                }
                return;
            }
            if (typeof window !== 'undefined') window._isSwitchingWorkspace = true;
            try {
                if (typeof closeRadialMenu === 'function') closeRadialMenu();
                if (typeof closeQuickAdd === 'function') closeQuickAdd();
                if (typeof closeInspector === 'function') closeInspector();
                if (typeof clearSelection === 'function') clearSelection();

                // 1. Flush any pending outgoing debounced autosave & cancel queued GitHub push
                if (typeof flushAutoSaveToApogeeFile === 'function') {
                    await flushAutoSaveToApogeeFile();
                } else if (typeof window !== 'undefined' && typeof window.flushAutoSaveToApogeeFile === 'function') {
                    await window.flushAutoSaveToApogeeFile();
                }

                if (typeof cancelPendingGitHubPush === 'function') {
                    cancelPendingGitHubPush();
                } else if (typeof window !== 'undefined' && typeof window.cancelPendingGitHubPush === 'function') {
                    window.cancelPendingGitHubPush();
                }

                // 2. Save the CURRENT workspace and immediately flush to disk if linked
                saveWorkspace({ skipGitHubPush: true });

                if (typeof cancelPendingGitHubPush === 'function') {
                    cancelPendingGitHubPush();
                } else if (typeof window !== 'undefined' && typeof window.cancelPendingGitHubPush === 'function') {
                    window.cancelPendingGitHubPush();
                }
                if (typeof flushAutoSaveToApogeeFile === 'function') {
                    await flushAutoSaveToApogeeFile();
                } else if (typeof window !== 'undefined' && typeof window.flushAutoSaveToApogeeFile === 'function') {
                    await window.flushAutoSaveToApogeeFile();
                }

                // 3. Switch active workspace name
                setCurrentWorkspaceName(targetName);

                // 4. Clean up existing canvas SVG nodes before loading new workspace
                clearCanvasSvgGroups();

                // 5. Await loading target workspace
                await loadWorkspace(targetName);

                const list = getWorkspacesList();
                const idx = list.indexOf(targetName);
                const pos = idx !== -1 ? ` (${idx + 1}/${list.length})` : '';
                showToast(`Switched to "${targetName}"${pos}`, "fa-layer-group", "text-sky-400");
            } finally {
                if (typeof window !== 'undefined') window._isSwitchingWorkspace = false;
            }
        }

        async function duplicateWorkspace(sourceName) {
            const list = getWorkspacesList();
            let newName = `${sourceName} (Copy)`;
            let counter = 1;
            while (list.includes(newName)) {
                counter++;
                newName = `${sourceName} (Copy ${counter})`;
            }
            saveWorkspace({ skipGitHubPush: true });
            const sourceKey = getWorkspaceStorageKey(sourceName);
            let sourceData = localStorage.getItem(sourceKey);
            if (!sourceData && typeof idbGetWorkspace === 'function') {
                const idbObj = await idbGetWorkspace(sourceName);
                if (idbObj) sourceData = JSON.stringify(idbObj);
            }
            if (!sourceData && sourceName === 'Default') {
                sourceData = localStorage.getItem('orbitalWorkspace');
            }
            const targetKey = getWorkspaceStorageKey(newName);
            if (sourceData) {
                try { localStorage.setItem(targetKey, sourceData); } catch (e) {}
                if (typeof idbSaveWorkspace === 'function') {
                    try { await idbSaveWorkspace(newName, JSON.parse(sourceData)); } catch (e) {}
                }
            }

            const invoker = typeof getTauriInvoker === 'function' ? getTauriInvoker() : (typeof window !== 'undefined' && window.getTauriInvoker ? window.getTauriInvoker() : null);
            if (invoker && sourceData) {
                const safeName = (newName.replace(/[^a-zA-Z0-9_-]/g, '_') || 'workspace') + '.apogee';
                const baseDir = (typeof getDefaultWorkspaceDirectory === 'function' && getDefaultWorkspaceDirectory()) || '.';
                const dedicatedFilePath = `${baseDir}/${safeName}`;
                localStorage.setItem('apogee_file_path_' + newName, dedicatedFilePath);
                setWorkspaceFilePathEntry(newName, dedicatedFilePath);
                try {
                    const parsed = JSON.parse(sourceData);
                    const copyPayload = {
                        apogeeSignature: "APOGEE_WORKSPACE",
                        version: "1.0.0",
                        savedAt: new Date().toISOString(),
                        workspaceName: newName,
                        state: parsed
                    };
                    await invoker('save_apogee_file', { path: dedicatedFilePath, content: JSON.stringify(copyPayload, null, 2) });
                } catch (e) {}
            }

            list.push(newName);
            setWorkspacesList(list);
            setCurrentWorkspaceName(newName);
            await loadWorkspace(newName);
            closeWorkspaceModal();
            showToast(`Duplicated into "${newName}"!`, "fa-copy", "text-emerald-400");
        }

        async function deleteWorkspaceByName(toDelete) {
            const list = getWorkspacesList();
            if (list.length <= 1) {
                showToast("Cannot delete the only workspace.", "fa-triangle-exclamation", "text-amber-400");
                return;
            }
            const performDelete = async () => {
                const latestList = getWorkspacesList();
                if (latestList.length <= 1) return;
                const storageKey = getWorkspaceStorageKey(toDelete);
                localStorage.removeItem(storageKey);
                localStorage.removeItem('apogee_file_path_' + toDelete);
                setWorkspaceFileHandleEntry(toDelete, null);
                setWorkspaceFilePathEntry(toDelete, null);
                await idbDeleteWorkspace(toDelete);
                await idbDeleteFileHandle(toDelete);
                await idbDeleteSyncBaseline(toDelete);

                const remaining = latestList.filter(w => w !== toDelete);
                setWorkspacesList(remaining);
                if (currentWorkspaceName === toDelete) {
                    const nextName = remaining[0];
                    setCurrentWorkspaceName(nextName);
                    await loadWorkspace(nextName);
                } else {
                    renderWorkspacesManageList();
                }
                showToast(`Deleted workspace "${toDelete}".`, "fa-trash-can", "text-rose-400");
            };

            if (typeof openCelestialConfirm === 'function') {
                openCelestialConfirm({
                    title: 'Delete Workspace',
                    subtitle: toDelete,
                    message: `Permanently delete workspace "${toDelete}" and all its tasks?`,
                    icon: 'fa-trash-can',
                    confirmText: 'Delete Workspace',
                    confirmIcon: 'fa-trash-can',
                    danger: true,
                    onConfirm: performDelete
                });
                return;
            }
            if (!confirm(`Permanently delete workspace "${toDelete}" and all its tasks?`)) return;
            await performDelete();
        }

        async function loadWorkspace(workspaceName = null) {
            const name = workspaceName || getCurrentWorkspaceName();
            currentWorkspaceName = name;
            if (typeof window !== 'undefined') window.currentWorkspaceName = name;
            const restoredHandle = getWorkspaceFileHandleEntry(name);
            setActiveFileHandle(restoredHandle);
            if (typeof updateDiskSyncUI === 'function') {
                updateDiskSyncUI(restoredHandle);
            }
            if (typeof restoreWorkspaceFileHandle === 'function') {
                restoreWorkspaceFileHandle(name);
            }
            idbGetSyncBaseline(name);

            const invoker = typeof getTauriInvoker === 'function' ? getTauriInvoker() : (typeof window !== 'undefined' && window.getTauriInvoker ? window.getTauriInvoker() : null);
            const savedPath = invoker ? (localStorage.getItem('apogee_file_path_' + name) || getWorkspaceFilePathEntry(name) || null) : null;
            setActiveFilePath(savedPath, false);

            if (savedPath && typeof updateDiskSyncUIWithFilePath === 'function') {
                updateDiskSyncUIWithFilePath(savedPath);
                if (typeof updateDesktopWindowTitle === 'function') updateDesktopWindowTitle(savedPath);
            } else {
                if (typeof updateDiskSyncUI === 'function') updateDiskSyncUI(restoredHandle);
                if (typeof updateDesktopWindowTitle === 'function') updateDesktopWindowTitle(null);
            }

            const storageKey = getWorkspaceStorageKey(name);
            updateWorkspaceDropdownUI();

            // 1. If running in desktop mode and a file path is linked, try auto-reading that file first!
            let fileLoaded = false;
            if (savedPath && invoker && typeof loadLinkedDesktopFile === 'function') {
                try {
                    fileLoaded = await loadLinkedDesktopFile(savedPath);
                } catch (le) {
                    console.warn("Auto-loading linked file error:", le);
                }
            }
            if (fileLoaded) {
                if (typeof updateCoreUILists === 'function') updateCoreUILists();
                else if (typeof window.updateCoreUILists === 'function') window.updateCoreUILists();
                return;
            }

            try {
                let savedData = localStorage.getItem(storageKey);
                if (!savedData && name === 'Default') {
                    savedData = localStorage.getItem('orbitalWorkspace');
                }

                // 2. If not in localStorage, try loading from IndexedDB!
                if (!savedData && typeof idbGetWorkspace === 'function') {
                    try {
                        const idbData = await idbGetWorkspace(name);
                        if (idbData && (Array.isArray(idbData.cores) || Array.isArray(idbData.tasks))) {
                            savedData = JSON.stringify(idbData);
                            try {
                                localStorage.setItem(storageKey, savedData);
                                if (name === 'Default') localStorage.setItem('orbitalWorkspace', savedData);
                            } catch (qErr) {
                                console.warn("localStorage quota exceeded on IDB restore; using IndexedDB primary:", qErr);
                            }
                        }
                    } catch (ie) {
                        console.warn("IDB fallback read error:", ie);
                    }
                }

                if (savedData) {
                    const parsed = JSON.parse(savedData);
                    state.cores = parsed.cores || [];
                    state.tasks = parsed.tasks || [];
                    state.tasks.forEach(t => {
                        t.coreIds = Array.isArray(t.coreIds) ? t.coreIds : (t.coreId ? [t.coreId] : (state.cores[0] ? [state.cores[0].id] : []));
                        t.dependsOn = t.dependsOn || [];
                        t.moons = t.moons || [];
                        t.tags = Array.isArray(t.tags) ? t.tags : [];
                        t.sprintCompleted = t.sprintCompleted || null;
                        t.lastTouchedAt = t.lastTouchedAt || null;
                        t.archivedAt = t.archivedAt || null;
                        t.fx = null;
                        t.fy = null;
                    });
                    const userPreferredTheme = localStorage.getItem('apogee_preferred_theme');
                    const wsTheme = (parsed.theme && parsed.theme !== 'default') ? parsed.theme : (userPreferredTheme || parsed.theme || 'default');
                    state.theme = wsTheme;
                    try {
                        localStorage.setItem('apogee_preferred_theme', state.theme);
                    } catch (e) {}
                    
                    // If workspace has no cores and no tasks, ensure it starts on clean Sprint 1
                    if (state.cores.length === 0 && state.tasks.length === 0) {
                        state.sprint = createDefaultSprint();
                        state.sprintHistory = [];
                    } else {
                        state.sprint = parsed.sprint || createDefaultSprint();
                        state.sprintHistory = Array.isArray(parsed.sprintHistory) ? parsed.sprintHistory : [];
                    }

                    updateSprintUI();

                    if (parsed.workflow) state.workflow = parsed.workflow;
                    if (parsed.taskTemplates) state.taskTemplates = parsed.taskTemplates;

                    if (parsed.animationsEnabled !== undefined) {
                        state.animationsEnabled = parsed.animationsEnabled;
                        const at = document.getElementById('animation-toggle');
                        if (at) at.checked = state.animationsEnabled;
                    }
                    if (typeof document !== 'undefined' && document.body) {
                        document.body.classList.toggle('animations-disabled', state.animationsEnabled === false);
                    }
                    if (parsed.animationSpeed !== undefined) {
                        state.animationSpeed = Math.min(1, Math.max(0.1, parseFloat(parsed.animationSpeed) || 1));
                        const as = document.getElementById('animation-speed');
                        if (as) as.value = state.animationSpeed;
                        const sr = document.getElementById('speed-readout');
                        if (sr) sr.innerText = parseFloat(state.animationSpeed).toFixed(1) + 'x';
                    }
                    if (parsed.blockerWellsEnabled !== undefined) {
                        state.blockerWellsEnabled = parsed.blockerWellsEnabled;
                    } else {
                        state.blockerWellsEnabled = true;
                    }
                    const bwToggle = document.getElementById('blocker-wells-toggle');
                    if (bwToggle) bwToggle.checked = state.blockerWellsEnabled;

                    if (parsed.eventHorizonEnabled !== undefined) {
                        state.eventHorizonEnabled = parsed.eventHorizonEnabled;
                    } else {
                        state.eventHorizonEnabled = true;
                    }
                    if (parsed.eventHorizonDays !== undefined) {
                        state.eventHorizonDays = parsed.eventHorizonDays;
                    } else {
                        state.eventHorizonDays = 30;
                    }
                    const ehToggle = document.getElementById('event-horizon-toggle');
                    if (ehToggle) ehToggle.checked = state.eventHorizonEnabled;
                    const ehSettingsToggle = document.getElementById('eh-settings-toggle');
                    if (ehSettingsToggle) ehSettingsToggle.checked = state.eventHorizonEnabled;
                    const ehThresholdSelect = document.getElementById('eh-threshold-select');
                    if (ehThresholdSelect) ehThresholdSelect.value = String(state.eventHorizonDays);

                    if (parsed.keyboardShortcutsEnabled !== undefined) {
                        state.keyboardShortcutsEnabled = (parsed.keyboardShortcutsEnabled !== false);
                    } else {
                        state.keyboardShortcutsEnabled = true;
                    }
                    const ksToggle = document.getElementById('keyboard-shortcuts-toggle');
                    if (ksToggle) ksToggle.checked = state.keyboardShortcutsEnabled;

                    state.coreCompletionStyle = parsed.coreCompletionStyle || 'hybrid';
                    state.orbitalClusteringEnabled = parsed.orbitalClusteringEnabled !== undefined ? parsed.orbitalClusteringEnabled : true;
                    state.orbitalClusterThreshold = parsed.orbitalClusterThreshold || 8;
                    state.specDocuments = (parsed.specDocuments && typeof parsed.specDocuments === 'object') ? parsed.specDocuments : {};
                    state.customThemes = (parsed.customThemes && typeof parsed.customThemes === 'object') ? parsed.customThemes : {};
                    state.focusFilter = null;
                    if (typeof updateCoreCompletionStyleUI === 'function') updateCoreCompletionStyleUI();

                    if (typeof populateThemeDropdown === 'function') populateThemeDropdown();
                    else if (typeof window.populateThemeDropdown === 'function') window.populateThemeDropdown();

                    if (typeof applyTheme === 'function') applyTheme(state.theme, false);
                    else if (typeof window.applyTheme === 'function') window.applyTheme(state.theme, false);

                    state.cores.forEach(c => {
                        if (c.x !== undefined && c.x !== null && !isNaN(c.x)) {
                            c.fx = c.x;
                            c.fy = c.y;
                        }
                    });

                    updateStatus(true);
                } else {
                    if (!savedPath) {
                        createInitialData();
                    } else if (invoker && typeof showToast === 'function') {
                        const fname = savedPath.split(/[\\/]/).pop() || savedPath;
                        showToast(`Could not load linked file "${fname}". Check that the file still exists.`, "fa-triangle-exclamation", "text-amber-400");
                    }
                    state.cores.forEach(c => {
                        if (c.x !== undefined && c.x !== null && !isNaN(c.x)) {
                            c.fx = c.x;
                            c.fy = c.y;
                        }
                    });
                    updateStatus(!(savedPath && invoker));
                }
            } catch (err) {
                console.error("Storage Error:", err);
                try {
                    const rawCorrupt = localStorage.getItem(storageKey);
                    if (rawCorrupt) {
                        localStorage.setItem(`apogee_corrupt_backup_${name}_${Date.now()}`, rawCorrupt);
                    }
                } catch (bkErr) {}
                if (typeof showToast === 'function') {
                    showToast("Workspace storage was corrupted; preserved a recovery copy in local storage.", "fa-triangle-exclamation", "text-amber-400");
                }
                if (!savedPath) createInitialData();
                updateStatus(false);
            }

            clearCanvasSvgGroups();

            if (typeof updateCoreUILists === 'function') updateCoreUILists();
            else if (typeof window.updateCoreUILists === 'function') window.updateCoreUILists();

            if (typeof restartSimulation === 'function') restartSimulation();
            else if (typeof window.restartSimulation === 'function') window.restartSimulation();

            if (typeof window.isListView !== 'undefined' && window.isListView && typeof window.renderListView === 'function') {
                window.renderListView();
            } else {
                const doZoom = typeof zoomToFit === 'function' ? zoomToFit : (typeof window !== 'undefined' ? window.zoomToFit : null);
                if (typeof doZoom === 'function') {
                    setTimeout(() => doZoom(650), 60);
                    setTimeout(() => doZoom(400), 250);
                }
            }

            if (typeof updateGitHubSyncBadge === 'function') {
                updateGitHubSyncBadge();
            } else if (typeof window !== 'undefined' && typeof window.updateGitHubSyncBadge === 'function') {
                window.updateGitHubSyncBadge();
            }
        }

        function saveWorkspace(options = {}) {
            try {
                const cleanCores = state.cores.map(c => ({ id: c.id, title: c.title, category: c.category, desc: c.desc, status: c.status, owner: c.owner, stakeholder: c.stakeholder, createdAt: c.createdAt, endDate: c.endDate, reviewDate: c.reviewDate, updates: c.updates, valAmount: c.valAmount, valUnit: c.valUnit, valType: c.valType, linkedCores: c.linkedCores || [], anchorAngle: c.anchorAngle, currentIteration: c.currentIteration || 1, x: c.x, y: c.y, fx: c.fx, fy: c.fy }));
                const cleanTasks = state.tasks.map(t => ({ id: t.id, title: t.title, category: t.category, desc: t.desc, phase: t.phase, type: t.type, coreIds: t.coreIds, dependsOn: t.dependsOn || [], tags: t.tags || [], status: t.status, owner: t.owner, stakeholder: t.stakeholder, createdAt: t.createdAt, lastTouchedAt: t.lastTouchedAt || null, archivedAt: t.archivedAt || null, endDate: t.endDate, reviewDate: t.reviewDate, updates: t.updates, valAmount: t.valAmount, valUnit: t.valUnit, valType: t.valType, oeiTime: t.oeiTime, oeiComp: t.oeiComp, oeiCoord: t.oeiCoord, oeiFib: t.oeiFib, sprintCompleted: t.sprintCompleted || null, moons: (t.moons || []).map(m => ({ id: m.id, title: m.title, completed: !!m.completed, createdAt: m.createdAt })), gitBranch: t.gitBranch || null, gitCommit: t.gitCommit || null, absorbed: !!t.absorbed, iteration: t.iteration || 1, absorbedAt: t.absorbedAt || null, x: t.x, y: t.y, fx: t.fx, fy: t.fy }));
                const payloadObj = { cores: cleanCores, tasks: cleanTasks, theme: state.theme, coreCompletionStyle: state.coreCompletionStyle || 'hybrid', orbitalClusteringEnabled: state.orbitalClusteringEnabled !== false, orbitalClusterThreshold: state.orbitalClusterThreshold || 8, animationsEnabled: state.animationsEnabled, animationSpeed: state.animationSpeed, blockerWellsEnabled: state.blockerWellsEnabled !== false, eventHorizonEnabled: state.eventHorizonEnabled !== false, eventHorizonDays: state.eventHorizonDays || 30, keyboardShortcutsEnabled: state.keyboardShortcutsEnabled !== false, sprint: state.sprint, sprintHistory: state.sprintHistory, workflow: state.workflow, taskTemplates: state.taskTemplates, ...(state.specDocuments ? { specDocuments: state.specDocuments } : {}), ...(state.customThemes ? { customThemes: state.customThemes } : {}) };
                const dataString = JSON.stringify(payloadObj);
                
                const name = currentWorkspaceName || getCurrentWorkspaceName();
                const storageKey = getWorkspaceStorageKey(name);

                // Asynchronous dual-save to IndexedDB first so localStorage 5MB quota never blocks IDB persistence
                if (typeof idbSaveWorkspace === 'function') {
                    setTimeout(() => {
                        try {
                            idbSaveWorkspace(name, payloadObj);
                        } catch (idbErr) {}
                    }, 0);
                }

                try {
                    localStorage.setItem(storageKey, dataString);
                    if (name === 'Default') {
                        localStorage.setItem('orbitalWorkspace', dataString);
                    }
                } catch (quotaErr) {
                    console.warn("localStorage quota exceeded; persisted primary workspace in IndexedDB:", quotaErr);
                }

                updateStatus(true);
                renderWorkspacePills();
                updateSprintUI();

                const invoker = typeof getTauriInvoker === 'function' ? getTauriInvoker() : (typeof window !== 'undefined' && window.getTauriInvoker ? window.getTauriInvoker() : null);
                const curPath = invoker ? (localStorage.getItem('apogee_file_path_' + name) || getWorkspaceFilePathEntry(name) || null) : null;
                const curHandle = getWorkspaceFileHandleEntry(name) || getActiveFileHandle();

                if (curPath) {
                    if (typeof autoSaveToApogeeFile === 'function') {
                        autoSaveToApogeeFile(curPath, name);
                    } else if (typeof window !== 'undefined' && typeof window.autoSaveToApogeeFile === 'function') {
                        window.autoSaveToApogeeFile(curPath, name);
                    }
                } else if (curHandle) {
                    if (typeof autoSaveToDisk === 'function') {
                        autoSaveToDisk(dataString);
                    } else if (typeof window !== 'undefined' && typeof window.autoSaveToDisk === 'function') {
                        window.autoSaveToDisk(dataString);
                    }
                }

                // Schedule debounced push to GitHub team database (15s idle timer)
                if (!options.skipGitHubPush) {
                    if (typeof scheduleDebouncedGitHubPush === 'function') {
                        scheduleDebouncedGitHubPush(name);
                    } else if (typeof window !== 'undefined' && typeof window.scheduleDebouncedGitHubPush === 'function') {
                        window.scheduleDebouncedGitHubPush(name);
                    }
                }
            } catch (err) {
                console.error("Save Error:", err);
                updateStatus(false);
                showToast("Save Failed!", "fa-triangle-exclamation", "text-red-400");
            }
        }

        function updateStatus(isSaved) {
            const statusEl = document.getElementById('sync-status');
            if (!statusEl) return;
            const name = currentWorkspaceName || getCurrentWorkspaceName();
            const invoker = typeof getTauriInvoker === 'function' ? getTauriInvoker() : (typeof window !== 'undefined' && window.getTauriInvoker ? window.getTauriInvoker() : null);
            const curPath = invoker ? (localStorage.getItem('apogee_file_path_' + name) || getWorkspaceFilePathEntry(name) || null) : null;
            if (isSaved) {
                if (curPath) {
                    const base = curPath.split('/').pop().split('\\').pop();
                    statusEl.innerHTML = `<i class="fa-solid fa-file-shield text-emerald-400"></i> ${escapeHtml(base)}`;
                    statusEl.className = "text-xs font-semibold text-emerald-400 flex items-center gap-1.5 truncate max-w-[200px]";
                    statusEl.title = `Direct disk sync: ${curPath}`;
                    return;
                }
                const hasIdb = !!apogeeDB;
                const storageLabel = hasIdb ? 'IndexedDB + Local' : 'Local Storage';
                statusEl.innerHTML = `<i class="fa-solid ${hasIdb ? 'fa-database text-sky-400' : 'fa-hard-drive'}"></i> ${storageLabel} (Active)`;
                statusEl.className = "text-xs font-semibold text-green-400 flex items-center gap-1.5";
                statusEl.title = "Workspace saved in browser database";
            } else {
                statusEl.innerHTML = `<i class="fa-solid fa-memory"></i> Memory Mode (Not Saved)`;
                statusEl.className = "text-xs font-semibold text-amber-400 flex items-center gap-1.5";
            }
        }

        function createInitialData() {
            state.cores = [];
            state.tasks = [];
            state.sprint = createDefaultSprint();
            state.sprintHistory = [];
            updateSprintUI();
            const name = currentWorkspaceName || getCurrentWorkspaceName();
            const invoker = typeof getTauriInvoker === 'function' ? getTauriInvoker() : (typeof window !== 'undefined' && window.getTauriInvoker ? window.getTauriInvoker() : null);
            const curPath = invoker ? (localStorage.getItem('apogee_file_path_' + name) || getWorkspaceFilePathEntry(name) || null) : null;
            if (!curPath) {
                saveWorkspace();
            }
        }


if (typeof window !== "undefined") {
    window.openApogeeDB = openApogeeDB;
    window.migrateLocalStorageToIndexedDB = migrateLocalStorageToIndexedDB;
    window.idbSaveWorkspace = idbSaveWorkspace;
    window.idbDeleteWorkspace = idbDeleteWorkspace;
    window.idbGetWorkspace = idbGetWorkspace;
    window.idbSaveFileHandle = idbSaveFileHandle;
    window.idbDeleteFileHandle = idbDeleteFileHandle;
    window.idbSaveSyncBaseline = idbSaveSyncBaseline;
    window.idbGetSyncBaseline = idbGetSyncBaseline;
    window.idbDeleteSyncBaseline = idbDeleteSyncBaseline;
    window.getGitHubSyncBaseline = getGitHubSyncBaseline;
    window.setGitHubSyncBaseline = setGitHubSyncBaseline;
    window.restoreWorkspaceFileHandle = restoreWorkspaceFileHandle;
    window.getWorkspacesList = getWorkspacesList;
    window.setWorkspacesList = setWorkspacesList;
    window.getCurrentWorkspaceName = getCurrentWorkspaceName;
    window.setCurrentWorkspaceName = setCurrentWorkspaceName;
    window.getWorkspaceStorageKey = getWorkspaceStorageKey;
    window.updateWorkspaceDropdownUI = updateWorkspaceDropdownUI;
    window.renderWorkspacePills = renderWorkspacePills;
    window.switchWorkspaceByIndex = switchWorkspaceByIndex;
    window.createNewWorkspace = createNewWorkspace;
    window.createNewWorkspacePrompt = createNewWorkspacePrompt;
    window.closeAllNavModals = closeAllNavModals;
    window.openWorkspaceModal = openWorkspaceModal;
    window.closeWorkspaceModal = closeWorkspaceModal;
    window.toggleKeyboardShortcutsSetting = toggleKeyboardShortcutsSetting;
    window.updateCoreCompletionStyleUI = updateCoreCompletionStyleUI;
    window.setCoreCompletionStyle = setCoreCompletionStyle;
    window.renderWorkspacesManageList = renderWorkspacesManageList;
    window.handleCreateWorkspaceSubmit = handleCreateWorkspaceSubmit;
    window.cycleWorkspace = cycleWorkspace;
    window.switchWorkspace = switchWorkspace;
    window.duplicateWorkspace = duplicateWorkspace;
    window.deleteWorkspaceByName = deleteWorkspaceByName;
    window.openCelestialPrompt = openCelestialPrompt;
    window.openCelestialConfirm = openCelestialConfirm;
    window.closeCelestialPrompt = closeCelestialPrompt;
    window.submitCelestialPrompt = submitCelestialPrompt;
    window.saveWorkspace = saveWorkspace;
    window.loadWorkspace = loadWorkspace;
    window.updateStatus = updateStatus;
    window.createInitialData = createInitialData;
}

export {
    openApogeeDB,
    migrateLocalStorageToIndexedDB,
    idbSaveWorkspace,
    idbDeleteWorkspace,
    idbGetWorkspace,
    idbSaveFileHandle,
    idbDeleteFileHandle,
    idbSaveSyncBaseline,
    idbGetSyncBaseline,
    idbDeleteSyncBaseline,
    getGitHubSyncBaseline,
    setGitHubSyncBaseline,
    restoreWorkspaceFileHandle,
    getWorkspacesList,
    setWorkspacesList,
    getCurrentWorkspaceName,
    setCurrentWorkspaceName,
    getWorkspaceStorageKey,
    updateWorkspaceDropdownUI,
    renderWorkspacePills,
    switchWorkspaceByIndex,
    createNewWorkspace,
    createNewWorkspacePrompt,
    openCelestialPrompt,
    openCelestialConfirm,
    closeCelestialPrompt,
    submitCelestialPrompt,
    closeAllNavModals,
    openWorkspaceModal,
    closeWorkspaceModal,
    toggleKeyboardShortcutsSetting,
    updateCoreCompletionStyleUI,
    setCoreCompletionStyle,
    renderWorkspacesManageList,
    handleCreateWorkspaceSubmit,
    cycleWorkspace,
    switchWorkspace,
    duplicateWorkspace,
    deleteWorkspaceByName,
    saveWorkspace,
    loadWorkspace,
    updateStatus,
    createInitialData
};

