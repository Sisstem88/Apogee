/**
 * Platform and environment detection helpers for Apogee.
 * Supports Tauri desktop runtime, standalone PWA mode, and standard browser execution.
 */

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
    return !!(checkIsTauri() || isStandalonePWA());
}

export function getTauriInvoker() {
    if (typeof window === 'undefined') return null;
    if (window.__TAURI_INTERNALS__ && typeof window.__TAURI_INTERNALS__.invoke === 'function') {
        return (cmd, args) => window.__TAURI_INTERNALS__.invoke(cmd, args);
    }
    if (window.__TAURI__ && window.__TAURI__.core && typeof window.__TAURI__.core.invoke === 'function') {
        return (cmd, args) => window.__TAURI__.core.invoke(cmd, args);
    }
    if (window.ApogeeDesktop && typeof window.ApogeeDesktop.invoke === 'function') {
        return window.ApogeeDesktop.invoke;
    }
    return null;
}

export async function openExternalUrl(url) {
    if (!url) return false;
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

if (typeof window !== 'undefined') {
    window.checkIsTauri = checkIsTauri;
    window.isStandalonePWA = isStandalonePWA;
    window.isDesktopApp = isDesktopApp;
    window.getTauriInvoker = getTauriInvoker;
    window.openExternalUrl = openExternalUrl;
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

