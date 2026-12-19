#!/usr/bin/env node
/**
 * Apogee CLI Companion (Phase 2)
 * Provides high-speed terminal task management, status overviews,
 * and git commit hook integration.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

// --- ANSI Colors & Styles ---
const colors = {
    reset: "\x1b[0m",
    bold: "\x1b[1m",
    dim: "\x1b[2m",
    italic: "\x1b[3m",
    cyan: "\x1b[36m",
    brightCyan: "\x1b[96m",
    green: "\x1b[32m",
    brightGreen: "\x1b[92m",
    yellow: "\x1b[33m",
    brightYellow: "\x1b[93m",
    blue: "\x1b[34m",
    sky: "\x1b[38;5;117m",
    magenta: "\x1b[35m",
    red: "\x1b[31m",
    rose: "\x1b[38;5;204m",
    gray: "\x1b[90m"
};

/**
 * Finds the target Apogee workspace file according to priority:
 * 1. Explicit --file or -f argument
 * 2. .apogee/workspace.json in current repository
 * 3. Any *.apogee file in current working directory
 * 4. ~/.config/apogee/last_workspace.path
 */
function findWorkspaceFile(explicitFile) {
    if (explicitFile) {
        const resolved = path.resolve(process.cwd(), explicitFile);
        if (fs.existsSync(resolved)) return resolved;
        throw new Error(`Specified workspace file does not exist: ${explicitFile}`);
    }

    // 2. Check repo .apogee/workspace.json
    const repoWorkspace = path.resolve(process.cwd(), '.apogee/workspace.json');
    if (fs.existsSync(repoWorkspace)) return repoWorkspace;

    // 3. Check current dir *.apogee
    try {
        const files = fs.readdirSync(process.cwd());
        const apogeeFile = files.find(f => f.endsWith('.apogee'));
        if (apogeeFile) return path.resolve(process.cwd(), apogeeFile);
    } catch (e) {}

    // 4. Check ~/.config/apogee/last_workspace.path
    try {
        const configPath = path.join(os.homedir(), '.config/apogee/last_workspace.path');
        if (fs.existsSync(configPath)) {
            const savedPath = fs.readFileSync(configPath, 'utf8').trim();
            if (savedPath && fs.existsSync(savedPath)) return savedPath;
        }
    } catch (e) {}

    throw new Error('No Apogee workspace found. Provide one with --file <path.apogee> or run inside a directory with an .apogee file.');
}

/**
 * Reads and parses an Apogee workspace file.
 */
function readWorkspace(filePath) {
    const raw = fs.readFileSync(filePath, 'utf8');
    const data = JSON.parse(raw);
    if (!data.state) {
        data.state = { cores: [], tasks: [] };
    }
    if (!Array.isArray(data.state.cores)) data.state.cores = [];
    if (!Array.isArray(data.state.tasks)) data.state.tasks = [];
    return data;
}

/**
 * Deterministic canonical JSON serialiser matching git-sync.js and cli.rs.
 * Recursively sorts object keys alphabetically and stably sorts orbital arrays.
 */
function canonicalJsonStringify(obj, indent = 2) {
    function normalize(val, keyContext = '') {
        if (val === null || val === undefined) {
            return null;
        }
        if (typeof val !== 'object') {
            return val;
        }
        if (Array.isArray(val)) {
            const arr = val.map(item => normalize(item, keyContext));
            if (keyContext === 'cores' || keyContext === 'tasks' || keyContext === 'moons') {
                arr.sort((a, b) => {
                    const idA = (a && a.id) ? String(a.id) : '';
                    const idB = (b && b.id) ? String(b.id) : '';
                    return idA < idB ? -1 : (idA > idB ? 1 : 0);
                });
            } else if (keyContext === 'dependsOn' || keyContext === 'tags' || keyContext === 'linkedCores' || keyContext === 'coreIds') {
                arr.sort((a, b) => {
                    const sA = String(a);
                    const sB = String(b);
                    return sA < sB ? -1 : (sA > sB ? 1 : 0);
                });
            }
            return arr;
        }
        const sortedObj = {};
        const keys = Object.keys(val).sort((a, b) => (a < b ? -1 : (a > b ? 1 : 0)));
        for (const k of keys) {
            if (val[k] !== undefined) {
                sortedObj[k] = normalize(val[k], k);
            }
        }
        return sortedObj;
    }

    return JSON.stringify(normalize(obj), null, indent) + '\n';
}

