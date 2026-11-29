/**
 * Apogee GitHub Database & Team Sync Client (Phase 3A)
 * Provides authentication (PAT & Device Flow), repository binding per workspace,
 * file reading, committing, and user profile verification via GitHub REST API.
 */

import { getCachedSecret, setSecretValue, getTauriInvoker, fetchWithTimeout } from "../bridge/platform.js";
import { redactSecrets } from "../core/utils.js";

export function utf8ToBase64(str) {
    try {
        const bytes = new TextEncoder().encode(str);
        let binary = '';
        const len = bytes.byteLength;
        for (let i = 0; i < len; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        return btoa(binary);
    } catch (e) {
        return btoa(unescape(encodeURIComponent(str)));
    }
}

export function base64ToUtf8(base64Str) {
    try {
        const cleaned = (base64Str || '').replace(/\s/g, '');
        const binary = atob(cleaned);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
        return new TextDecoder('utf-8').decode(bytes);
    } catch (e) {
        return decodeURIComponent(escape(atob((base64Str || '').replace(/\s/g, ''))));
    }
}

/* --- Storage Keys --- */
const GITHUB_AUTH_KEY = 'apogee_github_auth';
const GITHUB_REPO_MAP_KEY = 'apogee_workspace_github_repos';

export function getGitHubAuth() {
    try {
        const raw = getCachedSecret('github_auth');
        if (raw) return JSON.parse(raw);
    } catch (e) {}
    return null;
}

export function setGitHubAuth(authData) {
    try {
        if (!authData) {
            setSecretValue('github_auth', null);
        } else {
            setSecretValue('github_auth', JSON.stringify(authData));
        }
    } catch (e) {}
}

export function getGitHubToken() {
    const auth = getGitHubAuth();
    return auth ? auth.token : null;
}

export function getGitHubUser() {
    const auth = getGitHubAuth();
    return auth ? auth.user : null;
}

/**
 * Verify GitHub Token and fetch user profile
 */
export async function verifyGitHubToken(token) {
    if (!token || !token.trim()) {
        throw new Error("GitHub token cannot be empty");
    }
    const cleanToken = token.trim();
    const res = await fetchWithTimeout("https://api.github.com/user", {
        headers: {
            "Accept": "application/vnd.github+json",
            "Authorization": `Bearer ${cleanToken}`,
            "X-GitHub-Api-Version": "2022-11-28"
        }
    });

    if (!res.ok) {
        if (res.status === 401) {
            throw new Error("Invalid GitHub token or bad credentials (401).");
        }
        throw new Error(`GitHub API error: HTTP ${res.status}`);
    }

    const userData = await res.json();
    return {
        login: userData.login,
        name: userData.name || userData.login,
        avatar_url: userData.avatar_url,
        html_url: userData.html_url,
        email: userData.email || ""
    };
}

/**
 * Per-Workspace Repository Mapping
 */
export function getWorkspaceRepoConfig(workspaceName) {
    try {
        const raw = localStorage.getItem(GITHUB_REPO_MAP_KEY);
        const map = raw ? JSON.parse(raw) : {};
        const cfg = map[workspaceName];
        if (cfg && cfg.owner && cfg.repo) {
            return {
                owner: cfg.owner,
                repo: cfg.repo,
                branch: cfg.branch || 'main',
                path: cfg.path || '.apogee/workspace.json'
            };
        }
    } catch (e) {}
    return null;
}

export function setWorkspaceRepoConfig(workspaceName, config) {
    try {
        const raw = localStorage.getItem(GITHUB_REPO_MAP_KEY);
        const map = raw ? JSON.parse(raw) : {};
        if (!config) {
            delete map[workspaceName];
        } else {
            map[workspaceName] = {
                owner: config.owner.trim(),
                repo: config.repo.trim(),
                branch: (config.branch || 'main').trim(),
                path: (config.path || '.apogee/workspace.json').trim()
            };
        }
        localStorage.setItem(GITHUB_REPO_MAP_KEY, JSON.stringify(map));
    } catch (e) {}
}

export function validateRepoSlug(owner, repo) {
    const o = String(owner || '').trim();
    const r = String(repo || '').trim();
    if (!/^[A-Za-z0-9_.-]+$/.test(o) || !/^[A-Za-z0-9_.-]+$/.test(r)) {
        throw new Error("Invalid GitHub repository owner or name.");
    }
    return { owner: encodeURIComponent(o), repo: encodeURIComponent(r) };
}

function encodeRepoPath(filePath) {
    const clean = String(filePath || '').replace(/^\/+/, '').trim();
    if (!clean || clean.includes('..') || clean.includes('?') || clean.includes('#')) {
        throw new Error("Invalid repository file path.");
    }
    return clean.split('/').filter(Boolean).map(seg => encodeURIComponent(seg)).join('/');
}

/**
 * Fetch remote workspace file from GitHub
 */
export async function fetchRemoteFile(owner, repo, path, branch = 'main', token = null) {
    const { owner: safeOwner, repo: safeRepo } = validateRepoSlug(owner, repo);
    const safePath = encodeRepoPath(path);
    const effectiveToken = token || getGitHubToken();
    const authHeader = effectiveToken ? { "Authorization": `Bearer ${effectiveToken}` } : {};
    const url = `https://api.github.com/repos/${safeOwner}/${safeRepo}/contents/${safePath}?ref=${encodeURIComponent(branch || 'main')}`;

    const res = await fetchWithTimeout(url, {
        headers: {
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            ...authHeader
        }
    });

    if (res.status === 404) {
        return { exists: false, sha: null, content: null };
    }

    if (!res.ok) {
        throw new Error(`GitHub fetch error: HTTP ${res.status} (${res.statusText})`);
    }

    const data = await res.json();
    if (!data.content) {
        return { exists: true, sha: data.sha, content: '' };
    }

    const utf8Content = base64ToUtf8(data.content);
    return {
        exists: true,
        sha: data.sha,
        content: utf8Content,
        download_url: data.download_url
    };
}

/**
 * Commit/Push workspace file to GitHub
 */
export async function commitRemoteFile({ owner, repo, path, content, message, branch = 'main', sha = null, token = null }) {
    const effectiveToken = token || getGitHubToken();
    if (!effectiveToken) {
        throw new Error("Cannot push to GitHub: No authenticated user token.");
    }

    const { owner: safeOwner, repo: safeRepo } = validateRepoSlug(owner, repo);
    const safePath = encodeRepoPath(path);
    const url = `https://api.github.com/repos/${safeOwner}/${safeRepo}/contents/${safePath}`;
    const base64Content = utf8ToBase64(content);

    const body = {
        message: message || "Apogee: Update workspace",
        content: base64Content,
        branch: branch || 'main'
    };
    if (sha) {
        body.sha = sha;
    }

    const res = await fetchWithTimeout(url, {
        method: "PUT",
        headers: {
            "Accept": "application/vnd.github+json",
            "Authorization": `Bearer ${effectiveToken}`,
            "Content-Type": "application/json",
            "X-GitHub-Api-Version": "2022-11-28"
        },
        body: JSON.stringify(body)
    });

    if (!res.ok) {
        let errDetail = "";
        try {
            const errJson = await res.json();
            errDetail = errJson.message || "";
        } catch (e) {}
        throw new Error(redactSecrets(`GitHub commit failed (${res.status}): ${errDetail || res.statusText}`));
    }

    const result = await res.json();
    return {
        success: true,
        sha: result.content?.sha,
        commitSha: result.commit?.sha,
        commitUrl: result.commit?.html_url
    };
}

/**
 * GitHub Device Flow Authentication
 */
export async function requestDeviceCode(clientId) {
    if (!clientId) throw new Error("Client ID required for Device Flow");
    const bodyStr = JSON.stringify({
        client_id: clientId,
        scope: "repo read:user"
    });
    const invoker = getTauriInvoker();
    if (invoker) {
        const raw = await invoker('github_oauth_post', { endpoint: 'device_code', payload: bodyStr });
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (parsed?.error) throw new Error(parsed.error_description || parsed.error);
        return parsed;
    }

    try {
        const res = await fetchWithTimeout("https://github.com/login/device/code", {
            method: "POST",
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            },
            body: bodyStr
        });

        if (!res.ok) {
            throw new Error(`Failed to request device code: HTTP ${res.status}`);
        }

        return await res.json();
    } catch (err) {
        if (err instanceof TypeError) {
            throw new Error("GitHub Device Flow is blocked by browser CORS in Web mode. Use a Personal Access Token or the Apogee Desktop app.");
        }
        throw err;
    }
}

