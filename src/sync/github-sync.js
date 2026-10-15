/**
 * Apogee GitHub Database & Team Sync Engine (Phase 3A & 3B)
 * Orchestrates automated 15s debounced push, smart 90s polling,
 * 3-way merge on remote updates, visual beacon glow on incoming satellites,
 * team activity feed, and seamless offline queueing.
 */

import { state } from "../core/state.js";
import { showToast, escapeHtml } from "../core/utils.js";
import { getApogeePayload, saveToApogeeFilePath } from "../core/native-file.js";
import { openExternalUrl } from "../bridge/platform.js";
import { canonicalJsonStringify, orbitalThreeWayMerge, openGitConflictModal } from "./git-sync.js";
import {
    getGitHubAuth,
    setGitHubAuth,
    getGitHubToken,
    getGitHubUser,
    verifyGitHubToken,
    getWorkspaceRepoConfig,
    setWorkspaceRepoConfig,
    fetchRemoteFile,
    commitRemoteFile,
    requestDeviceCode,
    pollDeviceToken
} from "./github-client.js";

/* --- In-Memory State --- */
let pushDebounceTimer = null;
let pushDebounceWorkspace = null;
let pollIntervalTimer = null;
let isPushing = false;
let isPulling = false;
let lastPullTimestamp = 0;
let lastKnownRemoteShas = new Map(); // workspaceName -> gitSha
let recentlyUpdatedTaskIds = new Set(); // taskId -> timestamp for glowing beacon
let teamActivityHistory = []; // list of activity events
let currentAuthTab = 'pat'; // 'pat' | 'device'
let activeDeviceCode = null; // { user_code, device_code, verification_uri, interval }
let deviceCodePollTimer = null;
let isRequestingDeviceCode = false;

export function cancelPendingGitHubPush() {
    if (pushDebounceTimer) {
        clearTimeout(pushDebounceTimer);
        pushDebounceTimer = null;
        pushDebounceWorkspace = null;
    }
}

const OFFLINE_QUEUE_KEY = 'apogee_github_offline_queue';
const GITHUB_NOTIFY_KEY = 'apogee_github_sync_notifications';

export function isGitHubNotificationsEnabled() {
    try {
        return localStorage.getItem(GITHUB_NOTIFY_KEY) === 'true';
    } catch (e) {
        return false;
    }
}

export function setGitHubNotificationsEnabled(enabled) {
    try {
        if (enabled) {
            localStorage.setItem(GITHUB_NOTIFY_KEY, 'true');
        } else {
            localStorage.removeItem(GITHUB_NOTIFY_KEY);
        }
    } catch (e) {}
}

/**
 * Initialize GitHub Team Sync System
 */
export function initGitHubSync() {
    if (typeof window === 'undefined') return;

    // 1. Listen for network reconnection
    window.addEventListener('online', () => {
        if (isGitHubNotificationsEnabled()) {
            showToast("Internet reconnected. Syncing with GitHub team database...", "fa-wifi", "text-emerald-400");
        }
        updateGitHubSyncBadge();
        flushOfflineQueue();
    });

    window.addEventListener('offline', () => {
        if (isGitHubNotificationsEnabled()) {
            showToast("Internet disconnected. Apogee operating in Offline Queue mode.", "fa-satellite-dish", "text-amber-400");
        }
        updateGitHubSyncBadge();
    });

    // 2. Start smart background polling (every 90s)
    if (pollIntervalTimer) clearInterval(pollIntervalTimer);
    pollIntervalTimer = setInterval(() => {
        if (!navigator.onLine) return;
        const currentWs = getCurrentWsName();
        const cfg = getWorkspaceRepoConfig(currentWs);
        if (cfg && getGitHubToken() && !isPushing && !isPulling && !window._isSwitchingWorkspace) {
            executeGitHubPull(currentWs, true).catch(e => console.warn("Background GitHub poll error:", e));
        }
    }, 90000);

    // 3. Initial badge render
    updateGitHubSyncBadge();

    // 4. Load persisted activity history
    try {
        const raw = localStorage.getItem('apogee_team_activity_history');
        if (raw) teamActivityHistory = JSON.parse(raw);
    } catch (e) {}
}

function getCurrentWsName() {
    return (typeof window !== 'undefined' && window.currentWorkspaceName) 
        ? window.currentWorkspaceName 
        : (localStorage.getItem('apogee_current_workspace') || 'Default');
}

let justSyncedTimer = null;

/**
 * Update Top-Bar GitHub Sync Badge UI
 */