/**
 * Saves updated Apogee workspace back to disk.
 */
function writeWorkspace(filePath, data) {
    data.savedAt = new Date().toISOString();
    const dir = path.dirname(filePath);
    if (dir && !fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tmpPath = path.join(dir, `.${path.basename(filePath)}.tmp.${process.pid}.${Date.now()}`);
    try {
        fs.writeFileSync(tmpPath, canonicalJsonStringify(data, 2), 'utf8');
        fs.renameSync(tmpPath, filePath);
    } catch (err) {
        try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch (e) {}
        throw err;
    }

    // Also update last_workspace.path
    try {
        const confDir = path.join(os.homedir(), '.config/apogee');
        if (!fs.existsSync(confDir)) fs.mkdirSync(confDir, { recursive: true });
        fs.writeFileSync(path.join(confDir, 'last_workspace.path'), filePath, 'utf8');
    } catch (e) {}
}

/**
 * Strips markdown syntax for clean terminal display.
 */
function stripMarkdown(text) {
    if (!text) return '';
    return text
        .replace(/```[\s\S]*?```/g, '[code]')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/#+\s+/g, '')
        .replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1')
        .replace(/-\s+\[[ xX]\]\s+/g, '• ')
        .replace(/\n+/g, ' ')
        .trim();
}

/**
 * Locates a task by exact ID, numeric suffix, or title substring.
 */
function findTask(tasks, query) {
    if (!query) return null;
    const q = query.trim().toLowerCase();

    // 1. Exact ID
    let task = tasks.find(t => t.id && t.id.toLowerCase() === q);
    if (task) return task;

    // 2. ID without "task-" prefix
    task = tasks.find(t => t.id && t.id.toLowerCase().replace(/^task-/, '') === q.replace(/^task-/, ''));
    if (task) return task;

    // 3. ID ends with query (e.g. last 4 digits)
    task = tasks.find(t => t.id && t.id.toLowerCase().endsWith(q));
    if (task) return task;

    // 4. Title contains query
    const titleMatches = tasks.filter(t => t.title && t.title.toLowerCase().includes(q));
    if (titleMatches.length === 1) return titleMatches[0];

    return null;
}

// --- CLI SUBCOMMANDS ---

function cmdStatus(filePath) {
    const data = readWorkspace(filePath);
    const cores = data.state.cores || [];
    const tasks = data.state.tasks || [];

    const activeCores = cores.filter(c => c.status !== 'Completed' && c.status !== 'Archived');
    const focusTasks = tasks.filter(t => (t.phase === 'inner' || t.status === 'In Progress') && t.status !== 'Completed' && t.status !== 'Archived');
    const nextTasks = tasks.filter(t => t.phase === 'middle' && t.status !== 'Completed' && t.status !== 'Archived' && !focusTasks.includes(t));
    const backlogTasks = tasks.filter(t => (t.phase === 'outer' || (!t.phase && t.status === 'Not Started')) && t.status !== 'Completed' && t.status !== 'Archived' && !focusTasks.includes(t) && !nextTasks.includes(t));
    const completedTasks = tasks.filter(t => t.status === 'Completed');
    const completedIds = new Set(completedTasks.map(t => t.id));
    const blockedTasks = tasks.filter(t => t.status === 'Blocked' || (Array.isArray(t.dependsOn) && t.dependsOn.some(depId => !completedIds.has(depId)) && t.status !== 'Completed' && t.status !== 'Archived'));

    console.log(`\n${colors.brightCyan}${colors.bold}🌌 APOGEE CELESTIAL ENGINE${colors.reset} ${colors.dim}— Workspace: "${data.workspaceName || 'Default'}"${colors.reset}`);
    console.log(`${colors.dim}📁 ${filePath} (Saved: ${data.savedAt ? new Date(data.savedAt).toLocaleString() : 'N/A'})${colors.reset}\n`);

    // Cores
    console.log(`${colors.brightYellow}${colors.bold}🪐 ACTIVE CORES (${activeCores.length})${colors.reset}`);
    if (activeCores.length === 0) {
        console.log(`  ${colors.dim}No active cores.${colors.reset}`);
    } else {
        activeCores.forEach(c => {
            const coreTasks = tasks.filter(t => Array.isArray(t.coreIds) && t.coreIds.includes(c.id));
            const doneCoreTasks = coreTasks.filter(t => t.status === 'Completed');
            console.log(`  ${colors.bold}• ${c.title}${colors.reset} ${colors.dim}[${c.category || 'Core'}]${colors.reset} — ${coreTasks.length} satellites (${doneCoreTasks.length} completed)`);
        });
    }
    console.log();

    // Focus Orbit
    console.log(`${colors.brightGreen}${colors.bold}🎯 FOCUS ORBIT (Inner Ring) [${focusTasks.length} Active WIP]${colors.reset}`);
    if (focusTasks.length === 0) {
        console.log(`  ${colors.dim}No satellites in Focus orbit.${colors.reset}`);
    } else {
        focusTasks.forEach(t => {
            const core = cores.find(c => Array.isArray(t.coreIds) && t.coreIds.includes(c.id));
            const coreLabel = core ? `${colors.dim}(Core: ${core.title})${colors.reset}` : '';
            console.log(`  ${colors.green}•${colors.reset} ${colors.bold}[${t.id}]${colors.reset} ${t.title} ${coreLabel}`);
            const meta = [];
            if (t.owner) meta.push(`Owner: ${t.owner}`);
            if (t.endDate) meta.push(`Due: ${t.endDate}`);
            if (t.status && t.status !== 'Not Started') meta.push(`Status: ${t.status}`);
            if (meta.length > 0) {
                console.log(`    ${colors.dim}${meta.join(' | ')}${colors.reset}`);
            }
        });
    }
    console.log();

    // Up Next Orbit
    console.log(`${colors.sky}${colors.bold}⏳ UP NEXT (Middle Ring) [${nextTasks.length} Staged]${colors.reset}`);
    if (nextTasks.length === 0) {
        console.log(`  ${colors.dim}No satellites staged in middle orbit.${colors.reset}`);
    } else {
        nextTasks.slice(0, 5).forEach(t => {
            console.log(`  ${colors.sky}•${colors.reset} ${colors.bold}[${t.id}]${colors.reset} ${t.title}`);
        });
        if (nextTasks.length > 5) {
            console.log(`  ${colors.dim}... and ${nextTasks.length - 5} more satellites${colors.reset}`);
        }
    }
    console.log();

    // Backlog Orbit
    console.log(`${colors.magenta}${colors.bold}🛰️  BACKLOG (Outer Ring) [${backlogTasks.length} Satellites]${colors.reset}`);
    if (backlogTasks.length === 0) {
        console.log(`  ${colors.dim}Backlog orbit is clear.${colors.reset}`);
    } else {
        backlogTasks.slice(0, 5).forEach(t => {
            console.log(`  ${colors.magenta}•${colors.reset} ${colors.dim}[${t.id}]${colors.reset} ${t.title}`);
        });
        if (backlogTasks.length > 5) {
            console.log(`  ${colors.dim}... and ${backlogTasks.length - 5} more satellites in cosmic reserve${colors.reset}`);
        }
    }
    console.log();

    // Blockers
    if (blockedTasks.length > 0) {
        console.log(`${colors.rose}${colors.bold}⛔ BLOCKER RADAR (${blockedTasks.length} Blocked/Constrained)${colors.reset}`);
        blockedTasks.forEach(t => {
            console.log(`  ${colors.red}▲${colors.reset} ${colors.bold}[${t.id}]${colors.reset} ${t.title} ${colors.dim}(Blocked by: ${t.dependsOn?.join(', ') || 'Dependency'})${colors.reset}`);
        });
        console.log();
    }

    console.log(`${colors.dim}─────────────────────────────────────────────────────────────${colors.reset}`);
    console.log(`${colors.dim}Totals: ${tasks.length} Satellites | ${completedTasks.length} Completed | ${activeCores.length} Cores${colors.reset}\n`);
}

function cmdDone(filePath, taskId) {
    if (!taskId) {
        console.error(`${colors.red}Error: Please specify a task ID (e.g. apogee done task-123)${colors.reset}`);
        process.exit(1);
    }
    const data = readWorkspace(filePath);
    const task = findTask(data.state.tasks, taskId);
    if (!task) {
        console.error(`${colors.red}Error: No task found matching "${taskId}"${colors.reset}`);
        process.exit(1);
    }

    const now = new Date().toISOString();
    task.status = 'Completed';
    task.lastTouchedAt = now;
    if (!Array.isArray(task.updates)) task.updates = [];
    task.updates.push({
        date: now,
        text: `[CLI] Completed via "apogee done"`
    });

    writeWorkspace(filePath, data);
    console.log(`\n${colors.brightGreen}✔ Marked [${task.id}] "${task.title}" as Completed!${colors.reset}`);
    console.log(`${colors.dim}💾 Workspace updated: ${filePath}${colors.reset}\n`);
}

function cmdFocus(filePath, taskId) {
    if (!taskId) {
        console.error(`${colors.red}Error: Please specify a task ID (e.g. apogee focus task-123)${colors.reset}`);
        process.exit(1);
    }
    const data = readWorkspace(filePath);
    const task = findTask(data.state.tasks, taskId);
    if (!task) {
        console.error(`${colors.red}Error: No task found matching "${taskId}"${colors.reset}`);
        process.exit(1);
    }

    const now = new Date().toISOString();
    task.phase = 'inner';
    if (task.status === 'Not Started' || task.status === 'Completed') {
        task.status = 'In Progress';
    }
    task.lastTouchedAt = now;
    if (!Array.isArray(task.updates)) task.updates = [];
    task.updates.push({
        date: now,
        text: `[CLI] Promoted to Focus orbit via "apogee focus"`
    });

    writeWorkspace(filePath, data);
    console.log(`\n${colors.brightGreen}✔ Promoted [${task.id}] "${task.title}" to Focus Orbit!${colors.reset}`);
    console.log(`${colors.dim}Phase: inner (active) | Status: ${task.status}${colors.reset}`);
    console.log(`${colors.dim}💾 Workspace updated: ${filePath}${colors.reset}\n`);
}

function cmdAdd(filePath, title, options = {}) {
    if (!title) {
        console.error(`${colors.red}Error: Please specify a satellite title: apogee add "New feature"${colors.reset}`);
        process.exit(1);
    }
    const data = readWorkspace(filePath);
    const cores = data.state.cores || [];
    if (cores.length === 0) {
        console.error(`${colors.red}Error: Workspace has no cores. Please create a core first in Apogee.${colors.reset}`);
        process.exit(1);
    }

    let targetCore = cores[0];
    if (options.core) {
        const query = options.core.toLowerCase();
        const found = cores.find(c => (c.id && c.id.toLowerCase() === query) || (c.title && c.title.toLowerCase().includes(query)));
        if (!found) {
            console.error(`${colors.red}Error: No core found matching "${options.core}".${colors.reset}`);
            process.exit(1);
        }
        targetCore = found;
    }

    let phase = 'inner';
    if (options.orbit) {
        const o = options.orbit.toLowerCase();
        if (o === 'next' || o === 'middle') phase = 'middle';
        else if (o === 'backlog' || o === 'outer') phase = 'outer';
        else if (o === 'focus' || o === 'inner') phase = 'inner';
    }

    const now = new Date().toISOString();
    const newId = `task-${Date.now()}`;
    const newTask = {
        id: newId,
        title: title.trim(),
        category: targetCore.category || 'General',
        desc: options.desc || '',
        phase: phase,
        type: options.type || 'Task',
        coreIds: [targetCore.id],
        dependsOn: options.dependsOn || [],
        tags: options.tags ? options.tags.split(',').map(s => s.trim()).filter(Boolean) : [],
        status: phase === 'inner' ? 'In Progress' : 'Not Started',
        owner: targetCore.owner || '',
        stakeholder: targetCore.stakeholder || '',
        createdAt: now,
        lastTouchedAt: now,
        archivedAt: null,
        endDate: options.dueDate || '',
        reviewDate: '',
        updates: [{
            date: now,
            text: `[CLI] Spawned via "apogee add" into ${phase} orbit.`
        }],
        moons: []
    };

    data.state.tasks.push(newTask);
    writeWorkspace(filePath, data);

    const orbitLabel = phase === 'inner' ? 'Focus (inner)' : (phase === 'middle' ? 'Up Next (middle)' : 'Backlog (outer)');
    console.log(`\n${colors.brightGreen}✔ Launched satellite [${newId}] "${newTask.title}" into ${orbitLabel} orbit!${colors.reset}`);
    console.log(`${colors.dim}🪐 Core: ${targetCore.title} | Status: ${newTask.status}${colors.reset}`);
    console.log(`${colors.dim}💾 Workspace updated: ${filePath}${colors.reset}\n`);
}

function cmdHookInstall(gitDir, options = {}) {
    const targetGit = gitDir || path.resolve(process.cwd(), '.git');
    if (!fs.existsSync(targetGit)) {
        console.error(`${colors.red}Error: No .git directory found at ${targetGit}.${colors.reset}`);
        console.error(`${colors.dim}Run this command from the root of a git repository.${colors.reset}`);
        process.exit(1);
    }

    const hooksDir = path.join(targetGit, 'hooks');
    if (!fs.existsSync(hooksDir)) fs.mkdirSync(hooksDir, { recursive: true });

    const hookFile = path.join(hooksDir, 'commit-msg');
    if (fs.existsSync(hookFile)) {
        if (!options.force) {
            console.error(`${colors.red}Error: Existing commit-msg hook found at ${hookFile}.${colors.reset}`);
            console.error(`${colors.dim}Refusing to overwrite existing hook. Pass --force to replace it (a .pre-apogee backup will be saved), or invoke 'apogee hook parse "$1"' from your existing hook.${colors.reset}`);
            process.exit(1);
        }
        const existing = fs.readFileSync(hookFile, 'utf8');
        if (!existing.includes('# Apogee Git Commit Hook')) {
            const backupFile = `${hookFile}.pre-apogee`;
            fs.copyFileSync(hookFile, backupFile);
            console.log(`${colors.dim}Backed up existing commit-msg hook to ${backupFile}${colors.reset}`);
        }
    }

    const hookContent = `#!/bin/sh
# Apogee Git Commit Hook
# Parses commit messages for [apogee:close:<id>], [apogee:focus:<id>], or "fixes #<id>"

COMMIT_MSG_FILE="$1"
if command -v apogee >/dev/null 2>&1; then
    apogee hook parse "$COMMIT_MSG_FILE"
elif [ -f "$HOME/.local/bin/apogee" ]; then
    "$HOME/.local/bin/apogee" hook parse "$COMMIT_MSG_FILE"
fi
`;

    fs.writeFileSync(hookFile, hookContent, { mode: 0o755 });
    console.log(`\n${colors.brightGreen}✔ Apogee commit hook successfully installed!${colors.reset}`);
    console.log(`${colors.dim}File: ${hookFile}${colors.reset}\n`);
    console.log(`${colors.bold}Supported commit patterns:${colors.reset}`);
    console.log(`  • ${colors.green}[apogee:close:T-12]${colors.reset} or ${colors.green}[apogee:done:T-12]${colors.reset} — Marks task T-12 as Completed`);
    console.log(`  • ${colors.green}[apogee:focus:T-12]${colors.reset} — Moves task T-12 to Focus orbit`);
    console.log(`  • ${colors.green}fixes #T-12${colors.reset} or ${colors.green}closes #T-12${colors.reset} — Standard github/linear syntax\n`);
}

function cmdHookParse(filePath, commitMsgOrFile) {
    if (!commitMsgOrFile) {
        process.exit(0);
    }

    let text = commitMsgOrFile;
    if (fs.existsSync(commitMsgOrFile)) {
        text = fs.readFileSync(commitMsgOrFile, 'utf8');
    }

    const data = readWorkspace(filePath);
    let modified = false;

    // Pattern 1: [apogee:close:<id>] or [apogee:done:<id>]
    const closeMatches = [...text.matchAll(/\[apogee:(?:close|done|resolve):([^\]]+)\]/gi)];
    for (const match of closeMatches) {
        const query = match[1].trim();
        const task = findTask(data.state.tasks, query);
        if (task && task.status !== 'Completed') {
            task.status = 'Completed';
            task.lastTouchedAt = new Date().toISOString();
            if (!Array.isArray(task.updates)) task.updates = [];
            task.updates.push({
                date: new Date().toISOString(),
                text: `[Git Hook] Closed via commit: "${text.split('\n')[0].trim()}"`
            });
            console.log(`${colors.brightGreen}✔ [Apogee Git Hook] Marked [${task.id}] "${task.title}" as Completed!${colors.reset}`);
            modified = true;
        }
    }

    // Pattern 2: [apogee:focus:<id>]
    const focusMatches = [...text.matchAll(/\[apogee:focus:([^\]]+)\]/gi)];
    for (const match of focusMatches) {
        const query = match[1].trim();
        const task = findTask(data.state.tasks, query);
        if (task) {
            task.phase = 'inner';
            if (task.status === 'Not Started' || task.status === 'Completed') task.status = 'In Progress';
            task.lastTouchedAt = new Date().toISOString();
            if (!Array.isArray(task.updates)) task.updates = [];
            task.updates.push({
                date: new Date().toISOString(),
                text: `[Git Hook] Promoted to Focus orbit via commit`
            });
            console.log(`${colors.brightGreen}✔ [Apogee Git Hook] Promoted [${task.id}] "${task.title}" to Focus orbit!${colors.reset}`);
            modified = true;
        }
    }

    // Pattern 3: fixes #123, closes #123, resolves #123 (requires explicit # prefix)
    const ghMatches = [...text.matchAll(/(?:fixes|closes|resolves|fix|close)\s+#([a-zA-Z0-9_-]+)/gi)];
    for (const match of ghMatches) {
        const query = match[1].trim();
        const task = findTask(data.state.tasks, query);
        if (task && task.status !== 'Completed') {
            task.status = 'Completed';
            task.lastTouchedAt = new Date().toISOString();
            if (!Array.isArray(task.updates)) task.updates = [];
            task.updates.push({
                date: new Date().toISOString(),
                text: `[Git Hook] Closed via commit: "${text.split('\n')[0].trim()}"`
            });
            console.log(`${colors.brightGreen}✔ [Apogee Git Hook] Marked [${task.id}] "${task.title}" as Completed!${colors.reset}`);
            modified = true;
        }
    }

    if (modified) {
        writeWorkspace(filePath, data);
    }
}

function printHelp() {
    console.log(`
${colors.brightCyan}${colors.bold}Apogee Celestial CLI Companion${colors.reset}
${colors.dim}Orchestrate your orbital sprints directly from the terminal & git commits.${colors.reset}

${colors.bold}USAGE:${colors.reset}
  apogee [command] [options]

${colors.bold}COMMANDS:${colors.reset}
  ${colors.green}status${colors.reset}                       Display active Focus orbit, Cores, Up Next, and Blockers
  ${colors.green}done <id>${colors.reset}                    Mark a satellite as Completed (aliases: close, finish)
  ${colors.green}focus <id>${colors.reset}                   Promote a satellite to the Focus orbit (inner ring)
  ${colors.green}add "<title>" [flags]${colors.reset}        Launch a new satellite into orbit
  ${colors.green}hook install [--force]${colors.reset}       Install git commit-msg hook into current repository
  ${colors.green}hook parse <msg|file>${colors.reset}        Process commit message for task directives
  ${colors.green}help${colors.reset}                         Display this help manual

${colors.bold}ADD FLAGS:${colors.reset}
  --core <name|id>             Assign to specific core (defaults to active core)
  --orbit <focus|next|backlog> Orbit ring placement (default: focus)
  --desc "<description>"       Satellite specification or details
  --tags <tag1,tag2>           Comma-separated tags
  --type <Task|Bug|Feature>    Task classification (default: Task)
  --due <YYYY-MM-DD>           Target due date

${colors.bold}GLOBAL OPTIONS:${colors.reset}
  -f, --file <path>            Explicit path to .apogee workspace file
  -h, --help                   Show help
  -V, --version                Show version

${colors.bold}EXAMPLES:${colors.reset}
  apogee status
  apogee done task-1788602187670
  apogee focus task-1788602187670
  apogee add "Refactor auth middleware" --core "Product Roadmap" --orbit focus
  apogee hook install
  git commit -m "feat(auth): renew tokens [apogee:close:task-123]"
`);
}

// --- MAIN CLI DISPATCHER ---
function main(argv = process.argv.slice(2)) {
    let explicitFile = null;
    const cleanArgs = [];

    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === '--file' || argv[i] === '-f') {
            if (i + 1 >= argv.length) {
                console.error(`${colors.red}Error: Missing workspace path after ${argv[i]}${colors.reset}`);
                process.exit(1);
            }
            explicitFile = argv[++i];
        } else if (argv[i].startsWith('--file=')) {
            explicitFile = argv[i].slice(7);
        } else if (argv[i].startsWith('-f=')) {
            explicitFile = argv[i].slice(3);
        } else {
            cleanArgs.push(argv[i]);
        }
    }

    const command = cleanArgs[0];

    if (!command || command === 'help' || command === '--help' || command === '-h') {
        printHelp();
        process.exit(0);
    }

    if (command === '--version' || command === '-V' || command === 'version') {
        let ver = '1.1.0';
        try {
            ver = JSON.parse(fs.readFileSync(path.join(__dirname, '../package.json'), 'utf8')).version || ver;
        } catch (e) {}
        console.log(`apogee v${ver} (Celestial CLI)`);
        process.exit(0);
    }

    let filePath = null;
    try {
        filePath = findWorkspaceFile(explicitFile);
    } catch (err) {
        if (command === 'hook' && cleanArgs[1] === 'install') {
            // Hook install doesn't require an active workspace at install time
        } else if (command === 'hook' && cleanArgs[1] === 'parse' && !explicitFile) {
            // Exit 0 gracefully when committing inside a repo with no .apogee workspace
            process.exit(0);
        } else {
            console.error(`${colors.red}${err.message}${colors.reset}`);
            process.exit(1);
        }
    }

    switch (command) {
        case 'status':
            cmdStatus(filePath);
            break;

        case 'done':
        case 'close':
        case 'finish':
            cmdDone(filePath, cleanArgs[1]);
            break;

        case 'focus':
            cmdFocus(filePath, cleanArgs[1]);
            break;

        case 'add': {
            const title = cleanArgs[1];
            const options = {};
            const keyMap = { '--core': 'core', '--orbit': 'orbit', '--desc': 'desc', '--tags': 'tags', '--type': 'type', '--due': 'dueDate' };
            for (let i = 2; i < cleanArgs.length; i++) {
                const arg = cleanArgs[i];
                const eqIdx = arg.indexOf('=');
                if (eqIdx > 0) {
                    const key = keyMap[arg.slice(0, eqIdx)];
                    if (key) options[key] = arg.slice(eqIdx + 1);
                } else if (keyMap[arg] && i + 1 < cleanArgs.length) {
                    options[keyMap[arg]] = cleanArgs[++i];
                }
            }
            cmdAdd(filePath, title, options);
            break;
        }

        case 'hook': {
            const sub = cleanArgs[1];
            if (sub === 'install') {
                const hookArgs = cleanArgs.slice(2);
                const force = hookArgs.includes('--force');
                const gitDirArg = hookArgs.find(a => !a.startsWith('-'));
                cmdHookInstall(gitDirArg, { force });
            } else if (sub === 'parse') {
                cmdHookParse(filePath, cleanArgs[2]);
            } else {
                console.error(`${colors.red}Unknown hook action: ${sub}. Use "install" or "parse".${colors.reset}`);
                process.exit(1);
            }
            break;
        }

        default:
            console.error(`${colors.red}Unknown command: "${command}". Run "apogee help" for available commands.${colors.reset}`);
            process.exit(1);
    }
}

module.exports = {
    canonicalJsonStringify,
    findWorkspaceFile,
    readWorkspace,
    writeWorkspace,
    findTask,
    cmdStatus,
    cmdDone,
    cmdFocus,
    cmdAdd,
    cmdHookInstall,
    cmdHookParse,
    main
};

if (require.main === module) {
    main();
}
