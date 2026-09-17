import * as dialog from '@tauri-apps/plugin-dialog';
import * as fs from '@tauri-apps/plugin-fs';
import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { listen } from '@tauri-apps/api/event';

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

export async function safeInvoke(cmd, args) {
    if (typeof window === 'undefined') return null;
    if (window.__TAURI_INTERNALS__ && typeof window.__TAURI_INTERNALS__.invoke === 'function') {
        return await window.__TAURI_INTERNALS__.invoke(cmd, args);
    }
    if (window.__TAURI__ && window.__TAURI__.core && typeof window.__TAURI__.core.invoke === 'function') {
        return await window.__TAURI__.core.invoke(cmd, args);
    }
    if (typeof invoke === 'function') {
        try {
            return await invoke(cmd, args);
        } catch (e) {
            console.warn("invoke error:", e);
            throw e;
        }
    }
    return null;
}

export async function getInitialOpenFile() {
    if (!checkIsTauri()) return null;
    try {
        return await safeInvoke('get_initial_open_file');
    } catch (e) {
        console.warn("getInitialOpenFile error:", e);
        return null;
    }
}

export async function initDesktopEventListeners(onOpenFile) {
    if (!checkIsTauri()) return;
    if (typeof window === 'undefined' || !window.__TAURI_INTERNALS__ || typeof window.__TAURI_INTERNALS__.transformCallback !== 'function') {
        return;
    }
    try {
        await listen('open-workspace-file', (event) => {
            console.log("Desktop event: open-workspace-file", event.payload);
            if (event.payload && typeof onOpenFile === 'function') {
                onOpenFile(event.payload);
            }
        });
    } catch (e) {
        console.warn("Failed to register desktop listeners:", e);
    }
}

export const desktop = {
    get isTauri() {
        return checkIsTauri();
    },
    dialog,
    fs,
    invoke: safeInvoke,
    getCurrentWindow: () => (checkIsTauri() ? getCurrentWindow() : null),
    minimize: minimizeWindow,
    toggleMaximize: toggleMaximizeWindow,
    close: closeWindow,
    getInitialOpenFile,
    initDesktopEventListeners
};

if (typeof window !== 'undefined') {
    window.ApogeeDesktop = desktop;
    window.desktopMinimizeWindow = minimizeWindow;
    window.desktopMaximizeWindow = toggleMaximizeWindow;
    window.desktopCloseWindow = closeWindow;
}

export default desktop;