export function updateGitHubSyncBadge(status = null, detail = '') {
    const badge = document.getElementById('github-sync-badge');
    const label = document.getElementById('github-sync-label');
    const dot = document.getElementById('github-sync-dot');
    if (!badge || !label || !dot) return;

    const currentWs = getCurrentWsName();
    const cfg = getWorkspaceRepoConfig(currentWs);
    const token = getGitHubToken();

    if (!token || !cfg) {
        label.textContent = "Connect Team";
        dot.className = "w-1.5 h-1.5 rounded-full bg-slate-500";
        badge.title = "No GitHub repository linked to this workspace. Click to connect your team repository.";
        badge.className = "px-2 py-0.5 rounded-full bg-slate-800/80 border border-slate-700 text-slate-400 hover:text-sky-300 hover:bg-slate-700 text-[10px] font-bold flex items-center gap-1.5 transition-all cursor-pointer";
        return;
    }

    const shortRepo = `${cfg.owner}/${cfg.repo}`;

    if (!navigator.onLine) {
        label.textContent = `Offline`;
        dot.className = "w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse";
        badge.title = `Offline: Changes are saved locally and will auto-push to ${shortRepo} when reconnected.`;
        badge.className = "px-2 py-0.5 rounded-full bg-amber-950/80 border border-amber-500/50 text-amber-300 hover:bg-amber-900 text-[10px] font-bold flex items-center gap-1.5 transition-all cursor-pointer";
        return;
    }

    if (status === 'syncing') {
        label.textContent = detail || "Syncing...";
        dot.className = "w-1.5 h-1.5 rounded-full bg-sky-400 animate-ping";
        badge.title = `Syncing with GitHub (${shortRepo}:${cfg.branch})`;
        badge.className = "px-2 py-0.5 rounded-full bg-sky-950/80 border border-sky-500/50 text-sky-300 text-[10px] font-bold flex items-center gap-1.5 transition-all cursor-pointer";
    } else if (status === 'pending') {
        label.textContent = detail || "Pending Push";
        dot.className = "w-1.5 h-1.5 rounded-full bg-amber-400";
        badge.title = `Local changes queued for auto-push to ${shortRepo}:${cfg.branch}`;
        badge.className = "px-2 py-0.5 rounded-full bg-slate-800/90 border border-amber-500/40 text-amber-300 text-[10px] font-bold flex items-center gap-1.5 transition-all cursor-pointer";
    } else if (status === 'synced') {
        label.textContent = "Synced ✓";
        dot.className = "w-1.5 h-1.5 rounded-full bg-emerald-400";
        badge.title = `Successfully synced with ${shortRepo}:${cfg.branch}`;
        badge.className = "px-2 py-0.5 rounded-full bg-emerald-950/90 border border-emerald-500/50 text-emerald-300 text-[10px] font-bold flex items-center gap-1.5 transition-all cursor-pointer";
        if (justSyncedTimer) clearTimeout(justSyncedTimer);
        justSyncedTimer = setTimeout(() => {
            updateGitHubSyncBadge();
        }, 2500);
    } else if (status === 'error') {
        label.textContent = detail ? (detail.length > 18 ? "Sync Issue" : detail) : "Sync Issue";
        dot.className = "w-1.5 h-1.5 rounded-full bg-rose-400";
        badge.title = `GitHub Sync Error: ${detail || 'Unknown error'}. Click to inspect.`;
        badge.className = "px-2 py-0.5 rounded-full bg-rose-950/80 border border-rose-500/50 text-rose-300 hover:bg-rose-900 text-[10px] font-bold flex items-center gap-1.5 transition-all cursor-pointer";
    } else {
        label.textContent = shortRepo;
        dot.className = "w-1.5 h-1.5 rounded-full bg-emerald-400";
        badge.title = `Synced with GitHub: ${shortRepo}:${cfg.branch} (Click to Sync / View Activity)`;
        badge.className = "px-2 py-0.5 rounded-full bg-slate-800/90 border border-emerald-500/40 text-emerald-300 hover:text-white hover:bg-slate-700 text-[10px] font-bold flex items-center gap-1.5 transition-all cursor-pointer";
    }
}

/**
 * Debounced Auto-Push (15s idle timer)
 */
export function scheduleDebouncedGitHubPush(workspaceName = null) {
    const ws = workspaceName || getCurrentWsName();
    const activeWs = getCurrentWsName();

    // Guard 1: Never schedule push for an inactive workspace
    if (ws !== activeWs) {
        return;
    }

    // Guard 2: Never schedule push while workspace switching is in progress
    if (typeof window !== 'undefined' && window._isSwitchingWorkspace) {
        return;
    }

    const cfg = getWorkspaceRepoConfig(ws);
    const token = getGitHubToken();
    if (!cfg || !token) return;

    if (!navigator.onLine) {
        queueOfflinePush(ws);
        updateGitHubSyncBadge();
        return;
    }

    updateGitHubSyncBadge('pending', 'Push in 15s');

    if (pushDebounceTimer) {
        clearTimeout(pushDebounceTimer);
    }

    pushDebounceWorkspace = ws;

    pushDebounceTimer = setTimeout(async () => {
        pushDebounceTimer = null;
        const currentActive = getCurrentWsName();
        // Guard 3: If active workspace changed during debounce window, ABORT!
        if (pushDebounceWorkspace !== currentActive || ws !== currentActive || (typeof window !== 'undefined' && window._isSwitchingWorkspace)) {
            console.warn(`[GitHub Sync] Aborting debounced push: Active workspace changed from "${ws}" to "${currentActive}".`);
            pushDebounceWorkspace = null;
            return;
        }
        pushDebounceWorkspace = null;
        try {
            await executeGitHubPush(ws, true);
        } catch (err) {
            console.warn("Debounced GitHub push error:", err);
            updateGitHubSyncBadge('error', err.message);
        }
    }, 15000);
}

/**
 * Execute Push to GitHub Master File
 */
