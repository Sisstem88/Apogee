/**
 * Theme Studio Modal, Custom Theme Builder & Omarchy TOML Parser.
 */

import { palettes } from "./palettes.js";
import { 
    getCustomThemes, 
    saveCustomThemes, 
    getAllThemes, 
    applyTheme, 
    populateThemeDropdown,
    syncPalettesWithCustomThemes
} from "./theme-engine.js";
import { escapeHtml, showToast } from "../core/utils.js";
import { state } from "../core/state.js";


        function openThemeStudioModal() {
            const modal = document.getElementById('theme-studio-modal');
            if (!modal) return;
            modal.classList.remove('hidden');
            populateThemeDropdown();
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
            const tabs = ['browse', 'custom', 'omarchy'];
            tabs.forEach(t => {
                const btn = document.getElementById(`theme-tab-${t}`);
                const panel = document.getElementById(`theme-panel-${t}`);
                if (btn) {
                    if (t === tab) {
                        btn.className = "px-3 py-1.5 rounded-lg text-xs font-bold transition-all bg-sky-500/20 text-sky-400 border border-sky-500/40 flex items-center gap-1.5";
                    } else {
                        btn.className = "px-3 py-1.5 rounded-lg text-xs font-semibold transition-all text-slate-400 hover:text-white hover:bg-slate-800/80 border border-transparent flex items-center gap-1.5";
                    }
                }
                if (panel) {
                    if (t === tab) panel.classList.remove('hidden');
                    else panel.classList.add('hidden');
                }
            });

            if (tab === 'custom') {
                renderCustomThemeBuilderPreview();
            }
        }

        let currentThemeCategoryFilter = 'all';

        function filterThemeCards(category) {
            currentThemeCategoryFilter = category;
            const filterBtns = {
                all: document.getElementById('theme-filter-all'),
                omarchy: document.getElementById('theme-filter-omarchy'),
                neuro: document.getElementById('theme-filter-neuro'),
                custom: document.getElementById('theme-filter-custom')
            };
            Object.keys(filterBtns).forEach(k => {
                const b = filterBtns[k];
                if (!b) return;
                if (k === category) {
                    b.className = "text-[11px] font-bold px-2.5 py-1 rounded-md bg-sky-500/20 text-sky-400 border border-sky-500/40";
                } else {
                    b.className = "text-[11px] font-semibold px-2.5 py-1 rounded-md bg-slate-800/80 text-slate-400 border border-slate-700 hover:text-white";
                }
            });
            renderThemeStudioCards(category);
        }

        function renderThemeStudioCards(category = 'all') {
            const container = document.getElementById('theme-cards-grid');
            if (!container) return;

            const allThemes = getAllThemes();
            let list = Object.values(allThemes);

            if (category === 'omarchy') {
                list = list.filter(t => t.category === 'Omarchy System');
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
                } else if (t.category === 'Omarchy System') {
                    badgeHtml = `<span class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-950/80 text-amber-300 border border-amber-700/50 uppercase tracking-wider shrink-0">Omarchy</span>`;
                } else {
                    badgeHtml = `<span class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-800 text-slate-400 border border-slate-700 uppercase tracking-wider shrink-0">Sensory</span>`;
                }

                let customActions = '';
                if (isCustom) {
                    customActions = `
                        <div class="flex items-center gap-1 ml-auto" onclick="event.stopPropagation()">
                            <button type="button" onclick="editCustomTheme('${t.id}')" class="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-sky-300 flex items-center justify-center text-[10px] transition-colors" title="Edit Custom Theme">
                                <i class="fa-solid fa-pen"></i>
                            </button>
                            <button type="button" onclick="deleteCustomTheme('${t.id}')" class="w-6 h-6 rounded bg-slate-800 hover:bg-rose-900/60 text-slate-400 hover:text-rose-300 flex items-center justify-center text-[10px] transition-colors" title="Delete Custom Theme">
                                <i class="fa-solid fa-trash"></i>
                            </button>
                        </div>
                    `;
                }

                return `
                    <div onclick="applyTheme('${t.id}'); showToast('Applied theme: ${escapeHtml(t.name)}', 'fa-palette', 'text-pink-400');" class="p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between group shadow-sm ${activeBorder}" id="theme-card-${t.id}">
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
                                    <div class="w-5 h-5 rounded-md border border-white/20 shadow-inner flex items-center justify-center text-[9px] text-white/70" style="background:${t.bg || '#0f172a'}" title="Background">
                                        <i class="fa-solid fa-expand text-[7px]"></i>
                                    </div>
                                    <div class="w-5 h-5 rounded-md border border-white/20 shadow-inner flex items-center justify-center text-[9px] text-white/70" style="background:${t.core || '#38bdf8'}" title="Core">
                                        <i class="fa-solid fa-anchor text-[7px]"></i>
                                    </div>
                                </div>
                                
                                <div class="flex items-center gap-1">
                                    <span class="w-3.5 h-3.5 rounded-full border border-black/40 shadow-sm" style="background:${t.inner || '#0ea5e9'}" title="Phase 1 (Inner)"></span>
                                    <span class="w-3.5 h-3.5 rounded-full border border-black/40 shadow-sm" style="background:${t.middle || '#fbbf24'}" title="Phase 2 (Middle)"></span>
                                    <span class="w-3.5 h-3.5 rounded-full border border-black/40 shadow-sm" style="background:${t.outer || '#64748b'}" title="Phase 3 (Outer)"></span>
                                </div>

                                ${customActions}
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
        }

        function updateThemeStudioActiveUI() {
            const allThemes = getAllThemes();
            Object.values(allThemes).forEach(t => {
                const card = document.getElementById(`theme-card-${t.id}`);
                if (!card) return;
                const isActive = (state.theme === t.id);
                if (isActive) {
                    card.className = card.className.replace(/border-slate-[\w/]+/g, 'border-sky-400 ring-2 ring-sky-400/30 bg-slate-800/90');
                } else {
                    card.className = card.className.replace(/border-sky-400 ring-2 ring-sky-400\/30 bg-slate-800\/90/g, 'border-slate-700/70 bg-slate-900/60 hover:border-slate-600 hover:bg-slate-800/60');
                }
            });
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

        function loadStartingPresetIntoBuilder(presetId) {
            const allThemes = getAllThemes();
            const p = allThemes[presetId] || palettes.default;

            const nameInput = document.getElementById('custom-theme-name');
            if (nameInput) nameInput.value = `${p.name} (Custom)`;

            syncThemeColorInput('inner', p.inner);
            syncThemeColorInput('middle', p.middle);
            syncThemeColorInput('outer', p.outer);
            syncThemeColorInput('core', p.core);
            syncThemeColorInput('bg', p.bg);
            syncThemeColorInput('sidebar', p.sidebar && p.sidebar.startsWith('#') ? p.sidebar : '#181b22');

            renderCustomThemeBuilderPreview();
            showToast(`Loaded "${p.name}" into builder`, "fa-wand-magic-sparkles", "text-sky-400");
        }

        function saveCustomThemeFromBuilder() {
            const nameInput = document.getElementById('custom-theme-name');
            const name = nameInput ? nameInput.value.trim() : '';
            if (!name) {
                alert('Please provide a name for your custom theme.');
                if (nameInput) nameInput.focus();
                return;
            }

            let id = document.getElementById('custom-theme-id')?.value;
            if (!id) {
                id = 'custom_' + Date.now();
            }

            const inner = document.getElementById('custom-color-inner')?.value || '#0ea5e9';
            const middle = document.getElementById('custom-color-middle')?.value || '#fbbf24';
            const outer = document.getElementById('custom-color-outer')?.value || '#64748b';
            const core = document.getElementById('custom-color-core')?.value || '#38bdf8';
            const bg = document.getElementById('custom-color-bg')?.value || '#0f172a';
            const sidebarHex = document.getElementById('custom-color-sidebar')?.value || '#181b22';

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
                coreGlow: `${core}66`,
                coreFill: bg,
                bg,
                sidebar: sidebarHex,
                card: `${sidebarHex}99`,
                cardHeader: `${sidebarHex}dd`,
                cardHeaderHover: `${sidebarHex}ff`,
                border: `${core}40`,
                borderHover: `${core}80`,
                accent: core,
                taskStroke: core,
                desc: 'User custom created theme'
            };

            saveCustomThemes(customThemes);
            applyTheme(id);
            switchThemeStudioTab('browse');
            showToast(`Saved and applied "${name}"!`, "fa-check", "text-emerald-400");
        }

        function resetCustomThemeBuilder() {
            const idInput = document.getElementById('custom-theme-id');
            if (idInput) idInput.value = '';
            const nameInput = document.getElementById('custom-theme-name');
            if (nameInput) nameInput.value = '';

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

            syncThemeColorInput('inner', t.inner);
            syncThemeColorInput('middle', t.middle);
            syncThemeColorInput('outer', t.outer);
            syncThemeColorInput('core', t.core);
            syncThemeColorInput('bg', t.bg);
            syncThemeColorInput('sidebar', t.sidebar && t.sidebar.startsWith('#') ? t.sidebar : '#181b22');

            switchThemeStudioTab('custom');
            renderCustomThemeBuilderPreview();
        }

        function deleteCustomTheme(themeId) {
            const customThemes = getCustomThemes();
            const t = customThemes[themeId];
            if (!t) return;

            if (confirm(`Are you sure you want to delete custom theme "${t.name}"?`)) {
                delete customThemes[themeId];
                saveCustomThemes(customThemes);
                if (state.theme === themeId) {
                    applyTheme('default');
                }
                showToast(`Deleted "${t.name}"`, "fa-trash", "text-slate-400");
            }
        }

        function quickApplyOmarchyRistretto() {
            applyTheme('ristretto');
            showToast('Applied Ristretto Omarchy theme!', 'fa-mug-hot', 'text-amber-400');
        }

        function parseAndImportOmarchyToml() {
            const tomlText = document.getElementById('omarchy-toml-input')?.value || '';
            const statusEl = document.getElementById('omarchy-import-status');
            const customNameInput = document.getElementById('omarchy-import-name');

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

                const name = (customNameInput && customNameInput.value.trim()) || 'Omarchy Imported';
                const id = 'omarchy_' + Date.now();

                const bg = parsed.darker_background || parsed.dark_background || parsed.background || '#181414';
                const sidebar = parsed.dark_background || parsed.background || '#211b1b';
                const accent = parsed.accent || parsed.peach || parsed.cyan || parsed.blue || '#f38d70';
                const inner = parsed.accent || parsed.peach || parsed.blue || parsed.cyan || '#f38d70';
                const middle = parsed.yellow || parsed.orange || parsed.bright_yellow || '#f9cc6c';
                const outer = parsed.muted || parsed.dark_foreground || parsed.selection || '#72696a';
                const core = parsed.accent || parsed.green || accent || '#f38d70';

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
                    coreGlow: `${core}66`,
                    coreFill: bg,
                    bg,
                    sidebar,
                    card: `${sidebar}99`,
                    cardHeader: `${sidebar}dd`,
                    cardHeaderHover: `${sidebar}ff`,
                    border: parsed.selection || `${core}40`,
                    borderHover: parsed.muted || `${core}80`,
                    accent,
                    taskStroke: inner,
                    desc: 'Imported from Omarchy colors.toml'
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
    window.quickApplyOmarchyRistretto = quickApplyOmarchyRistretto;
    window.parseAndImportOmarchyToml = parseAndImportOmarchyToml;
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
    quickApplyOmarchyRistretto,
    parseAndImportOmarchyToml,
    exportCustomThemesToClipboard
};
