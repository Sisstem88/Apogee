#!/usr/bin/env node
/**
 * Apogee Offline MCP Server (stdio JSON-RPC 2.0)
 * Zero external dependencies — operates directly on canonical .apogee JSON files
 * so local AI hubs like Loom can build projects, position tasks across orbits
 * (inner = Focus/Active, middle = Up Next, outer = Backlog), manage moons, specs,
 * sprints, and workflow taxonomy without any cloud API.
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const readline = require('node:readline');

const PROTOCOL_VERSION = '2024-11-05';
const SERVER_VERSION = '1.1.0';

function resolveDefaultWorkspacePath() {
  if (process.platform === 'win32' && process.env.APPDATA) {
    return path.join(process.env.APPDATA, 'sisstem88', 'apogee', 'workspace.apogee');
  }
  const baseData = process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share');
  return path.join(baseData, 'sisstem88', 'apogee', 'workspace.apogee');
}

function resolveWorkspaceFile(explicitFile) {
  if (explicitFile) {
    return path.resolve(process.cwd(), explicitFile);
  }
  if (process.env.APOGEE_WORKSPACE_FILE && process.env.APOGEE_WORKSPACE_FILE.trim()) {
    return path.resolve(process.env.APOGEE_WORKSPACE_FILE.trim());
  }
  try {
    const configPath = path.join(os.homedir(), '.config', 'apogee', 'last_workspace.path');
    if (fs.existsSync(configPath)) {
      const savedPath = fs.readFileSync(configPath, 'utf8').trim();
      if (savedPath && fs.existsSync(savedPath)) return savedPath;
    }
  } catch {
    // Fall back to default workspace path
  }
  const repoWorkspace = path.resolve(process.cwd(), '.apogee', 'workspace.json');
  if (fs.existsSync(repoWorkspace)) return repoWorkspace;
  return resolveDefaultWorkspacePath();
}

function createEmptyApogeeDocument(workspaceName = 'Default') {
  const now = new Date();
  const end = new Date(now.getTime() + 14 * 86400000);
  return {
    apogeeSignature: 'APOGEE_WORKSPACE',
    version: '1.0.0',
    savedAt: now.toISOString(),
    workspaceName,
    state: {
      cores: [],
      tasks: [],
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
        startDate: now.toISOString().split('T')[0],
        endDate: end.toISOString().split('T')[0],
        targetPoints: 40,
        dailySnapshots: [],
      },
      sprintHistory: [],
      workflow: {
        categories: ['Engineering', 'Design', 'Marketing', 'Product'],
        statuses: ['Not Started', 'In Progress', 'On Hold', 'Blocked', 'Completed', 'Cancelled'],
        types: [
          { name: 'Task', icon: 'fa-clipboard-list' },
          { name: 'Bug', icon: 'fa-bug' },
          { name: 'Feature', icon: 'fa-star' },
          { name: 'Story', icon: 'fa-book-open' },
        ],
      },
      taskTemplates: [
        { id: 'tt-1', name: 'Bug', type: 'Bug', category: 'Engineering', placeholder: 'E.g., Fix login crash...' },
        { id: 'tt-2', name: 'Feature', type: 'Feature', category: 'Product', placeholder: 'E.g., Add dark mode...' },
        { id: 'tt-3', name: 'Meeting Follow-up', type: 'Task', category: 'Engineering', placeholder: 'E.g., Sync with Design...' },
        { id: 'tt-4', name: 'Research Spike', type: 'Story', category: 'Engineering', placeholder: 'E.g., Investigate new API...' },
      ],
      specDocuments: {},
    },
  };
}

function canonicalJsonStringify(obj, indent = 2) {
  function normalize(val, keyContext = '') {
    if (val === null || val === undefined) return null;
    if (typeof val !== 'object') return val;
    if (Array.isArray(val)) {
      const arr = val.map((item) => normalize(item, keyContext));
      if (keyContext === 'cores' || keyContext === 'tasks' || keyContext === 'moons') {
        arr.sort((a, b) => {
          const idA = a && a.id ? String(a.id) : '';
          const idB = b && b.id ? String(b.id) : '';
          return idA < idB ? -1 : idA > idB ? 1 : 0;
        });
      } else if (
        keyContext === 'dependsOn' ||
        keyContext === 'tags' ||
        keyContext === 'linkedCores' ||
        keyContext === 'coreIds'
      ) {
        arr.sort((a, b) => {
          const sA = String(a);
          const sB = String(b);
          return sA < sB ? -1 : sA > sB ? 1 : 0;
        });
      }
      return arr;
    }
    const sortedObj = {};
    const keys = Object.keys(val).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    for (const k of keys) {
      if (val[k] !== undefined) {
        sortedObj[k] = normalize(val[k], k);
      }
    }
    return sortedObj;
  }
  return `${JSON.stringify(normalize(obj), null, indent)}\n`;
}

function ensureDocumentShape(raw) {
  const base = createEmptyApogeeDocument(raw?.workspaceName || 'Default');
  const data = raw && typeof raw === 'object' ? { ...base, ...raw } : base;
  const st = data.state && typeof data.state === 'object' ? { ...base.state, ...data.state } : { ...base.state };
  if (!Array.isArray(st.cores)) st.cores = [];
  if (!Array.isArray(st.tasks)) st.tasks = [];
  if (!st.workflow || typeof st.workflow !== 'object') st.workflow = base.state.workflow;
  if (!Array.isArray(st.workflow.categories)) st.workflow.categories = base.state.workflow.categories;
  if (!Array.isArray(st.workflow.statuses)) st.workflow.statuses = base.state.workflow.statuses;
  if (!Array.isArray(st.workflow.types)) st.workflow.types = base.state.workflow.types;
  if (!st.sprint || typeof st.sprint !== 'object') st.sprint = base.state.sprint;
  if (!st.specDocuments || typeof st.specDocuments !== 'object') st.specDocuments = {};
  data.state = st;
  return data;
}

function createFileWorkspaceStore(filePath) {
  return {
    filePath,
    load() {
      try {
        if (fs.existsSync(filePath)) {
          const raw = fs.readFileSync(filePath, 'utf8');
          return ensureDocumentShape(JSON.parse(raw));
        }
      } catch {
        // Fall back to empty document on unreadable/corrupt file
      }
      return createEmptyApogeeDocument();
    },
    save(doc) {
      const shaped = ensureDocumentShape(doc);
      shaped.savedAt = new Date().toISOString();
      const dir = path.dirname(filePath);
      if (dir && !fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const tmpPath = path.join(dir, `.${path.basename(filePath)}.tmp.${process.pid}.${Date.now()}`);
      try {
        fs.writeFileSync(tmpPath, canonicalJsonStringify(shaped, 2), 'utf8');
        fs.renameSync(tmpPath, filePath);
      } catch (err) {
        try {
          if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
        } catch {}
        throw err;
      }
      try {
        const confDir = path.join(os.homedir(), '.config', 'apogee');
        if (!fs.existsSync(confDir)) fs.mkdirSync(confDir, { recursive: true });
        fs.writeFileSync(path.join(confDir, 'last_workspace.path'), filePath, 'utf8');
      } catch {}
      return shaped;
    },
  };
}

function createMemoryWorkspaceStore(initial) {
  let doc = ensureDocumentShape(initial || createEmptyApogeeDocument());
  return {
    filePath: ':memory:',
    load() {
      return ensureDocumentShape(JSON.parse(JSON.stringify(doc)));
    },
    save(next) {
      doc = ensureDocumentShape(next);
      doc.savedAt = new Date().toISOString();
      return doc;
    },
  };
}

function normalisePhase(input, fallback = 'outer') {
  if (!input) return fallback;
  const v = String(input).trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (v === 'inner' || v === 'focus' || v === 'active' || v === 'in_progress' || v === 'now') return 'inner';
  if (v === 'middle' || v === 'up_next' || v === 'next_up' || v === 'next' || v === 'staged') return 'middle';
  if (v === 'outer' || v === 'backlog' || v === 'later' || v === 'horizon') return 'outer';
  return fallback;
}

function phaseLabel(phase) {
  if (phase === 'inner') return 'Focus (Active)';
  if (phase === 'middle') return 'Up Next';
  return 'Backlog';
}

function snapFib(val, fallback = 2) {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  const allowed = [1, 2, 3, 5, 8, 13, 21];
  return allowed.reduce((prev, curr) => (Math.abs(curr - num) < Math.abs(prev - num) ? curr : prev));
}

function computeOeiFib(time = 2, comp = 2, coord = 1) {
  return snapFib(Math.round((Number(time) + Number(comp) + Number(coord)) / 1.5), 2);
}

function findCore(cores, ref) {
  if (!ref) return null;
  const q = String(ref).trim().toLowerCase();
  return (
    cores.find((c) => String(c.id).toLowerCase() === q) ||
    cores.find((c) => String(c.title).toLowerCase() === q) ||
    cores.find((c) => String(c.title).toLowerCase().includes(q)) ||
    null
  );
}

function findTask(tasks, ref) {
  if (!ref) return null;
  const q = String(ref).trim().toLowerCase();
  return (
    tasks.find((t) => String(t.id).toLowerCase() === q) ||
    tasks.find((t) => String(t.id).toLowerCase().replace(/^task-/, '') === q.replace(/^task-/, '')) ||
    tasks.find((t) => String(t.title).toLowerCase() === q) ||
    tasks.find((t) => String(t.title).toLowerCase().includes(q)) ||
    null
  );
}

const APOGEE_MCP_TOOLS = [
  {
    name: 'apogee_get_workspace',
    description:
      'Inspect the active Apogee workspace: milestone Cores, tasks grouped by orbit (inner = Focus/Active, middle = Up Next, outer = Backlog), current sprint, workflow taxonomy, and specs.',
    inputSchema: {
      type: 'object',
      properties: {
        includeAbsorbed: { type: 'boolean', description: 'Include completed/absorbed tasks (default true)' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'apogee_build_project',
    description:
      'Build an entire project in one call: creates a milestone Core and positions its tasks across Focus/Active ("inner"), Up Next ("middle"), and Backlog ("outer") orbits with subtasks (moons) and dependencies.',
    inputSchema: {
      type: 'object',
      properties: {
        coreTitle: { type: 'string', description: 'Milestone Core title' },
        category: { type: 'string', description: 'Workflow category (e.g. Engineering, Product, Design)' },
        desc: { type: 'string', description: 'Project brief or goal' },
        owner: { type: 'string' },
        endDate: { type: 'string', description: 'Target date YYYY-MM-DD' },
        tasks: {
          type: 'array',
          description: 'Tasks to orbit this Core',
          items: {
            type: 'object',
            properties: {
              key: { type: 'string', description: 'Optional short key referenced by dependsOn' },
              title: { type: 'string' },
              desc: { type: 'string' },
              orbit: {
                type: 'string',
                enum: ['inner', 'middle', 'outer', 'active', 'focus', 'next_up', 'up_next', 'backlog'],
                description: 'Orbit ring: inner/active/focus, middle/next_up/up_next, or outer/backlog',
              },
              status: { type: 'string' },
              type: { type: 'string' },
              owner: { type: 'string' },
              tags: { type: 'array', items: { type: 'string' } },
              dependsOn: { type: 'array', items: { type: 'string' }, description: 'Keys or IDs of prerequisite tasks' },
              moons: { type: 'array', items: { type: 'string' }, description: 'Checklist subtask titles' },
              oeiTime: { type: 'number' },
              oeiComp: { type: 'number' },
              oeiCoord: { type: 'number' },
            },
            required: ['title'],
          },
        },
      },
      required: ['coreTitle', 'tasks'],
      additionalProperties: false,
    },
  },
  {
    name: 'apogee_upsert_core',
    description: 'Create a new milestone Core or update an existing Core by ID or title.',
    inputSchema: {
      type: 'object',
      properties: {
        coreId: { type: 'string', description: 'Existing Core ID to update; omit to create new Core' },
        title: { type: 'string' },
        category: { type: 'string' },
        desc: { type: 'string' },
        status: { type: 'string' },
        owner: { type: 'string' },
        stakeholder: { type: 'string' },
        endDate: { type: 'string' },
        reviewDate: { type: 'string' },
        linkedCores: { type: 'array', items: { type: 'string' } },
        valAmount: { type: 'number' },
        valUnit: { type: 'string' },
        valType: { type: 'string' },
      },
      required: ['title'],
      additionalProperties: false,
    },
  },
  {
    name: 'apogee_delete_core',
    description: 'Delete or archive a milestone Core and optionally delete its orphaned tasks.',
    inputSchema: {
      type: 'object',
      properties: {
        coreId: { type: 'string', description: 'Core ID or title' },
        deleteTasks: { type: 'boolean', description: 'If true, remove tasks belonging exclusively to this Core' },
      },
      required: ['coreId'],
      additionalProperties: false,
    },
  },
  {
    name: 'apogee_upsert_task',
    description:
      'Create or update a task in Apogee, positioning it in Focus/Active ("inner"), Up Next ("middle"), or Backlog ("outer").',
    inputSchema: {
      type: 'object',
      properties: {
        taskId: { type: 'string', description: 'Existing task ID to update; omit to create new task' },
        title: { type: 'string' },
        desc: { type: 'string' },
        orbit: {
          type: 'string',
          enum: ['inner', 'middle', 'outer', 'active', 'focus', 'next_up', 'up_next', 'backlog'],
          description: 'Orbit ring placement',
        },
        coreIds: { type: 'array', items: { type: 'string' }, description: 'Parent Core IDs or titles' },
        status: { type: 'string' },
        type: { type: 'string' },
        category: { type: 'string' },
        owner: { type: 'string' },
        stakeholder: { type: 'string' },
        endDate: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
        dependsOn: { type: 'array', items: { type: 'string' } },
        oeiTime: { type: 'number' },
        oeiComp: { type: 'number' },
        oeiCoord: { type: 'number' },
        oeiFib: { type: 'number' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'apogee_move_orbit',
    description:
      'Move one or more tasks between Focus/Active ("inner"), Up Next ("middle"), and Backlog ("outer") orbits.',
    inputSchema: {
      type: 'object',
      properties: {
        taskIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Task IDs or titles to reposition',
        },
        orbit: {
          type: 'string',
          enum: ['inner', 'middle', 'outer', 'active', 'focus', 'next_up', 'up_next', 'backlog'],
        },
        status: { type: 'string', description: 'Optional status update (e.g. "In Progress" when moving to Focus)' },
      },
      required: ['taskIds', 'orbit'],
      additionalProperties: false,
    },
  },
  {
    name: 'apogee_complete_task',
    description: 'Mark a task Completed and absorb (accrete) it into its parent Core.',
    inputSchema: {
      type: 'object',
      properties: {
        taskId: { type: 'string', description: 'Task ID or title' },
        absorb: { type: 'boolean', description: 'Absorb into parent Core accretion ring (default true)' },
        note: { type: 'string', description: 'Optional completion log note' },
      },
      required: ['taskId'],
      additionalProperties: false,
    },
  },
  {
    name: 'apogee_delete_task',
    description: 'Delete a task and clean up any dependency links referencing it.',
    inputSchema: {
      type: 'object',
      properties: {
        taskId: { type: 'string', description: 'Task ID or title' },
      },
      required: ['taskId'],
      additionalProperties: false,
    },
  },
  {
    name: 'apogee_manage_moons',
    description: 'Add, toggle completion on, or remove checklist subtask moons on a task.',
    inputSchema: {
      type: 'object',
      properties: {
        taskId: { type: 'string', description: 'Task ID or title' },
        add: { type: 'array', items: { type: 'string' }, description: 'New moon titles to append' },
        toggleIds: { type: 'array', items: { type: 'string' }, description: 'Moon IDs or titles to toggle completed' },
        removeIds: { type: 'array', items: { type: 'string' }, description: 'Moon IDs or titles to delete' },
      },
      required: ['taskId'],
      additionalProperties: false,
    },
  },
  {
    name: 'apogee_manage_spec',
    description: 'Read or write a Markdown specification document linked to a Core or task ID.',
    inputSchema: {
      type: 'object',
      properties: {
        targetId: { type: 'string', description: 'Core ID or Task ID to attach the spec to' },
        content: { type: 'string', description: 'Markdown content to save (omit to read existing spec)' },
      },
      required: ['targetId'],
      additionalProperties: false,
    },
  },
  {
    name: 'apogee_manage_sprint',
    description: 'Inspect or update the active Sprint (number, startDate, endDate, targetPoints) and compute live velocity stats.',
    inputSchema: {
      type: 'object',
      properties: {
        number: { type: 'integer' },
        startDate: { type: 'string' },
        endDate: { type: 'string' },
        targetPoints: { type: 'number' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'apogee_manage_workflow',
    description: 'Add or replace workflow categories, statuses, or task types in Apogee.',
    inputSchema: {
      type: 'object',
      properties: {
        addCategories: { type: 'array', items: { type: 'string' } },
        addStatuses: { type: 'array', items: { type: 'string' } },
        addTypes: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              icon: { type: 'string' },
            },
            required: ['name'],
          },
        },
      },
      additionalProperties: false,
    },
  },
];

function callApogeeTool(name, args = {}, store) {
  const doc = store.load();
  const st = doc.state;
  const nowIso = new Date().toISOString();

  const ok = (text, structured) => ({
    content: [{ type: 'text', text }],
    ...(structured !== undefined ? { structuredContent: structured } : {}),
  });

  try {
    switch (name) {
      case 'apogee_get_workspace': {
        const includeAbsorbed = args.includeAbsorbed !== false;
        const visibleTasks = includeAbsorbed ? st.tasks : st.tasks.filter((t) => !t.absorbed);
        const byOrbit = {
          focus_inner: visibleTasks.filter((t) => t.phase === 'inner'),
          up_next_middle: visibleTasks.filter((t) => t.phase === 'middle'),
          backlog_outer: visibleTasks.filter((t) => t.phase === 'outer' || !t.phase),
        };
        const payload = {
          workspaceName: doc.workspaceName,
          filePath: store.filePath,
          savedAt: doc.savedAt,
          counts: {
            cores: st.cores.length,
            tasks: visibleTasks.length,
            focus_inner: byOrbit.focus_inner.length,
            up_next_middle: byOrbit.up_next_middle.length,
            backlog_outer: byOrbit.backlog_outer.length,
          },
          sprint: st.sprint,
          workflow: st.workflow,
          cores: st.cores,
          tasksByOrbit: byOrbit,
          specKeys: Object.keys(st.specDocuments || {}),
        };
        return ok(JSON.stringify(payload, null, 2), payload);
      }

      case 'apogee_build_project': {
        const coreTitle = String(args.coreTitle || '').trim();
        if (!coreTitle) throw new Error('coreTitle is required.');
        const rawTasks = Array.isArray(args.tasks) ? args.tasks : [];
        const category = String(args.category || st.workflow.categories[0] || 'Engineering');
        if (!st.workflow.categories.includes(category)) {
          st.workflow.categories.push(category);
        }

        const coreId = `core-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
        const core = {
          id: coreId,
          title: coreTitle,
          category,
          desc: String(args.desc || ''),
          status: 'In Progress',
          owner: String(args.owner || ''),
          stakeholder: '',
          createdAt: nowIso,
          endDate: args.endDate ? String(args.endDate) : '',
          reviewDate: '',
          updates: [{ date: nowIso, text: 'Project Core created via Apogee MCP.' }],
          linkedCores: [],
          currentIteration: 1,
        };
        st.cores.push(core);

        const keyToId = new Map();
        const createdTasks = rawTasks.map((t, idx) => {
          const taskId = `task-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).slice(2, 5)}`;
          if (t.key) keyToId.set(String(t.key), taskId);
          if (t.title) keyToId.set(String(t.title), taskId);
          const phase = normalisePhase(t.orbit, 'outer');
          const oeiTime = snapFib(t.oeiTime ?? 2, 2);
          const oeiComp = snapFib(t.oeiComp ?? 2, 2);
          const oeiCoord = snapFib(t.oeiCoord ?? 1, 1);
          const oeiFib = computeOeiFib(oeiTime, oeiComp, oeiCoord);
          const moons = Array.isArray(t.moons)
            ? t.moons.map((mTitle, mIdx) => ({
                id: `moon-${Date.now().toString(36)}-${idx}-${mIdx}`,
                title: String(mTitle),
                completed: false,
                createdAt: nowIso,
              }))
            : [];
          return {
            id: taskId,
            title: String(t.title || `Task ${idx + 1}`),
            category,
            desc: String(t.desc || ''),
            phase,
            type: String(t.type || st.workflow.types[0]?.name || 'Task'),
            coreIds: [coreId],
            dependsOn: Array.isArray(t.dependsOn) ? t.dependsOn.map(String) : [],
            tags: Array.isArray(t.tags) ? t.tags.map(String) : [],
            status: String(t.status || (phase === 'inner' ? 'In Progress' : 'Not Started')),
            owner: String(t.owner || args.owner || ''),
            stakeholder: '',
            createdAt: nowIso,
            lastTouchedAt: nowIso,
            endDate: '',
            reviewDate: '',
            updates: [{ date: nowIso, text: `Positioned in ${phaseLabel(phase)} via Apogee MCP.` }],
            oeiTime,
            oeiComp,
            oeiCoord,
            oeiFib,
            moons,
            absorbed: false,
            iteration: 1,
            absorbedAt: null,
          };
        });

        // Resolve internal dependsOn keys to real task IDs
        createdTasks.forEach((task) => {
          task.dependsOn = task.dependsOn
            .map((ref) => keyToId.get(ref) || ref)
            .filter((depId) => depId !== task.id);
        });
        st.tasks.push(...createdTasks);
        store.save(doc);

        const summary = {
          core,
          tasksCreated: createdTasks.length,
          orbits: {
            focus_inner: createdTasks.filter((t) => t.phase === 'inner').length,
            up_next_middle: createdTasks.filter((t) => t.phase === 'middle').length,
            backlog_outer: createdTasks.filter((t) => t.phase === 'outer').length,
          },
          taskIds: createdTasks.map((t) => ({ id: t.id, title: t.title, phase: t.phase })),
        };
        return ok(
          `Built project Core "${core.title}" (${core.id}) with ${createdTasks.length} tasks (Focus: ${summary.orbits.focus_inner}, Up Next: ${summary.orbits.up_next_middle}, Backlog: ${summary.orbits.backlog_outer}).`,
          summary
        );
      }

      case 'apogee_upsert_core': {
        const existing = args.coreId ? findCore(st.cores, args.coreId) : null;
        if (existing) {
          if (args.title) existing.title = String(args.title);
          if (args.category) existing.category = String(args.category);
          if (args.desc !== undefined) existing.desc = String(args.desc);
          if (args.status) existing.status = String(args.status);
          if (args.owner !== undefined) existing.owner = String(args.owner);
          if (args.stakeholder !== undefined) existing.stakeholder = String(args.stakeholder);
          if (args.endDate !== undefined) existing.endDate = String(args.endDate);
          if (args.reviewDate !== undefined) existing.reviewDate = String(args.reviewDate);
          if (Array.isArray(args.linkedCores)) existing.linkedCores = args.linkedCores.map(String);
          if (typeof args.valAmount === 'number') existing.valAmount = args.valAmount;
          if (args.valUnit !== undefined) existing.valUnit = String(args.valUnit);
          if (args.valType !== undefined) existing.valType = String(args.valType);
          store.save(doc);
          return ok(`Updated Core "${existing.title}" (${existing.id}).`, { core: existing });
        }
        const category = String(args.category || st.workflow.categories[0] || 'Engineering');
        const created = {
          id: `core-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          title: String(args.title || 'New Core'),
          category,
          desc: String(args.desc || ''),
          status: String(args.status || 'In Progress'),
          owner: String(args.owner || ''),
          stakeholder: String(args.stakeholder || ''),
          createdAt: nowIso,
          endDate: String(args.endDate || ''),
          reviewDate: String(args.reviewDate || ''),
          updates: [{ date: nowIso, text: 'Core created via Apogee MCP.' }],
          linkedCores: Array.isArray(args.linkedCores) ? args.linkedCores.map(String) : [],
          currentIteration: 1,
          ...(typeof args.valAmount === 'number' ? { valAmount: args.valAmount } : {}),
          ...(args.valUnit !== undefined ? { valUnit: String(args.valUnit) } : {}),
          ...(args.valType !== undefined ? { valType: String(args.valType) } : {}),
        };
        st.cores.push(created);
        store.save(doc);
        return ok(`Created Core "${created.title}" (${created.id}).`, { core: created });
      }

      case 'apogee_delete_core': {
        const target = findCore(st.cores, args.coreId);
        if (!target) throw new Error(`Core "${args.coreId}" not found.`);
        st.cores = st.cores.filter((c) => c.id !== target.id);
        st.cores.forEach((c) => {
          if (Array.isArray(c.linkedCores)) {
            c.linkedCores = c.linkedCores.filter((id) => id !== target.id);
          }
        });
        let removedTasks = 0;
        if (args.deleteTasks) {
          const before = st.tasks.length;
          st.tasks = st.tasks.filter((t) => {
            const ids = (t.coreIds || []).filter((id) => id !== target.id);
            if (ids.length === 0) return false;
            t.coreIds = ids;
            return true;
          });
          removedTasks = before - st.tasks.length;
        } else {
          st.tasks.forEach((t) => {
            if (Array.isArray(t.coreIds)) {
              t.coreIds = t.coreIds.filter((id) => id !== target.id);
            }
          });
        }
        store.save(doc);
        return ok(`Deleted Core "${target.title}" (${target.id}). Removed ${removedTasks} exclusive task(s).`, {
          deletedCoreId: target.id,
          removedTasks,
        });
      }

      case 'apogee_upsert_task': {
        const existing = args.taskId ? findTask(st.tasks, args.taskId) : null;
        const resolvedCoreIds = Array.isArray(args.coreIds)
          ? args.coreIds
              .map((ref) => findCore(st.cores, ref)?.id || String(ref))
              .filter(Boolean)
          : null;

        if (existing) {
          if (args.title) existing.title = String(args.title);
          if (args.desc !== undefined) existing.desc = String(args.desc);
          if (args.orbit) existing.phase = normalisePhase(args.orbit, existing.phase || 'outer');
          if (resolvedCoreIds) existing.coreIds = resolvedCoreIds;
          if (args.status) existing.status = String(args.status);
          if (args.type) existing.type = String(args.type);
          if (args.category) existing.category = String(args.category);
          if (args.owner !== undefined) existing.owner = String(args.owner);
          if (args.stakeholder !== undefined) existing.stakeholder = String(args.stakeholder);
          if (args.endDate !== undefined) existing.endDate = String(args.endDate);
          if (Array.isArray(args.tags)) existing.tags = args.tags.map(String);
          if (Array.isArray(args.dependsOn)) existing.dependsOn = args.dependsOn.map(String);
          if (typeof args.oeiTime === 'number') existing.oeiTime = snapFib(args.oeiTime, existing.oeiTime || 2);
          if (typeof args.oeiComp === 'number') existing.oeiComp = snapFib(args.oeiComp, existing.oeiComp || 2);
          if (typeof args.oeiCoord === 'number') existing.oeiCoord = snapFib(args.oeiCoord, existing.oeiCoord || 1);
          if (typeof args.oeiFib === 'number') existing.oeiFib = snapFib(args.oeiFib, 2);
          else if (args.oeiTime || args.oeiComp || args.oeiCoord) {
            existing.oeiFib = computeOeiFib(existing.oeiTime || 2, existing.oeiComp || 2, existing.oeiCoord || 1);
          }
          existing.lastTouchedAt = nowIso;
          store.save(doc);
          return ok(`Updated task "${existing.title}" (${existing.id}) in ${phaseLabel(existing.phase)}.`, {
            task: existing,
          });
        }

        if (!args.title) throw new Error('title is required when creating a new task.');
        const phase = normalisePhase(args.orbit, 'outer');
        const defaultCoreId = st.cores[0]?.id ? [st.cores[0].id] : [];
        const oeiTime = snapFib(args.oeiTime ?? 2, 2);
        const oeiComp = snapFib(args.oeiComp ?? 2, 2);
        const oeiCoord = snapFib(args.oeiCoord ?? 1, 1);
        const created = {
          id: `task-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          title: String(args.title),
          category: String(args.category || st.workflow.categories[0] || 'Engineering'),
          desc: String(args.desc || ''),
          phase,
          type: String(args.type || st.workflow.types[0]?.name || 'Task'),
          coreIds: resolvedCoreIds ?? defaultCoreId,
          dependsOn: Array.isArray(args.dependsOn) ? args.dependsOn.map(String) : [],
          tags: Array.isArray(args.tags) ? args.tags.map(String) : [],
          status: String(args.status || (phase === 'inner' ? 'In Progress' : 'Not Started')),
          owner: String(args.owner || ''),
          stakeholder: String(args.stakeholder || ''),
          createdAt: nowIso,
          lastTouchedAt: nowIso,
          endDate: String(args.endDate || ''),
          reviewDate: '',
          updates: [{ date: nowIso, text: `Created in ${phaseLabel(phase)} via Apogee MCP.` }],
          oeiTime,
          oeiComp,
          oeiCoord,
          oeiFib: typeof args.oeiFib === 'number' ? snapFib(args.oeiFib, 2) : computeOeiFib(oeiTime, oeiComp, oeiCoord),
          moons: [],
          absorbed: false,
          iteration: 1,
          absorbedAt: null,
        };
        st.tasks.push(created);
        store.save(doc);
        return ok(`Created task "${created.title}" (${created.id}) in ${phaseLabel(created.phase)}.`, {
          task: created,
        });
      }

      case 'apogee_move_orbit': {
        const refs = Array.isArray(args.taskIds) ? args.taskIds : [];
        if (refs.length === 0) throw new Error('taskIds must contain at least one task ID or title.');
        const targetPhase = normalisePhase(args.orbit);
        const moved = [];
        for (const ref of refs) {
          const task = findTask(st.tasks, ref);
          if (!task) throw new Error(`Task "${ref}" not found.`);
          task.phase = targetPhase;
          task.absorbed = false;
          task.absorbedAt = null;
          if (args.status) task.status = String(args.status);
          else if (targetPhase === 'inner' && task.status === 'Not Started') task.status = 'In Progress';
          task.lastTouchedAt = nowIso;
          task.updates = Array.isArray(task.updates) ? task.updates : [];
          task.updates.push({ date: nowIso, text: `Moved to ${phaseLabel(targetPhase)} via Apogee MCP.` });
          moved.push({ id: task.id, title: task.title, phase: task.phase, status: task.status });
        }
        store.save(doc);
        return ok(`Moved ${moved.length} task(s) to ${phaseLabel(targetPhase)}.`, {
          phase: targetPhase,
          moved,
        });
      }

      case 'apogee_complete_task': {
        const task = findTask(st.tasks, args.taskId);
        if (!task) throw new Error(`Task "${args.taskId}" not found.`);
        const absorb = args.absorb !== false;
        task.status = 'Completed';
        task.absorbed = absorb;
        task.absorbedAt = absorb ? nowIso : null;
        task.sprintCompleted = st.sprint?.number || 1;
        task.lastTouchedAt = nowIso;
        task.updates = Array.isArray(task.updates) ? task.updates : [];
        task.updates.push({
          date: nowIso,
          text: args.note ? String(args.note) : 'Completed and accreted via Apogee MCP.',
        });
        store.save(doc);
        return ok(`Completed task "${task.title}" (${task.id})${absorb ? ' and absorbed into parent Core' : ''}.`, {
          task,
        });
      }

      case 'apogee_delete_task': {
        const task = findTask(st.tasks, args.taskId);
        if (!task) throw new Error(`Task "${args.taskId}" not found.`);
        st.tasks = st.tasks.filter((t) => t.id !== task.id);
        st.tasks.forEach((t) => {
          if (Array.isArray(t.dependsOn)) {
            t.dependsOn = t.dependsOn.filter((dep) => dep !== task.id);
          }
        });
        store.save(doc);
        return ok(`Deleted task "${task.title}" (${task.id}).`, { deletedTaskId: task.id });
      }

      case 'apogee_manage_moons': {
        const task = findTask(st.tasks, args.taskId);
        if (!task) throw new Error(`Task "${args.taskId}" not found.`);
        task.moons = Array.isArray(task.moons) ? task.moons : [];
        if (Array.isArray(args.add)) {
          args.add.forEach((title, idx) => {
            task.moons.push({
              id: `moon-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).slice(2, 4)}`,
              title: String(title),
              completed: false,
              createdAt: nowIso,
            });
          });
        }
        if (Array.isArray(args.toggleIds)) {
          for (const ref of args.toggleIds) {
            const q = String(ref).toLowerCase();
            const moon = task.moons.find(
              (m) => String(m.id).toLowerCase() === q || String(m.title).toLowerCase() === q
            );
            if (moon) moon.completed = !moon.completed;
          }
        }
        if (Array.isArray(args.removeIds)) {
          const removeSet = new Set(args.removeIds.map((r) => String(r).toLowerCase()));
          task.moons = task.moons.filter(
            (m) => !removeSet.has(String(m.id).toLowerCase()) && !removeSet.has(String(m.title).toLowerCase())
          );
        }
        task.lastTouchedAt = nowIso;
        store.save(doc);
        return ok(`Updated moons on "${task.title}" (${task.moons.length} total).`, {
          taskId: task.id,
          moons: task.moons,
        });
      }

      case 'apogee_manage_spec': {
        const targetId = String(args.targetId || '').trim();
        if (!targetId) throw new Error('targetId is required.');
        st.specDocuments = st.specDocuments || {};
        if (typeof args.content === 'string') {
          st.specDocuments[targetId] = {
            content: args.content,
            updatedAt: nowIso,
          };
          store.save(doc);
          return ok(`Saved Markdown spec for ${targetId} (${args.content.length} chars).`, {
            targetId,
            spec: st.specDocuments[targetId],
          });
        }
        const existingSpec = st.specDocuments[targetId] || null;
        return ok(
          existingSpec ? existingSpec.content || JSON.stringify(existingSpec, null, 2) : `No spec found for ${targetId}.`,
          { targetId, spec: existingSpec }
        );
      }

      case 'apogee_manage_sprint': {
        if (typeof args.number === 'number') st.sprint.number = args.number;
        if (typeof args.startDate === 'string') st.sprint.startDate = args.startDate;
        if (typeof args.endDate === 'string') st.sprint.endDate = args.endDate;
        if (typeof args.targetPoints === 'number') st.sprint.targetPoints = args.targetPoints;
        const completedPoints = st.tasks
          .filter((t) => t.status === 'Completed')
          .reduce((sum, t) => sum + (Number(t.oeiFib) || 1), 0);
        const activePoints = st.tasks
          .filter((t) => !t.absorbed && t.phase === 'inner')
          .reduce((sum, t) => sum + (Number(t.oeiFib) || 1), 0);
        if (args.number !== undefined || args.startDate || args.endDate || args.targetPoints !== undefined) {
          store.save(doc);
        }
        const payload = {
          sprint: st.sprint,
          completedPoints,
          activeFocusPoints: activePoints,
          totalTasks: st.tasks.length,
        };
        return ok(JSON.stringify(payload, null, 2), payload);
      }

      case 'apogee_manage_workflow': {
        if (Array.isArray(args.addCategories)) {
          for (const cat of args.addCategories) {
            const clean = String(cat).trim();
            if (clean && !st.workflow.categories.includes(clean)) st.workflow.categories.push(clean);
          }
        }
        if (Array.isArray(args.addStatuses)) {
          for (const status of args.addStatuses) {
            const clean = String(status).trim();
            if (clean && !st.workflow.statuses.includes(clean)) st.workflow.statuses.push(clean);
          }
        }
        if (Array.isArray(args.addTypes)) {
          for (const item of args.addTypes) {
            const clean = String(item?.name || '').trim();
            if (clean && !st.workflow.types.some((t) => t.name === clean)) {
              st.workflow.types.push({ name: clean, icon: String(item.icon || 'fa-circle-dot') });
            }
          }
        }
        store.save(doc);
        return ok(`Updated Apogee workflow taxonomy.`, { workflow: st.workflow });
      }

      default:
        return {
          content: [{ type: 'text', text: `Unknown Apogee MCP tool: ${name}` }],
          isError: true,
        };
    }
  } catch (err) {
    return {
      content: [{ type: 'text', text: err instanceof Error ? err.message : String(err) }],
      isError: true,
    };
  }
}

function handleMcpJsonRpc(req, store) {
  const id = req?.id ?? null;
  if (!req || typeof req.method !== 'string') {
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32600, message: 'Invalid JSON-RPC request' },
    };
  }
  if (req.method.startsWith('notifications/')) {
    return null;
  }

  switch (req.method) {
    case 'initialize':
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: {
            tools: { listChanged: false },
            resources: { subscribe: false, listChanged: false },
          },
          serverInfo: {
            name: 'apogee-mcp',
            version: SERVER_VERSION,
          },
        },
      };

    case 'ping':
      return { jsonrpc: '2.0', id, result: {} };

    case 'tools/list':
      return { jsonrpc: '2.0', id, result: { tools: APOGEE_MCP_TOOLS } };

    case 'tools/call': {
      const params = req.params || {};
      const result = callApogeeTool(String(params.name || ''), params.arguments || {}, store);
      return { jsonrpc: '2.0', id, result };
    }

    case 'resources/list':
      return {
        jsonrpc: '2.0',
        id,
        result: {
          resources: [
            {
              uri: 'apogee://workspace/summary',
              name: 'Apogee Workspace Summary',
              description: 'Cores, orbit task distribution, sprint, and workflow metadata',
              mimeType: 'application/json',
            },
            {
              uri: 'apogee://workspace/full',
              name: 'Apogee Workspace Full Document',
              description: 'Full canonical .apogee workspace JSON document',
              mimeType: 'application/json',
            },
          ],
        },
      };

    case 'resources/read': {
      const uri = String(req.params?.uri || '');
      if (uri === 'apogee://workspace/summary') {
        const res = callApogeeTool('apogee_get_workspace', {}, store);
        return {
          jsonrpc: '2.0',
          id,
          result: {
            contents: [{ uri, mimeType: 'application/json', text: res.content[0]?.text || '{}' }],
          },
        };
      }
      if (uri === 'apogee://workspace/full') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            contents: [{ uri, mimeType: 'application/json', text: canonicalJsonStringify(store.load(), 2) }],
          },
        };
      }
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32602, message: `Unknown resource URI: ${uri}` },
      };
    }

    default:
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Method not found: ${req.method}` },
      };
  }
}

if (require.main === module) {
  const fileArg = process.argv.find((a) => a.startsWith('--file='));
  const workspacePath = resolveWorkspaceFile(fileArg ? fileArg.slice('--file='.length) : null);
  const store = createFileWorkspaceStore(workspacePath);

  const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  });

  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const req = JSON.parse(trimmed);
      const res = handleMcpJsonRpc(req, store);
      if (res !== null) {
        process.stdout.write(`${JSON.stringify(res)}\n`);
      }
    } catch (err) {
      process.stdout.write(
        `${JSON.stringify({
          jsonrpc: '2.0',
          id: null,
          error: { code: -32700, message: err instanceof Error ? err.message : 'Parse error' },
        })}\n`
      );
    }
  });

  process.stderr.write(`[apogee-mcp] offline server ready (workspace: ${workspacePath})\n`);
}

module.exports = {
  APOGEE_MCP_TOOLS,
  createEmptyApogeeDocument,
  createFileWorkspaceStore,
  createMemoryWorkspaceStore,
  handleMcpJsonRpc,
  normalisePhase,
  resolveWorkspaceFile,
};
