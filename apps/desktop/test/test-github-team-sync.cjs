/**
 * Automated Test Suite: GitHub Team Database & Sync Engine
 * Tests real ESM exports from github-client.js, git-sync.js, github-sync.js, and platform.js.
 */

const assert = require('assert');

// Install minimal browser globals for real ESM execution in Node
const memStorage = new Map();
const memSessionStorage = new Map();
Object.defineProperty(globalThis, 'localStorage', {
    value: {
        getItem: (k) => (memStorage.has(k) ? memStorage.get(k) : null),
        setItem: (k, v) => memStorage.set(k, String(v)),
        removeItem: (k) => memStorage.delete(k),
        clear: () => memStorage.clear()
    },
    configurable: true,
    writable: true
});
Object.defineProperty(globalThis, 'sessionStorage', {
    value: {
        getItem: (k) => (memSessionStorage.has(k) ? memSessionStorage.get(k) : null),
        setItem: (k, v) => memSessionStorage.set(k, String(v)),
        removeItem: (k) => memSessionStorage.delete(k),
        clear: () => memSessionStorage.clear()
    },
    configurable: true,
    writable: true
});

(async () => {
    console.log("🚀 Starting GitHub Team Database & Sync Automated Tests...\n");

    const [
        { utf8ToBase64, base64ToUtf8, setWorkspaceRepoConfig, getWorkspaceRepoConfig, setGitHubAuth, getGitHubAuth },
        { orbitalThreeWayMerge },
        { isGitHubNotificationsEnabled, setGitHubNotificationsEnabled, cancelPendingGitHubPush },
        { isSafeHttpUrl, isDesktopApp, isStandalonePWA, isSessionOnlySecrets, setSessionOnlySecrets }
    ] = await Promise.all([
        import('../src/sync/github-client.js'),
        import('../src/sync/git-sync.js'),
        import('../src/sync/github-sync.js'),
        import('../src/bridge/platform.js')
    ]);

    // --- 1. TEST UTF-8 BASE64 ENCODING / DECODING ---
    console.log("Step 1: Testing real UTF-8 Base64 Encoding and Decoding...");
    const sampleWorkspaceJson = JSON.stringify({
        apogeeSignature: "APOGEE_WORKSPACE",
        workspaceName: "Product Roadmap",
        version: "1.0.0",
        state: {
            cores: [{ id: "core-1", title: "Combat Mechanics 🌌" }],
            tasks: [{ id: "task-1", title: "Workflow Engine ✨", owner: "Alex" }]
        }
    }, null, 2);

    const encoded = utf8ToBase64(sampleWorkspaceJson);
    const decoded = base64ToUtf8(encoded);
    assert.strictEqual(decoded, sampleWorkspaceJson, "Base64 decode must match original UTF-8 string including unicode emojis");
    console.log("✅ PASS: UTF-8 Base64 serialization verified with special characters and emojis!");

    // --- 2. TEST PER-WORKSPACE REPOSITORY MAPPING ---
    console.log("Step 2: Testing real Per-Workspace GitHub Repository Mapping...");
    localStorage.clear();
    setWorkspaceRepoConfig("Product Roadmap", {
        owner: "AcmeCorp",
        repo: "product-roadmap",
        branch: "main",
        path: ".apogee/workspace.json"
    });
    setWorkspaceRepoConfig("Test Workspace", {
        owner: "QA-Team",
        repo: "regression-suite",
        branch: "develop",
        path: "roadmap.apogee"
    });

    const roadmapCfg = getWorkspaceRepoConfig("Product Roadmap");
    assert.strictEqual(roadmapCfg.owner, "AcmeCorp");
    assert.strictEqual(roadmapCfg.repo, "product-roadmap");

    const testCfg = getWorkspaceRepoConfig("Test Workspace");
    assert.strictEqual(testCfg.owner, "QA-Team");
    assert.strictEqual(testCfg.branch, "develop");

    assert.strictEqual(getWorkspaceRepoConfig("Unlinked Project"), null);
    console.log("✅ PASS: Independent repository mapping verified per workspace!");

    // --- 3. TEST 3-WAY ORBITAL MERGE ON INCOMING TEAM COMMITS ---
    console.log("Step 3: Testing real 3-Way Orbital Merge with Team Member Attribution...");
    const baseState = {
        cores: [{ id: "core-1", title: "Core Engine" }],
        tasks: [{ id: "task-1", title: "Auth Tokens", owner: "Alex", phase: "inner" }]
    };
    const ourPayload = {
        workspaceName: "Product Roadmap",
        lastPushedBy: { name: "Alex", login: "alex-dev" },
        state: {
            cores: [{ id: "core-1", title: "Core Engine" }],
            tasks: [
                { id: "task-1", title: "Auth Tokens", owner: "Alex", phase: "inner" },
                { id: "task-2", title: "Sync Engine", owner: "Alex", phase: "middle" }
            ]
        }
    };
    const theirPayload = {
        workspaceName: "Product Roadmap",
        lastPushedBy: { name: "Sarah", login: "sarah_art" },
        state: {
            cores: [{ id: "core-1", title: "Core Engine" }],
            tasks: [
                { id: "task-1", title: "Auth Tokens", owner: "Alex", phase: "inner" },
                { id: "task-3", title: "UI Polish", owner: "Sarah", phase: "outer" }
            ]
        }
    };

    const mergeResult = orbitalThreeWayMerge({
        base: { state: baseState },
        ours: ourPayload,
        theirs: theirPayload
    });

    assert.strictEqual(mergeResult.hasChanges, true, "Merge must report remote changes detected");
    const mergedTaskIds = mergeResult.merged.state.tasks.map(t => t.id);
    assert.ok(mergedTaskIds.includes("task-1"), "Local task-1 must be retained");
    assert.ok(mergedTaskIds.includes("task-2"), "Local task-2 must be preserved");
    assert.ok(mergedTaskIds.includes("task-3"), "Remote task-3 must be incorporated");
    console.log("✅ PASS: 3-Way merge smoothly united Alex's and Sarah's concurrent work without collisions!");

    // --- 4. TEST URL SAFETY & PLATFORM SEPARATION ---
    console.log("Step 4: Testing External URL Guard & Standalone PWA Separation...");
    assert.strictEqual(isSafeHttpUrl("https://github.com/settings/tokens/new?scopes=repo"), true);
    assert.strictEqual(isSafeHttpUrl("javascript:alert(1)"), false);
    assert.strictEqual(isSafeHttpUrl("file:///etc/passwd"), false);
    assert.strictEqual(isDesktopApp(), false, "Node/non-Tauri runtime must not report as Tauri desktop app");
    assert.strictEqual(isStandalonePWA(), false, "Node runtime must not report as standalone PWA");
    console.log("✅ PASS: External URL guard & platform separation verified!");

    // --- 5. TEST SILENT BACKGROUND SYNC & NOTIFICATION PREFERENCES ---
    console.log("Step 5: Testing real Silent Background Sync & Notification Preference Logic...");
    assert.strictEqual(isGitHubNotificationsEnabled(), false, "Notifications must default to disabled for silent sync");
    setGitHubNotificationsEnabled(true);
    assert.strictEqual(isGitHubNotificationsEnabled(), true, "Setting notifications to true must persist");
    setGitHubNotificationsEnabled(false);
    assert.strictEqual(isGitHubNotificationsEnabled(), false, "Setting notifications to false must remove key");
    assert.doesNotThrow(() => cancelPendingGitHubPush());
    console.log("✅ PASS: Silent background sync notification & debounce cancellation verified!");

    // --- 6. TEST WEB SESSION-ONLY SECRET STORAGE FOR GITHUB AUTH ---
    console.log("Step 6: Testing Web session-only storage for github_auth...");
    localStorage.clear();
    sessionStorage.clear();
    setGitHubAuth({ token: 'ghp_test_persistent', user: { login: 'octocat' } });
    assert.ok(localStorage.getItem('apogee_github_auth'), "Default Web mode stores github_auth in localStorage");
    assert.strictEqual(sessionStorage.getItem('apogee_github_auth'), null);

    setSessionOnlySecrets(true);
    assert.strictEqual(isSessionOnlySecrets(), true);
    assert.strictEqual(localStorage.getItem('apogee_github_auth'), null, "Enabling session-only must purge github_auth from localStorage");
    assert.ok(sessionStorage.getItem('apogee_github_auth'), "Enabling session-only must migrate github_auth to sessionStorage");

    setGitHubAuth({ token: 'ghp_test_session', user: { login: 'octocat' } });
    assert.strictEqual(localStorage.getItem('apogee_github_auth'), null, "Session-only mode must never write github_auth to localStorage");
    assert.ok(sessionStorage.getItem('apogee_github_auth').includes('ghp_test_session'));
    assert.strictEqual(getGitHubAuth().token, 'ghp_test_session');

    setGitHubAuth(null);
    setSessionOnlySecrets(false);
    console.log("✅ PASS: Web session-only github_auth storage & migration verified!");

    console.log("\n🎉 ALL GITHUB TEAM DATABASE & SYNC TESTS PASSED WITH 100% SUCCESS!\n");
})();
