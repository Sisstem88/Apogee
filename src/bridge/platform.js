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

if (typeof window !== 'undefined') {
    window.checkIsTauri = checkIsTauri;
    window.isStandalonePWA = isStandalonePWA;
    window.isDesktopApp = isDesktopApp;
}

export default {
    checkIsTauri,
    isStandalonePWA,
    isDesktopApp
};

