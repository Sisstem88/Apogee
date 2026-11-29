const fs = require('fs');
const os = require('os');
const path = require('path');
const { execSync } = require('child_process');
const { createSampleWorkspace } = require('./test-helpers.cjs');

function runCliTest() {
    console.log("🚀 Starting Phase 2 CLI & Git Hook Automation Tests...");

    const tempTestFile = path.join(os.tmpdir(), `cli-test-${Date.now()}.apogee`);
    fs.writeFileSync(tempTestFile, JSON.stringify(createSampleWorkspace('CLI Test Workspace'), null, 2), 'utf8');

    const cliPath = path.resolve(__dirname, '../../../packages/cli/bin/apogee-cli.cjs');

    function runCmd(args) {
        return execSync(`node "${cliPath}" ${args} --file "${tempTestFile}"`, { encoding: 'utf8' });
    }

    try {
        // Test 0: --version resolves cleanly from packages/cli/package.json
        const verOut = execSync(`node "${cliPath}" --version`, { encoding: 'utf8' });
        if (!verOut.includes('apogee v1.1.0')) {
            throw new Error(`Unexpected CLI --version output: ${verOut}`);
        }
        console.log("✅ PASS: 'apogee --version' reports v1.1.0 from @apogee/cli manifest!");

        // Test 1: Status command
        console.log("Testing 'apogee status'...");
        const statusOutput = runCmd('status');
        if (!statusOutput.includes("APOGEE CELESTIAL ENGINE") || !statusOutput.includes("Product Roadmap")) {
            throw new Error("'apogee status' did not output expected core or engine title.");
        }
        console.log("✅ PASS: 'apogee status' accurately displayed workspace & cores!");

        // Test 2: Add command into Focus orbit with --tags
        console.log("Testing 'apogee add' into Focus orbit...");
        const addOutput = runCmd('add "CLI Deployed Satellite" --core "Product Roadmap" --orbit focus --tags=cli,Release --desc "Autonomous test task"');
        if (!addOutput.includes("Launched satellite") || !addOutput.includes("CLI Deployed Satellite")) {
            throw new Error("'apogee add' output missing confirmation.");
        }

        const dataAfterAdd = JSON.parse(fs.readFileSync(tempTestFile, 'utf8'));
        const addedTask = dataAfterAdd.state.tasks.find(t => t.title === "CLI Deployed Satellite");
        if (!addedTask || addedTask.phase !== 'inner' || addedTask.status !== 'In Progress') {
            throw new Error("Task was not properly added to state in Focus (inner) orbit!");
        }
        if (!Array.isArray(addedTask.tags) || !addedTask.tags.includes('cli') || !addedTask.tags.includes('Release')) {
            throw new Error("CLI --tags= flag was not persisted with case preserved onto added task!");
        }
        console.log(`✅ PASS: 'apogee add' created satellite [${addedTask.id}] in Focus orbit with tags!`);

        // Test 3: Status reflects newly added task in Focus orbit
        const statusAfterAdd = runCmd('status');
        if (!statusAfterAdd.includes(addedTask.id) || !statusAfterAdd.includes("CLI Deployed Satellite")) {
            throw new Error("'apogee status' does not list the new task in Focus orbit.");
        }
        console.log("✅ PASS: 'apogee status' immediately reflects new satellite in Focus orbit!");

        // Test 4: Focus command on a backlog item
        const backlogTask = dataAfterAdd.state.tasks.find(t => t.phase === 'outer');
        if (backlogTask) {
            console.log(`Testing 'apogee focus ${backlogTask.id}'...`);
            runCmd(`focus ${backlogTask.id}`);
            const dataAfterFocus = JSON.parse(fs.readFileSync(tempTestFile, 'utf8'));
            const focused = dataAfterFocus.state.tasks.find(t => t.id === backlogTask.id);
            if (focused.phase !== 'inner' || focused.status !== 'In Progress') {
                throw new Error("Focus command did not promote task to inner orbit with In Progress status!");
            }
            console.log(`✅ PASS: 'apogee focus' successfully promoted [${backlogTask.id}] to Focus orbit!`);
        }

        // Test 5: Done command
        console.log(`Testing 'apogee done ${addedTask.id}'...`);
        const doneOutput = runCmd(`done ${addedTask.id}`);
        if (!doneOutput.includes("Marked") || !doneOutput.includes("Completed")) {
            throw new Error("'apogee done' failed to report completion.");
        }

        const dataAfterDone = JSON.parse(fs.readFileSync(tempTestFile, 'utf8'));
        const completed = dataAfterDone.state.tasks.find(t => t.id === addedTask.id);
        if (!completed || completed.status !== 'Completed') {
            throw new Error("Task was not marked as Completed in workspace file!");
        }
        console.log(`✅ PASS: 'apogee done' completed task [${addedTask.id}]!`);

        // Test 6: Git Hook Parsing [apogee:close:<id>]
        console.log("Testing Git commit hook parsing directives...");
        runCmd('add "Git Hook Target Task" --orbit focus');
        const dataForHook = JSON.parse(fs.readFileSync(tempTestFile, 'utf8'));
        const hookTask = dataForHook.state.tasks.find(t => t.title === "Git Hook Target Task");
        if (!hookTask) throw new Error("Could not create hook task.");

        const commitMsg = `feat(core): implement feature [apogee:close:${hookTask.id}]`;
        const hookOutput = runCmd(`hook parse "${commitMsg}"`);
        if (!hookOutput.includes("[Apogee Git Hook] Marked") || !hookOutput.includes("Completed")) {
            throw new Error("Git hook parser failed to recognize [apogee:close:<id>] directive.");
        }

        const dataAfterHook = JSON.parse(fs.readFileSync(tempTestFile, 'utf8'));
        const hookTaskClosed = dataAfterHook.state.tasks.find(t => t.id === hookTask.id);
        if (hookTaskClosed.status !== 'Completed') {
            throw new Error("Task was not closed by git commit hook parsing!");
        }
        console.log("✅ PASS: Git commit message parsed [apogee:close:<id>] and completed task!");

        // Test 7: GitHub/Linear style 'fixes #<id>'
        runCmd('add "Linear Style Fix Task" --orbit focus');
        const dataForFix = JSON.parse(fs.readFileSync(tempTestFile, 'utf8'));
        const fixTask = dataForFix.state.tasks.find(t => t.title === "Linear Style Fix Task");
        const fixMsg = `refactor(auth): resolve race condition fixes #${fixTask.id}`;
        runCmd(`hook parse "${fixMsg}"`);

        const dataAfterFix = JSON.parse(fs.readFileSync(tempTestFile, 'utf8'));
        const fixTaskClosed = dataAfterFix.state.tasks.find(t => t.id === fixTask.id);
        if (fixTaskClosed.status !== 'Completed') {
            throw new Error("Task was not closed by 'fixes #<id>' pattern!");
        }
        console.log("✅ PASS: Git commit message parsed 'fixes #<id>' and completed task!");

        console.log("\n🎉 ALL PHASE 2 CLI & GIT HOOK TESTS PASSED WITH 100% SUCCESS!");
    } finally {
        try { fs.unlinkSync(tempTestFile); } catch (e) {}
    }
}

runCliTest();
