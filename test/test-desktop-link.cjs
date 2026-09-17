const { spawn } = require('child_process');
const fs = require('fs');

async function testDesktopLink() {
    console.log("🚀 Testing Desktop Linked File Auto-Hydration & Core Creation...");

    const chrome = spawn('/usr/bin/chromium', [
        '--headless=new',
        '--remote-debugging-port=9334',
        '--no-sandbox',
        '--disable-gpu',
        '--disable-dev-shm-usage',
        '--user-data-dir=/tmp/chrome-desktop-profile-' + Date.now(),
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
            const res = await fetch('http://127.0.0.1:9334/json/version');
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

    const listRes = await fetch('http://127.0.0.1:9334/json/list');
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
    const savedCalls = [];

    ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.id && pending.has(msg.id)) {
            const { resolve, reject } = pending.get(msg.id);
            pending.delete(msg.id);
            if (msg.error) reject(msg.error);
            else resolve(msg.result);
        } else if (msg.method === 'Runtime.consoleAPICalled') {
            const text = (msg.params.args || []).map(a => a.value || JSON.stringify(a)).join(' ');
            console.log(`[Browser Console ${msg.params.type}]: ${text}`);
            if (msg.params.type === 'error') {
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

    // Simulate Tauri environment where localStorage only has the linked file path!
    // No orbitalWorkspace in localStorage!
    await send('Page.addScriptToEvaluateOnNewDocument', {
        source: `
            localStorage.clear();
            localStorage.setItem('apogee_file_path_Default', '/home/james/Backuptest.apogee');
            localStorage.setItem('apogee_current_workspace', 'Default');

            // Mock Tauri desktop bridge
            window.__TAURI__ = {
                core: {
                    invoke: async (cmd, args) => {
                        if (cmd === 'read_apogee_file') {
                            return ${JSON.stringify(backupContent)};
                        }
                        if (cmd === 'save_apogee_file') {
                            window._lastSavedApogee = args;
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

    console.log("Checking loaded cores...");
    const coreCount = await evalScript("window.state.cores.length");
    const firstCore = await evalScript("window.state.cores[0]?.title");
    console.log(`Cores loaded: ${coreCount}, first: "${firstCore}"`);

    if (coreCount < 1 || firstCore !== 'Destiny Game') {
        console.error("❌ FAILED: Destiny Game was not loaded from linked file!");
        cleanup();
        process.exit(1);
    }
    console.log("✅ PASS: Destiny Game auto-loaded from linked file on boot!");

    console.log("Testing core creation...");
    await evalScript(`
        document.getElementById('core-title').value = 'Apollo Mission';
        document.getElementById('core-category').value = 'Engineering';
        document.getElementById('add-core-form').dispatchEvent(new Event('submit'));
    `);

    await new Promise(r => setTimeout(r, 800));

    const newCoreCount = await evalScript("window.state.cores.length");
    const addedCore = await evalScript("window.state.cores.find(c => c.title === 'Apollo Mission')?.title");
    console.log(`New core count: ${newCoreCount}, added: "${addedCore}"`);

    if (newCoreCount !== 2 || addedCore !== 'Apollo Mission') {
        console.error("❌ FAILED: New core creation failed!");
        cleanup();
        process.exit(1);
    }
    console.log("✅ PASS: New core created successfully!");

    const savedPayload = await evalScript("!!window._lastSavedApogee");
    console.log(`AutoSave triggered: ${savedPayload}`);

    if (!savedPayload) {
        console.error("❌ FAILED: Auto-save was not triggered!");
        cleanup();
        process.exit(1);
    }
    console.log("✅ PASS: Auto-save triggered to linked file!");

    if (errors.length > 0) {
        console.error("❌ Errors during test:", errors);
        cleanup();
        process.exit(1);
    }
    console.log("🎉 ALL DESKTOP LINK TESTS PASSED WITH ZERO ERRORS!");
    cleanup();
    process.exit(0);
}

testDesktopLink().catch(err => {
    console.error("Test execution error:", err);
    process.exit(1);
});