export async function executeGitHubPush(workspaceName = null, isAuto = false) {
    const activeWs = getCurrentWsName();
    const ws = workspaceName || activeWs;

    // Guard 1: Strictly forbid pushing if ws is not the active workspace
    if (ws !== activeWs) {
        console.warn(`[GitHub Sync] Aborting push: Target workspace "${ws}" is not the active workspace "${activeWs}".`);
        return false;
    }

    // Guard 2: Forbid pushing while workspace switching is in progress
    if (typeof window !== 'undefined' && window._isSwitchingWorkspace) {
        console.warn(`[GitHub Sync] Aborting push: Workspace switch is currently in progress.`);
        return false;
    }

    const cfg = getWorkspaceRepoConfig(ws);
    const token = getGitHubToken();
    if (!cfg || !token) return false;

    if (!navigator.onLine) {
        queueOfflinePush(ws);
        if (!isAuto || isGitHubNotificationsEnabled()) {
            showToast("Offline: Queued changes for GitHub push on reconnect.", "fa-satellite-dish", "text-amber-400");
        }
        updateGitHubSyncBadge();
        return false;
    }

    if (isPushing) return false;
    isPushing = true;
    updateGitHubSyncBadge('syncing', 'Pushing...');

    try {
        let ourPayload = getApogeePayload();

        // Guard 3: Strict payload name validation
        if (ourPayload.workspaceName && ourPayload.workspaceName !== ws) {
            console.error(`[GitHub Sync] CRITICAL MISMATCH: In-memory payload "${ourPayload.workspaceName}" does not match target workspace "${ws}"! Push aborted.`);
            return false;
        }

        // 1. Fetch remote file first to check for teammate updates
        const remoteInfo = await fetchRemoteFile(cfg.owner, cfg.repo, cfg.path, cfg.branch, token);
        let baseSha = remoteInfo.sha || lastKnownRemoteShas.get(ws) || null;

        const user = getGitHubUser();
        const authorName = user ? (user.name || user.login) : "Team Member";

        // Inject lastModifiedBy metadata on all modified tasks
        ourPayload.lastPushedBy = {
            login: user?.login || "anonymous",
            name: authorName,
            avatar_url: user?.avatar_url || "",
            timestamp: new Date().toISOString()
        };

        // 2. If remote exists and SHA changed since our last read, merge remote first!
        const lastSha = lastKnownRemoteShas.get(ws);
        if (remoteInfo.exists && remoteInfo.sha && lastSha && remoteInfo.sha !== lastSha && remoteInfo.content) {
            let remoteObj;
            try {
                remoteObj = JSON.parse(remoteInfo.content);
            } catch (pe) {
                remoteObj = null;
            }

            if (remoteObj && remoteObj.state) {
                if (!isAuto || isGitHubNotificationsEnabled()) {
                    showToast("Teammate updates detected! Merging before pushing...", "fa-code-merge", "text-sky-400");
                }
                const { merged, conflicts } = orbitalThreeWayMerge({
                    base: ourPayload, // safe fallback base
                    ours: ourPayload,
                    theirs: remoteObj
                });

                if (conflicts && conflicts.length > 0) {
                    openGitConflictModal(conflicts);
                    showToast(`Sync conflict on ${conflicts.length} satellite(s)`, "fa-code-merge", "text-amber-400");
                    updateGitHubSyncBadge('error', 'Conflict');
                    return false;
                }

                ourPayload = merged;
                state.cores = merged.state.cores;
                state.tasks = merged.state.tasks;
                if (typeof window.restartSimulation === 'function') window.restartSimulation();
                if (typeof window.updateCoreUILists === 'function') window.updateCoreUILists();
                if (typeof window.updateStatus === 'function') window.updateStatus(true);
            }
        }

        const canonicalContent = canonicalJsonStringify(ourPayload);
        const commitMsg = `Apogee Sync: ${authorName} updated ${ws} (${state.tasks.length} satellites)`;

        const commitResult = await commitRemoteFile({
            owner: cfg.owner,
            repo: cfg.repo,
            path: cfg.path,
            content: canonicalContent,
            message: commitMsg,
            branch: cfg.branch,
            sha: baseSha,
            token
        });

        if (commitResult.sha) {
            lastKnownRemoteShas.set(ws, commitResult.sha);
        }

        // Record in activity history
        addActivityRecord({
            type: 'push',
            author: authorName,
            login: user?.login || 'you',
            avatar: user?.avatar_url || '',
            summary: `Pushed changes (${state.tasks.length} tasks in orbit)`,
            time: new Date().toISOString()
        });

        updateGitHubSyncBadge('synced');
        if (!isAuto || isGitHubNotificationsEnabled()) {
            showToast("Changes pushed to GitHub master workspace!", "fa-cloud-arrow-up", "text-emerald-400");
        }
        return true;
    } catch (err) {
        console.error("GitHub push error:", err);
        updateGitHubSyncBadge('error', err.message);
        if (!isAuto || isGitHubNotificationsEnabled()) {
            showToast(`GitHub Push Error: ${err.message}`, "fa-triangle-exclamation", "text-rose-400");
        }
        return false;
    } finally {
        isPushing = false;
    }
}

/**
 * Execute Pull / Fetch from GitHub Master File
 */
