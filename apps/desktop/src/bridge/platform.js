/**
 * Platform and environment detection helpers for Apogee.
 * Supports Tauri desktop runtime, standalone PWA mode, and standard browser execution.
 */

import { invoke as tauriCoreInvoke } from '@tauri-apps/api/core';

export function checkIsTauri() {
    return typeof window !== 'undefined' && (
        (window.ApogeeDesktop && window.ApogeeDesktop.isTauri) ||
        typeof window.__TAURI_INTERNALS__ !== 'undefined' ||
        typeof window.__TAURI__ !== 'undefined' ||
        (typeof window.getTauriInvoker === 'function' && window.getTauriInvoker())
    );
}

export function isStandalonePWA() {
    return typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(display-mode: standalone)').matches;
}

export function isDesktopApp() {
    return !!checkIsTauri();
}

export function getTauriInvoker() {
    if (typeof window === 'undefined') return null;
    if (window.__TAURI_INTERNALS__ && typeof window.__TAURI_INTERNALS__.invoke === 'function') {
        return (cmd, args) => tauriCoreInvoke(cmd, args);
    }
    if (window.ApogeeDesktop && window.ApogeeDesktop.isTauri && typeof window.ApogeeDesktop.invoke === 'function') {
        return window.ApogeeDesktop.invoke;
    }
    if (window.__TAURI__ && window.__TAURI__.core && typeof window.__TAURI__.core.invoke === 'function') {
        return (cmd, args) => window.__TAURI__.core.invoke(cmd, args);
    }
    return null;
}

export function isSafeHttpUrl(raw) {
    if (!raw || typeof raw !== 'string') return false;
    try {
        const parsed = new URL(raw.trim());
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch (e) {
        return false;
    }
}

export async function openExternalUrl(url) {
    if (!isSafeHttpUrl(url)) {
        console.warn("Blocked unsafe external URL scheme:", url);
        return false;
    }
    try {
        const invoker = getTauriInvoker();
        if (invoker) {
            await invoker('open_external_url', { url });
            return true;
        }
    } catch (e) {
        console.warn("Tauri open_external_url failed, falling back to window.open:", e);
    }
    if (typeof window !== 'undefined') {
        window.open(url, '_blank', 'noopener,noreferrer');
        return true;
    }
    return false;
}

export async function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetch(url, { ...options, signal: controller.signal });
    } finally {
        clearTimeout(timer);
    }
}

const SECRET_CACHE = new Map();
const LEGACY_SECRET_KEYS = {
    github_auth: 'apogee_github_auth',
    gemini_api_key: 'apogee_gemini_api_key'
};
const SECRET_SESSION_PREF_KEY = 'apogee_session_only_secrets';

export function isSessionOnlySecrets() {
    try {
        return typeof localStorage !== 'undefined' && localStorage.getItem(SECRET_SESSION_PREF_KEY) === 'true';
    } catch (e) {
        return false;
    }
}

export function setSessionOnlySecrets(enabled) {
    const isEnabled = !!enabled;
    try {
        if (isEnabled) localStorage.setItem(SECRET_SESSION_PREF_KEY, 'true');
        else localStorage.removeItem(SECRET_SESSION_PREF_KEY);
    } catch (e) {}

    if (getTauriInvoker()) return;
    for (const [key, storageKey] of Object.entries(LEGACY_SECRET_KEYS)) {
        try {
            const cached = SECRET_CACHE.get(key);
            const sVal = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(storageKey) : null;
            const lVal = typeof localStorage !== 'undefined' ? localStorage.getItem(storageKey) : null;
            const val = cached ?? sVal ?? lVal;
            if (isEnabled) {
                if (val !== null && val !== undefined && typeof sessionStorage !== 'undefined') {
                    sessionStorage.setItem(storageKey, val);
                }
                if (typeof localStorage !== 'undefined') {
                    localStorage.removeItem(storageKey);
                }
            } else {
                if (val !== null && val !== undefined && typeof localStorage !== 'undefined') {
                    localStorage.setItem(storageKey, val);
                }
                if (typeof sessionStorage !== 'undefined') {
                    sessionStorage.removeItem(storageKey);
                }
            }
        } catch (e) {}
    }
}

