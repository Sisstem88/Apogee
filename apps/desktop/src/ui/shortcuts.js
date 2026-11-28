/**
 * Vim Orbital Navigation & Keyboard Shortcuts Engine.
 * Strict text-input isolation for safe hotkey navigation on canvas.
 */

import { state } from "../core/state.js";
import { escapeHtml, showToast } from "../core/utils.js";

export function focusWorkspaceSearch() {
    if (typeof window.openTopbarPopover === 'function') {
        window.openTopbarPopover('radar');
    }
    const searchInput = document.getElementById('workspace-search');
    if (searchInput) {
        searchInput.focus();
        searchInput.select();
    }
}

export function cycleSelectedTask(direction = 1) {
    const list = (window.isListView ? (state.tasks || []).filter(t => t.status !== 'Archived') : (window.activeTasks && window.activeTasks.length > 0 ? window.activeTasks : (state.tasks || []).filter(t => t.status !== 'Archived')));
    if (!list || list.length === 0) return;

    const selectedTaskIds = window.selectedTaskIds || new Set();
    let currentIndex = -1;
    if (selectedTaskIds.size > 0) {
        const lastSelectedId = Array.from(selectedTaskIds)[selectedTaskIds.size - 1];
        currentIndex = list.findIndex(t => t.id === lastSelectedId);
    }

    let nextIndex = 0;
    if (currentIndex !== -1) {
        nextIndex = (currentIndex + direction + list.length) % list.length;
    } else if (direction < 0) {
        nextIndex = list.length - 1;
    }

    const nextTask = list[nextIndex];
    if (!nextTask) return;

    selectedTaskIds.clear();
    selectedTaskIds.add(nextTask.id);
    if (typeof window.updateSelectionUI === 'function') window.updateSelectionUI();

    if (!window.isListView && window.svg && window.d3Zoom && nextTask.x !== undefined && nextTask.y !== undefined) {
        window.svg.transition().duration(250).call(window.d3Zoom.translateTo, nextTask.x, nextTask.y);
        if (typeof window.wakeRenderLoop === 'function') window.wakeRenderLoop();
    }
    showToast(`Satellite: ${escapeHtml(nextTask.title || 'Untitled')}`, "fa-satellite", "text-sky-400");
}

export function snapSelectedTaskOrbit(phase) {
    const getTargetIds = window.getActiveTargetTaskIds;
    const targetIds = (typeof getTargetIds === 'function') ? getTargetIds() : (window.selectedTaskIds ? Array.from(window.selectedTaskIds) : []);
    if (targetIds.length === 0) {
        showToast("Select a satellite on canvas first, then press 1, 2, or 3.", "fa-hand-pointer", "text-amber-400");
        return;
    }
    if (typeof window.batchMovePhase === 'function') {
        window.batchMovePhase(phase, targetIds);
    }
}

export function toggleSelectedTaskCompletion() {
    const selectedTaskIds = window.selectedTaskIds || new Set();
    if (selectedTaskIds.size === 0) return;
    const allDone = Array.from(selectedTaskIds).every(id => {
        const t = state.tasks.find(x => x.id === id);
        return t && t.status === 'Completed';
    });
    if (typeof window.batchToggleStatus === 'function') {
        window.batchToggleStatus(allDone ? 'In Progress' : 'Completed');
    }
}

export function openSelectedTaskInspector() {
    const selectedTaskIds = window.selectedTaskIds || new Set();
    if (selectedTaskIds.size === 0) {
        showToast("Click an Orbiter first (or press J/K), then press Enter.", "fa-hand-pointer", "text-amber-400");
        return;
    }
    const firstId = Array.from(selectedTaskIds)[0];
    const target = state.tasks.find(t => t.id === firstId);
    if (target && typeof window.openInspector === 'function') {
        window.openInspector(target, 'task');
    }
}

