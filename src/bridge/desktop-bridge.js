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
    if (checkIsTauri()) {
        try {
            await getCurrentWindow().toggleMaximize();
            return;
        } catch (e) {
            try { await invoke('desktop_toggle_maximize'); return; } catch (err) { console.warn("Window maximize fallback error:", err); }
        }
    }
    try {
        if (typeof document !== 'undefined') {
            if (!document.fullscreenElement) {
                await document.documentElement.requestFullscreen();
            } else {
                await document.exitFullscreen();
            }
        }
    } catch (e) {
        console.warn("Fullscreen toggle error:", e);
    }
}

export async function closeWindow() {
    if (checkIsTauri()) {
        try {
            await getCurrentWindow().close();
            return;
        } catch (e) {
            try { await invoke('desktop_close'); return; } catch (err) { console.warn("Window close fallback error:", err); }
        }
    }
    try {
        if (typeof window !== 'undefined') {
            window.close();
        }
    } catch (e) {
        console.warn("Close error:", e);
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
