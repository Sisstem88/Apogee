/**
 * Top-Bar Navigation Popovers & Backwards-Compatible Sidebar Bridge.
 * Manages anchored dropdown popovers (Launch, Radar, Telemetry, Control),
 * sub-tab switching, click-outside dismissal, and legacy sidebar API bridges.
 */

import { state } from "../core/state.js";

let activeTopbarPopover = null; // 'launch' | 'radar' | 'telemetry' | 'control' | null
let activeLaunchSubtab = 'task'; // 'task' | 'core'
let activeControlSubtab = 'display'; // 'display' | 'workspace' | 'ai'
let isSidebarCollapsed = true;

const POPOVER_NAMES = ['launch', 'radar', 'telemetry', 'control'];

function isTopbarPopoverOpen() {
    return activeTopbarPopover !== null;
}

function positionTopbarPopover(name) {
    const btn = document.getElementById(`topbar-tab-${name}`);
    const pop = document.getElementById(`popover-${name}`);
    if (!btn || !pop || typeof window === 'undefined') return;

    const btnRect = btn.getBoundingClientRect();
    const popWidth = pop.offsetWidth || 340;
    const margin = 12;
    const idealLeft = btnRect.left + (btnRect.width / 2) - (popWidth / 2);
    const maxLeft = Math.max(margin, window.innerWidth - popWidth - margin);
    const clampedLeft = Math.max(margin, Math.min(idealLeft, maxLeft));

    pop.style.left = `${Math.round(clampedLeft)}px`;
    pop.style.top = '58px';
}

function updateTelemetryPopoverPulse() {
    const coresEl = document.getElementById('telemetry-pulse-cores');
    const tasksEl = document.getElementById('telemetry-pulse-tasks');
    const blockedEl = document.getElementById('telemetry-pulse-blocked');
    if (!coresEl && !tasksEl && !blockedEl) return;

    const visibleCores = (state.cores || []).filter(c => c.status !== 'Archived');
    const activeTasks = (state.tasks || []).filter(t => t.status !== 'Archived' && t.status !== 'Completed' && t.status !== 'Cancelled');
    const blockedCount = activeTasks.filter(t => t.status === 'Blocked' || (typeof window !== 'undefined' && typeof window.isTaskBlocked === 'function' && window.isTaskBlocked(t))).length;

    if (coresEl) coresEl.textContent = String(visibleCores.length);
    if (tasksEl) tasksEl.textContent = String(activeTasks.length);
    if (blockedEl) blockedEl.textContent = String(blockedCount);
}

function syncControlPopoverWidgets() {
    const toggle = document.getElementById('view-mode-toggle');
    if (toggle) {
        toggle.checked = !!(typeof window !== 'undefined' && window.isListView);
    }
    const orbitBtn = document.getElementById('radar-view-orbit-btn');
    const listBtn = document.getElementById('radar-view-list-btn');
    const isList = !!(typeof window !== 'undefined' && window.isListView);
    if (orbitBtn) orbitBtn.classList.toggle('is-active', !isList);
    if (listBtn) listBtn.classList.toggle('is-active', isList);
}

function openTopbarPopover(name) {
    if (!POPOVER_NAMES.includes(name)) return;

    POPOVER_NAMES.forEach(p => {
        const popEl = document.getElementById(`popover-${p}`);
        const tabEl = document.getElementById(`topbar-tab-${p}`);
        const isTarget = (p === name);
        if (popEl) popEl.classList.toggle('hidden', !isTarget);
        if (tabEl) {
            tabEl.classList.toggle('is-active', isTarget);
            tabEl.setAttribute('aria-expanded', isTarget ? 'true' : 'false');
        }
    });

    activeTopbarPopover = name;
    isSidebarCollapsed = false;
    if (typeof window !== 'undefined') window.isSidebarCollapsed = false;

    if (name === 'launch') {
        if (typeof window !== 'undefined' && typeof window.updateCoreUILists === 'function') {
            window.updateCoreUILists();
        }
    } else if (name === 'telemetry') {
        updateTelemetryPopoverPulse();
    } else if (name === 'control' || name === 'radar') {
        syncControlPopoverWidgets();
    }

    positionTopbarPopover(name);
}

function closeTopbarPopover() {
    POPOVER_NAMES.forEach(p => {
        const popEl = document.getElementById(`popover-${p}`);
        const tabEl = document.getElementById(`topbar-tab-${p}`);
        if (popEl) {
            if (document.activeElement && popEl.contains(document.activeElement) && typeof document.activeElement.blur === 'function') {
                document.activeElement.blur();
            }
            popEl.classList.add('hidden');
        }
        if (tabEl) {
            tabEl.classList.remove('is-active');
            tabEl.setAttribute('aria-expanded', 'false');
        }
    });
    activeTopbarPopover = null;
    isSidebarCollapsed = true;
    if (typeof window !== 'undefined') window.isSidebarCollapsed = true;
}

