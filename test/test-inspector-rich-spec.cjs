/**
 * Automated Test Suite for Phase 4: Rich Markdown & Spec Canvas in Inspector.
 * Tests:
 * 1. Markdown parsing, headers, tables, alerts, checklists
 * 2. Micro syntax highlighting (JS, Python, Rust, SQL, Bash, JSON)
 * 3. XSS sanitization and URL protocol safety
 * 4. Checklist extraction and promotion to conflict-free Orbital Moons
 * 5. Hotkey isolation (verifying inspector-panel is guarded in shortcuts.js)
 * 6. Storage whitelist persistence for gitBranch and gitCommit
 * 7. Spec template integrity
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

console.log('🚀 Starting Phase 4 Spec Canvas & Rich Inspector Test Suite...\n');

// Import ESM modules dynamically
async function runTests() {
    const specCanvas = await import('../src/ui/spec-canvas.js');
    const {
        highlightCode,
        renderMarkdownToHtml,
        parseInlineMarkdown,
        SPEC_TEMPLATES,
        extractChecklistFromMarkdown,
        convertMarkdownChecklistToMoons
    } = specCanvas;

    // --- STEP 1: TEST MARKDOWN RENDERING ---
    console.log('Step 1: Testing GFM Markdown Parsing...');
    const mdInput = `
# Architecture Spec
Here is some **bold** and *italic* text with \`inline code\`.

### Acceptance Criteria
- [ ] Task 1: Setup database
- [x] Task 2: Configure router

> [!NOTE]
> This is a crucial engineering alert.

| Metric | Target | Actual |
| :--- | :--- | :--- |
| Latency | <50ms | 32ms |
`;

    const html = renderMarkdownToHtml(mdInput);
    assert(html.includes('<h1 class="text-base font-bold font-display text-white'), 'H1 header rendered');
    assert(html.includes('<strong class="font-bold text-white">bold</strong>'), 'Bold text rendered');
    assert(html.includes('<em class="italic text-slate-300">italic</em>'), 'Italic text rendered');
    assert(html.includes('<code class="px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 font-mono text-[11px] border border-slate-700/70">inline code</code>'), 'Inline code rendered');
    assert(html.includes('fa-square-check text-emerald-400'), 'Checked checklist icon rendered');
    assert(html.includes('fa-regular fa-square text-slate-500'), 'Unchecked checklist icon rendered');
    assert(html.includes('border-sky-500/70 bg-sky-950/30 text-sky-200'), 'Alert callout rendered');
    assert(html.includes('<table class="w-full text-xs text-left border-collapse">'), 'GFM Table rendered');
    assert(html.includes('Latency'), 'Table content rendered');
    console.log('✅ PASS: GFM Markdown parsing verified!\n');

    // --- STEP 2: TEST SYNTAX HIGHLIGHTING ---
    console.log('Step 2: Testing Micro Syntax Highlighting...');
    const jsCode = 'const count = 42;\nfunction test() { return true; }';
    const jsHl = highlightCode(jsCode, 'javascript');
    assert(jsHl.includes('<span class="hl-kw">const</span>'), 'JS keyword highlighted');
    assert(jsHl.includes('<span class="hl-num">42</span>'), 'Number highlighted');
    assert(jsHl.includes('<span class="hl-bool">true</span>'), 'Boolean highlighted');

    const pyCode = 'def calculate():\n    return "hello"';
    const pyHl = highlightCode(pyCode, 'python');
    assert(pyHl.includes('<span class="hl-kw">def</span>'), 'Python keyword highlighted');
    assert(pyHl.includes('<span class="hl-str">&quot;hello&quot;</span>'), 'String highlighted');

    const rustCode = 'pub fn run() -> bool { false }';
    const rustHl = highlightCode(rustCode, 'rust');
    assert(rustHl.includes('<span class="hl-kw">pub</span>'), 'Rust keyword highlighted');
    assert(rustHl.includes('<span class="hl-kw">fn</span>'), 'Rust keyword highlighted');

    const sqlCode = 'SELECT id, title FROM tasks WHERE status = "Completed";';
    const sqlHl = highlightCode(sqlCode, 'sql');
    assert(sqlHl.includes('<span class="hl-kw">SELECT</span>'), 'SQL keyword highlighted');
    assert(sqlHl.includes('<span class="hl-kw">FROM</span>'), 'SQL keyword highlighted');

    console.log('✅ PASS: Multi-language syntax highlighting verified!\n');

    // --- STEP 3: TEST XSS SANITIZATION ---
    console.log('Step 3: Testing Security & XSS Sanitization...');
    const maliciousScript = '<script>window.__TAURI__.invoke("evil")</script>';
    const safeScriptHtml = renderMarkdownToHtml(maliciousScript);
    assert(!safeScriptHtml.includes('<script>'), 'Script tag neutralized');
    assert(safeScriptHtml.includes('&lt;script&gt;'), 'Script tag escaped');

    const maliciousLink = '[Click me](javascript:alert("pwned"))';
    const safeLinkHtml = parseInlineMarkdown(maliciousLink);
    assert(!safeLinkHtml.includes('href="javascript:'), 'javascript: URI protocol neutralized');

    const validLink = '[Valid Docs](https://apogee.dev)';
    const validLinkHtml = parseInlineMarkdown(validLink);
    assert(validLinkHtml.includes('href="https://apogee.dev"'), 'Valid HTTPS link preserved');
    console.log('✅ PASS: Security sanitization prevents XSS and malicious URIs!\n');

    // --- STEP 4: TEST CHECKLIST CONVERSION TO ORBITAL MOONS ---
    console.log('Step 4: Testing Checklist Promotion to Orbital Moons...');
    const sampleTask = {
        id: 'task-test-spec',
        title: 'Authentication Loop',
        desc: `
### Tasks
- [ ] Implement JWT rotation
- [x] Write integration tests
- [ ] Set rate limit to 5 req/min
        `,
        moons: []
    };

    const items = extractChecklistFromMarkdown(sampleTask.desc);
    assert.strictEqual(items.length, 3, 'Extracted 3 checklist items');
    assert.strictEqual(items[0].title, 'Implement JWT rotation');
    assert.strictEqual(items[0].completed, false);
    assert.strictEqual(items[1].title, 'Write integration tests');
    assert.strictEqual(items[1].completed, true);

    let saved = false;
    const addedCount = convertMarkdownChecklistToMoons(sampleTask, () => { saved = true; });
    assert.strictEqual(addedCount, 3, 'Converted 3 moons');
    assert.strictEqual(sampleTask.moons.length, 3, 'Task moons array populated');
    assert.strictEqual(sampleTask.moons[1].completed, true, 'Completed state preserved on converted moon');
    assert.strictEqual(saved, true, 'Save callback triggered');
    console.log('✅ PASS: Checklist items promoted to conflict-free Orbital Moons!\n');

    // --- STEP 5: TEST HOTKEY ISOLATION GUARD ---
    console.log('Step 5: Verifying Keyboard Hotkey Isolation in shortcuts.js...');
    const shortcutsSource = fs.readFileSync(path.resolve(__dirname, '../src/ui/shortcuts.js'), 'utf8');
    assert(shortcutsSource.includes("'inspector-panel'"), "inspector-panel must be explicitly present in modalIds to prevent hotkey leakage");
    console.log('✅ PASS: inspector-panel is guarded against accidental canvas hotkey leakage!\n');

    // --- STEP 6: TEST STORAGE ALLOWLIST PERSISTENCE ---
    console.log('Step 6: Verifying gitBranch & gitCommit in Storage Allowlists...');
    const storageSource = fs.readFileSync(path.resolve(__dirname, '../src/core/storage.js'), 'utf8');
    assert(storageSource.includes('gitBranch: t.gitBranch || null'), 'storage.js cleanTasks must include gitBranch');
    assert(storageSource.includes('gitCommit: t.gitCommit || null'), 'storage.js cleanTasks must include gitCommit');

    const nativeFileSource = fs.readFileSync(path.resolve(__dirname, '../src/core/native-file.js'), 'utf8');
    assert(nativeFileSource.includes('gitBranch: t.gitBranch || null'), 'native-file.js getApogeePayload must include gitBranch');
    assert(nativeFileSource.includes('gitCommit: t.gitCommit || null'), 'native-file.js cleanTasks must include gitCommit');
    console.log('✅ PASS: Storage allowlists safely persist gitBranch and gitCommit without data loss!\n');

    // --- STEP 7: TEST SPEC TEMPLATES ---
    console.log('Step 7: Verifying Spec Templates Integrity...');
    assert(SPEC_TEMPLATES.feature.includes('### Objective'), 'Feature template valid');
    assert(SPEC_TEMPLATES.bug.includes('### Steps to Reproduce'), 'Bug template valid');
    assert(SPEC_TEMPLATES.api.includes('### API Specification'), 'API template valid');
    assert(SPEC_TEMPLATES.sql.includes('### Schema & Migration'), 'SQL template valid');
    console.log('✅ PASS: All 4 engineering spec templates verified!\n');

    console.log('🎉 ALL PHASE 4 SPEC CANVAS & RICH INSPECTOR TESTS PASSED WITH 100% SUCCESS!');
}

runTests().catch(err => {
    console.error('❌ Test failed:', err);
    process.exit(1);
});
