/**
 * Apogee Theme Engine: CSS Variable Injection & Palette Synchronization.
 */

import { palettes } from './palettes.js';
import { escapeHtml, hexToRgba, getContrastColor, lightenOrDarkenColor } from '../core/utils.js';
import { state } from '../core/state.js';

export function getCustomThemes() {
    let localThemes = {};
    try {
        const stored = localStorage.getItem('apogee_custom_themes');
        if (stored) {
            const parsed = JSON.parse(stored);
            if (parsed && typeof parsed === 'object') localThemes = parsed;
        }
    } catch (e) {
        console.error("Error reading custom themes:", e);
    }
    const wsThemes = (state && state.customThemes && typeof state.customThemes === 'object') ? state.customThemes : {};
    return { ...localThemes, ...wsThemes };
}

export function saveCustomThemes(themesObj) {
    try {
        const next = (themesObj && typeof themesObj === 'object') ? themesObj : {};
        localStorage.setItem('apogee_custom_themes', JSON.stringify(next));
        if (state) state.customThemes = { ...next };
        syncPalettesWithCustomThemes();
        if (typeof window !== 'undefined' && typeof window.saveWorkspace === 'function') {
            window.saveWorkspace();
        }
    } catch (e) {
        console.error("Error saving custom themes:", e);
    }
    populateThemeDropdown();
    if (typeof window.renderThemeStudioCards === 'function') {
        window.renderThemeStudioCards();
    }
}

export function syncPalettesWithCustomThemes() {
    const custom = getCustomThemes();
    Object.keys(custom).forEach(k => {
        palettes[k] = custom[k];
    });
}

export function getAllThemes() {
    syncPalettesWithCustomThemes();
    return { ...palettes, ...getCustomThemes() };
}

