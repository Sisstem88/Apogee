/**
 * External Sync & Exporters.
 * GitHub Issues, CSV import, and Obsidian Markdown ZIP export with YAML & wikilinks.
 */
import { state } from "../core/state.js";
import { escapeHtml, showToast } from "../core/utils.js";

        /* --- 8. EXTERNAL SYNC (GITHUB ISSUES & CSV IMPORT) --- */
        async function importGitHubIssues() {
            if (isAppOffline()) {
                showToast("Cannot sync GitHub issues while in Offline Mode. Switch to Online Mode first.", "fa-satellite-dish", "text-amber-400");
                return;
            }
            const repoInput = document.getElementById('github-repo-input');
            const tokenInput = document.getElementById('github-token-input');
            const btn = document.getElementById('btn-import-github');

            const repo = (repoInput.value || '').trim();
            const parts = repo.split('/');
            if (parts.length !== 2 || !/^[A-Za-z0-9_.-]+$/.test(parts[0]) || !/^[A-Za-z0-9_.-]+$/.test(parts[1])) {
                showToast("Enter a valid repo: owner/repo (e.g. facebook/react)", "fa-triangle-exclamation", "text-amber-400");
                return;
            }
            const cleanRepo = `${encodeURIComponent(parts[0])}/${encodeURIComponent(parts[1])}`;

            const token = (tokenInput.value || '').trim();
            const origHtml = btn.innerHTML;
            btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Fetching Issues...`;
            btn.disabled = true;

            try {
                const headers = { 'Accept': 'application/vnd.github.v3+json' };
                if (token) headers['Authorization'] = `token ${token}`;

                const fetchFn = (typeof window !== 'undefined' && window.fetchWithTimeout) ? window.fetchWithTimeout : fetch;
                const res = await fetchFn(`https://api.github.com/repos/${cleanRepo}/issues?state=open&per_page=30`, { headers });
                if (!res.ok) {
                    throw new Error(`GitHub API returned HTTP ${res.status}`);
                }
                const issues = await res.json();
                const issueItems = issues.filter(item => !item.pull_request);

                if (issueItems.length === 0) {
                    showToast("No open issues found in this repository.", "fa-circle-info", "text-sky-400");
                    return;
                }

                let core = state.cores.find(c => c.title === `GitHub: ${repo}`);
                const now = new Date().toISOString();
                if (!core) {
                    core = {
                        id: 'core-' + Date.now(),
                        title: `GitHub: ${repo}`,
                        category: 'Engineering',
                        desc: `Synchronized from GitHub repository ${repo}`,
                        status: 'In Progress',
                        createdAt: now,
                        updates: [{ date: now, text: `Connected to GitHub repo ${repo}` }],
                        linkedCores: [],
                        anchorAngle: 0
                    };
                    state.cores.push(core);
                }

                let importedCount = 0;
                issueItems.forEach(iss => {
                    const issueTitle = `#${iss.number} ${iss.title}`;
                    const exists = state.tasks.some(t => t.title === issueTitle && Array.isArray(t.coreIds) && t.coreIds.includes(core.id));
                    if (!exists) {
                        const isBug = iss.labels?.some(l => (l.name || '').toLowerCase().includes('bug'));
                        const tags = (iss.labels || []).map(l => l.name);
                        state.tasks.push({
                            id: 'task-' + Date.now() + '-' + iss.number,
                            title: issueTitle,
                            category: 'Engineering',
                            desc: iss.body || '',
                            phase: 'middle',
                            type: isBug ? 'Bug' : 'Task',
                            coreIds: [core.id],
                            dependsOn: [],
                            tags: tags,
                            status: 'Not Started',
                            owner: iss.assignee ? iss.assignee.login : '',
                            stakeholder: '',
                            createdAt: iss.created_at || now,
                            updates: [{ date: now, text: `Imported from GitHub issue #${iss.number}` }],
                            moons: [],
                            oeiTime: 1,
                            oeiComp: 1,
                            oeiCoord: 1,
                            oeiFib: 1
                        });
                        importedCount++;
                    }
                });

                saveWorkspace();
                updateCoreUILists();
                if (tokenInput) tokenInput.value = '';
                restartSimulation();
                if (isListView) renderListView();
                closeBackup();
                showToast(`Imported ${importedCount} GitHub issues into "${core.title}"!`, "fa-check-circle", "text-emerald-400");
            } catch (err) {
                showToast(`GitHub Sync Error: ${err.message}`, "fa-triangle-exclamation", "text-red-400");
            } finally {
                btn.innerHTML = origHtml;
                btn.disabled = false;
            }
        }

        function handleCsvFileSelect(event) {
            const file = event.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const text = e.target.result;
                    const lines = text.split(/\r?\n/).filter(line => line.trim().length > 0);
                    if (lines.length < 2) {
                        showToast("CSV file is empty or missing headers.", "fa-triangle-exclamation", "text-amber-400");
                        return;
                    }

                    const headers = parseCsvLine(lines[0]).map(h => h.toLowerCase().trim());
                    const titleIdx = headers.findIndex(h => h.includes('title') || h.includes('summary') || h.includes('name'));
                    const descIdx = headers.findIndex(h => h.includes('desc') || h.includes('detail') || h.includes('body'));
                    const phaseIdx = headers.findIndex(h => h.includes('phase') || h.includes('orbit'));
                    const typeIdx = headers.findIndex(h => h.includes('type') || h.includes('issue'));
                    const statusIdx = headers.findIndex(h => h.includes('status') || h.includes('state'));
                    const ownerIdx = headers.findIndex(h => h.includes('owner') || h.includes('assignee'));
                    const tagsIdx = headers.findIndex(h => h.includes('tag') || h.includes('label'));

                    if (titleIdx === -1) {
                        showToast("Could not find a 'Title' or 'Summary' column in CSV.", "fa-triangle-exclamation", "text-amber-400");
                        return;
                    }

                    const tasks = [];
                    for (let i = 1; i < lines.length; i++) {
                        const cols = parseCsvLine(lines[i]);
                        const title = (cols[titleIdx] || '').trim();
                        if (!title) continue;

                        let phase = (phaseIdx !== -1 ? cols[phaseIdx] : '').toLowerCase();
                        if (!['inner', 'middle', 'outer'].includes(phase)) phase = 'middle';

                        const rawTags = tagsIdx !== -1 ? (cols[tagsIdx] || '').split(';').map(t => t.trim()).filter(Boolean) : [];

                        tasks.push({
                            title,
                            desc: descIdx !== -1 ? (cols[descIdx] || '') : '',
                            phase,
                            type: typeIdx !== -1 ? (cols[typeIdx] || 'Task') : 'Task',
                            status: statusIdx !== -1 ? (cols[statusIdx] || 'Not Started') : 'Not Started',
                            owner: ownerIdx !== -1 ? (cols[ownerIdx] || '') : '',
                            tags: rawTags
                        });
                    }

                    window.parsedCsvTasks = tasks;
                    document.getElementById('csv-file-label').textContent = `${file.name} (${tasks.length} tasks)`;
                    const btn = document.getElementById('btn-execute-csv');
                    btn.disabled = false;
                    btn.classList.remove('opacity-50', 'cursor-not-allowed');
                } catch (err) {
                    showToast("Failed to parse CSV file.", "fa-triangle-exclamation", "text-red-400");
                }
            };
            reader.readAsText(file);
        }

        function parseCsvLine(text) {
            const result = [];
            let cur = '';
            let inQuotes = false;
            for (let i = 0; i < text.length; i++) {
                const c = text[i];
                if (c === '"') {
                    if (inQuotes && text[i + 1] === '"') { cur += '"'; i++; }
                    else { inQuotes = !inQuotes; }
                } else if (c === ',' && !inQuotes) {
                    result.push(cur);
                    cur = '';
                } else {
                    cur += c;
                }
            }
            result.push(cur);
            return result;
        }

        function executeCsvImport() {
            const parsedCsvTasks = window.parsedCsvTasks;
            if (!parsedCsvTasks || parsedCsvTasks.length === 0) return;

            let targetCore = state.cores[0];
            const now = new Date().toISOString();
            if (!targetCore) {
                targetCore = {
                    id: 'core-' + Date.now(),
                    title: 'Imported Tasks',
                    category: 'General',
                    desc: 'Imported from CSV file',
                    status: 'In Progress',
                    createdAt: now,
                    updates: [],
                    linkedCores: [],
                    anchorAngle: 0
                };
                state.cores.push(targetCore);
            }

            parsedCsvTasks.forEach(item => {
                state.tasks.push({
                    id: 'task-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5),
                    title: item.title,
                    category: state.workflow.categories[0] || 'Engineering',
                    desc: item.desc || '',
                    phase: item.phase || 'middle',
                    type: item.type || 'Task',
                    coreIds: [targetCore.id],
                    dependsOn: [],
                    tags: item.tags || [],
                    status: item.status || 'Not Started',
                    owner: item.owner || '',
                    stakeholder: '',
                    createdAt: now,
                    updates: [{ date: now, text: 'Imported from CSV file.' }],
                    moons: [],
                    oeiTime: 1,
                    oeiComp: 1,
                    oeiCoord: 1,
                    oeiFib: 1
                });
            });

            saveWorkspace();
            updateCoreUILists();
            restartSimulation();
            if (isListView) renderListView();
            closeBackup();
            showToast(`Imported ${parsedCsvTasks.length} tasks from CSV into "${targetCore.title}"!`, "fa-check-circle", "text-emerald-400");
            window.parsedCsvTasks = null;
        }


if (typeof window !== "undefined") {
    window.importGitHubIssues = importGitHubIssues;
    window.handleCsvFileSelect = handleCsvFileSelect;
    window.parseCsvLine = parseCsvLine;
    window.executeCsvImport = executeCsvImport;
}
export {
    importGitHubIssues,
    handleCsvFileSelect,
    parseCsvLine,
    executeCsvImport
};

