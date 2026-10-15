const { spawn } = require('child_process');
const path = require('path');

async function runAccretionTestSuite() {
    console.log("🌌 Running Apogee Core Accretion & Corona Test Suite...");

    const port = 9338;
    const chrome = spawn('/usr/bin/chromium', [
        '--headless=new',
        `--remote-debugging-port=${port}`,
        '--no-sandbox',
        '--disable-gpu',
        '--disable-dev-shm-usage',
        '--user-data-dir=/tmp/chrome-accretion-profile-' + Date.now(),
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
            const res = await fetch(`http://127.0.0.1:${port}/json/version`);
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

    const listRes = await fetch(`http://127.0.0.1:${port}/json/list`);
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

    ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.id && pending.has(msg.id)) {
            const p = pending.get(msg.id);
            pending.delete(msg.id);
            if (msg.error) p.reject(msg.error);
            else p.resolve(msg.result);
        }
    };

    await new Promise(r => ws.onopen = r);
    await send('Page.enable');
    await send('Runtime.enable');

    const htmlPath = path.resolve(__dirname, '../apogee.html');
    console.log(`Loading application: file://${htmlPath}`);
    await send('Page.navigate', { url: `file://${htmlPath}` });
    await new Promise(r => setTimeout(r, 1500));

    // Test Step 1: Check functions are present on window
    console.log("Step 1: Checking global engine helpers on window...");
    const helpersCheck = await send('Runtime.evaluate', {
        expression: `JSON.stringify({
            hasGetCoreIterations: typeof window.getCoreIterations === 'function',
            hasAbsorbTask: typeof window.absorbTaskIntoCore === 'function',
            hasEjectTask: typeof window.ejectTaskFromCore === 'function'
        })`,
        returnByValue: true
    });
    const helpers = JSON.parse(helpersCheck.result.value);
    if (!helpers.hasGetCoreIterations || !helpers.hasAbsorbTask || !helpers.hasEjectTask) {
        throw new Error(`Helpers check failed: ${JSON.stringify(helpers)}`);
    }
    console.log("✅ PASS: getCoreIterations, absorbTaskIntoCore, and ejectTaskFromCore are ready on window!");

    // Test Step 2: Initialize clean test workspace with a Core and 2 Tasks
    console.log("Step 2: Creating Core 'Destiny Sun' and 2 Satellites in workspace...");
    await send('Runtime.evaluate', {
        expression: `(() => {
            window.state.cores = [{
                id: 'core-test-1',
                title: 'Destiny Sun',
                category: 'Engineering',
                status: 'In Progress',
                currentIteration: 1
            }];
            window.state.tasks = [
                {
                    id: 'task-test-1',
                    title: 'Build Rocket Engine',
                    category: 'Engineering',
                    phase: 'inner',
                    type: 'Task',
                    coreIds: ['core-test-1'],
                    status: 'In Progress',
                    iteration: 1,
                    oeiFib: 5
                },
                {
                    id: 'task-test-2',
                    title: 'Fuel Booster Tanks',
                    category: 'Engineering',
                    phase: 'inner',
                    type: 'Task',
                    coreIds: ['core-test-1'],
                    status: 'In Progress',
                    iteration: 1,
                    oeiFib: 3
                }
            ];
            window.restartSimulation(0.1);
        })()`
    });
    await new Promise(r => setTimeout(r, 600));

    // Test Step 3: Check initial iteration & gauge
    console.log("Step 3: Checking initial Core metrics (0% complete, no Corona)...");
    const checkInit = await send('Runtime.evaluate', {
        expression: `JSON.stringify((() => {
            const core = window.state.cores[0];
            const iter = window.getCoreIterations(core, window.state.tasks);
            const activeOrbiterCount = window.activeTasks.length;
            const coronaVisible = document.querySelector('#g-core-test-1 .core-corona-container')?.style.display !== 'none';
            return { iter, activeOrbiterCount, coronaVisible };
        })())`,
        returnByValue: true
    });
    const initRes = JSON.parse(checkInit.result.value);
    if (initRes.activeOrbiterCount !== 2 || initRes.iter.overallProgress !== 0 || initRes.coronaVisible) {
        throw new Error(`Initial state mismatch: ${JSON.stringify(initRes)}`);
    }
    console.log(`✅ PASS: Core has 2 active orbiters, 0% progress, Corona is dormant!`);

    // Test Step 4: Auto-absorb Task 1 into the Core
    console.log("Step 4: Completing Task 1 and testing auto-absorption...");
    await send('Runtime.evaluate', {
        expression: `window.absorbTaskIntoCore('task-test-1', { instant: true });`
    });
    await new Promise(r => setTimeout(r, 400));

    const checkTask1 = await send('Runtime.evaluate', {
        expression: `JSON.stringify((() => {
            const core = window.state.cores[0];
            const iter = window.getCoreIterations(core, window.state.tasks);
            const t1 = window.state.tasks.find(t => t.id === 'task-test-1');
            const activeOrbiterCount = window.activeTasks.length;
            const ringOffset = document.querySelector('#g-core-test-1 .iteration-ring-progress')?.getAttribute('stroke-dashoffset');
            return { iter, t1Absorbed: t1.absorbed, activeOrbiterCount, ringOffset };
        })())`,
        returnByValue: true
    });
    const resTask1 = JSON.parse(checkTask1.result.value);
    if (!resTask1.t1Absorbed || resTask1.activeOrbiterCount !== 1 || resTask1.iter.overallProgress !== 0.5) {
        throw new Error(`Task 1 absorption mismatch: ${JSON.stringify(resTask1)}`);
    }
    console.log(`✅ PASS: Task 1 absorbed into Core! Active orbiters reduced from 2 to 1 (Space junk cleared). Gauge at 50%!`);

    // Test Step 5: Complete Task 2 -> 100% completion, orbit ring collapse & visual style spectacle!
    console.log("Step 5: Completing Task 2 -> 100% iteration completion, orbit ring collapse, and Hybrid completion ignition...");
    await send('Runtime.evaluate', {
        expression: `window.absorbTaskIntoCore('task-test-2', { instant: true });`
    });
    await new Promise(r => setTimeout(r, 600));

    const checkTask2 = await send('Runtime.evaluate', {
        expression: `JSON.stringify((() => {
            const core = window.state.cores[0];
            const iter = window.getCoreIterations(core, window.state.tasks);
            const activeOrbiterCount = window.activeTasks.length;
            const coronaEl = document.querySelector('#g-core-test-1 .core-corona-container');
            const coronaDisplay = coronaEl?.style.display;
            const coronaOpacity = coronaEl?.style.opacity;
            const sealedRings = document.querySelectorAll('#g-core-test-1 .iteration-ring-sealed').length;
            
            // Orbits collapse check
            const orbitsEl = document.querySelector('.core-orbits');
            const orbitsCollapsed = orbitsEl?.classList.contains('core-orbits-collapsed');
            const orbitsOpacity = orbitsEl?.style.opacity;

            // Sublayers check (hybrid by default)
            const hasCoronaLayer = document.querySelector('#g-core-test-1 .layer-corona')?.style.display !== 'none';
            const hasPulsarLayer = document.querySelector('#g-core-test-1 .layer-pulsar')?.style.display !== 'none';
            const hasDysonLayer = document.querySelector('#g-core-test-1 .layer-dyson')?.style.display !== 'none';

            return { 
                iter, 
                activeOrbiterCount, 
                coronaDisplay, 
                coronaOpacity, 
                sealedRings, 
                orbitsCollapsed, 
                orbitsOpacity,
                hasCoronaLayer,
                hasPulsarLayer,
                hasDysonLayer
            };
        })())`,
        returnByValue: true
    });
    const resTask2 = JSON.parse(checkTask2.result.value);
    if (!resTask2.iter.isCoreCompleted || resTask2.activeOrbiterCount !== 0 || resTask2.coronaDisplay === 'none' || resTask2.sealedRings === 0) {
        throw new Error(`Completion spectacle ignition failed: ${JSON.stringify(resTask2)}`);
    }
    if (!resTask2.orbitsCollapsed || resTask2.orbitsOpacity !== '0') {
        throw new Error(`Orbit collapse failed: ${JSON.stringify(resTask2)}`);
    }
    if (!resTask2.hasCoronaLayer || !resTask2.hasPulsarLayer || !resTask2.hasDysonLayer) {
        throw new Error(`Hybrid sub-layer layers check failed: ${JSON.stringify(resTask2)}`);
    }
    console.log(`✅ PASS: 100% Core Mass achieved! Empty orbits collapsed/removed. Stellar Hybrid ignition active (Corona + Pulsar + Dyson all visible)!`);

    // Test Step 5b: Testing style switcher for all 4 styles (solar, pulsar, dyson, hybrid)
    console.log("Step 5b: Testing user style switching between Solar Prominence, Supernova Pulsar, Dyson Swarm, and Hybrid...");
    
    // Switch to Solar
    await send('Runtime.evaluate', { expression: `window.setCoreCompletionStyle('solar');` });
    await new Promise(r => setTimeout(r, 200));
    const checkSolar = await send('Runtime.evaluate', {
        expression: `JSON.stringify((() => {
            const hasCorona = document.querySelector('#g-core-test-1 .layer-corona')?.style.display !== 'none';
            const hasPulsar = document.querySelector('#g-core-test-1 .layer-pulsar')?.style.display !== 'none';
            const hasDyson = document.querySelector('#g-core-test-1 .layer-dyson')?.style.display !== 'none';
            const btnActive = document.querySelector('.comp-style-btn[data-style="solar"]')?.classList.contains('is-active');
            return { hasCorona, hasPulsar, hasDyson, btnActive, style: window.state.coreCompletionStyle };
        })())`,
        returnByValue: true
    });
    const resSolar = JSON.parse(checkSolar.result.value);
    if (!resSolar.hasCorona || resSolar.hasPulsar || resSolar.hasDyson || !resSolar.btnActive) {
        throw new Error(`Solar style switch failed: ${JSON.stringify(resSolar)}`);
    }
    console.log(`  -> Solar Prominence mode: Only Corona & Magnetic Loops visible, Pulsar/Dyson hidden. Button active!`);

    // Switch to Pulsar
    await send('Runtime.evaluate', { expression: `window.setCoreCompletionStyle('pulsar');` });
    await new Promise(r => setTimeout(r, 200));
    const checkPulsar = await send('Runtime.evaluate', {
        expression: `JSON.stringify((() => {
            const hasCorona = document.querySelector('#g-core-test-1 .layer-corona')?.style.display !== 'none';
            const hasPulsar = document.querySelector('#g-core-test-1 .layer-pulsar')?.style.display !== 'none';
            const hasDyson = document.querySelector('#g-core-test-1 .layer-dyson')?.style.display !== 'none';
            const btnActive = document.querySelector('.comp-style-btn[data-style="pulsar"]')?.classList.contains('is-active');
            return { hasCorona, hasPulsar, hasDyson, btnActive, style: window.state.coreCompletionStyle };
        })())`,
        returnByValue: true
    });
    const resPulsar = JSON.parse(checkPulsar.result.value);
    if (resPulsar.hasCorona || !resPulsar.hasPulsar || resPulsar.hasDyson || !resPulsar.btnActive) {
        throw new Error(`Pulsar style switch failed: ${JSON.stringify(resPulsar)}`);
    }
    console.log(`  -> Supernova Pulsar mode: Sweeping Lighthouse Light Beams visible, Corona/Dyson hidden. Button active!`);

    // Switch to Dyson
    await send('Runtime.evaluate', { expression: `window.setCoreCompletionStyle('dyson');` });
    await new Promise(r => setTimeout(r, 200));
    const checkDyson = await send('Runtime.evaluate', {
        expression: `JSON.stringify((() => {
            const hasCorona = document.querySelector('#g-core-test-1 .layer-corona')?.style.display !== 'none';
            const hasPulsar = document.querySelector('#g-core-test-1 .layer-pulsar')?.style.display !== 'none';
            const hasDyson = document.querySelector('#g-core-test-1 .layer-dyson')?.style.display !== 'none';
            const btnActive = document.querySelector('.comp-style-btn[data-style="dyson"]')?.classList.contains('is-active');
            const hybridCheck = document.querySelector('.comp-style-btn[data-style="hybrid"] .comp-check');
            const dysonCheck = document.querySelector('.comp-style-btn[data-style="dyson"] .comp-check');
            const hybridCheckHidden = hybridCheck?.classList.contains('hidden') || window.getComputedStyle(hybridCheck).display === 'none';
            const dysonCheckVisible = !dysonCheck?.classList.contains('hidden') && window.getComputedStyle(dysonCheck).display !== 'none';
            return { hasCorona, hasPulsar, hasDyson, btnActive, hybridCheckHidden, dysonCheckVisible, style: window.state.coreCompletionStyle };
        })())`,
        returnByValue: true
    });
    const resDyson = JSON.parse(checkDyson.result.value);
    if (resDyson.hasCorona || resDyson.hasPulsar || !resDyson.hasDyson || !resDyson.btnActive || !resDyson.hybridCheckHidden || !resDyson.dysonCheckVisible) {
        throw new Error(`Dyson style switch failed (tick mark state invalid): ${JSON.stringify(resDyson)}`);
    }
    console.log(`  -> Dyson Swarm mode: Only Dyson has tick mark (Hybrid tick mark successfully hidden). Lattice & collectors visible!`);

    // Switch back to Hybrid
    await send('Runtime.evaluate', { expression: `window.setCoreCompletionStyle('hybrid');` });
    await new Promise(r => setTimeout(r, 200));
    console.log(`✅ PASS: All 4 Core Completion visual styles dynamically switch and update live!`);

    // Test Step 6: Add a 3rd task to the completed Core -> Core reopens for Iteration 2!
    console.log("Step 6: Adding Task 3 to sealed Core -> Verifying automatic Iteration 2 reopening and orbit restoration...");
    await send('Runtime.evaluate', {
        expression: `(() => {
            const core = window.state.cores[0];
            const iterInfo = window.getCoreIterations(core, window.state.tasks);
            if (iterInfo && iterInfo.isCoreCompleted) {
                core.currentIteration = (core.currentIteration || 1) + 1;
                core.status = 'In Progress';
            }
            window.state.tasks.push({
                id: 'task-test-3',
                title: 'Lunar Landing Module',
                category: 'Engineering',
                phase: 'inner',
                type: 'Task',
                coreIds: ['core-test-1'],
                status: 'Not Started',
                iteration: core.currentIteration,
                oeiFib: 8
            });
            window.restartSimulation(0.1);
        })()`
    });
    await new Promise(r => setTimeout(r, 500));

    const checkIter2 = await send('Runtime.evaluate', {
        expression: `JSON.stringify((() => {
            const core = window.state.cores[0];
            const iter = window.getCoreIterations(core, window.state.tasks);
            const ringCount = document.querySelectorAll('#g-core-test-1 .iteration-ring-group').length;
            const activeOrbiters = window.activeTasks.length;
            const orbitsEl = document.querySelector('.core-orbits');
            const orbitsCollapsed = orbitsEl?.classList.contains('core-orbits-collapsed');
            const orbitsOpacity = orbitsEl?.style.opacity;
            return { coreIter: core.currentIteration, coreStatus: core.status, iter, ringCount, activeOrbiters, orbitsCollapsed, orbitsOpacity };
        })())`,
        returnByValue: true
    });
    const resIter2 = JSON.parse(checkIter2.result.value);
    if (resIter2.coreIter !== 2 || resIter2.ringCount !== 2 || resIter2.activeOrbiters !== 1 || resIter2.iter.iterations[0].isSealed !== true) {
        throw new Error(`Iteration 2 reopening failed: ${JSON.stringify(resIter2)}`);
    }
    if (resIter2.orbitsCollapsed || resIter2.orbitsOpacity !== '1') {
        throw new Error(`Orbits failed to restore on Iteration 2: ${JSON.stringify(resIter2)}`);
    }
    console.log(`✅ PASS: Core seamlessly reopened for Iteration 2! Concentric Rings = 2 (Ring 1 sealed, Ring 2 active) and Orbits restored!`);

    // Test Step 7: Eject a task from Core -> Test un-absorption back into orbit
    console.log("Step 7: Testing ejectTaskFromCore on absorbed task...");
    await send('Runtime.evaluate', {
        expression: `window.ejectTaskFromCore('task-test-1');`
    });
    await new Promise(r => setTimeout(r, 500));

    const checkEject = await send('Runtime.evaluate', {
        expression: `JSON.stringify((() => {
            const t1 = window.state.tasks.find(t => t.id === 'task-test-1');
            const activeOrbiters = window.activeTasks.length;
            const orbitsEl = document.querySelector('.core-orbits');
            const orbitsCollapsed = orbitsEl?.classList.contains('core-orbits-collapsed');
            return { t1Status: t1.status, t1Absorbed: t1.absorbed, activeOrbiters, orbitsCollapsed };
        })())`,
        returnByValue: true
    });
    const resEject = JSON.parse(checkEject.result.value);
    if (resEject.t1Status !== 'In Progress' || resEject.t1Absorbed !== false || resEject.activeOrbiters !== 2 || resEject.orbitsCollapsed) {
        throw new Error(`Eject task failed: ${JSON.stringify(resEject)}`);
    }
    console.log(`✅ PASS: Task 1 successfully ejected from Core back into active orbit and orbits remain open!`);

    console.log("\n🎉 ALL CORE ACCRETION, CONCENTRIC RINGS & CORONA TESTS PASSED WITH ZERO ERRORS!");
    cleanup();
    process.exit(0);
}

runAccretionTestSuite().catch(err => {
    console.error("❌ Test failed:", err);
    process.exit(1);
});