export async function executeGitHubPull(workspaceName = null, isAuto = false) {
    const activeWs = getCurrentWsName();
    const ws = workspaceName || activeWs;

    // Guard 1: Never pull if ws is not the active workspace
    if (ws !== activeWs) {
        console.warn(`[GitHub Sync] Skipping pull: Target workspace "${ws}" is not the active workspace "${activeWs}".`);
        return false;
    }

    // Guard 2: Never pull if switching workspace is underway
    if (typeof window !== 'undefined' && window._isSwitchingWorkspace) {
        return false;
    }

    const cfg = getWorkspaceRepoConfig(ws);
    const token = getGitHubToken();
    if (!cfg || !token) return false;

    if (!navigator.onLine) {
        if (!isAuto) showToast("Cannot sync: Computer is offline.", "fa-satellite-dish", "text-amber-400");
        return false;
    }

    if (isPulling) return false;
    isPulling = true;
    if (!isAuto) updateGitHubSyncBadge('syncing', 'Pulling...');

    try {
        const remoteInfo = await fetchRemoteFile(cfg.owner, cfg.repo, cfg.path, cfg.branch, token);
        if (!remoteInfo.exists || !remoteInfo.content) {
            if (!isAuto) showToast(`No remote workspace file found at ${cfg.path}`, "fa-info-circle", "text-slate-300");
            updateGitHubSyncBadge();
            return false;
        }

        const lastSha = lastKnownRemoteShas.get(ws);
        if (lastSha && remoteInfo.sha === lastSha) {
            // No changes on remote
            if (!isAuto) showToast("Workspace is up to date with team on GitHub.", "fa-check-double", "text-emerald-400");
            updateGitHubSyncBadge();
            return false;
        }

        // Remote has updates! Parse and merge
        let remotePayload;
        try {
            remotePayload = JSON.parse(remoteInfo.content);
        } catch (pe) {
            console.warn("Invalid JSON in remote workspace file:", pe);
            return false;
        }

        if (!remotePayload || !remotePayload.state) {
            return false;
        }

        const ourPayload = getApogeePayload();
        const { merged, conflicts, hasChanges } = orbitalThreeWayMerge({
            base: ourPayload,
            ours: ourPayload,
            theirs: remotePayload
        });

        if (conflicts && conflicts.length > 0) {
            openGitConflictModal(conflicts);
            showToast(`Merge conflict on ${conflicts.length} satellite(s)`, "fa-code-merge", "text-amber-400");
            updateGitHubSyncBadge('error', 'Conflict');
            return false;
        }

        if (hasChanges) {
            // Guard 3: Verify user has not switched workspaces while waiting for network response!
            const currentActive = getCurrentWsName();
            if (currentActive !== ws || (typeof window !== 'undefined' && window._isSwitchingWorkspace)) {
                console.warn(`[GitHub Sync] Aborting pull apply: Workspace switched to "${currentActive}" during fetch.`);
                return false;
            }
            // Identify incoming tasks to trigger celestial beacon glow
            const oldIds = new Set(state.tasks.map(t => t.id));
            const newTasks = merged.state.tasks || [];
            recentlyUpdatedTaskIds.clear();
            newTasks.forEach(t => {
                if (!oldIds.has(t.id)) {
                    recentlyUpdatedTaskIds.add(t.id);
                }
            });

            state.cores = merged.state.cores;
            state.tasks = merged.state.tasks;

            if (typeof window.restartSimulation === 'function') window.restartSimulation();
            if (typeof window.updateCoreUILists === 'function') window.updateCoreUILists();
            if (typeof window.updateStatus === 'function') window.updateStatus(true);
            if (window.isListView && typeof window.renderListView === 'function') window.renderListView();

            // Trigger visual beacon highlight on newly incoming satellites
            triggerCelestialBeacons(recentlyUpdatedTaskIds);

            // Record in activity feed
            const remoteAuthor = remotePayload.lastPushedBy?.name || remotePayload.lastPushedBy?.login || "Teammate";
            addActivityRecord({
                type: 'pull',
                author: remoteAuthor,
                login: remotePayload.lastPushedBy?.login || 'team',
                avatar: remotePayload.lastPushedBy?.avatar_url || '',
                summary: `Synced remote team updates into canvas`,
                time: new Date().toISOString()
            });

            if (!isAuto || isGitHubNotificationsEnabled()) {
                showToast(`Synced updates from ${remoteAuthor}!`, "fa-cloud-arrow-down", "text-emerald-400");
            }
        }

        lastKnownRemoteShas.set(ws, remoteInfo.sha);
        if (hasChanges) {
            updateGitHubSyncBadge('synced');
        } else {
            updateGitHubSyncBadge();
        }
        return true;
    } catch (err) {
        console.error("GitHub pull error:", err);
        updateGitHubSyncBadge('error', err.message);
        if (!isAuto || isGitHubNotificationsEnabled()) showToast(`GitHub Sync Error: ${err.message}`, "fa-triangle-exclamation", "text-rose-400");
        return false;
    } finally {
        isPulling = false;
    }
}

/**
 * Celestial Beacon Glow for newly received team satellites
 */
function triggerCelestialBeacons(taskIds) {
    if (!taskIds || taskIds.size === 0) return;
    try {
        taskIds.forEach(id => {
            const el = document.getElementById(`task-node-${id}`) || document.querySelector(`[data-task-id="${id}"]`);
            if (el) {
                el.classList.add('satellite-team-beacon');
                setTimeout(() => el.classList.remove('satellite-team-beacon'), 60000);
            }
        });
    } catch (e) {}
}

/**
 * Offline Push Queue Management
 */
function queueOfflinePush(workspaceName) {
    try {
        const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
        const queue = raw ? JSON.parse(raw) : [];
        if (!queue.includes(workspaceName)) {
            queue.push(workspaceName);
            localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
        }
    } catch (e) {}
}

async function flushOfflineQueue() {
    try {
        const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
        const queue = raw ? JSON.parse(raw) : [];
        if (queue.length === 0) return;

        if (isGitHubNotificationsEnabled()) {
            showToast(`Flushing ${queue.length} offline queued workspaces to GitHub...`, "fa-rotate", "text-sky-400");
        }
        for (const ws of queue) {
            await executeGitHubPush(ws, true);
        }
        localStorage.removeItem(OFFLINE_QUEUE_KEY);
    } catch (e) {}
}

/**
 * Team Activity Feed Management
 */
function addActivityRecord(record) {
    teamActivityHistory.unshift({
        id: 'act-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
        ...record
    });
    if (teamActivityHistory.length > 50) {
        teamActivityHistory.pop();
    }
    try {
        localStorage.setItem('apogee_team_activity_history', JSON.stringify(teamActivityHistory));
    } catch (e) {}
    renderActivityFeed();
}

