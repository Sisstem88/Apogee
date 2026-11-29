const os = require('os');
const path = require('path');
const { createSampleWorkspace, getApogeeHtmlUrl, launchHeadlessCdp, waitForAppReady } = require('./test-helpers.cjs');

async function testDesktopLink() {
    console.log("🚀 Testing Desktop Linked File Auto-Hydration & Core Creation...");

    const session = await launchHeadlessCdp({ port: 9334, profilePrefix: 'chrome-desktop-profile' });
    const { cleanup, send, evalScript, consoleErrors, runtimeExceptions } = session;

    const linkedFixturePath = path.join(os.tmpdir(), 'apogee-desktop-link-fixture.apogee');
    const backupContent = JSON.stringify(createSampleWorkspace('Default'));

    // Simulate Tauri environment where localStorage only has the linked file path
    await send('Page.addScriptToEvaluateOnNewDocument', {
        source: `
            localStorage.clear();
            localStorage.setItem('apogee_file_path_Default', ${JSON.stringify(linkedFixturePath)});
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

    await send('Page.navigate', { url: getApogeeHtmlUrl() });
    await waitForAppReady(evalScript);

    console.log("Checking loaded cores...");
    const coreCount = await evalScript("window.state.cores.length");
    const firstCore = await evalScript("window.state.cores[0]?.title");
    console.log(`Cores loaded: ${coreCount}, first: "${firstCore}"`);

    if (coreCount < 1 || firstCore !== 'Product Roadmap') {
        console.error("❌ FAILED: Product Roadmap was not loaded from linked file!");
        cleanup();
        process.exit(1);
    }
    console.log("✅ PASS: Product Roadmap auto-loaded from linked file on boot!");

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

    const allErrors = [...consoleErrors, ...runtimeExceptions];
    if (allErrors.length > 0) {
        console.error("❌ Errors during test:", allErrors);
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
