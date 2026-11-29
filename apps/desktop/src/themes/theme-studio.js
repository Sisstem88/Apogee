/**
 * Theme Studio Modal, Custom Theme Builder & TOML Palette Parser.
 */

import { palettes } from "./palettes.js";
import { 
    getCustomThemes, 
    saveCustomThemes, 
    getAllThemes, 
    applyTheme, 
    buildGroupedThemeOptionsHtml,
    populateThemeDropdown,
    syncPalettesWithCustomThemes
} from "./theme-engine.js";
import { escapeHtml, showToast, hexToRgba } from "../core/utils.js";
import { state } from "../core/state.js";

        function sanitizeCssColor(colorStr, fallback = '#0f172a') {
            if (!colorStr || typeof colorStr !== 'string') return fallback;
            const c = colorStr.trim();
            if (/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(c)) return c;
            if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0?\.\d+|1(?:\.0+)?|0))?\s*\)$/i.test(c)) return c;
            return fallback;
        }

        function colorToHex(colorStr, fallback = '#181b22') {
            if (!colorStr || typeof colorStr !== 'string') return fallback;
            const c = colorStr.trim();
            if (/^#[0-9a-fA-F]{6}$/.test(c)) return c.toLowerCase();
            if (/^#[0-9a-fA-F]{3}$/.test(c)) {
                return ('#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3]).toLowerCase();
            }
            const rgbaMatch = c.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i);
            if (rgbaMatch) {
                const toHex = n => Math.max(0, Math.min(255, parseInt(n, 10))).toString(16).padStart(2, '0');
                return `#${toHex(rgbaMatch[1])}${toHex(rgbaMatch[2])}${toHex(rgbaMatch[3])}`;
            }
            return fallback;
        }

        function populateBuilderPresetSelect(selectedId = null) {
            const select = document.getElementById('builder-preset-select');
            if (!select) return;
            select.innerHTML = buildGroupedThemeOptionsHtml();
            const target = selectedId || state.theme || 'default';
            if (Array.from(select.options).some(o => o.value === target)) {
                select.value = target;
            }
        }

        function openThemeStudioModal() {
            const modal = document.getElementById('theme-studio-modal');
            if (!modal) return;
            modal.classList.remove('hidden');
            populateThemeDropdown();
            populateBuilderPresetSelect(state.theme || 'default');
            renderThemeStudioCards(currentThemeCategoryFilter);
            renderCustomThemeBuilderPreview();
            const footerActive = document.getElementById('modal-footer-active-theme');
            const currentT = getAllThemes()[state.theme] || palettes.default;
            if (footerActive) footerActive.textContent = currentT.name;
        }

        function closeThemeStudioModal() {
            const modal = document.getElementById('theme-studio-modal');
            if (modal) modal.classList.add('hidden');
        }

        function switchThemeStudioTab(tab) {
            const normalizedTab = tab === 'omarchy' ? 'toml' : tab;
            const tabs = ['browse', 'custom', 'toml'];
            tabs.forEach(t => {
                const btn = document.getElementById(`theme-tab-${t}`);
                const panel = document.getElementById(`theme-panel-${t}`);
                if (btn) {
                    if (t === normalizedTab) {
                        btn.className = "px-3 py-1.5 rounded-lg text-xs font-bold transition-all bg-sky-500/20 text-sky-400 border border-sky-500/40 flex items-center gap-1.5";
                    } else {
                        btn.className = "px-3 py-1.5 rounded-lg text-xs font-semibold transition-all text-slate-400 hover:text-white hover:bg-slate-800/80 border border-transparent flex items-center gap-1.5";
                    }
                }
                if (panel) {
                    if (t === normalizedTab) panel.classList.remove('hidden');
                    else panel.classList.add('hidden');
                }
            });

            if (normalizedTab === 'custom') {
                populateBuilderPresetSelect(state.theme || 'default');
                const editingId = document.getElementById('custom-theme-id')?.value;
                const currentName = document.getElementById('custom-theme-name')?.value?.trim();
                if (!editingId && !currentName) {
                    loadStartingPresetIntoBuilder(state.theme || 'default', { silent: true });
                } else {
                    renderCustomThemeBuilderPreview();
                }
            }
        }

        let currentThemeCategoryFilter = 'all';

        function filterThemeCards(category) {
            const normalizedCategory = category === 'omarchy' ? 'presets' : category;
            currentThemeCategoryFilter = normalizedCategory;
            const filterBtns = {
                all: document.getElementById('theme-filter-all'),
                presets: document.getElementById('theme-filter-presets'),
                neuro: document.getElementById('theme-filter-neuro'),
                custom: document.getElementById('theme-filter-custom')
            };
            Object.keys(filterBtns).forEach(k => {
                const b = filterBtns[k];
                if (!b) return;
                if (k === normalizedCategory) {
                    b.className = "text-[11px] font-bold px-2.5 py-1 rounded-md bg-sky-500/20 text-sky-400 border border-sky-500/40";
                } else {
                    b.className = "text-[11px] font-semibold px-2.5 py-1 rounded-md bg-slate-800/80 text-slate-400 border border-slate-700 hover:text-white";
                }
            });
            renderThemeStudioCards(normalizedCategory);
        }

        function renderThemeStudioCards(category = 'all') {
            const container = document.getElementById('theme-cards-grid');
            if (!container) return;

            const allThemes = getAllThemes();
            let list = Object.values(allThemes);

            if (category === 'presets' || category === 'omarchy') {
                list = list.filter(t => t.category === 'Cosmic Studio');
            } else if (category === 'neuro') {
                list = list.filter(t => t.category === 'Neurodivergent & Sensory');
            } else if (category === 'custom') {
                list = list.filter(t => t.category === 'Custom Themes' || t.isCustom);
            }

            if (list.length === 0) {
                container.innerHTML = `<div class="col-span-full py-10 text-center text-slate-500 text-xs italic">No themes found in this category. Click "+ New Custom Theme" to create one!</div>`;
                return;
            }

            container.innerHTML = list.map(t => {
                const isActive = (state.theme === t.id);
                const isCustom = (t.category === 'Custom Themes' || t.isCustom);

                const activeBorder = isActive ? 'border-sky-400 ring-2 ring-sky-400/30 bg-slate-800/90' : 'border-slate-700/70 bg-slate-900/60 hover:border-slate-600 hover:bg-slate-800/60';
                
                let badgeHtml = '';
                if (isActive) {
                    badgeHtml = `<span class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-sky-500 text-slate-950 uppercase tracking-wider flex items-center gap-1 shrink-0"><i class="fa-solid fa-check text-[8px]"></i> Active</span>`;
                } else if (isCustom) {
                    badgeHtml = `<span class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-purple-950/80 text-purple-300 border border-purple-700/50 uppercase tracking-wider shrink-0">Custom</span>`;
                } else if (t.category === 'Cosmic Studio') {
                    badgeHtml = `<span class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-950/80 text-amber-300 border border-amber-700/50 uppercase tracking-wider shrink-0">Cosmic</span>`;
                } else {
                    badgeHtml = `<span class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-800 text-slate-400 border border-slate-700 uppercase tracking-wider shrink-0">Sensory</span>`;
                }

                let customActions = '';
                const safeId = escapeHtml(t.id);
                if (isCustom) {
                    customActions = `
                        <div class="flex items-center gap-1 ml-auto">
                            <button type="button" data-theme-action="edit" data-theme-id="${safeId}" class="theme-card-action-btn w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-sky-300 flex items-center justify-center text-[10px] transition-colors" title="Edit Custom Theme">
                                <i class="fa-solid fa-pen"></i>
                            </button>
                            <button type="button" data-theme-action="delete" data-theme-id="${safeId}" class="theme-card-action-btn w-6 h-6 rounded bg-slate-800 hover:bg-rose-900/60 text-slate-400 hover:text-rose-300 flex items-center justify-center text-[10px] transition-colors" title="Delete Custom Theme">
                                <i class="fa-solid fa-trash"></i>
                            </button>
                        </div>
                    `;
                }

                const bgCol = sanitizeCssColor(t.bg, '#0f172a');
                const coreCol = sanitizeCssColor(t.core, '#38bdf8');
                const innerCol = sanitizeCssColor(t.inner, '#0ea5e9');
                const midCol = sanitizeCssColor(t.middle, '#fbbf24');
                const outCol = sanitizeCssColor(t.outer, '#64748b');

                return `
                    <div data-theme-card-id="${safeId}" class="theme-studio-card p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between group shadow-sm ${activeBorder}" id="theme-card-${safeId}">
                        <div>
                            <div class="flex items-center justify-between gap-2 mb-1.5">
                                <span class="font-bold text-xs text-white group-hover:text-sky-300 transition-colors truncate">${escapeHtml(t.name)}</span>
                                ${badgeHtml}
                            </div>
                            <p class="text-[11px] text-slate-400 line-clamp-2 mb-3 leading-relaxed">${escapeHtml(t.desc || 'Orbital color palette')}</p>
                        </div>

                        <div>
                            <!-- Color Swatch Strip -->
                            <div class="p-2 rounded-lg bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-1.5">
                                <div class="flex items-center gap-1.5">
                                    <div class="w-5 h-5 rounded-md border border-white/20 shadow-inner flex items-center justify-center text-[9px] text-white/70" style="background:${bgCol}" title="Background">
                                        <i class="fa-solid fa-expand text-[7px]"></i>
                                    </div>
                                    <div class="w-5 h-5 rounded-md border border-white/20 shadow-inner flex items-center justify-center text-[9px] text-white/70" style="background:${coreCol}" title="Core">
                                        <i class="fa-solid fa-anchor text-[7px]"></i>
                                    </div>
                                </div>
                                
                                <div class="flex items-center gap-1">
                                    <span class="w-3.5 h-3.5 rounded-full border border-black/40 shadow-sm" style="background:${innerCol}" title="Phase 1 (Inner)"></span>
                                    <span class="w-3.5 h-3.5 rounded-full border border-black/40 shadow-sm" style="background:${midCol}" title="Phase 2 (Middle)"></span>
                                    <span class="w-3.5 h-3.5 rounded-full border border-black/40 shadow-sm" style="background:${outCol}" title="Phase 3 (Outer)"></span>
                                </div>

                                ${customActions}
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
            if (!container._delegatedThemeClick) {
                container._delegatedThemeClick = true;
                container.addEventListener('click', (e) => {
                    const actionBtn = e.target.closest('.theme-card-action-btn');
                    if (actionBtn) {
                        e.stopPropagation();
                        const tid = actionBtn.dataset.themeId;
                        if (actionBtn.dataset.themeAction === 'edit') editCustomTheme(tid);
                        else if (actionBtn.dataset.themeAction === 'delete') deleteCustomTheme(tid);
                        return;
                    }
                    const card = e.target.closest('.theme-studio-card');
                    if (card) {
                        const tid = card.dataset.themeCardId;
                        const target = getAllThemes()[tid];
                        if (target) {
                            applyTheme(tid);
                            showToast(`Applied theme: ${target.name}`, 'fa-palette', 'text-pink-400');
                        }
                    }
                });
            }
        }

        function updateThemeStudioActiveUI() {
            const container = document.getElementById('theme-cards-grid');
            if (container && !container.classList.contains('hidden')) {
                renderThemeStudioCards(currentThemeCategoryFilter);
            }
        }

        function syncThemeColorInput(part, value) {
            if (!value) return;
            let val = value.trim();
            if (!val.startsWith('#') && /^[0-9a-fA-F]{6}$/.test(val)) val = '#' + val;

            const colorInput = document.getElementById(`custom-color-${part}`);
            const hexInput = document.getElementById(`custom-hex-${part}`);
            const previewDot = document.getElementById(`picker-preview-${part}`);

            if (colorInput && colorInput.value !== val && /^#[0-9a-fA-F]{6}$/.test(val)) colorInput.value = val;
            if (hexInput && hexInput.value !== val) hexInput.value = val;
            if (previewDot) previewDot.style.backgroundColor = val;

            renderCustomThemeBuilderPreview();
        }

        function renderCustomThemeBuilderPreview() {
            const inner = document.getElementById('custom-color-inner')?.value || '#0ea5e9';
            const middle = document.getElementById('custom-color-middle')?.value || '#fbbf24';
            const outer = document.getElementById('custom-color-outer')?.value || '#64748b';
            const core = document.getElementById('custom-color-core')?.value || '#38bdf8';
            const bg = document.getElementById('custom-color-bg')?.value || '#0f172a';
            const name = document.getElementById('custom-theme-name')?.value || 'Preview Theme';

            const nameEl = document.getElementById('builder-preview-name');
            if (nameEl) nameEl.textContent = name;

            const previewBox = document.getElementById('custom-builder-preview-box');
            if (previewBox) {
                previewBox.style.backgroundColor = bg;
            }

            // Rings
            const rInner = document.getElementById('prev-ring-inner');
            if (rInner) rInner.setAttribute('stroke', inner);
            const rMiddle = document.getElementById('prev-ring-middle');
            if (rMiddle) rMiddle.setAttribute('stroke', middle);
            const rOuter = document.getElementById('prev-ring-outer');
            if (rOuter) rOuter.setAttribute('stroke', outer);

            // Core
            const cGlow = document.getElementById('prev-core-glow');
            if (cGlow) {
                cGlow.setAttribute('stroke', core);
                cGlow.setAttribute('fill', bg);
                cGlow.style.filter = `drop-shadow(0 0 10px ${core})`;
            }
            const cCenter = document.getElementById('prev-core-center');
            if (cCenter) cCenter.setAttribute('fill', core);

            // Satellites
            const tInner = document.getElementById('prev-task-inner');
            if (tInner) { tInner.setAttribute('fill', inner); tInner.setAttribute('stroke', core); }
            const tMiddle = document.getElementById('prev-task-middle');
            if (tMiddle) { tMiddle.setAttribute('fill', middle); tMiddle.setAttribute('stroke', core); }
            const tOuter = document.getElementById('prev-task-outer');
            if (tOuter) { tOuter.setAttribute('fill', outer); tOuter.setAttribute('stroke', core); }
        }

        function loadStartingPresetIntoBuilder(presetId, options = {}) {
            const allThemes = getAllThemes();
            const p = allThemes[presetId] || palettes.default;

            const idInput = document.getElementById('custom-theme-id');
            if (idInput) idInput.value = '';

            const nameInput = document.getElementById('custom-theme-name');
            if (nameInput) nameInput.value = `${p.name} (Custom)`;

            const presetSelect = document.getElementById('builder-preset-select');
            if (presetSelect && Array.from(presetSelect.options).some(o => o.value === p.id)) {
                presetSelect.value = p.id;
            }

            syncThemeColorInput('inner', colorToHex(p.inner, '#0ea5e9'));
            syncThemeColorInput('middle', colorToHex(p.middle, '#fbbf24'));
            syncThemeColorInput('outer', colorToHex(p.outer, '#64748b'));
            syncThemeColorInput('core', colorToHex(p.core, '#38bdf8'));
            syncThemeColorInput('bg', colorToHex(p.bg, '#0f172a'));
            syncThemeColorInput('sidebar', colorToHex(p.sidebar, '#181b22'));

            renderCustomThemeBuilderPreview();
            if (!options.silent) {
                showToast(`Loaded "${p.name}" into builder`, "fa-wand-magic-sparkles", "text-sky-400");
            }
        }

        function saveCustomThemeFromBuilder() {
            const nameInput = document.getElementById('custom-theme-name');
            const name = nameInput ? nameInput.value.trim() : '';
            if (!name) {
                showToast('Please provide a name for your custom theme.', 'fa-triangle-exclamation', 'text-amber-400');
                if (nameInput) nameInput.focus();
                return;
            }

            let id = document.getElementById('custom-theme-id')?.value;
            if (!id) {
                id = 'custom_' + Date.now();
            }

            const inner = colorToHex(document.getElementById('custom-color-inner')?.value, '#0ea5e9');
            const middle = colorToHex(document.getElementById('custom-color-middle')?.value, '#fbbf24');
            const outer = colorToHex(document.getElementById('custom-color-outer')?.value, '#64748b');
            const core = colorToHex(document.getElementById('custom-color-core')?.value, '#38bdf8');
            const bg = colorToHex(document.getElementById('custom-color-bg')?.value, '#0f172a');
            const sidebarHex = colorToHex(document.getElementById('custom-color-sidebar')?.value, '#181b22');

            const customThemes = getCustomThemes();
            customThemes[id] = {
                id,
                name,
                category: 'Custom Themes',
                isCustom: true,
                inner,
                middle,
                outer,
                core,
                coreGlow: hexToRgba(core, 0.4),
                coreFill: bg,
                bg,
                sidebar: sidebarHex,
                card: hexToRgba(sidebarHex, 0.6),
                cardHeader: hexToRgba(sidebarHex, 0.85),
                cardHeaderHover: sidebarHex,
                border: hexToRgba(core, 0.25),
                borderHover: hexToRgba(core, 0.5),
                accent: core,
                taskStroke: core,
                desc: 'User custom created theme'
            };

            saveCustomThemes(customThemes);
            applyTheme(id);
            populateBuilderPresetSelect(id);
            switchThemeStudioTab('browse');
            showToast(`Saved and applied "${name}"!`, "fa-check", "text-emerald-400");
        }

        function resetCustomThemeBuilder() {
            const idInput = document.getElementById('custom-theme-id');
            if (idInput) idInput.value = '';
            const nameInput = document.getElementById('custom-theme-name');
            if (nameInput) nameInput.value = '';
            const presetSelect = document.getElementById('builder-preset-select');
            if (presetSelect) presetSelect.value = 'default';

            syncThemeColorInput('inner', '#0ea5e9');
            syncThemeColorInput('middle', '#fbbf24');
            syncThemeColorInput('outer', '#64748b');
            syncThemeColorInput('core', '#38bdf8');
            syncThemeColorInput('bg', '#0f172a');
            syncThemeColorInput('sidebar', '#181b22');

            renderCustomThemeBuilderPreview();
        }

        function editCustomTheme(themeId) {
            const customThemes = getCustomThemes();
            const t = customThemes[themeId];
            if (!t) return;

            const idInput = document.getElementById('custom-theme-id');
            if (idInput) idInput.value = t.id;
            const nameInput = document.getElementById('custom-theme-name');
            if (nameInput) nameInput.value = t.name;

            syncThemeColorInput('inner', colorToHex(t.inner, '#0ea5e9'));
            syncThemeColorInput('middle', colorToHex(t.middle, '#fbbf24'));
            syncThemeColorInput('outer', colorToHex(t.outer, '#64748b'));
            syncThemeColorInput('core', colorToHex(t.core, '#38bdf8'));
            syncThemeColorInput('bg', colorToHex(t.bg, '#0f172a'));
            syncThemeColorInput('sidebar', colorToHex(t.sidebar, '#181b22'));

            switchThemeStudioTab('custom');
            renderCustomThemeBuilderPreview();
        }

        function deleteCustomTheme(themeId) {
            const customThemes = getCustomThemes();
            const t = customThemes[themeId];
            if (!t) return;

            const performDelete = () => {
                const latest = getCustomThemes();
                delete latest[themeId];
                saveCustomThemes(latest);
                if (state.theme === themeId) {
                    applyTheme('default');
                }
                populateBuilderPresetSelect(state.theme || 'default');
                showToast(`Deleted "${t.name}"`, "fa-trash", "text-slate-400");
            };

            if (typeof window.openCelestialConfirm === 'function') {
                window.openCelestialConfirm({
                    title: 'Delete Custom Theme',
                    subtitle: t.name,
                    message: `Are you sure you want to delete custom theme "${t.name}"?`,
                    icon: 'fa-trash-can',
                    confirmText: 'Delete Theme',
                    confirmIcon: 'fa-trash-can',
                    danger: true,
                    onConfirm: performDelete
                });
                return;
            }
            if (confirm(`Are you sure you want to delete custom theme "${t.name}"?`)) {
                performDelete();
            }
        }

        function quickApplyEspressoPreset() {
            applyTheme('ristretto');
            showToast('Applied Espresso Nebula theme!', 'fa-mug-hot', 'text-amber-400');
        }

        function parseAndImportTomlTheme() {
            const tomlText = document.getElementById('toml-theme-input')?.value || '';
            const statusEl = document.getElementById('toml-import-status');
            const customNameInput = document.getElementById('toml-import-name');

            if (!tomlText.trim()) {
                if (statusEl) statusEl.innerHTML = '<span class="text-rose-400">Please paste colors.toml content first.</span>';
                return;
            }

            try {
                const parsed = {};
                const lines = tomlText.split('\n');
                lines.forEach(line => {
                    const trimmed = line.trim();
                    if (!trimmed || trimmed.startsWith('#')) return;
                    const match = trimmed.match(/^([a-zA-Z0-9_-]+)\s*=\s*["']?([^"']+)["']?/);
                    if (match) {
                        parsed[match[1]] = match[2].trim();
                    }
                });

                const name = (customNameInput && customNameInput.value.trim()) || 'Imported TOML Theme';
                const id = 'toml_' + Date.now();

                const bg = parsed.darker_background || parsed.dark_background || parsed.background || '#181414';
                const sidebar = parsed.dark_background || parsed.background || '#211b1b';
                const accent = colorToHex(parsed.accent || parsed.peach || parsed.cyan || parsed.blue, '#f38d70');
                const inner = colorToHex(parsed.accent || parsed.peach || parsed.blue || parsed.cyan, '#f38d70');
                const middle = colorToHex(parsed.yellow || parsed.orange || parsed.bright_yellow, '#f9cc6c');
                const outer = colorToHex(parsed.muted || parsed.dark_foreground || parsed.selection, '#72696a');
                const core = colorToHex(parsed.accent || parsed.green || accent, '#f38d70');
                const safeBg = colorToHex(bg, '#0f172a');
                const safeSidebar = colorToHex(sidebar, '#181b22');

                const customThemes = getCustomThemes();
                customThemes[id] = {
                    id,
                    name,
                    category: 'Custom Themes',
                    isCustom: true,
                    inner,
                    middle,
                    outer,
                    core,
                    coreGlow: hexToRgba(core, 0.4),
                    coreFill: safeBg,
                    bg: safeBg,
                    sidebar: safeSidebar,
                    card: hexToRgba(safeSidebar, 0.6),
                    cardHeader: hexToRgba(safeSidebar, 0.85),
                    cardHeaderHover: safeSidebar,
                    border: parsed.selection ? colorToHex(parsed.selection, hexToRgba(core, 0.25)) : hexToRgba(core, 0.25),
                    borderHover: parsed.muted ? colorToHex(parsed.muted, hexToRgba(core, 0.5)) : hexToRgba(core, 0.5),
                    accent,
                    taskStroke: inner,
                    desc: 'Imported from colors.toml'
                };

                saveCustomThemes(customThemes);
                applyTheme(id);
                if (statusEl) statusEl.innerHTML = '<span class="text-emerald-400">Theme parsed and applied successfully!</span>';
                showToast(`Imported and applied "${name}"!`, 'fa-check', 'text-emerald-400');
                setTimeout(() => switchThemeStudioTab('browse'), 800);
            } catch (err) {
                console.error("TOML Parse error:", err);
                if (statusEl) statusEl.innerHTML = '<span class="text-rose-400">Failed to parse TOML. Check format.</span>';
            }
        }

        function exportCustomThemesToClipboard() {
            const customThemes = getCustomThemes();
            const jsonStr = JSON.stringify(customThemes, null, 2);
            navigator.clipboard.writeText(jsonStr).then(() => {
                showToast('Custom themes copied to clipboard as JSON!', 'fa-copy', 'text-sky-400');
            }).catch(() => {
                if (typeof window.openCelestialPrompt === 'function') {
                    window.openCelestialPrompt({
                        title: 'Export Custom Themes JSON',
                        subtitle: 'THEME STUDIO',
                        label: 'Copy Custom Themes JSON below:',
                        defaultValue: jsonStr,
                        confirmText: 'Done',
                        icon: 'fa-solid fa-code',
                        onConfirm: () => {}
                    });
                }
            });
        }

if (typeof window !== "undefined") {
    window.openThemeStudioModal = openThemeStudioModal;
    window.closeThemeStudioModal = closeThemeStudioModal;
    window.switchThemeStudioTab = switchThemeStudioTab;
    window.filterThemeCards = filterThemeCards;
    window.renderThemeStudioCards = renderThemeStudioCards;
    window.updateThemeStudioActiveUI = updateThemeStudioActiveUI;
    window.syncThemeColorInput = syncThemeColorInput;
    window.renderCustomThemeBuilderPreview = renderCustomThemeBuilderPreview;
    window.loadStartingPresetIntoBuilder = loadStartingPresetIntoBuilder;
    window.saveCustomThemeFromBuilder = saveCustomThemeFromBuilder;
    window.resetCustomThemeBuilder = resetCustomThemeBuilder;
    window.editCustomTheme = editCustomTheme;
    window.deleteCustomTheme = deleteCustomTheme;
    window.quickApplyEspressoPreset = quickApplyEspressoPreset;
    window.parseAndImportTomlTheme = parseAndImportTomlTheme;
    window.exportCustomThemesToClipboard = exportCustomThemesToClipboard;
}

export {
    openThemeStudioModal,
    closeThemeStudioModal,
    switchThemeStudioTab,
    filterThemeCards,
    renderThemeStudioCards,
    updateThemeStudioActiveUI,
    syncThemeColorInput,
    renderCustomThemeBuilderPreview,
    loadStartingPresetIntoBuilder,
    saveCustomThemeFromBuilder,
    resetCustomThemeBuilder,
    editCustomTheme,
    deleteCustomTheme,
    quickApplyEspressoPreset,
    parseAndImportTomlTheme,
    exportCustomThemesToClipboard
};