export function renderActivityFeed() {
    const listEl = document.getElementById('team-activity-list');
    if (!listEl) return;

    if (teamActivityHistory.length === 0) {
        listEl.innerHTML = `
            <div class="text-center py-8 text-slate-500 text-xs">
                <i class="fa-solid fa-clock-rotate-left text-2xl mb-2 text-slate-600 block"></i>
                No team sync events recorded yet.<br>Pushes and pulls will appear here.
            </div>
        `;
        return;
    }

    listEl.innerHTML = teamActivityHistory.map(item => {
        const isPush = item.type === 'push';
        const icon = isPush ? 'fa-cloud-arrow-up text-emerald-400' : 'fa-cloud-arrow-down text-sky-400';
        const dateStr = new Date(item.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        return `
            <div class="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1 shadow-sm">
                <div class="flex items-center justify-between text-xs">
                    <div class="flex items-center gap-2">
                        ${item.avatar ? `<img src="${escapeHtml(item.avatar)}" class="w-5 h-5 rounded-full ring-1 ring-slate-700">` : `<span class="w-5 h-5 rounded-full bg-slate-800 text-[10px] font-bold text-slate-300 flex items-center justify-center">${escapeHtml((item.author || 'T')[0].toUpperCase())}</span>`}
                        <span class="font-bold text-slate-200">${escapeHtml(item.author || 'Teammate')}</span>
                    </div>
                    <span class="text-[10px] text-slate-500 font-mono">${dateStr}</span>
                </div>
                <div class="flex items-center gap-1.5 text-[11px] text-slate-300 pl-7">
                    <i class="fa-solid ${icon} text-[10px]"></i>
                    <span>${escapeHtml(item.summary)}</span>
                </div>
            </div>
        `;
    }).join('');
}

export function toggleActivityFeedDrawer() {
    const drawer = document.getElementById('team-activity-drawer');
    if (!drawer) return;
    if (drawer.classList.contains('hidden')) {
        drawer.classList.remove('hidden');
        renderActivityFeed();
    } else {
        drawer.classList.add('hidden');
    }
}

export function closeActivityFeedDrawer() {
    const drawer = document.getElementById('team-activity-drawer');
    if (drawer) drawer.classList.add('hidden');
}

/**
 * Handle Top-Bar Team Sync Button Click
 */
export async function handleTeamSyncButtonClick() {
    const currentWs = getCurrentWsName();
    const cfg = getWorkspaceRepoConfig(currentWs);
    const token = getGitHubToken();

    if (!token || !cfg) {
        openGitHubSettingsModal();
        return;
    }

    showToast("Checking GitHub team updates...", "fa-rotate", "text-sky-400");
    await executeGitHubPull(currentWs, false);
}

/**
 * GitHub Modal UI & Connection Logic
 */
export function openGitHubSettingsModal() {
    const modal = document.getElementById('github-settings-modal');
    if (!modal) return;

    const currentWs = getCurrentWsName();
    const wsLabel = document.getElementById('gh-current-workspace-name');
    if (wsLabel) wsLabel.textContent = currentWs;

    const cfg = getWorkspaceRepoConfig(currentWs) || { owner: '', repo: '', branch: 'main', path: '.apogee/workspace.json' };
    const repoInput = document.getElementById('gh-repo-input');
    const branchInput = document.getElementById('gh-branch-input');
    const pathInput = document.getElementById('gh-path-input');

    if (repoInput) repoInput.value = cfg.owner && cfg.repo ? `${cfg.owner}/${cfg.repo}` : '';
    if (branchInput) branchInput.value = cfg.branch || 'main';
    if (pathInput) pathInput.value = cfg.path || '.apogee/workspace.json';

    const notifyCheckbox = document.getElementById('gh-notify-checkbox');
    if (notifyCheckbox) {
        notifyCheckbox.checked = isGitHubNotificationsEnabled();
    }

    renderGitHubAuthStatusUI();
    modal.classList.remove('hidden');
}

export function closeGitHubSettingsModal() {
    const modal = document.getElementById('github-settings-modal');
    if (modal) modal.classList.add('hidden');
}

export function renderGitHubAuthStatusUI() {
    const container = document.getElementById('gh-auth-status-container');
    if (!container) return;

    const user = getGitHubUser();
    const token = getGitHubToken();

    if (token && user) {
        container.innerHTML = `
            <div class="p-3 rounded-xl bg-slate-900/90 border border-emerald-500/40 flex items-center justify-between">
                <div class="flex items-center gap-3">
                    ${user.avatar_url ? `<img src="${escapeHtml(user.avatar_url)}" class="w-8 h-8 rounded-full ring-1 ring-emerald-400/60">` : `<div class="w-8 h-8 rounded-full bg-emerald-950 text-emerald-300 font-bold flex items-center justify-center">${escapeHtml(user.login[0].toUpperCase())}</div>`}
                    <div>
                        <div class="text-xs font-bold text-white flex items-center gap-1.5">
                            ${escapeHtml(user.name || user.login)}
                            <span class="text-[10px] text-emerald-400 font-normal">(@${escapeHtml(user.login)})</span>
                        </div>
                        <div class="text-[10px] text-emerald-400/90 flex items-center gap-1">
                            <i class="fa-solid fa-circle-check text-[9px]"></i> Connected & Authenticated
                        </div>
                    </div>
                </div>
                <button type="button" onclick="disconnectGitHubAccount()" class="text-xs px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-rose-900/60 text-slate-300 hover:text-rose-200 border border-slate-700 transition-colors">
                    Disconnect
                </button>
            </div>
        `;
    } else {
        const savedClientId = (typeof localStorage !== 'undefined' ? localStorage.getItem('apogee_github_oauth_client_id') : '') || '';

        container.innerHTML = `
            <div class="p-4 rounded-xl bg-slate-900/90 border border-slate-700/80 space-y-3.5">
                <div class="flex items-center justify-between">
                    <div class="text-xs font-bold text-white flex items-center gap-2">
                        <i class="fa-brands fa-github text-sky-400 text-sm"></i> Connect GitHub Account
                    </div>
                    <span class="text-[10px] text-slate-400 font-mono">Team Database</span>
                </div>

                <!-- Celestial Tabs: Token vs Device Code -->
                <div class="grid grid-cols-2 gap-1.5 p-1 bg-slate-950/80 rounded-lg border border-slate-800 text-xs">
                    <button type="button" onclick="switchGitHubAuthTab('pat')" class="py-1.5 px-2 rounded-md font-bold text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 ${currentAuthTab === 'pat' ? 'bg-sky-600 text-white shadow' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'}">
                        <i class="fa-solid fa-key text-[10px]"></i> Personal Token
                    </button>
                    <button type="button" onclick="switchGitHubAuthTab('device')" class="py-1.5 px-2 rounded-md font-bold text-center transition-all cursor-pointer flex items-center justify-center gap-1.5 ${currentAuthTab === 'device' ? 'bg-sky-600 text-white shadow' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'}">
                        <i class="fa-solid fa-laptop-code text-[10px]"></i> Device Code
                    </button>
                </div>

                ${currentAuthTab === 'pat' ? `
                    <!-- PAT Tab Content -->
                    <div class="space-y-2.5">
                        <p class="text-[11px] text-slate-400 leading-relaxed">
                            Connect via GitHub Personal Access Token to sync tasks directly with your team repository.
                        </p>
                        <div class="flex gap-2">
                            <input type="password" id="gh-pat-input" placeholder="Paste GitHub Token (ghp_...)" class="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none font-mono">
                            <button type="button" onclick="connectWithGitHubPAT()" id="btn-connect-pat" class="px-3 py-2 bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs rounded-lg transition-colors shadow cursor-pointer flex items-center gap-1">
                                <i class="fa-solid fa-plug text-[10px]"></i> Connect
                            </button>
                        </div>
                        <div>
                            <button type="button" onclick="openGitHubTokenGenerator()" class="text-sky-400 hover:text-sky-300 hover:underline flex items-center gap-1.5 cursor-pointer font-medium text-[11px]">
                                <i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i> Generate Token on GitHub (Opens Browser) ↗
                            </button>
                        </div>

                        <!-- Clear 3-step setup card -->
                        <div class="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800 text-[11px] text-slate-300 space-y-1.5">
                            <div class="font-bold text-sky-300 flex items-center gap-1.5 text-xs">
                                <i class="fa-solid fa-lightbulb text-amber-400"></i> Easy 3-Step Setup:
                            </div>
                            <ol class="list-decimal list-inside space-y-1 text-slate-400 text-[11px]">
                                <li>Click <button type="button" onclick="openGitHubTokenGenerator()" class="text-sky-400 underline font-medium cursor-pointer">Generate Token on GitHub ↗</button> (permissions ready).</li>
                                <li>On GitHub, scroll down and click the green <b class="text-emerald-400 font-semibold">"Generate token"</b> button, then copy it.</li>
                                <li>Paste the token into the box above and click <b class="text-white font-semibold">"Connect"</b>.</li>
                            </ol>
                        </div>
                    </div>
                ` : `
                    <!-- Device Flow Tab Content -->
                    <div class="space-y-3">
                        <div class="p-3 rounded-lg bg-slate-950/70 border border-slate-800 space-y-2.5">
                            <div class="flex items-center justify-between">
                                <span class="text-xs font-bold text-white flex items-center gap-1.5">
                                    <i class="fa-solid fa-building-shield text-sky-400 text-[11px]"></i> Organization OAuth App
                                </span>
                                <span class="text-[9px] text-slate-400 uppercase tracking-wider bg-slate-800/80 px-1.5 py-0.5 rounded">Device Flow</span>
                            </div>
                            <p class="text-[11px] text-slate-400 leading-relaxed">
                                If your team or company has a registered GitHub OAuth App, paste the Client ID below to log in via an 8-character browser code:
                            </p>
                            <div>
                                <label class="block text-[10px] text-slate-400 mb-1 font-mono uppercase tracking-wider">OAuth Client ID</label>
                                <div class="flex gap-2">
                                    <input type="text" id="gh-device-client-id" value="${escapeHtml(savedClientId)}" placeholder="e.g. Ov23li... or Iv1.xxx" class="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none font-mono">
                                    <button type="button" onclick="requestGitHubDeviceCodeAction()" id="btn-request-device-code" class="px-3 py-2 bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs rounded-lg transition-colors shadow cursor-pointer flex items-center gap-1.5 shrink-0" ${isRequestingDeviceCode ? 'disabled' : ''}>
                                        ${isRequestingDeviceCode ? `<i class="fa-solid fa-spinner fa-spin text-xs"></i>` : `<i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i> Get Code`}
                                    </button>
                                </div>
                            </div>
                        </div>

                        ${activeDeviceCode ? `
                            <div class="p-3.5 rounded-lg bg-sky-950/40 border border-sky-500/50 space-y-3 shadow-lg">
                                <div class="text-center space-y-1.5">
                                    <div class="text-[10px] text-sky-300 font-bold uppercase tracking-wider">Your 8-Character Verification Code</div>
                                    <div class="flex items-center justify-center gap-2">
                                        <div class="font-mono text-2xl font-extrabold text-white tracking-widest px-4 py-1.5 bg-slate-900/90 border border-sky-400/50 rounded-lg shadow-inner">
                                            ${escapeHtml(activeDeviceCode.user_code || '----')}
                                        </div>
                                        <button type="button" onclick="copyDeviceCodeToClipboard()" class="p-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 hover:text-white border border-slate-700 transition-colors cursor-pointer" title="Copy code to clipboard">
                                            <i class="fa-solid fa-copy text-sm"></i>
                                        </button>
                                    </div>
                                    <p class="text-[11px] text-slate-300">
                                        Code copied to clipboard! Enter it on GitHub to link Apogee:
                                    </p>
                                </div>

                                <div class="flex items-center justify-center gap-2 pt-1 text-xs text-sky-300">
                                    <i class="fa-solid fa-circle-notch fa-spin text-xs"></i>
                                    <span>Waiting for your approval on GitHub...</span>
                                </div>

                                <div class="flex items-center justify-between pt-1 border-t border-slate-800/80 text-[11px]">
                                    <button type="button" onclick="openExternalUrl(activeDeviceCode.verification_uri || 'https://github.com/login/device')" class="text-sky-400 hover:text-sky-200 underline cursor-pointer flex items-center gap-1">
                                        <i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i> Open GitHub Page
                                    </button>
                                    <button type="button" onclick="cancelDeviceCodeFlow()" class="text-slate-400 hover:text-rose-300 cursor-pointer text-xs">
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        ` : `
                            <div class="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/80 text-[10px] text-slate-400 flex items-center justify-between">
                                <span>Don't have a company OAuth App?</span>
                                <button type="button" onclick="switchGitHubAuthTab('pat')" class="text-sky-400 hover:underline font-bold cursor-pointer">
                                    Use Personal Token ↗
                                </button>
                            </div>
                        `}
                    </div>
                `}
            </div>
        `;
    }
}

export function switchGitHubAuthTab(tab) {
    currentAuthTab = tab;
    renderGitHubAuthStatusUI();
}

export async function copyDeviceCodeToClipboard() {
    if (!activeDeviceCode?.user_code) return;
    try {
        await navigator.clipboard.writeText(activeDeviceCode.user_code);
        showToast(`Copied ${activeDeviceCode.user_code} to clipboard!`, "fa-copy", "text-emerald-400");
    } catch (e) {
        showToast("Code copied to clipboard!", "fa-copy", "text-emerald-400");
    }
}

export function cancelDeviceCodeFlow() {
    if (deviceCodePollTimer) {
        clearInterval(deviceCodePollTimer);
        deviceCodePollTimer = null;
    }
    activeDeviceCode = null;
    isRequestingDeviceCode = false;
    renderGitHubAuthStatusUI();
}

export async function requestGitHubDeviceCodeAction() {
    const input = document.getElementById('gh-device-client-id');
    const clientId = (input ? input.value : '').trim();

    if (!clientId) {
        showToast("Please enter an OAuth Client ID from your organization.", "fa-triangle-exclamation", "text-amber-400");
        if (input) input.focus();
        return;
    }

    if (typeof localStorage !== 'undefined') {
        localStorage.setItem('apogee_github_oauth_client_id', clientId);
    }

    isRequestingDeviceCode = true;
    renderGitHubAuthStatusUI();
    showToast("Requesting device code from GitHub...", "fa-key", "text-sky-400");

    try {
        const data = await requestDeviceCode(clientId);
        isRequestingDeviceCode = false;

        if (data.user_code && data.verification_uri) {
            activeDeviceCode = data;
            try { await navigator.clipboard.writeText(data.user_code); } catch (e) {}
            renderGitHubAuthStatusUI();
            showToast(`Device Code: ${data.user_code} (Copied!) Opening GitHub...`, "fa-copy", "text-emerald-400");
            openExternalUrl(data.verification_uri);
            startDeviceTokenPolling(clientId, data.device_code, data.interval || 5);
        } else {
            showToast("Unexpected response from GitHub Device Flow", "fa-triangle-exclamation", "text-amber-400");
            renderGitHubAuthStatusUI();
        }
    } catch (e) {
        isRequestingDeviceCode = false;
        activeDeviceCode = null;
        renderGitHubAuthStatusUI();
        showToast(`Device Code request failed: ${e.message}`, "fa-triangle-exclamation", "text-rose-400");
    }
}

function startDeviceTokenPolling(clientId, deviceCode, intervalSec) {
    if (deviceCodePollTimer) clearInterval(deviceCodePollTimer);
    const pollInterval = Math.max(5, intervalSec) * 1000;
    const maxAttempts = 60; // 5 minutes max
    let attempts = 0;

    deviceCodePollTimer = setInterval(async () => {
        attempts++;
        if (attempts > maxAttempts) {
            clearInterval(deviceCodePollTimer);
            deviceCodePollTimer = null;
            showToast("Device verification timed out. Click Get Code to try again.", "fa-clock", "text-amber-400");
            activeDeviceCode = null;
            renderGitHubAuthStatusUI();
            return;
        }

        try {
            const res = await pollDeviceToken(clientId, deviceCode);
            if (res.access_token) {
                clearInterval(deviceCodePollTimer);
                deviceCodePollTimer = null;
                activeDeviceCode = null;
                const user = await verifyGitHubToken(res.access_token);
                setGitHubAuth({ token: res.access_token, user });
                renderGitHubAuthStatusUI();
                updateGitHubSyncBadge();
                showToast(`Authenticated as @${user.login}!`, "fa-circle-check", "text-emerald-400");
            }
        } catch (e) {
            // Pending authorization, continue polling
        }
    }, pollInterval);
}

export async function connectWithGitHubPAT() {
    const input = document.getElementById('gh-pat-input');
    const btn = document.getElementById('btn-connect-pat');
    const token = (input ? input.value : '').trim();
    if (!token) {
        showToast("Please enter a GitHub Personal Access Token.", "fa-triangle-exclamation", "text-amber-400");
        return;
    }

    if (btn) {
        btn.disabled = true;
        btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i>`;
    }

    try {
        const user = await verifyGitHubToken(token);
        setGitHubAuth({ token, user });
        renderGitHubAuthStatusUI();
        updateGitHubSyncBadge();
        showToast(`Connected as @${user.login}!`, "fa-circle-check", "text-emerald-400");
    } catch (err) {
        showToast(`Connection failed: ${err.message}`, "fa-triangle-exclamation", "text-rose-400");
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = `<i class="fa-solid fa-plug text-[10px]"></i> Connect`;
        }
    }
}

export function disconnectGitHubAccount() {
    if (deviceCodePollTimer) {
        clearInterval(deviceCodePollTimer);
        deviceCodePollTimer = null;
    }
    activeDeviceCode = null;
    setGitHubAuth(null);
    renderGitHubAuthStatusUI();
    updateGitHubSyncBadge();
    showToast("GitHub account disconnected.", "fa-info-circle", "text-slate-300");
}

export async function saveWorkspaceGitHubBinding() {
    const currentWs = getCurrentWsName();
    const repoInput = document.getElementById('gh-repo-input');
    const branchInput = document.getElementById('gh-branch-input');
    const pathInput = document.getElementById('gh-path-input');

    const repoVal = (repoInput ? repoInput.value : '').trim();
    const branchVal = (branchInput ? branchInput.value : 'main').trim() || 'main';
    const pathVal = (pathInput ? pathInput.value : '.apogee/workspace.json').trim() || '.apogee/workspace.json';

    const notifyCheckbox = document.getElementById('gh-notify-checkbox');
    if (notifyCheckbox) {
        setGitHubNotificationsEnabled(notifyCheckbox.checked);
    }

    if (!repoVal) {
        setWorkspaceRepoConfig(currentWs, null);
        updateGitHubSyncBadge();
        closeGitHubSettingsModal();
        showToast(`Unlinked GitHub repo from "${currentWs}".`, "fa-info-circle", "text-slate-300");
        return;
    }

    const parts = repoVal.split('/');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
        showToast("Invalid repository format. Must be 'owner/repository' (e.g. acme/game-dev)", "fa-triangle-exclamation", "text-amber-400");
        return;
    }

    const cfg = {
        owner: parts[0],
        repo: parts[1],
        branch: branchVal,
        path: pathVal
    };

    setWorkspaceRepoConfig(currentWs, cfg);
    updateGitHubSyncBadge();
    closeGitHubSettingsModal();
    showToast(`Linked "${currentWs}" to ${cfg.owner}/${cfg.repo}!`, "fa-link", "text-emerald-400");

    // Perform initial test pull
    executeGitHubPull(currentWs, false);
}

export function openGitHubTokenGenerator() {
    const url = "https://github.com/settings/tokens/new?scopes=repo,read:user&description=Apogee%20Team%20Sync";
    showToast("Opening GitHub in your browser to generate token...", "fa-brands fa-github", "text-sky-400");
    openExternalUrl(url);
}

export function startGitHubDeviceFlowModal() {
    switchGitHubAuthTab('device');
}

// Expose globals for window & CDP tests
if (typeof window !== 'undefined') {
    window.initGitHubSync = initGitHubSync;
    window.scheduleDebouncedGitHubPush = scheduleDebouncedGitHubPush;
    window.executeGitHubPush = executeGitHubPush;
    window.executeGitHubPull = executeGitHubPull;
    window.updateGitHubSyncBadge = updateGitHubSyncBadge;
    window.handleTeamSyncButtonClick = handleTeamSyncButtonClick;
    window.openGitHubSettingsModal = openGitHubSettingsModal;
    window.closeGitHubSettingsModal = closeGitHubSettingsModal;
    window.connectWithGitHubPAT = connectWithGitHubPAT;
    window.disconnectGitHubAccount = disconnectGitHubAccount;
    window.saveWorkspaceGitHubBinding = saveWorkspaceGitHubBinding;
    window.toggleActivityFeedDrawer = toggleActivityFeedDrawer;
    window.closeActivityFeedDrawer = closeActivityFeedDrawer;
    window.startGitHubDeviceFlowModal = startGitHubDeviceFlowModal;
    window.openGitHubTokenGenerator = openGitHubTokenGenerator;
    window.switchGitHubAuthTab = switchGitHubAuthTab;
    window.copyDeviceCodeToClipboard = copyDeviceCodeToClipboard;
    window.cancelDeviceCodeFlow = cancelDeviceCodeFlow;
    window.requestGitHubDeviceCodeAction = requestGitHubDeviceCodeAction;
    window.isGitHubNotificationsEnabled = isGitHubNotificationsEnabled;
    window.setGitHubNotificationsEnabled = setGitHubNotificationsEnabled;
    window.cancelPendingGitHubPush = cancelPendingGitHubPush;
}