export function applyTheme(themeId, shouldSave = true) {
    const allThemes = getAllThemes();
    const t = allThemes[themeId] || allThemes.default || palettes.default;
    state.theme = t.id || themeId || 'default';
    try {
        localStorage.setItem('apogee_preferred_theme', state.theme);
    } catch (e) {}

    const accent = t.accent || t.core || '#38bdf8';
    const accentHover = t.accentHover || lightenOrDarkenColor(accent, 20);
    const accentDim = t.accentDim || hexToRgba(accent, 0.2);
    const accentBorder = t.accentBorder || hexToRgba(accent, 0.45);
    const accentContrast = t.accentContrast || getContrastColor(accent);
    const inputBg = t.inputBg || hexToRgba(t.bg || '#0f172a', 0.9);
    const inputBorder = t.inputBorder || t.border || 'rgba(51, 65, 85, 0.8)';
    const modalBg = t.modalBg || t.sidebar || 'rgba(15, 23, 42, 0.98)';
    const modalHeader = t.modalHeader || t.cardHeader || 'rgba(30, 41, 59, 0.9)';
    const modalCard = t.modalCard || t.card || 'rgba(30, 41, 59, 0.55)';

    const bgHex = t.bg || '#0f172a';
    const isLightBg = getContrastColor(bgHex) === '#0f172a';
    const textCol = t.text || (isLightBg ? '#0f172a' : '#f8fafc');
    const textMutedCol = t.textMuted || (isLightBg ? '#475569' : '#94a3b8');

    const root = document.documentElement;
    root.style.colorScheme = isLightBg ? 'light' : 'dark';
    root.style.setProperty('--theme-bg', bgHex);
    root.style.setProperty('--theme-surface', t.sidebar || (isLightBg ? 'rgba(248, 250, 252, 0.96)' : 'rgba(15, 23, 42, 0.95)'));
    root.style.setProperty('--theme-sidebar', t.sidebar || (isLightBg ? 'rgba(241, 245, 249, 0.96)' : 'rgba(15, 23, 42, 0.95)'));
    root.style.setProperty('--theme-card', t.card || (isLightBg ? 'rgba(226, 232, 240, 0.6)' : 'rgba(30, 41, 59, 0.45)'));
    root.style.setProperty('--theme-card-header', t.cardHeader || (isLightBg ? 'rgba(226, 232, 240, 0.85)' : 'rgba(30, 41, 59, 0.6)'));
    root.style.setProperty('--theme-card-header-hover', t.cardHeaderHover || (isLightBg ? 'rgba(203, 213, 225, 0.8)' : 'rgba(51, 65, 85, 0.5)'));
    root.style.setProperty('--theme-border', t.border || (isLightBg ? 'rgba(148, 163, 184, 0.5)' : 'rgba(51, 65, 85, 0.7)'));
    root.style.setProperty('--theme-border-hover', t.borderHover || t.border || (isLightBg ? 'rgba(100, 116, 139, 0.7)' : 'rgba(71, 85, 105, 0.9)'));
    root.style.setProperty('--theme-accent', accent);
    root.style.setProperty('--theme-accent-hover', accentHover);
    root.style.setProperty('--theme-accent-dim', accentDim);
    root.style.setProperty('--theme-accent-border', accentBorder);
    root.style.setProperty('--theme-accent-contrast', accentContrast);
    root.style.setProperty('--theme-input-bg', inputBg);
    root.style.setProperty('--theme-input-border', inputBorder);
    root.style.setProperty('--theme-text', textCol);
    root.style.setProperty('--theme-text-muted', textMutedCol);
    root.style.setProperty('--orbit-inner', t.inner || '#0ea5e9');
    root.style.setProperty('--orbit-middle', t.middle || '#fbbf24');
    root.style.setProperty('--orbit-outer', t.outer || '#64748b');
    root.style.setProperty('--core-stroke', t.core || accent);
    root.style.setProperty('--core-glow', t.coreGlow || hexToRgba(t.core || accent, 0.45));
    root.style.setProperty('--core-fill', t.coreFill || bgHex);
    root.style.setProperty('--topbar-bg', t.sidebar || (isLightBg ? 'rgba(241, 245, 249, 0.92)' : 'rgba(15, 23, 42, 0.85)'));
    root.style.setProperty('--modal-bg', modalBg);
    root.style.setProperty('--modal-header', modalHeader);
    root.style.setProperty('--modal-card', modalCard);
    root.style.setProperty('--badge-bg', t.badgeBg || t.cardHeader || (isLightBg ? 'rgba(226, 232, 240, 0.9)' : 'rgba(15, 23, 42, 0.85)'));
    root.style.setProperty('--badge-text', t.badgeText || textCol);
    if (document.body) {
        document.body.setAttribute('data-theme', state.theme);
        document.body.setAttribute('data-theme-mode', isLightBg ? 'light' : 'dark');
    }

    // Sync select element
    const themeSelect = document.getElementById('theme-select');
    if (themeSelect && themeSelect.value !== state.theme) {
        themeSelect.value = state.theme;
    }

    // Update mini-preview swatch chips in Workspace Settings
    updateThemePreviewUI(t);

    // Update Theme Studio active highlights if modal is open
    if (typeof window.updateThemeStudioActiveUI === 'function') {
        window.updateThemeStudioActiveUI();
    }

    const footerActive = document.getElementById('modal-footer-active-theme');
    if (footerActive) footerActive.textContent = t.name || t.id;

    if (shouldSave && typeof window.saveWorkspace === 'function') {
        window.saveWorkspace();
    }

    // Smoothly update existing D3 nodes without full resets
    if (typeof d3 !== 'undefined') {
        d3.selectAll('.core-node').attr('stroke', d => {
            if (d.status === 'Completed') return '#10b981';
            if (d.status === 'Blocked') return '#ef4444';
            if (d.status === 'On Hold') return '#64748b';
            if (typeof window.getUrgencyClass === 'function' && window.getUrgencyClass(d)) return null; 
            return t.core || accent;
        }).attr('fill', t.coreFill || t.bg || '#0f172a');

        d3.selectAll('circle.task-node').attr('fill', d => {
            if (typeof window.getTaskDecayInfo === 'function') {
                const decay = window.getTaskDecayInfo(d);
                if (decay.isDecayed) return decay.isExtreme ? '#0f172a' : '#1e1b4b';
            }
            if (d.status === 'On Hold') return '#334155';
            if (typeof window.isTaskBlocked === 'function' && window.isTaskBlocked(d) && d.status !== 'Completed' && d.status !== 'Cancelled' && d.status !== 'Blocked') return '#334155';
            return t[d.phase] || '#0ea5e9';
        }).attr('stroke', d => {
            if (d.status === 'Completed') return '#10b981';
            if (d.status === 'Blocked') return '#ef4444';
            if (d.status === 'On Hold') return '#64748b';
            return t.taskStroke || accent;
        });

        d3.selectAll('.node-label')
            .attr('fill', textCol)
            .style('stroke', bgHex);
    }

    // Refresh charts if active
    if (typeof window.velocityTierChartInstance !== 'undefined' && window.velocityTierChartInstance && typeof window.renderOrbitalFlowTab === 'function') {
        window.renderOrbitalFlowTab();
    }
    if (typeof window.crewCategoryChartInstance !== 'undefined' && window.crewCategoryChartInstance && typeof window.renderCrewConstellationTab === 'function') {
        window.renderCrewConstellationTab();
    }
    if (typeof window.sprintBurndownChartInstance !== 'undefined' && window.sprintBurndownChartInstance && typeof window.renderSprintBurndownChart === 'function') {
        window.renderSprintBurndownChart();
    }

    if (typeof window.isListView !== 'undefined' && window.isListView && typeof window.renderListView === 'function') {
        window.renderListView();
    }
}

