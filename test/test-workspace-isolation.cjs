const { spawn } = require('child_process');
const fs = require('fs');

async function testWorkspaceIsolation() {
    console.log("🚀 Testing Multi-Workspace Switching & Disk File Isolation...");

    const chrome = spawn('/usr/bin/chromium', [
        '--headless=new',
        '--remote-debugging-port=9335',
        '--no-sandbox',
        '--disable-gpu',
        '--disable-dev-shm-usage',
        '--user-data-dir=/tmp/chrome-ws-profile-' + Date.now(),
        'about:blank'
    ]);

    function cleanup() {
        try { chrome.kill(); } catch (e) {}
    }
    process.on('exit', cleanup);
    process.on('SIGINT', cleanup);

    let wsEndpoint = null;
    for (let i = 0; i < 30; i++) {
        await new Promise(r => setTimeout(r, 200));
        try {
            const res = await fetch('http://127.0.0.1:9335/json/version');
            const data = await res.json();
            wsEndpoint = data.webSocketDebuggerUrl;
            if (wsEndpoint) break;
        } catch (e) {}
    }

    if (!wsEndpoint) {
        console.error("❌ Failed to connect to Chromium CDP endpoint.");
        cleanup();
        process.exit(1);
    }

    const listRes = await fetch('http://127.0.0.1:9335/json/list');
    const pages = await listRes.json();
    const targetPage = pages.find(p => p.type === 'page') || pages[0];
    const ws = new WebSocket(targetPage.webSocketDebuggerUrl);

    let msgId = 1;
    const pending = new Map();
    function send(method, params = {}) {
        return new Promise((resolve, reject) => {
            const id = msgId++;
            pending.set(id, { resolve, reject });
            ws.send(JSON.stringify({ id, method, params }));
        });
    }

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
            if (msg.params.type === 'error') {
                console.log(`[Browser Console Error]: ${text}`);
                errors.push(`Console Error: ${text}`);
            }
        } else if (msg.method === 'Runtime.exceptionThrown') {
            const text = msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || '');
            console.log(`[Browser Exception]: ${text}`);
            errors.push(`Runtime Exception: ${text}`);
        }
    };

    await new Promise(r => { ws.onopen = r; });
    await send('Page.enable');
    await send('Runtime.enable');

    const backupContent = fs.readFileSync('/home/james/Backuptest.apogee', 'utf8');

    await send('Page.addScriptToEvaluateOnNewDocument', {
        source: `
            localStorage.clear();
            localStorage.setItem('apogee_workspaces', JSON.stringify(['Apogee_Backup']));
            localStorage.setItem('apogee_current_workspace', 'Apogee_Backup');
            localStorage.setItem('apogee_file_path_Apogee_Backup', '/home/james/Backuptest.apogee');

            window._diskWrites = [];

            // Mock Tauri desktop bridge
            window.__TAURI__ = {
                core: {
                    invoke: async (cmd, args) => {
                        if (cmd === 'read_apogee_file') {
                            if (args.path === '/home/james/Backuptest.apogee') {
                                return ${JSON.stringify(backupContent)};
                            }
                            return null;
                        }
                        if (cmd === 'save_apogee_file') {
                            window._diskWrites.push({
                                path: args.path,
                                content: JSON.parse(args.content),
                                time: Date.now()
                            });
                            return true;
                        }
                        return null;
                    }
                },
                window: {
                    getCurrentWindow: () => ({ setTitle: () => {} })
                }
            };
        `
    });

    const evalScript = async (expr) => {
        const res = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
        if (res.exceptionDetails) {
            throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
        }
        return res.result?.value;
    };

    await send('Page.navigate', { url: 'file:///home/james/Projects/Apogee/apogee.html' });
    await new Promise(r => setTimeout(r, 2000));

    // 1. Verify boot on Apogee_Backup
    console.log("Step 1: Checking initial boot on Workspace 1 ('Apogee_Backup')...");
    const ws1Name = await evalScript("window.getCurrentWorkspaceName()");
    const ws1Cores = await evalScript("window.state.cores.length");
    const ws1FirstCore = await evalScript("window.state.cores[0]?.title");
    const ws1Tasks = await evalScript("window.state.tasks.length");
    console.log(`Workspace: "${ws1Name}", Cores: ${ws1Cores} ("${ws1FirstCore}"), Tasks: ${ws1Tasks}`);

    if (ws1Name !== 'Apogee_Backup' || ws1Cores !== 1 || ws1FirstCore !== 'Destiny Game') {
        throw new Error(`Step 1 Failed: Expected Apogee_Backup with Destiny Game, got ${ws1Name} (${ws1FirstCore})`);
    }
    console.log("✅ PASS: Workspace 1 loaded with Destiny Game!");

    // 2. Create Workspace 2 ("Test")
    console.log("Step 2: Creating Workspace 2 ('Test')...");
    await evalScript("window.createNewWorkspace('Test')");
    await new Promise(r => setTimeout(r, 500));

    const ws2Name = await evalScript("window.getCurrentWorkspaceName()");
    const ws2Cores = await evalScript("window.state.cores.length");
    const ws2Path = await evalScript("localStorage.getItem('apogee_file_path_Test')");
    const activePath = await evalScript("window.activeFilePath");
    console.log(`Workspace: "${ws2Name}", Cores: ${ws2Cores}, Dedicated Path: ${ws2Path}, ActivePath: ${activePath}`);

    if (ws2Name !== 'Test' || ws2Cores !== 0 || ws2Path !== '/home/james/Test.apogee' || activePath !== '/home/james/Test.apogee') {
        throw new Error(`Step 2 Failed: Expected clean Test workspace dedicated to /home/james/Test.apogee, got ${ws2Name}, path: ${ws2Path}, activePath: ${activePath}`);
    }
    console.log("✅ PASS: Workspace 2 created with dedicated file /home/james/Test.apogee!");

    // 3. Add tasks to Workspace 2 and test explicit quickSaveApogee
    console.log("Step 3: Adding Core & Task to Workspace 2 and testing quickSaveApogee...");
    await evalScript(`
        document.getElementById('core-title').value = 'Test Suite Core';
        document.getElementById('core-category').value = 'Engineering';
        document.getElementById('add-core-form').dispatchEvent(new Event('submit'));
    `);
    await new Promise(r => setTimeout(r, 500));

    const ws2CoreCount = await evalScript("window.state.cores.length");
    const ws2CoreTitle = await evalScript("window.state.cores[0]?.title");
    console.log(`Workspace 2 Cores: ${ws2CoreCount} ("${ws2CoreTitle}")`);
    if (ws2CoreCount !== 1 || ws2CoreTitle !== 'Test Suite Core') {
        throw new Error(`Step 3 Failed: Expected Test Suite Core in Workspace 2`);
    }

    // Add task and execute quickSaveApogee (Ctrl+S / Save action)
    await evalScript(`
        const coreId = window.state.cores[0].id;
        window.state.tasks.push({
            id: 'task-test-001',
            title: 'Test Satellite Task',
            category: 'Engineering',
            phase: 'middle',
            type: 'Task',
            status: 'Not Started',
            coreIds: [coreId],
            dependsOn: [],
            moons: []
        });
        window.saveWorkspace();
    `);
    await new Promise(r => setTimeout(r, 600));

    // Test explicit quickSave
    await evalScript("window.quickSaveApogee()");
    await new Promise(r => setTimeout(r, 600));

    // Verify Workspace 2 never overwrote Backuptest.apogee
    const badWrites = await evalScript(`
        window._diskWrites.filter(w => w.path === '/home/james/Backuptest.apogee' && w.content.workspaceName === 'Test')
    `);
    if (badWrites && badWrites.length > 0) {
        throw new Error("❌ CRITICAL FAILURE: Workspace 2 auto-saved into Workspace 1's disk file!");
    }

    // Verify Workspace 2 wrote to its own Test.apogee file
    const goodWrites = await evalScript(`
        window._diskWrites.filter(w => w.path === '/home/james/Test.apogee' && w.content.workspaceName === 'Test')
    `);
    if (!goodWrites || goodWrites.length === 0) {
        throw new Error("❌ FAILURE: Workspace 2 did not write to its own dedicated /home/james/Test.apogee file!");
    }
    console.log("✅ PASS: Workspace 2 quickSaved directly to /home/james/Test.apogee without touching Workspace 1's file!");

    // 4. Switch from Workspace 2 back to Workspace 1 ("Apogee_Backup")
    console.log("Step 4: Switching back to Workspace 1 ('Apogee_Backup')...");
    await evalScript("window.switchWorkspace('Apogee_Backup')");
    await new Promise(r => setTimeout(r, 800));

    const backToWs1Name = await evalScript("window.getCurrentWorkspaceName()");
    const backToWs1Cores = await evalScript("window.state.cores.length");
    const backToWs1FirstCore = await evalScript("window.state.cores[0]?.title");
    const backToWs1Tasks = await evalScript("window.state.tasks.length");
    const backToWs1Path = await evalScript("window.activeFilePath");
    console.log(`Workspace: "${backToWs1Name}", Cores: ${backToWs1Cores} ("${backToWs1FirstCore}"), Tasks: ${backToWs1Tasks}, File: ${backToWs1Path}`);

    if (backToWs1Name !== 'Apogee_Backup' || backToWs1Cores !== 1 || backToWs1FirstCore !== 'Destiny Game' || backToWs1Tasks !== ws1Tasks) {
        throw new Error(`Step 4 Failed: Expected Apogee_Backup with Destiny Game intact, got cores=${backToWs1Cores}, first="${backToWs1FirstCore}", tasks=${backToWs1Tasks} (expected ${ws1Tasks})`);
    }
    console.log("✅ PASS: Switched back to Workspace 1! Destiny Game and all tasks 100% intact!");

    // 5. Switch from Workspace 1 back to Workspace 2 ("Test")
    console.log("Step 5: Switching back to Workspace 2 ('Test')...");
    await evalScript("window.switchWorkspace('Test')");
    await new Promise(r => setTimeout(r, 800));

    const backToWs2Name = await evalScript("window.getCurrentWorkspaceName()");
    const backToWs2Cores = await evalScript("window.state.cores.length");
    const backToWs2FirstCore = await evalScript("window.state.cores[0]?.title");
    const backToWs2Tasks = await evalScript("window.state.tasks.length");
    const backToWs2FirstTask = await evalScript("window.state.tasks[0]?.title");
    console.log(`Workspace: "${backToWs2Name}", Cores: ${backToWs2Cores} ("${backToWs2FirstCore}"), Tasks: ${backToWs2Tasks} ("${backToWs2FirstTask}")`);

    if (backToWs2Name !== 'Test' || backToWs2Cores !== 1 || backToWs2FirstCore !== 'Test Suite Core' || backToWs2Tasks !== 1 || backToWs2FirstTask !== 'Test Satellite Task') {
        throw new Error(`Step 5 Failed: Workspace 2 data was lost! Expected Test Suite Core and Test Satellite Task, got cores=${backToWs2Cores}, tasks=${backToWs2Tasks}`);
    }
    console.log("✅ PASS: Switched back to Workspace 2! All Workspace 2 data 100% intact!");

    // 6. Test Focus Event Safety
    console.log("Step 6: Testing window focus event safety while on Workspace 2...");
    await evalScript("window.dispatchEvent(new Event('focus'))");
    await new Promise(r => setTimeout(r, 500));

    const postFocusWs = await evalScript("window.getCurrentWorkspaceName()");
    const postFocusCores = await evalScript("window.state.cores.length");
    const postFocusCoreTitle = await evalScript("window.state.cores[0]?.title");
    if (postFocusWs !== 'Test' || postFocusCoreTitle !== 'Test Suite Core') {
        throw new Error("Step 6 Failed: Window focus corrupted workspace state!");
    }
    console.log("✅ PASS: Window focus event did not corrupt or pull Workspace 1's file!");

    // 7. Rapid toggling test (Cycle / switch 6 times)
    console.log("Step 7: Testing rapid switching stability (6 cycles)...");
    for (let i = 0; i < 6; i++) {
        const target = i % 2 === 0 ? 'Apogee_Backup' : 'Test';
        await evalScript(`window.switchWorkspace('${target}')`);
        await new Promise(r => setTimeout(r, 150));
    }
    await new Promise(r => setTimeout(r, 500));

    const finalWs = await evalScript("window.getCurrentWorkspaceName()");
    const finalCores = await evalScript("window.state.cores.length");
    const finalCoreTitle = await evalScript("window.state.cores[0]?.title");
    console.log(`Final Workspace: "${finalWs}", Cores: ${finalCores} ("${finalCoreTitle}")`);
    if (finalWs !== 'Test' || finalCoreTitle !== 'Test Suite Core') {
        throw new Error("Step 7 Failed: Rapid switching caused inconsistency");
    }
    console.log("✅ PASS: Rapid workspace switching is 100% stable!");

    if (errors.length > 0) {
        console.error("❌ Errors during test:", errors);
        cleanup();
        process.exit(1);
    }

    console.log("🎉 ALL MULTI-WORKSPACE ISOLATION TESTS PASSED WITH 100% SUCCESS!");
    cleanup();
    process.exit(0);
}

testWorkspaceIsolation().catch(err => {
    console.error("Test execution error:", err);
    process.exit(1);
});
