const os = require('os');
const path = require('path');
const { createSampleWorkspace, getApogeeHtmlUrl, launchHeadlessCdp, waitForAppReady } = require('./test-helpers.cjs');

async function testWorkspaceIsolation() {
    console.log("🚀 Testing Multi-Workspace Switching & Disk File Isolation...");

    const session = await launchHeadlessCdp({ port: 9335, profilePrefix: 'chrome-ws-profile' });
    const { cleanup, send, evalScript, consoleErrors, runtimeExceptions } = session;

    const ws1PathFixture = path.join(os.tmpdir(), 'apogee-ws1-backup.apogee');
    const ws2ExpectedDir = os.tmpdir();
    const ws2ExpectedFile = path.join(ws2ExpectedDir, 'Test.apogee');
    const backupContent = JSON.stringify(createSampleWorkspace('Apogee_Backup'));

    await send('Page.addScriptToEvaluateOnNewDocument', {
        source: `
            localStorage.clear();
            localStorage.setItem('apogee_workspaces_list', JSON.stringify(['Apogee_Backup']));
            localStorage.setItem('apogee_current_workspace', 'Apogee_Backup');
            localStorage.setItem('apogee_file_path_Apogee_Backup', ${JSON.stringify(ws1PathFixture)});

            window._diskWrites = [];

            // Mock Tauri desktop bridge
            window.__TAURI__ = {
                core: {
                    invoke: async (cmd, args) => {
                        if (cmd === 'read_apogee_file') {
                            if (args.path === ${JSON.stringify(ws1PathFixture)}) {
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

    await send('Page.navigate', { url: getApogeeHtmlUrl() });
    await waitForAppReady(evalScript);

    // 1. Verify boot on Apogee_Backup
    console.log("Step 1: Checking initial boot on Workspace 1 ('Apogee_Backup')...");
    const ws1Name = await evalScript("window.getCurrentWorkspaceName()");
    const ws1Cores = await evalScript("window.state.cores.length");
    const ws1FirstCore = await evalScript("window.state.cores[0]?.title");
    const ws1Tasks = await evalScript("window.state.tasks.length");
    console.log(`Workspace: "${ws1Name}", Cores: ${ws1Cores} ("${ws1FirstCore}"), Tasks: ${ws1Tasks}`);

    if (ws1Name !== 'Apogee_Backup' || ws1Cores !== 1 || ws1FirstCore !== 'Product Roadmap') {
        throw new Error(`Step 1 Failed: Expected Apogee_Backup with Product Roadmap, got ${ws1Name} (${ws1FirstCore})`);
    }
    console.log("✅ PASS: Workspace 1 loaded with Product Roadmap!");

    // 2. Create Workspace 2 ("Test")
    console.log("Step 2: Creating Workspace 2 ('Test')...");
    await evalScript("window.createNewWorkspace('Test')");
    await new Promise(r => setTimeout(r, 500));

    const ws2Name = await evalScript("window.getCurrentWorkspaceName()");
    const ws2Cores = await evalScript("window.state.cores.length");
    const ws2Path = await evalScript("localStorage.getItem('apogee_file_path_Test')");
    const activePath = await evalScript("window.activeFilePath");
    const expectedTestPath = path.join(path.dirname(ws1PathFixture), 'Test.apogee');
    console.log(`Workspace: "${ws2Name}", Cores: ${ws2Cores}, Dedicated Path: ${ws2Path}, ActivePath: ${activePath}`);

    if (ws2Name !== 'Test' || ws2Cores !== 0 || ws2Path !== expectedTestPath || activePath !== expectedTestPath) {
        throw new Error(`Step 2 Failed: Expected clean Test workspace dedicated to ${expectedTestPath}, got ${ws2Name}, path: ${ws2Path}, activePath: ${activePath}`);
    }
    console.log(`✅ PASS: Workspace 2 created with dedicated file ${expectedTestPath}!`);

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

    // Verify Workspace 2 never overwrote ws1PathFixture
    const badWrites = await evalScript(`
        window._diskWrites.filter(w => w.path === ${JSON.stringify(ws1PathFixture)} && w.content.workspaceName === 'Test')
    `);
    if (badWrites && badWrites.length > 0) {
        throw new Error("❌ CRITICAL FAILURE: Workspace 2 auto-saved into Workspace 1's disk file!");
    }

    // Verify Workspace 2 wrote to its own Test.apogee file
    const goodWrites = await evalScript(`
        window._diskWrites.filter(w => w.path === ${JSON.stringify(expectedTestPath)} && w.content.workspaceName === 'Test')
    `);
    if (!goodWrites || goodWrites.length === 0) {
        throw new Error(`❌ FAILURE: Workspace 2 did not write to its own dedicated ${expectedTestPath} file!`);
    }
    console.log(`✅ PASS: Workspace 2 quickSaved directly to ${expectedTestPath} without touching Workspace 1's file!`);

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

    if (backToWs1Name !== 'Apogee_Backup' || backToWs1Cores !== 1 || backToWs1FirstCore !== 'Product Roadmap' || backToWs1Tasks !== ws1Tasks) {
        throw new Error(`Step 4 Failed: Expected Apogee_Backup with Product Roadmap intact, got cores=${backToWs1Cores}, first="${backToWs1FirstCore}", tasks=${backToWs1Tasks} (expected ${ws1Tasks})`);
    }
    console.log("✅ PASS: Switched back to Workspace 1! Product Roadmap and all tasks 100% intact!");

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

    const allErrors = [...consoleErrors, ...runtimeExceptions];
    if (allErrors.length > 0) {
        console.error("❌ Errors during test:", allErrors);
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