export function openSelectedTaskQuickHUD() {
    const getTargetIds = (typeof window !== 'undefined') ? window.getActiveTargetTaskIds : null;
    const targetIds = (typeof getTargetIds === 'function')
        ? getTargetIds()
        : (window.selectedTaskIds ? Array.from(window.selectedTaskIds) : []);
    if (targetIds.length === 0) {
        showToast("Click an Orbiter first (or press J/K), then press Space.", "fa-hand-pointer", "text-amber-400");
        return;
    }
    const firstId = targetIds[0];
    const target = state.tasks.find(t => t.id === firstId);
    if (!target) return;

    let screenX = window.innerWidth / 2;
    let screenY = window.innerHeight / 2;

    if (!window.isListView && window.svg && window.d3Zoom && target.x !== undefined && target.y !== undefined && typeof d3 !== 'undefined') {
        try {
            const transform = d3.zoomTransform(window.svg.node());
            screenX = transform.applyX(target.x);
            screenY = transform.applyY(target.y);
        } catch (e) {
            // Fallback to center screen
        }
    }

    if (typeof window.openRadialMenu === 'function') {
        window.openRadialMenu(target, 'task', screenX, screenY);
    }
}

export function isShortcutsOpen() {
    return typeof window !== 'undefined' && typeof window.isPaletteOpen === 'function' ? window.isPaletteOpen() : false;
}

export function openShortcutsModal() {
    if (typeof window !== 'undefined' && typeof window.openCommandPalette === 'function') {
        window.openCommandPalette();
    }
}

export function closeShortcutsModal() {
    if (typeof window !== 'undefined' && typeof window.closeCommandPalette === 'function') {
        window.closeCommandPalette();
    }
    if (document.activeElement && document.activeElement !== document.body && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
    }
}

export function toggleShortcutsModal() {
    if (typeof window !== 'undefined' && typeof window.toggleCommandPalette === 'function') {
        window.toggleCommandPalette();
    }
}

export function isTypingContext(target) {
    if (!target) return false;
    const tag = (target.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY') return true;
    if (target.isContentEditable) return true;
    if (typeof target.closest === 'function' && target.closest('input, textarea, select, button, a[href], summary, [contenteditable="true"], [role="button"], [role="menuitem"], [role="option"]')) {
        return true;
    }
    return false;
}

export function isAnyModalOpen() {
    if (typeof window.isPaletteOpen === 'function' && window.isPaletteOpen()) return true;
    if (isShortcutsOpen()) return true;
    const modalIds = [
        'inspector-panel',
        'workflow-settings-modal', 'sprint-modal', 'dashboard-modal',
        'briefing-modal', 'ai-settings-modal', 'backup-modal',
        'vault-modal', 'workspace-manager-modal', 'theme-studio-modal',
        'delete-confirm-modal', 'celestial-prompt-modal',
        'github-settings-modal', 'restore-confirm-modal',
        'oei-help-modal', 'value-help-modal', 'git-conflict-modal'
    ];
    for (const id of modalIds) {
        const el = document.getElementById(id);
        if (el && !el.classList.contains('hidden')) return true;
    }
    return false;
}

if (typeof window !== "undefined") {
    window.focusWorkspaceSearch = focusWorkspaceSearch;
    window.cycleSelectedTask = cycleSelectedTask;
    window.snapSelectedTaskOrbit = snapSelectedTaskOrbit;
    window.toggleSelectedTaskCompletion = toggleSelectedTaskCompletion;
    window.openSelectedTaskInspector = openSelectedTaskInspector;
    window.openSelectedTaskQuickHUD = openSelectedTaskQuickHUD;
    window.openShortcutsModal = openShortcutsModal;
    window.closeShortcutsModal = closeShortcutsModal;
    window.toggleShortcutsModal = toggleShortcutsModal;
    window.isShortcutsOpen = isShortcutsOpen;
    window.isTypingContext = isTypingContext;
    window.isAnyModalOpen = isAnyModalOpen;
}

export default {
    focusWorkspaceSearch,
    cycleSelectedTask,
    snapSelectedTaskOrbit,
    toggleSelectedTaskCompletion,
    openSelectedTaskInspector,
    openSelectedTaskQuickHUD,
    openShortcutsModal,
    closeShortcutsModal,
    toggleShortcutsModal,
    isShortcutsOpen,
    isTypingContext,
    isAnyModalOpen
};