export async function pollDeviceToken(clientId, deviceCode) {
    const bodyStr = JSON.stringify({
        client_id: clientId,
        device_code: deviceCode,
        grant_type: "urn:ietf:params:oauth:grant-type:device_code"
    });
    const invoker = getTauriInvoker();
    if (invoker) {
        const raw = await invoker('github_oauth_post', { endpoint: 'access_token', payload: bodyStr });
        return typeof raw === 'string' ? JSON.parse(raw) : raw;
    }

    const res = await fetchWithTimeout("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: {
            "Accept": "application/json",
            "Content-Type": "application/json"
        },
        body: bodyStr
    });

    if (!res.ok) {
        throw new Error(`Device token polling error: HTTP ${res.status}`);
    }

    return await res.json();
}

// Expose globals for UI scripts & tests
if (typeof window !== 'undefined') {
    window.utf8ToBase64 = utf8ToBase64;
    window.base64ToUtf8 = base64ToUtf8;
    window.getGitHubAuth = getGitHubAuth;
    window.setGitHubAuth = setGitHubAuth;
    window.getGitHubToken = getGitHubToken;
    window.getGitHubUser = getGitHubUser;
    window.verifyGitHubToken = verifyGitHubToken;
    window.getWorkspaceRepoConfig = getWorkspaceRepoConfig;
    window.setWorkspaceRepoConfig = setWorkspaceRepoConfig;
    window.fetchRemoteFile = fetchRemoteFile;
    window.commitRemoteFile = commitRemoteFile;
    window.requestDeviceCode = requestDeviceCode;
    window.pollDeviceToken = pollDeviceToken;
}
