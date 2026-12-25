const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const {
  APOGEE_MCP_TOOLS,
  createEmptyApogeeDocument,
  createMemoryWorkspaceStore,
  handleMcpJsonRpc,
} = require('../../../packages/cli/bin/apogee-mcp.cjs');

async function runTests() {
  console.log('Running Apogee MCP server tests...');

  // 1. Protocol initialize + tools/list + resources/list
  const store = createMemoryWorkspaceStore(createEmptyApogeeDocument('MCP Test'));
  const init = handleMcpJsonRpc({ jsonrpc: '2.0', id: 1, method: 'initialize' }, store);
  assert.strictEqual(init.result.serverInfo.name, 'apogee-mcp');

  const list = handleMcpJsonRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' }, store);
  assert.strictEqual(list.result.tools.length, APOGEE_MCP_TOOLS.length);
  assert.ok(list.result.tools.some((t) => t.name === 'apogee_build_project'));
  assert.ok(list.result.tools.some((t) => t.name === 'apogee_move_orbit'));

  // 2. Build full project across Focus (inner), Up Next (middle), Backlog (outer)
  const build = handleMcpJsonRpc(
    {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'apogee_build_project',
        arguments: {
          coreTitle: 'Local AI MCP Suite',
          category: 'Engineering',
          desc: 'Unify MCP across all Sisstem88 apps',
          tasks: [
            { key: 't1', title: 'Design unified schema', orbit: 'active', moons: ['Define naming', 'Validate JSON'] },
            { key: 't2', title: 'Build Apogee MCP server', orbit: 'next_up', dependsOn: ['t1'] },
            { key: 't3', title: 'Write release notes', orbit: 'backlog', dependsOn: ['t2'] },
          ],
        },
      },
    },
    store
  );
  assert.notStrictEqual(build.result.isError, true);
  assert.strictEqual(build.result.structuredContent.tasksCreated, 3);
  assert.strictEqual(build.result.structuredContent.orbits.focus_inner, 1);
  assert.strictEqual(build.result.structuredContent.orbits.up_next_middle, 1);
  assert.strictEqual(build.result.structuredContent.orbits.backlog_outer, 1);

  const ws1 = store.load();
  const t1 = ws1.state.tasks.find((t) => t.title === 'Design unified schema');
  const t2 = ws1.state.tasks.find((t) => t.title === 'Build Apogee MCP server');
  const t3 = ws1.state.tasks.find((t) => t.title === 'Write release notes');
  assert.deepStrictEqual(t2.dependsOn, [t1.id]);
  assert.strictEqual(t1.moons.length, 2);

  // 3. Reposition task from Backlog -> Focus (Active)
  const move = handleMcpJsonRpc(
    {
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: {
        name: 'apogee_move_orbit',
        arguments: { taskIds: [t3.id], orbit: 'focus' },
      },
    },
    store
  );
  assert.notStrictEqual(move.result.isError, true);
  assert.strictEqual(store.load().state.tasks.find((t) => t.id === t3.id).phase, 'inner');

  // 4. Complete & absorb task, manage moons, spec, sprint, workflow
  const comp = handleMcpJsonRpc(
    {
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: { name: 'apogee_complete_task', arguments: { taskId: t1.id } },
    },
    store
  );
  assert.notStrictEqual(comp.result.isError, true);
  assert.strictEqual(store.load().state.tasks.find((t) => t.id === t1.id).absorbed, true);

  const spec = handleMcpJsonRpc(
    {
      jsonrpc: '2.0',
      id: 6,
      method: 'tools/call',
      params: { name: 'apogee_manage_spec', arguments: { targetId: t2.id, content: '# Apogee MCP Spec\nOffline stdio.' } },
    },
    store
  );
  assert.notStrictEqual(spec.result.isError, true);
  assert.ok(store.load().state.specDocuments[t2.id].content.includes('Offline stdio'));

  // 5. Real stdio process smoke test against a temp .apogee file
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'apogee-mcp-test-'));
  const tmpFile = path.join(tmpDir, 'test.apogee');
  const mcpBin = path.resolve(__dirname, '../../../packages/cli/bin/apogee-mcp.cjs');

  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [mcpBin, `--file=${tmpFile}`], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    child.stdout.on('data', (d) => {
      stdout += d.toString();
      const lines = stdout.trim().split('\n').filter(Boolean);
      if (lines.length >= 2) {
        child.kill();
        try {
          const r1 = JSON.parse(lines[0]);
          const r2 = JSON.parse(lines[1]);
          assert.strictEqual(r1.result.serverInfo.name, 'apogee-mcp');
          assert.strictEqual(r2.result.isError, undefined);
          assert.ok(fs.existsSync(tmpFile));
          resolve();
        } catch (err) {
          reject(err);
        }
      }
    });
    child.on('error', reject);
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' })}\n`);
    child.stdin.write(
      `${JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
          name: 'apogee_build_project',
          arguments: { coreTitle: 'Stdio Smoke Core', tasks: [{ title: 'Smoke Task', orbit: 'inner' }] },
        },
      })}\n`
    );
  });

  fs.rmSync(tmpDir, { recursive: true, force: true });
  console.log('✅ All Apogee MCP tests passed!');
}

runTests().catch((err) => {
  console.error('❌ Apogee MCP test failed:', err);
  process.exit(1);
});
