const { spawn } = require('child_process');
const fs = require('fs');

const { createSampleWorkspace, getApogeeHtmlUrl, resolveChromeExecutable } = require('./test-helpers.cjs');

async function run() {
    console.log("🚀 Starting Headless Chromium CDP Test Runner...");

    // 1. Generate portable sample backup fixture
    const backupJson = createSampleWorkspace('Default');

    // 2. Launch Chromium cleanly via shared path resolver
    const chromePath = resolveChromeExecutable();
    let stderrBuf = '';
    const chrome = spawn(chromePath, [
        '--headless=new',
        '--remote-debugging-port=9333',
        '--no-sandbox',
        '--disable-gpu',
        '--disable-dev-shm-usage', '--allow-file-access-from-files', '--disable-web-security',
        '--no-first-run', '--no-default-browser-check',
        '--user-data-dir=/tmp/chrome-test-profile-' + Date.now(),
        'about:blank'
    ], { stdio: ['ignore', 'ignore', 'pipe'] });
    if (chrome.stderr) {
        chrome.stderr.on('data', chunk => {
            if (stderrBuf.length < 2000) stderrBuf += chunk.toString();
        });
    }

    let closed = false;
    function cleanup() {
        if (!closed) {
            closed = true;
            try { chrome.kill(); } catch (e) {}
        }
    }
    process.on('exit', cleanup);
    process.on('SIGINT', cleanup);

    // Wait for CDP port
    let wsEndpoint = null;
    for (let i = 0; i < 80; i++) {
        await new Promise(r => setTimeout(r, 250));
        try {
            const res = await fetch('http://127.0.0.1:9333/json/version');
            const data = await res.json();
            wsEndpoint = data.webSocketDebuggerUrl;
            if (wsEndpoint) break;
        } catch (e) {}
    }

    if (!wsEndpoint) {
        console.error(`❌ Failed to connect to Chromium CDP endpoint (${chromePath}): ${stderrBuf.trim()}`);
        cleanup();
        process.exit(1);
    }
    console.log("Connected to Chromium CDP:", wsEndpoint);

    // Get page websocket
    const listRes = await fetch('http://127.0.0.1:9333/json/list');
    const pages = await listRes.json();
    const targetPage = pages.find(p => p.type === 'page') || pages[0];
    console.log("Selected target page:", targetPage.title, targetPage.url);
    const pageWsUrl = targetPage.webSocketDebuggerUrl;

    const ws = new WebSocket(pageWsUrl);
    let msgId = 1;
    const pending = new Map();

    function send(method, params = {}) {
        return new Promise((resolve, reject) => {
            const id = msgId++;
            pending.set(id, { resolve, reject });
            ws.send(JSON.stringify({ id, method, params }));
        });
    }

    const consoleLogs = [];
    const errors = [];

    ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.id && pending.has(msg.id)) {
            const { resolve, reject } = pending.get(msg.id);
            pending.delete(msg.id);
            if (msg.error) reject(msg.error);
            else resolve(msg.result);
        } else if (msg.method === 'Runtime.consoleAPICalled') {
            const text = (msg.params.args || []).map(a => a.value || JSON.stringify(a)).join(' ');
            consoleLogs.push({ type: msg.params.type, text });
            if (msg.params.type === 'error') {
                errors.push(`Console Error: ${text}`);
            }
        } else if (msg.method === 'Runtime.exceptionThrown') {
            const text = msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || '');
            errors.push(`Runtime Exception: ${text}`);
        }
    };

    await new Promise((resolve) => {
        ws.onopen = resolve;
    });

    await send('Page.enable');
    await send('Runtime.enable');

    // Seed localStorage with user's Destiny Game backup before initial page load
    const seedScript = await send('Page.addScriptToEvaluateOnNewDocument', {
        source: `
            try {
                const backup = ${JSON.stringify(backupJson)};
                localStorage.setItem('orbitalWorkspace', JSON.stringify(backup.state));
                localStorage.setItem('orbitalWorkspace_Default', JSON.stringify(backup.state));
                localStorage.setItem('apogee_current_workspace', 'Default');
                localStorage.setItem('apogee_workspaces_list', JSON.stringify(['Default']));
            } catch(e) {
                console.error("Seed error:", e);
            }
        `
    });

    const evalScript = async (expr) => {
        const res = await send('Runtime.evaluate', {
            expression: expr,
            awaitPromise: true,
            returnByValue: true
        });
        if (res.exceptionDetails) {
            throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
        }
        return res.result?.value;
    };

    const apogeeUrl = getApogeeHtmlUrl();
    console.log(`Navigating to ${apogeeUrl}...`);
    await send('Page.navigate', { url: apogeeUrl });

    // Wait for page load and simulation
    await new Promise(r => setTimeout(r, 2000));

    // Remove seed script so future page reloads test true persistence without re-injecting initial data
    if (seedScript && seedScript.identifier) {
        await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: seedScript.identifier });
    }

    console.log("CURRENT URL:", await evalScript("document.location.href"));
    console.log("BODY HTML LEN:", await evalScript("document.body.innerHTML.length"));
    console.log("DOC TITLE:", await evalScript("document.title"));

    const testResults = [];

    // Test 1: App Initialized
    try {
        const isInit = await evalScript(`typeof window.initApp === 'function' && !!window.state`);
        testResults.push({ name: 'App Initialized & State exists', pass: isInit });
    } catch (e) {
        testResults.push({ name: 'App Initialized & State exists', pass: false, error: e.message });
    }

    // Test 2: User Cores Loaded
    try {
        const coreCount = await evalScript(`window.state.cores.length`);
        const firstCoreTitle = await evalScript(`window.state.cores[0]?.title`);
        testResults.push({
            name: `User Cores Loaded: count=${coreCount}, first="${firstCoreTitle}"`,
            pass: coreCount >= 1 && firstCoreTitle === 'Destiny Game'
        });
    } catch (e) {
        testResults.push({ name: 'User Cores Loaded', pass: false, error: e.message });
    }

    // Test 3: Canvas SVG Render
    try {
        const svgCores = await evalScript(`document.querySelectorAll('.core-node-group').length`);
        const svgTasks = await evalScript(`document.querySelectorAll('.task-node-group').length`);
        const svgOrbits = await evalScript(`document.querySelectorAll('.orbit-ring').length`);
        testResults.push({
            name: `Canvas SVG Render: cores=${svgCores}, tasks=${svgTasks}, orbits=${svgOrbits}`,
            pass: svgCores >= 1 && svgTasks >= 1 && svgOrbits >= 3
        });
    } catch (e) {
        testResults.push({ name: 'Canvas SVG Render', pass: false, error: e.message });
    }

    // Test 4: Modals and Drawers (All must open without ReferenceError)
    const modalsToTest = [
        { name: 'Inspector Drawer', fn: `openInspector(window.state.cores[0], 'core'); !document.getElementById('inspector-panel').classList.contains('hidden')` },
        { name: 'Dashboard Modal', fn: `openDashboard(); !document.getElementById('dashboard-modal').classList.contains('hidden')` },
        { name: 'Workspace Modal', fn: `openWorkspaceModal(); !document.getElementById('workspace-manager-modal').classList.contains('hidden')` },
        { name: 'Sprint Modal', fn: `openSprintModal(); !document.getElementById('sprint-modal').classList.contains('hidden')` },
        { name: 'Vault Modal', fn: `openVault(); !document.getElementById('vault-modal').classList.contains('hidden')` },
        { name: 'Backup Modal', fn: `openBackup(); !document.getElementById('backup-modal').classList.contains('hidden')` },
        { name: 'AI Settings Modal', fn: `openAiSettings(); !document.getElementById('ai-settings-modal').classList.contains('hidden')` },
        { name: 'Workflow Settings Modal', fn: `openWorkflowSettings(); !document.getElementById('workflow-settings-modal').classList.contains('hidden')` },
        { name: 'Theme Studio Modal', fn: `openThemeStudioModal(); !document.getElementById('theme-studio-modal').classList.contains('hidden')` },
        { name: 'Command Palette', fn: `openCommandPalette(); !document.getElementById('command-palette-modal').classList.contains('hidden')` },
        { name: 'Executive Briefing', fn: `openExecutiveBriefing(); !document.getElementById('briefing-modal').classList.contains('hidden')` }
    ];

    for (const m of modalsToTest) {
        try {
            const opened = await evalScript(m.fn);
            testResults.push({ name: `Modal: ${m.name}`, pass: !!opened });
            // Close it
            await evalScript(`if (typeof closeAllNavModals === 'function') closeAllNavModals(); if (typeof closeInspector === 'function') closeInspector();`);
        } catch (e) {
            testResults.push({ name: `Modal: ${m.name}`, pass: false, error: e.message });
        }
    }

    // Test 5: Hotkey ESC & ?
    try {
        await evalScript(`
            window.dispatchEvent(new KeyboardEvent('keydown', { key: '?' }));
        `);
        const shortcutsOpen = await evalScript(`!document.getElementById('command-palette-modal').classList.contains('hidden')`);
        testResults.push({ name: `Hotkey: '?' opens unified Command & Shortcuts Hub`, pass: shortcutsOpen });
        await evalScript(`
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        `);
        const shortcutsClosed = await evalScript(`document.getElementById('command-palette-modal').classList.contains('hidden')`);
        testResults.push({ name: `Hotkey: 'Escape' closes modal`, pass: shortcutsClosed });
    } catch (e) {
        testResults.push({ name: `Hotkeys`, pass: false, error: e.message });
    }

    // Test 6: Create New Core & Task via Sidebar Forms
    try {
        await evalScript(`
            document.getElementById('core-title').value = 'Automated Test Core';
            document.getElementById('add-core-form').dispatchEvent(new Event('submit'));
        `);
        const newCoreCount = await evalScript(`window.state.cores.length`);
        testResults.push({ name: `Add Core Action: cores=${newCoreCount}`, pass: newCoreCount === 2 });

        const initialTaskCount = await evalScript(`window.state.tasks.length`);
        await evalScript(`
            const cb = document.querySelector('.form-core-check');
            if (cb) cb.checked = true;
            document.getElementById('task-title').value = 'Automated Test Task';
            document.getElementById('add-task-form').dispatchEvent(new Event('submit'));
        `);
        const newTaskCount = await evalScript(`window.state.tasks.length`);
        testResults.push({ name: `Add Task Action: tasks=${newTaskCount}`, pass: newTaskCount === initialTaskCount + 1 });
    } catch (e) {
        testResults.push({ name: `Add Core/Task Actions`, pass: false, error: e.message });
    }

    // Test 7: List View Toggle Keybinding ('L') & Workspace Settings Checkbox Synchronization
    try {
        // Initially in canvas view
        const initialIsList = await evalScript(`!!window.isListView`);
        const initialToggleChecked = await evalScript(`document.getElementById('view-mode-toggle').checked`);
        
        // 1. Press 'L' to turn ON List View
        await evalScript(`
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'l', bubbles: true }));
        `);
        const isListAfter1stL = await evalScript(`window.isListView === true`);
        const toggleCheckedAfter1stL = await evalScript(`document.getElementById('view-mode-toggle').checked === true`);
        const listViewDisplayed = await evalScript(`document.getElementById('list-view-container').style.display !== 'none'`);

        testResults.push({ 
            name: `List View: 'L' key turns ON list view & syncs toggle checkbox`, 
            pass: isListAfter1stL && toggleCheckedAfter1stL && listViewDisplayed 
        });

        // 2. Press 'L' again to turn OFF List View (back to canvas)
        await evalScript(`
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'l', bubbles: true }));
        `);
        const isListAfter2ndL = await evalScript(`window.isListView === false`);
        const toggleCheckedAfter2ndL = await evalScript(`document.getElementById('view-mode-toggle').checked === false`);
        const canvasDisplayed = await evalScript(`document.getElementById('canvas-container').style.display !== 'none'`);

        testResults.push({ 
            name: `List View: 'L' key turns OFF list view & restores canvas`, 
            pass: isListAfter2ndL && toggleCheckedAfter2ndL && canvasDisplayed 
        });

        // 3. Workspace Settings section expansion sync test
        // Turn ON list view
        await evalScript(`window.toggleListView(true)`);
        // Expand workspace section in sidebar
        await evalScript(`toggleSidebarSection('workspace', true)`);
        const toggleInExpandedWorkspaceWhenActive = await evalScript(`document.getElementById('view-mode-toggle').checked === true`);
        
        // Turn OFF list view
        await evalScript(`window.toggleListView(false)`);
        const toggleInExpandedWorkspaceWhenInactive = await evalScript(`document.getElementById('view-mode-toggle').checked === false`);
        testResults.push({ 
            name: `Workspace Settings: flat list toggle checkbox copies active/inactive state on expansion`, 
            pass: toggleInExpandedWorkspaceWhenActive && toggleInExpandedWorkspaceWhenInactive 
        });
    } catch (e) {
        testResults.push({ name: `List View Toggle & Sync`, pass: false, error: e.message });
    }

    // Test 8: Desktop Native Integration & Window Controls
    try {
        const desktopFunctionsExist = await evalScript(`
            typeof window.initDesktopIntegration === 'function' &&
            typeof window.quickSaveApogee === 'function' &&
            typeof window.openApogeeFileAction === 'function' &&
            typeof window.saveApogeeFileAsAction === 'function' &&
            typeof window.desktopMinimizeWindow === 'function' &&
            typeof window.desktopMaximizeWindow === 'function' &&
            typeof window.desktopCloseWindow === 'function'
        `);
        testResults.push({ name: `Desktop Integration: Native bridge functions exposed`, pass: desktopFunctionsExist });

        // Simulate desktop app mode to verify frameless window controls activation
        await evalScript(`
            window.__TAURI__ = {};
            window.initDesktopIntegration();
        `);
        const winControlsVisible = await evalScript(`
            !document.getElementById('desktop-window-controls').classList.contains('hidden')
        `);
        const topDragVisible = await evalScript(`
            (() => {
                const strip = document.getElementById('tauri-top-drag-strip');
                if (strip) return !strip.classList.contains('hidden');
                const topbar = document.getElementById('apogee-topbar');
                return !!(topbar && !topbar.classList.contains('hidden'));
            })()
        `);
        testResults.push({ 
            name: `Desktop Integration: Frameless window controls and drag strip activate in desktop mode`, 
            pass: winControlsVisible && topDragVisible 
        });

        // Command palette includes desktop actions when in desktop mode
        await evalScript(`
            window.openCommandPalette();
            window.updateCommandPaletteResults('window');
        `);
        const commandPaletteHasDesktop = await evalScript(`
            Array.from(document.querySelectorAll('.cmd-palette-item')).some(el => /Minimi[sz]e|Maximi[sz]e/i.test(el.textContent))
        `);
        await evalScript(`window.closeCommandPalette();`);
        testResults.push({ 
            name: `Desktop Integration: Command palette contains desktop window actions`, 
            pass: commandPaletteHasDesktop 
        });
    } catch (e) {
        testResults.push({ name: `Desktop Integration`, pass: false, error: e.message });
    }

    // Test 9: Theme Selection & Cold Boot Persistence
    try {
        // 1. Apply 'ristretto' theme
        await evalScript(`
            window.applyTheme('ristretto');
        `);
        const prefBeforeReload = await evalScript(`localStorage.getItem('apogee_preferred_theme')`);
        const stateThemeBeforeReload = await evalScript(`window.state.theme`);
        const bgBeforeReload = await evalScript(`document.documentElement.style.getPropertyValue('--theme-bg')`);
        
        // 2. Reload the page (cold boot)
        await send('Page.navigate', { url: getApogeeHtmlUrl() });
        await new Promise(r => setTimeout(r, 1500));

        const stateThemeAfterReload = await evalScript(`window.state.theme`);
        const dropdownAfterReload = await evalScript(`document.getElementById('theme-select').value`);
        const bgAfterReload = await evalScript(`document.documentElement.style.getPropertyValue('--theme-bg')`);
        const prefAfter = await evalScript(`localStorage.getItem('apogee_preferred_theme')`);
        const workspaceData = await evalScript(`localStorage.getItem('orbitalWorkspace')`);
        console.log("DEBUG THEME:", { prefBeforeReload, stateThemeBeforeReload, bgBeforeReload, stateThemeAfterReload, dropdownAfterReload, bgAfterReload, prefAfter, workspaceDataLen: workspaceData?.length });

        const themePersisted = (prefBeforeReload === 'ristretto') &&
                               (stateThemeAfterReload === 'ristretto') &&
                               (dropdownAfterReload === 'ristretto') &&
                               (bgAfterReload === bgBeforeReload);

        testResults.push({
            name: `Theme Persistence: Theme 'ristretto' persists across page reload (${stateThemeAfterReload})`,
            pass: themePersisted
        });
    } catch (e) {
        testResults.push({ name: `Theme Persistence`, pass: false, error: e.message });
    }

    // Test 10: In-Canvas Quick-Add (Double Click Detection with Active Core)
    try {
        const dblClickSuccess = await evalScript(`
            // Simulate double click on canvas
            window.handleCanvasDblClick({ clientX: 650, clientY: 450 });
            const modalOpen = !document.getElementById('canvas-quick-add').classList.contains('hidden');
            const targetInfoText = document.getElementById('quick-add-target-info').textContent;
            
            // Fill title and submit
            document.getElementById('quick-add-title').value = 'Quick Add Satellite Test';
            window.submitQuickAdd();
            
            const taskFound = window.state.tasks.some(t => t.title === 'Quick Add Satellite Test');
            const modalClosed = document.getElementById('canvas-quick-add').classList.contains('hidden');
            modalOpen && targetInfoText.includes('Destiny Game') && taskFound && modalClosed;
        `);
        testResults.push({
            name: `In-Canvas Quick-Add: Double click recognizes active core & launches satellite`,
            pass: !!dblClickSuccess
        });
    } catch (e) {
        testResults.push({ name: `In-Canvas Quick-Add`, pass: false, error: e.message });
    }

    // Test 11: Sidebar Orbiter Creation (Auto Core Detection & Form Submission)
    try {
        const sidebarOrbiterSuccess = await evalScript(`
            toggleSidebarSection('task', true);
            document.getElementById('task-title').value = 'Sidebar Auto-Core Orbiter';
            document.getElementById('add-task-form').dispatchEvent(new Event('submit'));
            
            const task = window.state.tasks.find(t => t.title === 'Sidebar Auto-Core Orbiter');
            task && task.coreIds && task.coreIds.length > 0;
        `);
        testResults.push({
            name: `Sidebar Orbiter Form: Automatically selects active core & launches without error`,
            pass: !!sidebarOrbiterSuccess
        });
    } catch (e) {
        testResults.push({ name: `Sidebar Orbiter Form`, pass: false, error: e.message });
    }

    // Test 12: Keyboard Shortcuts Audit ('C', '1', '2', '3', 'J', 'K', '/', 'Space', 'Enter', 'Escape')
    try {
        const shortcutsAudit = await evalScript(`
            const results = {};
            const target = window.state.tasks.find(t => t.title === 'Quick Add Satellite Test') || window.state.tasks[0];
            window.selectedTaskIds.clear();
            window.selectedTaskIds.add(target.id);

            // Test 1: Snap to inner orbit ('1')
            window.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true }));
            results.snap1 = (target.phase === 'inner');

            // Test 2: Snap to middle orbit ('2')
            window.dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true }));
            results.snap2 = (target.phase === 'middle');

            // Test 3: Snap to outer orbit ('3')
            window.dispatchEvent(new KeyboardEvent('keydown', { key: '3', bubbles: true }));
            results.snap3 = (target.phase === 'outer');

            // Test 4: Toggle Completion ('C')
            const initialStatus = target.status;
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', bubbles: true }));
            const statusAfterC = target.status;
            results.toggleStatus = (initialStatus !== statusAfterC && statusAfterC === 'Completed');
            // Toggle back to active orbit so it remains an active satellite for cycling
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', bubbles: true }));

            // Test 5: Cycle Satellites ('J' & 'K')
            const idBeforeJ = Array.from(window.selectedTaskIds)[0];
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', bubbles: true }));
            const idAfterJ = Array.from(window.selectedTaskIds)[0];
            results.cycleJ = (window.state.tasks.length > 1 ? idBeforeJ !== idAfterJ : true);

            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', bubbles: true }));
            const idAfterK = Array.from(window.selectedTaskIds)[0];
            results.cycleK = (idAfterK === idBeforeJ);

            // Test 6: Focus Search ('/')
            window.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }));
            results.focusSearch = (document.activeElement === document.getElementById('workspace-search'));

            // Test 7: Escape Key
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            results.escapeClears = (document.activeElement !== document.getElementById('workspace-search'));

            results;
        `);

        const allShortcutsPassed = shortcutsAudit.snap1 &&
                                    shortcutsAudit.snap2 &&
                                    shortcutsAudit.snap3 &&
                                    shortcutsAudit.toggleStatus &&
                                    shortcutsAudit.cycleJ &&
                                    shortcutsAudit.cycleK &&
                                    shortcutsAudit.focusSearch &&
                                    shortcutsAudit.escapeClears;

        testResults.push({
            name: `Keyboard Shortcuts Audit: 1, 2, 3, C, J, K, /, Escape all execute correctly`,
            pass: allShortcutsPassed
        });
    } catch (e) {
        testResults.push({ name: `Keyboard Shortcuts Audit`, pass: false, error: e.message });
    }

    // Test 13: Aspect 1 - File Associations, CLI & Single-Instance Forwarding
    try {
        const singleInstanceSuccess = await evalScript(`
            const hasApogeeDesktop = typeof window.ApogeeDesktop === 'object';
            const hasGetInitialOpenFile = typeof window.ApogeeDesktop.getInitialOpenFile === 'function';
            const hasInitListeners = typeof window.ApogeeDesktop.initDesktopEventListeners === 'function';
            const hasLoadLinkedFile = typeof window.loadLinkedDesktopFile === 'function';

            hasApogeeDesktop && hasGetInitialOpenFile && hasInitListeners && hasLoadLinkedFile;
        `);

        testResults.push({
            name: `Aspect 1: File Associations, CLI & Single-Instance bridge operational`,
            pass: !!singleInstanceSuccess
        });
    } catch (e) {
        testResults.push({ name: `Aspect 1: Single-Instance & CLI Integration`, pass: false, error: e.message });
    }

    // Test 14: Canvas Lock (Presentation & Review Mode)
    try {
        const lockAudit = await evalScript(`
            (() => {
                const results = {};
                const state = window.state;
                const hud = document.getElementById('canvas-lock-hud');
                const icon = document.getElementById('canvas-lock-icon');
                const btn = document.getElementById('canvas-lock-btn');

                results.initUnlocked = state.isCanvasLocked === false && hud.classList.contains('hidden') && icon.classList.contains('fa-lock-open');

                // 1. Toggle lock ON via function/button
                window.toggleCanvasLock(true);
                results.lockActive = state.isCanvasLocked === true && !hud.classList.contains('hidden') && icon.classList.contains('fa-lock');

                // 2. Verify quick-add dblclick is suppressed
                const quickAddModal = document.getElementById('canvas-quick-add');
                const quickAddWasHidden = quickAddModal.classList.contains('hidden');
                window.handleCanvasDblClick({ clientX: 650, clientY: 450 });
                results.quickAddSuppressed = quickAddModal.classList.contains('hidden') && quickAddWasHidden;

                // 3. Test Alt+L shortcut to unlock
                window.dispatchEvent(new KeyboardEvent('keydown', { key: 'l', code: 'KeyL', altKey: true, bubbles: true }));
                results.unlockedViaAltL = state.isCanvasLocked === false && hud.classList.contains('hidden') && icon.classList.contains('fa-lock-open');

                // 4. Test Alt+L shortcut to lock again
                window.dispatchEvent(new KeyboardEvent('keydown', { key: 'l', code: 'KeyL', altKey: true, bubbles: true }));
                results.relockedViaAltL = state.isCanvasLocked === true && !hud.classList.contains('hidden') && icon.classList.contains('fa-lock');

                // 5. Restore unlocked state
                window.toggleCanvasLock(false);
                results.finalUnlocked = state.isCanvasLocked === false && hud.classList.contains('hidden');

                return results;
            })()
        `);

        const allLockPassed = lockAudit.initUnlocked &&
                              lockAudit.lockActive &&
                              lockAudit.quickAddSuppressed &&
                              lockAudit.unlockedViaAltL &&
                              lockAudit.relockedViaAltL &&
                              lockAudit.finalUnlocked;

        testResults.push({
            name: `Canvas Lock (Presentation Mode): HUD toggle, drag/quick-add guard, and Alt+L hotkey operational`,
            pass: !!allLockPassed,
            error: allLockPassed ? undefined : JSON.stringify(lockAudit)
        });
    } catch (e) {
        testResults.push({ name: `Canvas Lock (Presentation Mode)`, pass: false, error: e.message });
    }

    // Test 15: Focus Isolation Filters (Shift+1, Shift+2, Shift+3, Shift+B, Escape)
    try {
        const filterAudit = await evalScript(`
            (() => {
                const results = {};
                const hud = document.getElementById('canvas-filter-hud');
                const label = document.getElementById('canvas-filter-label');

                // 1. Initially no focus filter
                results.initNoFilter = (window.state.focusFilter === null || window.state.focusFilter === undefined) && hud.classList.contains('hidden');

                // 2. Press Shift+1 (Inner / Active Ring)
                window.dispatchEvent(new KeyboardEvent('keydown', { key: '1', code: 'Digit1', shiftKey: true, bubbles: true }));
                results.shift1Active = (window.state.focusFilter === 'inner') && !hud.classList.contains('hidden') && label.textContent.includes('Active Ring');
                results.shift1SvgFiltering = document.querySelector('#canvas-container svg.focus-filter-active') !== null;

                // 3. Press Shift+2 (Middle / Up Next Ring)
                window.dispatchEvent(new KeyboardEvent('keydown', { key: '2', code: 'Digit2', shiftKey: true, bubbles: true }));
                results.shift2Active = (window.state.focusFilter === 'middle') && !hud.classList.contains('hidden') && label.textContent.includes('Up Next Ring');

                // 4. Press Shift+3 (Outer / Backlog Ring)
                window.dispatchEvent(new KeyboardEvent('keydown', { key: '3', code: 'Digit3', shiftKey: true, bubbles: true }));
                results.shift3Active = (window.state.focusFilter === 'outer') && !hud.classList.contains('hidden') && label.textContent.includes('Backlog Ring');

                // 5. Press Shift+B (Critical Blocker Path)
                window.dispatchEvent(new KeyboardEvent('keydown', { key: 'B', code: 'KeyB', shiftKey: true, bubbles: true }));
                results.shiftBActive = (window.state.focusFilter === 'blockers') && !hud.classList.contains('hidden') && label.textContent.includes('Critical Blocker Path');

                // 6. Press Escape to clear filter
                window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
                results.escClearsFilter = (window.state.focusFilter === null) && hud.classList.contains('hidden') && (document.querySelector('#canvas-container svg.focus-filter-active') === null);

                return results;
            })()
        `);

        const allFiltersPassed = filterAudit.initNoFilter &&
                                 filterAudit.shift1Active &&
                                 filterAudit.shift1SvgFiltering &&
                                 filterAudit.shift2Active &&
                                 filterAudit.shift3Active &&
                                 filterAudit.shiftBActive &&
                                 filterAudit.escClearsFilter;

        testResults.push({
            name: `Focus Isolation Filters: Shift+1/2/3, Shift+B, HUD indicators & Esc reset`,
            pass: !!allFiltersPassed,
            error: allFiltersPassed ? undefined : JSON.stringify(filterAudit)
        });
    } catch (e) {
        testResults.push({ name: `Focus Isolation Filters`, pass: false, error: e.message });
    }

    // Test 16: Orbital Density & Backlog Clustering (Threshold >8, Cluster Node, Popover Drawer, Alt+C Toggle)
    try {
        const clusterAudit = await evalScript(`
            (async () => {
                const results = {};
                const coreId = window.state.cores[0].id;
                const popover = document.getElementById('orbital-cluster-popover');

                // 1. Initial State: orbitalClusteringEnabled is true, cluster threshold is 8
                results.initialConfig = (window.state.orbitalClusteringEnabled !== false) && (window.state.orbitalClusterThreshold === 8);

                // Count existing active outer tasks for this core
                const existingOuterCount = window.state.tasks.filter(t => !t.absorbed && t.status !== 'Archived' && t.coreIds && t.coreIds[0] === coreId && t.phase === 'outer').length;

                // 2. Add 10 tasks to the outer orbit of core 0 to trigger clustering (>8 threshold)
                const baseId = Date.now();
                for (let i = 0; i < 10; i++) {
                    window.state.tasks.push({
                        id: 'cluster-test-task-' + baseId + '-' + i,
                        title: 'Backlog Item ' + (i + 1),
                        coreIds: [coreId],
                        phase: 'outer',
                        status: 'Planned',
                        type: 'Story',
                        oeiFib: (i % 5) + 1,
                        x: 0,
                        y: 0
                    });
                }

                // Restart simulation to trigger layout recalculation
                window.restartSimulation(0.3);

                // Total outer tasks = existingOuterCount + 10. Top 6 stay visible, remaining cluster.
                const expectedClustered = (existingOuterCount + 10) - 6;

                // 3. Verify clustering occurred
                const clusters = window.getActiveClusters ? window.getActiveClusters() : window.activeClusters;
                results.clusterFormed = Array.isArray(clusters) && clusters.length >= 1;
                
                const outerCluster = clusters ? clusters.find(c => c.phase === 'outer' && c.coreId === coreId) : null;
                results.hasOuterCluster = !!outerCluster;
                results.clusterTaskCount = outerCluster ? outerCluster.tasks.length : 0;
                results.clusterTasksCountCorrect = (results.clusterTaskCount === expectedClustered);

                // Check cluster SVG element and badge text
                const clusterSvgNodes = document.querySelectorAll('.cluster-node-group');
                results.clusterSvgExists = clusterSvgNodes.length >= 1;
                const badgeEl = clusterSvgNodes[0] ? clusterSvgNodes[0].querySelector('.cluster-badge-text') : null;
                results.badgeCorrect = badgeEl ? badgeEl.textContent.trim() === ('+' + expectedClustered) : false;

                // 4. Test opening cluster popover drawer
                window.openClusterPopover(outerCluster, 400, 300);
                results.popoverOpened = !popover.classList.contains('hidden');
                const titleEl = document.getElementById('cluster-popover-title');
                results.popoverTitle = titleEl ? titleEl.textContent : '';
                const taskItems = document.querySelectorAll('#cluster-popover-list > div');
                results.popoverItemsRendered = (taskItems.length === expectedClustered);

                // 5. Test clicking a task inspector button from popover
                const firstClusteredTaskId = outerCluster.tasks[0].id;
                window.openInspectorForClusteredTask(firstClusteredTaskId);
                results.inspectorOpened = !document.getElementById('inspector-panel').classList.contains('hidden');
                results.popoverClosedOnInspect = popover.classList.contains('hidden');
                window.closeInspector();

                // 6. Test Alt+C shortcut to disable orbital clustering
                window.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', code: 'KeyC', altKey: true, bubbles: true }));
                await new Promise(r => setTimeout(r, 450));

                results.disabledViaAltC = (window.state.orbitalClusteringEnabled === false);
                const clustersAfterDisable = window.getActiveClusters ? window.getActiveClusters() : window.activeClusters;
                results.clustersEmptyWhenDisabled = (!clustersAfterDisable || clustersAfterDisable.length === 0);
                const clusterSvgAfterDisable = document.querySelectorAll('.cluster-node-group');
                results.clusterSvgRemovedWhenDisabled = (clusterSvgAfterDisable.length === 0);

                // 7. Test Alt+C shortcut to re-enable orbital clustering
                window.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', code: 'KeyC', altKey: true, bubbles: true }));
                await new Promise(r => setTimeout(r, 450));

                results.reenabledViaAltC = (window.state.orbitalClusteringEnabled === true);
                const clustersAfterReenable = window.getActiveClusters ? window.getActiveClusters() : window.activeClusters;
                results.clustersRestoredWhenReenabled = (clustersAfterReenable && clustersAfterReenable.length >= 1);
                const clusterSvgAfterReenable = document.querySelectorAll('.cluster-node-group');
                results.clusterSvgRestored = (clusterSvgAfterReenable.length >= 1);

                // Cleanup added test tasks so we leave state clean
                window.state.tasks = window.state.tasks.filter(t => !t.id.startsWith('cluster-test-task-' + baseId));
                window.restartSimulation(0.3);

                return results;
            })()
        `);

        const allClusteringPassed = clusterAudit.initialConfig &&
                                    clusterAudit.clusterFormed &&
                                    clusterAudit.hasOuterCluster &&
                                    clusterAudit.clusterTasksCountCorrect &&
                                    clusterAudit.clusterSvgExists &&
                                    clusterAudit.badgeCorrect &&
                                    clusterAudit.popoverOpened &&
                                    clusterAudit.popoverItemsRendered &&
                                    clusterAudit.inspectorOpened &&
                                    clusterAudit.popoverClosedOnInspect &&
                                    clusterAudit.disabledViaAltC &&
                                    clusterAudit.clustersEmptyWhenDisabled &&
                                    clusterAudit.clusterSvgRemovedWhenDisabled &&
                                    clusterAudit.reenabledViaAltC &&
                                    clusterAudit.clustersRestoredWhenReenabled &&
                                    clusterAudit.clusterSvgRestored;

        testResults.push({
            name: `Orbital Clustering: Threshold (>8), SVG cluster node (+4 badge), popover drawer, inspector handoff & Alt+C toggle`,
            pass: !!allClusteringPassed,
            error: allClusteringPassed ? undefined : JSON.stringify(clusterAudit)
        });
    } catch (e) {
        testResults.push({ name: `Orbital Density & Backlog Clustering`, pass: false, error: e.message });
    }

    // Test 14: In-App Celestial Prompt Modal (Zero browser route / Zero window.prompt)
    try {
        const promptAudit = await evalScript(`
            (function() {
                // Ensure native window.prompt is guarded against being invoked
                let nativePromptCalled = false;
                window.prompt = function() {
                    nativePromptCalled = true;
                    throw new Error("window.prompt was invoked!");
                };

                // 1. Click top-bar '+' button to launch prompt
                const addBtn = document.querySelector('button[title="Create New Workspace"]');
                if (!addBtn) return { error: 'Add button not found' };
                addBtn.click();

                const promptModal = document.getElementById('celestial-prompt-modal');
                const isPromptVisible = promptModal && !promptModal.classList.contains('hidden');
                const promptTitle = document.getElementById('celestial-prompt-title')?.textContent;
                const promptLabel = document.getElementById('celestial-prompt-label')?.textContent;
                const promptInput = document.getElementById('celestial-prompt-input');
                const defaultVal = promptInput?.value;

                // 2. Test Escape key dismissal
                window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
                const isDismissedOnEsc = promptModal && promptModal.classList.contains('hidden');

                // 3. Re-open and create new workspace "Nebula Project"
                addBtn.click();
                promptInput.value = 'Nebula Project';
                document.getElementById('celestial-prompt-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

                const isClosedAfterSubmit = promptModal && promptModal.classList.contains('hidden');
                const currentWs = window.getCurrentWorkspaceName();
                const wsList = window.getWorkspacesList();
                const wsCreated = wsList.includes('Nebula Project') && currentWs === 'Nebula Project';

                return {
                    nativePromptCalled,
                    isPromptVisible,
                    promptTitle,
                    promptLabel,
                    defaultVal,
                    isDismissedOnEsc,
                    isClosedAfterSubmit,
                    wsCreated,
                    currentWs
                };
            })()
        `);

        const promptPassed = !promptAudit.nativePromptCalled &&
                             promptAudit.isPromptVisible &&
                             promptAudit.promptTitle === 'Create New Workspace' &&
                             promptAudit.promptLabel === 'Enter a name for the new workspace:' &&
                             promptAudit.defaultVal.startsWith('Workspace ') &&
                             promptAudit.isDismissedOnEsc &&
                             promptAudit.isClosedAfterSubmit &&
                             promptAudit.wsCreated;

        testResults.push({
            name: `In-App Workspace Prompt: Celestial modal replaces browser prompt (zero tauri/route leakage, Esc cancel & creation)`,
            pass: !!promptPassed,
            error: promptPassed ? undefined : JSON.stringify(promptAudit)
        });
    } catch (e) {
        testResults.push({ name: `In-App Workspace Prompt`, pass: false, error: e.message });
    }

    console.log("\n==================== TEST RESULTS ====================");
    let allPassed = true;
    for (const t of testResults) {
        if (t.pass) {
            console.log(`✅ PASS: ${t.name}`);
        } else {
            allPassed = false;
            console.log(`❌ FAIL: ${t.name} -> ${t.error || 'Assertion failed'}`);
        }
    }

    if (errors.length > 0) {
        console.log("\n⚠️ Runtime Errors Recorded:");
        errors.forEach(err => console.log(`  - ${err}`));
        allPassed = false;
    } else {
        console.log("\n🎉 ZERO Runtime Exceptions or Errors!");
    }

    cleanup();
    process.exit(allPassed ? 0 : 1);
}

run().catch(err => {
    console.error("Runner failed:", err);
    process.exit(1);
});