export function getCachedSecret(key) {
    if (SECRET_CACHE.has(key)) return SECRET_CACHE.get(key);
    const storageKey = LEGACY_SECRET_KEYS[key] || key;
    try {
        const sVal = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(storageKey) : null;
        if (sVal !== null) {
            SECRET_CACHE.set(key, sVal);
            return sVal;
        }
        const lVal = typeof localStorage !== 'undefined' ? localStorage.getItem(storageKey) : null;
        if (lVal !== null) {
            if (isSessionOnlySecrets() && typeof sessionStorage !== 'undefined') {
                sessionStorage.setItem(storageKey, lVal);
                localStorage.removeItem(storageKey);
            }
            SECRET_CACHE.set(key, lVal);
            return lVal;
        }
    } catch (e) {}
    return null;
}

export async function setSecretValue(key, value) {
    const storageKey = LEGACY_SECRET_KEYS[key] || key;
    if (value === null || value === undefined || value === '') {
        SECRET_CACHE.delete(key);
        try { if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(storageKey); } catch (e) {}
        try { if (typeof localStorage !== 'undefined') localStorage.removeItem(storageKey); } catch (e) {}
        const invoker = getTauriInvoker();
        if (invoker) {
            try { await invoker('desktop_delete_secret', { key }); } catch (e) {}
        }
        return;
    }

    const strVal = String(value);
    SECRET_CACHE.set(key, strVal);
    const invoker = getTauriInvoker();
    if (invoker) {
        try {
            await invoker('desktop_store_secret', { key, value: strVal });
            try { if (typeof localStorage !== 'undefined') localStorage.removeItem(storageKey); } catch (e) {}
            try { if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(storageKey); } catch (e) {}
            return;
        } catch (e) {
            console.warn(`Desktop secret store fallback for ${key}:`, e);
        }
    }

    try {
        if (isSessionOnlySecrets() && typeof sessionStorage !== 'undefined') {
            sessionStorage.setItem(storageKey, strVal);
            if (typeof localStorage !== 'undefined') localStorage.removeItem(storageKey);
        } else if (typeof localStorage !== 'undefined') {
            localStorage.setItem(storageKey, strVal);
            if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(storageKey);
        }
    } catch (e) {}
}

export async function hydrateDesktopSecrets() {
    const invoker = getTauriInvoker();
    for (const [key, legacyKey] of Object.entries(LEGACY_SECRET_KEYS)) {
        if (invoker) {
            try {
                const deskVal = await invoker('desktop_get_secret', { key });
                if (deskVal) {
                    SECRET_CACHE.set(key, deskVal);
                    try { if (typeof localStorage !== 'undefined') localStorage.removeItem(legacyKey); } catch (e) {}
                    continue;
                }
            } catch (e) {}
            // One-time migration from legacy localStorage into OS keyring / 0600 file
            try {
                const legacyVal = typeof localStorage !== 'undefined' ? localStorage.getItem(legacyKey) : null;
                if (legacyVal) {
                    await setSecretValue(key, legacyVal);
                }
            } catch (e) {}
        } else {
            getCachedSecret(key);
        }
    }
}

if (typeof window !== 'undefined') {
    window.checkIsTauri = checkIsTauri;
    window.isStandalonePWA = isStandalonePWA;
    window.isDesktopApp = isDesktopApp;
    window.getTauriInvoker = getTauriInvoker;
    window.openExternalUrl = openExternalUrl;
    window.fetchWithTimeout = fetchWithTimeout;
    window.getCachedSecret = getCachedSecret;
    window.setSecretValue = setSecretValue;
    window.hydrateDesktopSecrets = hydrateDesktopSecrets;
    window.isSessionOnlySecrets = isSessionOnlySecrets;
    window.setSessionOnlySecrets = setSessionOnlySecrets;
}

// Global click interceptor: ensures all external links open in the system default browser
if (typeof document !== 'undefined') {
    document.addEventListener('click', (e) => {
        const anchor = e.target.closest && e.target.closest('a[href^="http://"], a[href^="https://"]');
        if (anchor && anchor.href) {
            e.preventDefault();
            openExternalUrl(anchor.href);
        }
    });
}

export default {
    checkIsTauri,
    isStandalonePWA,
    isDesktopApp,
    getTauriInvoker,
    openExternalUrl
};

