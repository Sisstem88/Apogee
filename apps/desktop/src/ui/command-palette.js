/**
 * Universal Command Palette (Ctrl+K / Cmd+K).
 * Spotlight action modal for searching tasks, executing operations, and navigating.
 */

import { state } from "../core/state.js";
import { escapeHtml, showToast } from "../core/utils.js";
import { isDesktopApp } from "../bridge/platform.js";
import { getCommandPaletteItems } from "./commands-registry.js";

let paletteResults = [];
let paletteSelectedIndex = 0;
let activePaletteCategory = 'all';

function isPaletteOpen() {
    const modal = document.getElementById('command-palette-modal');
    return modal && !modal.classList.contains('hidden');
}

function isShortcutsOpen() {
    return isPaletteOpen();
}

let lastPaletteToggleTime = 0;
let lastPaletteOpenTime = 0;

function syncPaletteCategoryButtons() {
    ['all', 'actions', 'views', 'jump'].forEach(cat => {
        const btn = document.getElementById(`cmd-cat-${cat}`);
        if (!btn) return;
        const isActive = cat === activePaletteCategory;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
}

function setCommandPaletteCategory(cat) {
    activePaletteCategory = ['all', 'actions', 'views', 'jump'].includes(cat) ? cat : 'all';
    paletteSelectedIndex = 0;
    syncPaletteCategoryButtons();
    const input = document.getElementById('command-palette-input');
    updateCommandPaletteResults(input ? input.value : '');
    if (input) input.focus();
}

function openCommandPalette() {
    const modal = document.getElementById('command-palette-modal');
    const input = document.getElementById('command-palette-input');
    if (!modal || !input) return;
    const now = Date.now();
    lastPaletteOpenTime = now;
    lastPaletteToggleTime = now;
    modal.classList.remove('hidden');
    input.value = '';
    paletteSelectedIndex = 0;
    activePaletteCategory = 'all';
    syncPaletteCategoryButtons();
    try {
        updateCommandPaletteResults('');
    } catch (err) {
        console.error("Command palette population error:", err);
    }
    setTimeout(() => {
        try { input.focus(); } catch (e) { }
    }, 30);
}

function closeCommandPalette() {
    const modal = document.getElementById('command-palette-modal');
    if (!modal || modal.classList.contains('hidden')) return;
    lastPaletteToggleTime = Date.now();
    modal.classList.add('hidden');
    const input = document.getElementById('command-palette-input');
    if (input && typeof input.blur === 'function') input.blur();
}

function toggleCommandPalette() {
    const now = Date.now();
    if (now - lastPaletteToggleTime < 350) return; // Prevent rapid debounce / bounce
    if (isPaletteOpen()) {
        closeCommandPalette();
    } else {
        openCommandPalette();
    }
}

function updateCommandPaletteResults(rawQuery) {
    const q = (rawQuery || '').trim().toLowerCase();
    const resultsContainer = document.getElementById('command-palette-results');
    if (!resultsContainer) return;

    const baseCommands = getCommandPaletteItems();
    const byCategory = activePaletteCategory === 'all'
        ? baseCommands
        : baseCommands.filter(c => c.group === activePaletteCategory);

    let filtered = [];
    if (!q) {
        filtered = byCategory;
    } else {
        filtered = byCategory.filter(c =>
            c.title.toLowerCase().includes(q) ||
            c.category.toLowerCase().includes(q) ||
            (c.subtitle && c.subtitle.toLowerCase().includes(q)) ||
            (c.shortcut && c.shortcut.toLowerCase().includes(q))
        );
    }

    paletteResults = filtered;
    if (paletteSelectedIndex >= paletteResults.length) {
        paletteSelectedIndex = Math.max(0, paletteResults.length - 1);
    }

    renderCommandPaletteRows();
}


function renderCommandPaletteRows() {
    const container = document.getElementById('command-palette-results');
    if (!container) return;

    if (paletteResults.length === 0) {
        container.innerHTML = `
                    <div class="py-12 flex flex-col items-center justify-center text-center text-slate-500">
                        <i class="fa-solid fa-satellite-dish text-3xl mb-2.5 opacity-40"></i>
                        <p class="text-xs font-medium">No matching commands, satellites, or cores found</p>
                        <p class="text-[11px] text-slate-600 mt-0.5">Try searching for "view", "sprint", "orbit", or a task title</p>
                    </div>
                `;
        return;
    }

    let html = '';
    let currentCategory = null;

    paletteResults.forEach((item, index) => {
        if (item.category !== currentCategory) {
            currentCategory = item.category;
            html += `
                        <div class="px-3 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 select-none">
                            ${escapeHtml(currentCategory)}
                        </div>
                    `;
        }

        const isSelected = index === paletteSelectedIndex;
        const activeClasses = isSelected
            ? 'bg-sky-500/15 border-sky-500/40 text-white shadow-sm'
            : 'border-transparent text-slate-300 hover:bg-slate-800/70 hover:text-white';

        html += `
                    <div class="cmd-palette-item flex items-center justify-between px-2.5 py-1.5 rounded-lg border transition-all cursor-pointer select-none ${activeClasses}"
                        data-index="${index}"
                        onmouseenter="setPaletteIndex(${index})"
                        onclick="executePaletteItemIndex(${index})">
                        <div class="flex items-center gap-2.5 min-w-0">
                            <div class="w-6 h-6 rounded-md bg-slate-800/90 border border-slate-700/60 flex items-center justify-center shrink-0 text-[11px]">
                                <i class="fa-solid ${item.icon || 'fa-bolt'} ${item.iconColor || 'text-sky-400'}"></i>
                            </div>
                            <div class="min-w-0">
                                <div class="text-xs font-semibold truncate ${isSelected ? 'text-sky-200' : 'text-slate-200'}">
                                    ${escapeHtml(item.title)}
                                </div>
                                ${item.subtitle ? `<div class="text-[10px] text-slate-400 truncate">${escapeHtml(item.subtitle)}</div>` : ''}
                            </div>
                        </div>
                        <div class="shrink-0 ml-3 flex items-center gap-1.5">
                            ${item.shortcut ? `<kbd class="px-1.5 py-0.5 text-[10px] font-mono font-medium text-slate-400 bg-slate-800/90 border border-slate-700/80 rounded">${escapeHtml(item.shortcut)}</kbd>` : ''}
                            ${isSelected ? `<i class="fa-solid fa-arrow-turn-down text-[10px] text-sky-400 ml-1"></i>` : ''}
                        </div>
                    </div>
                `;
    });

    container.innerHTML = html;

    const activeEl = container.querySelector(`[data-index="${paletteSelectedIndex}"]`);
    if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest' });
    }
}

function setPaletteIndex(index) {
    paletteSelectedIndex = index;
    const items = document.querySelectorAll('.cmd-palette-item');
    items.forEach(el => {
        const idx = parseInt(el.getAttribute('data-index'));
        if (idx === paletteSelectedIndex) {
            el.className = "cmd-palette-item flex items-center justify-between px-3 py-2 rounded-xl border transition-all cursor-pointer select-none bg-sky-500/15 border-sky-500/40 text-white shadow-sm";
        } else {
            el.className = "cmd-palette-item flex items-center justify-between px-3 py-2 rounded-xl border transition-all cursor-pointer select-none border-transparent text-slate-300 hover:bg-slate-800/70 hover:text-white";
        }
    });
}

function navigatePalette(direction) {
    if (paletteResults.length === 0) return;
    paletteSelectedIndex = (paletteSelectedIndex + direction + paletteResults.length) % paletteResults.length;
    renderCommandPaletteRows();
}

function executePaletteItemIndex(index) {
    if (index >= 0 && index < paletteResults.length) {
        const item = paletteResults[index];
        closeCommandPalette();
        if (typeof item.action === 'function') {
            item.action();
        }
    }
}

function executePaletteSelected() {
    executePaletteItemIndex(paletteSelectedIndex);
}

// Global exports for inline HTML attributes

if (typeof window !== "undefined") {
    window.isPaletteOpen = isPaletteOpen;
    window.openCommandPalette = openCommandPalette;
    window.closeCommandPalette = closeCommandPalette;
    window.toggleCommandPalette = toggleCommandPalette;
    window.setCommandPaletteCategory = setCommandPaletteCategory;
    window.updateCommandPaletteResults = updateCommandPaletteResults;
    window.renderCommandPaletteRows = renderCommandPaletteRows;
    window.setPaletteIndex = setPaletteIndex;
    window.navigatePalette = navigatePalette;
    window.executePaletteItemIndex = executePaletteItemIndex;
    window.executePaletteSelected = executePaletteSelected;
}

export {
    isPaletteOpen,
    openCommandPalette,
    closeCommandPalette,
    toggleCommandPalette,
    setCommandPaletteCategory,
    updateCommandPaletteResults,
    renderCommandPaletteRows,
    setPaletteIndex,
    navigatePalette,
    executePaletteItemIndex,
    executePaletteSelected
};
