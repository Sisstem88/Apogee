import * as dialog from '@tauri-apps/plugin-dialog';
import * as fs from '@tauri-apps/plugin-fs';
import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';

export function checkIsTauri() {
    return typeof window !== 'undefined' && (
        typeof window.__TAURI_INTERNALS__ !== 'undefined' ||
        typeof window.__TAURI__ !== 'undefined'
    );
}

export async function minimizeWindow() {
    if (!checkIsTauri()) return;
    try {
        await getCurrentWindow().minimize();
    } catch (e) {
        try { await invoke('desktop_minimize'); } catch (err) { console.warn("Window minimize fallback error:", err); }
    }
}

export async function toggleMaximizeWindow() {
    if (!checkIsTauri()) return;
    try {
        await getCurrentWindow().toggleMaximize();
    } catch (e) {
        try { await invoke('desktop_toggle_maximize'); } catch (err) { console.warn("Window maximize fallback error:", err); }
    }
}

export async function closeWindow() {
    if (!checkIsTauri()) return;
    try {
        await getCurrentWindow().close();
    } catch (e) {
        try { await invoke('desktop_close'); } catch (err) { console.warn("Window close fallback error:", err); }
    }
}

export const desktop = {
    get isTauri() {
        return checkIsTauri();
    },
    dialog,
    fs,
    invoke,
    getCurrentWindow: () => (checkIsTauri() ? getCurrentWindow() : null),
    minimize: minimizeWindow,
    toggleMaximize: toggleMaximizeWindow,
    close: closeWindow
};

if (typeof window !== 'undefined') {
    window.ApogeeDesktop = desktop;
    window.desktopMinimizeWindow = minimizeWindow;
    window.desktopMaximizeWindow = toggleMaximizeWindow;
    window.desktopCloseWindow = closeWindow;
}

export default desktop;