function toggleTopbarPopover(name) {
    if (activeTopbarPopover === name) {
        closeTopbarPopover();
    } else {
        openTopbarPopover(name);
    }
}

function switchLaunchSubtab(tab) {
    activeLaunchSubtab = (tab === 'core') ? 'core' : 'task';
    const taskBtn = document.getElementById('launch-subtab-task');
    const coreBtn = document.getElementById('launch-subtab-core');
    const taskPanel = document.getElementById('add-task-form');
    const corePanel = document.getElementById('add-core-form');

    if (taskBtn) taskBtn.classList.toggle('is-active', activeLaunchSubtab === 'task');
    if (coreBtn) coreBtn.classList.toggle('is-active', activeLaunchSubtab === 'core');
    if (taskPanel) taskPanel.classList.toggle('hidden', activeLaunchSubtab !== 'task');
    if (corePanel) corePanel.classList.toggle('hidden', activeLaunchSubtab !== 'core');

    if (typeof window !== 'undefined' && typeof window.updateCoreUILists === 'function') {
        window.updateCoreUILists();
    }
}

function switchControlSubtab(tab) {
    activeControlSubtab = ['display', 'workspace', 'ai'].includes(tab) ? tab : 'display';
    ['display', 'workspace', 'ai'].forEach(t => {
        const btn = document.getElementById(`control-subtab-${t}`);
        const panel = document.getElementById(`control-panel-${t}`);
        if (btn) btn.classList.toggle('is-active', t === activeControlSubtab);
        if (panel) panel.classList.toggle('hidden', t !== activeControlSubtab);
    });
    if (activeControlSubtab === 'display') {
        syncControlPopoverWidgets();
    }
}

/* --- Backwards-Compatible Sidebar Bridges (for existing shortcuts & E2E tests) --- */
let sidebarSectionStates = { workspace: false, core: false, task: false };

function toggleSidebar(forceState = null) {
    const shouldOpen = forceState !== null ? !forceState : !isTopbarPopoverOpen();
    if (shouldOpen) {
        openTopbarPopover('radar');
    } else {
        closeTopbarPopover();
    }
}

function toggleSidebarSection(key, forceState = null) {
    if (!(key in sidebarSectionStates)) return;
    const newState = forceState !== null ? forceState : !sidebarSectionStates[key];
    sidebarSectionStates[key] = newState;

    if (!newState) {
        closeTopbarPopover();
        return;
    }

    if (key === 'workspace') {
        switchControlSubtab('display');
        openTopbarPopover('control');
    } else if (key === 'core') {
        switchLaunchSubtab('core');
        openTopbarPopover('launch');
    } else if (key === 'task') {
        switchLaunchSubtab('task');
        openTopbarPopover('launch');
    }
}

function setSidebarSection(key, isOpen) {
    toggleSidebarSection(key, isOpen);
}

function toggleAllSidebarSections() {
    if (isTopbarPopoverOpen()) {
        closeTopbarPopover();
    } else {
        openTopbarPopover('control');
    }
}

function initSidebar() {
    if (typeof document === 'undefined') return;

    switchLaunchSubtab('task');
    switchControlSubtab('display');
    syncControlPopoverWidgets();
    closeTopbarPopover();

    document.addEventListener('pointerdown', (e) => {
        if (!activeTopbarPopover) return;
        const target = e.target;
        if (target && typeof target.closest === 'function') {
            if (target.closest('#topbar-popovers-layer') || target.closest('.topbar-segmented-pill')) {
                return;
            }
        }
        closeTopbarPopover();
    });

    if (typeof window !== 'undefined') {
        window.addEventListener('resize', () => {
            if (activeTopbarPopover) {
                positionTopbarPopover(activeTopbarPopover);
            }
        });
    }
}

if (typeof window !== "undefined") {
    window.openTopbarPopover = openTopbarPopover;
    window.closeTopbarPopover = closeTopbarPopover;
    window.toggleTopbarPopover = toggleTopbarPopover;
    window.isTopbarPopoverOpen = isTopbarPopoverOpen;
    window.switchLaunchSubtab = switchLaunchSubtab;
    window.switchControlSubtab = switchControlSubtab;
    window.updateTelemetryPopoverPulse = updateTelemetryPopoverPulse;
    window.toggleSidebar = toggleSidebar;
    window.toggleSidebarSection = toggleSidebarSection;
    window.setSidebarSection = setSidebarSection;
    window.toggleAllSidebarSections = toggleAllSidebarSections;
    window.initSidebar = initSidebar;
}

export {
    isSidebarCollapsed,
    sidebarSectionStates,
    openTopbarPopover,
    closeTopbarPopover,
    toggleTopbarPopover,
    isTopbarPopoverOpen,
    switchLaunchSubtab,
    switchControlSubtab,
    updateTelemetryPopoverPulse,
    toggleSidebar,
    toggleSidebarSection,
    setSidebarSection,
    toggleAllSidebarSections,
    initSidebar
};
