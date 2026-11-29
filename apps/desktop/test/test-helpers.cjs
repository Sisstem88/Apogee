const fs = require('fs');
const path = require('path');
const { execSync, spawn } = require('child_process');

function resolveChromeExecutable() {
    const candidates = [
        process.env.CHROME_PATH,
        process.env.PUPPETEER_EXECUTABLE_PATH,
        '/usr/bin/chromium',
        '/usr/bin/google-chrome',
        '/usr/bin/google-chrome-stable',
        '/usr/bin/chromium-browser'
    ].filter(Boolean);

    for (const c of candidates) {
        if (fs.existsSync(c)) return c;
    }

    for (const bin of ['chromium', 'google-chrome', 'google-chrome-stable', 'chromium-browser', 'chrome']) {
        try {
            const found = execSync(`command -v ${bin}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
            if (found) return found;
        } catch (e) {}
    }

    throw new Error('Could not find a Chromium/Chrome executable (set CHROME_PATH if installed elsewhere).');
}

function getApogeeHtmlUrl() {
    const htmlPath = path.resolve(__dirname, '../apogee.html');
    if (!fs.existsSync(htmlPath)) {
        throw new Error(`Built single-file bundle not found at ${htmlPath}. Run "npm run build" first.`);
    }
    return `file://${htmlPath}`;
}

function createSampleWorkspace(workspaceName = 'Default') {
    return {
        apogeeSignature: 'APOGEE_WORKSPACE',
        workspaceName,
        version: '1.0.0',
        savedAt: '2026-09-20T12:00:00.000Z',
        state: {
            theme: 'default',
            coreCompletionStyle: 'hybrid',
            orbitalClusteringEnabled: true,
            orbitalClusterThreshold: 8,
            animationsEnabled: false,
            animationSpeed: 1,
            blockerWellsEnabled: true,
            eventHorizonEnabled: true,
            eventHorizonDays: 30,
            keyboardShortcutsEnabled: true,
            sprint: {
                number: 1,
                startDate: '2026-09-14',
                endDate: '2026-09-28',
                targetPoints: 21,
                dailySnapshots: []
            },
            sprintHistory: [],
            workflow: {
                categories: ['Engineering', 'Design', 'Product', 'Marketing'],
                statuses: ['Not Started', 'In Progress', 'On Hold', 'Blocked', 'Completed', 'Cancelled'],
                types: [
                    { name: 'Task', icon: 'fa-clipboard-list' },
                    { name: 'Bug', icon: 'fa-bug' },
                    { name: 'Feature', icon: 'fa-star' },
                    { name: 'Story', icon: 'fa-book-open' }
                ]
            },
            cores: [
                {
                    id: 'core-roadmap-1',
                    title: 'Product Roadmap',
                    category: 'Engineering',
                    status: 'In Progress',
                    currentIteration: 1,
                    x: 600,
                    y: 420
                }
            ],
            tasks: [
                {
                    id: 'task-focus-1',
                    title: 'Ship Orbital HUD',
                    category: 'Engineering',
                    phase: 'inner',
                    type: 'Feature',
                    status: 'In Progress',
                    oeiTime: 2,
                    oeiComp: 2,
                    oeiCoord: 1,
                    oeiFib: 5,
                    coreIds: ['core-roadmap-1'],
                    dependsOn: [],
                    moons: [
                        { id: 'moon-1', title: 'Render radial actions', completed: true },
                        { id: 'moon-2', title: 'Verify zoom framing', completed: false }
                    ],
                    tags: ['hud', 'ui'],
                    owner: 'Alex',
                    cost: '£250',
                    desc: 'Primary interactive canvas overlay.',
                    updates: []
                },
                {
                    id: 'task-next-1',
                    title: 'Telemetry Burndown',
                    category: 'Engineering',
                    phase: 'middle',
                    type: 'Task',
                    status: 'Not Started',
                    oeiTime: 2,
                    oeiComp: 1,
                    oeiCoord: 1,
                    oeiFib: 3,
                    coreIds: ['core-roadmap-1'],
                    dependsOn: ['task-focus-1'],
                    moons: [],
                    tags: ['telemetry'],
                    owner: 'Sam',
                    desc: 'Verify chart rendering across themes.',
                    updates: []
                },
                {
                    id: 'task-backlog-1',
                    title: 'Archive Compression Pass',
                    category: 'Product',
                    phase: 'outer',
                    type: 'Story',
                    status: 'Not Started',
                    oeiTime: 1,
                    oeiComp: 1,
                    oeiCoord: 1,
                    oeiFib: 2,
                    coreIds: ['core-roadmap-1'],
                    dependsOn: [],
                    moons: [],
                    tags: ['backlog'],
                    desc: 'Longer-term storage optimisation.',
                    updates: []
                }
            ]
        }
    };
}

async function launchHeadlessCdp({ port, profilePrefix = 'apogee-cdp', extraFlags = [] }) {
    const chromePath = resolveChromeExecutable();
    let stderrBuf = '';
    const chrome = spawn(chromePath, [
        '--headless=new',
        `--remote-debugging-port=${port}`,
        '--no-sandbox',
        '--disable-gpu',
        '--disable-dev-shm-usage',
        '--no-first-run',
        '--no-default-browser-check',
        `--user-data-dir=/tmp/${profilePrefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        ...extraFlags,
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

    let wsEndpoint = null;
    for (let i = 0; i < 80; i++) {
        await new Promise(r => setTimeout(r, 250));
        try {
            const res = await fetch(`http://127.0.0.1:${port}/json/version`);
            const data = await res.json();
            wsEndpoint = data.webSocketDebuggerUrl;
            if (wsEndpoint) break;
        } catch (e) {}
    }

    if (!wsEndpoint) {
        cleanup();
        throw new Error(`Failed to connect to headless Chromium CDP endpoint (${chromePath}) on port ${port}${stderrBuf ? ': ' + stderrBuf.trim() : ''}`);
    }

    const listRes = await fetch(`http://127.0.0.1:${port}/json/list`);
    const pages = await listRes.json();
    const targetPage = pages.find(p => p.type === 'page') || pages[0];
    const ws = new WebSocket(targetPage.webSocketDebuggerUrl);

    let msgId = 1;
    const pending = new Map();
    const consoleErrors = [];
    const runtimeExceptions = [];

    function send(method, params = {}) {
        return new Promise((resolve, reject) => {
            const id = msgId++;
            pending.set(id, { resolve, reject });
            ws.send(JSON.stringify({ id, method, params }));
        });
    }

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
                consoleErrors.push(`Console Error: ${text}`);
            }
        } else if (msg.method === 'Runtime.exceptionThrown') {
            const text = msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || '');
            runtimeExceptions.push(`Runtime Exception: ${text}`);
        }
    };

    await new Promise((resolve) => { ws.onopen = resolve; });
    await send('Page.enable');
    await send('Runtime.enable');

    return {
        chrome,
        ws,
        cleanup,
        send,
        consoleErrors,
        runtimeExceptions,
        async evalScript(expr) {
            const res = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
            if (res.exceptionDetails) {
                throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
            }
            return res.result?.value;
        }
    };
}

async function waitForCondition(evalScript, predicateExpr, timeoutMs = 10000, pollMs = 100) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        try {
            const ok = await evalScript(`Boolean(${predicateExpr})`);
            if (ok) return true;
        } catch (e) {}
        await new Promise(r => setTimeout(r, pollMs));
    }
    throw new Error(`Timed out after ${timeoutMs}ms waiting for: ${predicateExpr}`);
}

async function waitForAppReady(evalScript, timeoutMs = 12000) {
    return waitForCondition(
        evalScript,
        'window.isFirstLoad === false && window.state && Array.isArray(window.state.cores) && document.getElementById("apogee-topbar")',
        timeoutMs
    );
}

module.exports = {
    resolveChromeExecutable,
    getApogeeHtmlUrl,
    createSampleWorkspace,
    launchHeadlessCdp,
    waitForCondition,
    waitForAppReady
};