export function updateThemePreviewUI(t) {
    const nameEl = document.getElementById('theme-active-name');
    if (nameEl) nameEl.textContent = t.name || t.id;
    const dotBg = document.getElementById('theme-preview-dot-bg');
    if (dotBg) dotBg.style.backgroundColor = t.bg || '#0f172a';
    const dotCore = document.getElementById('theme-dot-core');
    if (dotCore) dotCore.style.backgroundColor = t.core || '#38bdf8';
    const dotInner = document.getElementById('theme-dot-inner');
    if (dotInner) dotInner.style.backgroundColor = t.inner || '#0ea5e9';
    const dotMiddle = document.getElementById('theme-dot-middle');
    if (dotMiddle) dotMiddle.style.backgroundColor = t.middle || '#fbbf24';
    const dotOuter = document.getElementById('theme-dot-outer');
    if (dotOuter) dotOuter.style.backgroundColor = t.outer || '#64748b';
}

export function buildGroupedThemeOptionsHtml() {
    syncPalettesWithCustomThemes();
    const allThemes = getAllThemes();

    const studioGroup = [];
    const neuroGroup = [];
    const customGroup = [];

    Object.values(allThemes).forEach(t => {
        const opt = `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`;
        if (t.category === 'Custom Themes' || t.isCustom) {
            customGroup.push(opt);
        } else if (t.category === 'Cosmic Studio') {
            studioGroup.push(opt);
        } else {
            neuroGroup.push(opt);
        }
    });

    let html = '';
    if (studioGroup.length > 0) {
        html += `<optgroup label="Cosmic Studio Presets">${studioGroup.join('')}</optgroup>`;
    }
    if (neuroGroup.length > 0) {
        html += `<optgroup label="Neurodivergent & Sensory">${neuroGroup.join('')}</optgroup>`;
    }
    if (customGroup.length > 0) {
        html += `<optgroup label="Custom Themes">${customGroup.join('')}</optgroup>`;
    }
    return html;
}

export function populateThemeDropdown() {
    const select = document.getElementById('theme-select');
    if (!select) return;
    select.innerHTML = buildGroupedThemeOptionsHtml();
    select.value = state.theme || 'default';
}

// Global window registration
if (typeof window !== 'undefined') {
    window.palettes = palettes;
    window.getCustomThemes = getCustomThemes;
    window.saveCustomThemes = saveCustomThemes;
    window.syncPalettesWithCustomThemes = syncPalettesWithCustomThemes;
    window.getAllThemes = getAllThemes;
    window.applyTheme = applyTheme;
    window.updateThemePreviewUI = updateThemePreviewUI;
    window.buildGroupedThemeOptionsHtml = buildGroupedThemeOptionsHtml;
    window.populateThemeDropdown = populateThemeDropdown;
}

export default {
    getCustomThemes,
    saveCustomThemes,
    syncPalettesWithCustomThemes,
    getAllThemes,
    applyTheme,
    updateThemePreviewUI,
    buildGroupedThemeOptionsHtml,
    populateThemeDropdown
};
