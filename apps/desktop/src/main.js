/**
 * Apogee Main Application Bootstrap & Entrypoint.
 * Modular Desktop Architecture.
 */

// Initialize global runtime state on window
if (typeof window !== 'undefined') {
    window.width = window.innerWidth;
    window.height = window.innerHeight;
    window.simulation = null;
    window.svg = null;
    window.g = null;
    window.coreLinkGroup = null;
    window.multiCoreLinkGroup = null;
    window.taskLinkGroup = null;
    window.taskPulseGroup = null;
    window.orbitGroup = null;
    window.linkGroup = null;
    window.coreGroup = null;
    window.taskGroup = null;
    window.d3Zoom = null;
    window.animationFrameId = null;
    window.orbitalTime = 0;
    window.lastFrameTime = Date.now();
    window.analyticsChartInstance = null;
    window.isListView = false;
    window.currentSearchQuery = '';
    window.activeFacet = 'all';
    window.apogeeUndoSnapshot = null;
    window.apogeeUndoTimeout = null;
    window.pendingDeleteId = null;
    window.pendingDeleteType = null;
    window.pendingDeleteOrphans = [];
    window.pendingRestoreData = null;
    window.isFirstLoad = true;
    window.activeCores = [];
    window.activeTasks = [];
    window.selectedTaskIds = new Set();
    window.isMarqueeSelecting = false;
    window.marqueeStart = null;
    window.activeFileHandle = null;
    window.workspaceFileHandles = new Map();
    window.activeFilePath = null;
    window.workspaceFilePaths = new Map();
    window.isOfflineMode = localStorage.getItem('apogee_offline_mode') === 'true';
    window.autoSaveApogeeDiskTimeout = null;
    window.activeInspectDependencies = new Set();
    window.currentQuickAddData = null;
    window.currentRadialNode = null;
    window.sprintBurndownChartInstance = null;
    window.parsedCsvTasks = null;
    window.isMinimapCollapsed = false;
    window.lastMinimapUpdate = 0;
    window.draggedTaskStartPositions = new Map();
    window.isSidebarCollapsed = false;
    window.soloCoreId = null;
    window.currentEditingBlueprintId = null;
    window.orbitRadii = { inner: 160, middle: 320, outer: 480 };
    window.lastOpenedId = null;
    window.lastOpenedTime = 0;
    window.currentWorkspaceName = 'Default';
    window.currentWorkflowTab = 'structures';
}

// 0. Bundled Offline Vendor Runtime (D3, Chart.js, JSZip, FontAwesome, Local Fonts)
import './core/vendor-bundle.js';

// 1. Platform & Desktop Bridge
import { checkIsTauri, isDesktopApp, isStandalonePWA, hydrateDesktopSecrets } from './bridge/platform.js';
import desktop from './bridge/desktop-bridge.js';

// 2. Core Utilities & State
import { orbitRadii } from './core/constants.js';
import { escapeHtml, hexToRgba, getContrastColor, lightenOrDarkenColor, showToast } from './core/utils.js';
import { state, getState, setState, createDefaultSprint, createInitialState, updateSprintUI } from './core/state.js';

// 3. Theming Engine & Studio
import { palettes } from './themes/palettes.js';
import { getCustomThemes, saveCustomThemes, syncPalettesWithCustomThemes, getAllThemes, applyTheme, updateThemePreviewUI, populateThemeDropdown } from './themes/theme-engine.js';
import './themes/theme-studio.js';

// 4. Celestial Mechanics & Physics
import './celestial/blocker-wells.js';
import './celestial/cosmic-decay.js';
import './celestial/solo-mode.js';
import './celestial/canvas.js';

// 5. Storage & Persistence
import './core/storage.js';
import './core/native-file.js';

// 6. UI Components & Drawers
import './ui/sidebar.js';
import './ui/inspector.js';
import './ui/blueprints.js';
import './ui/in-canvas-add.js';
import './ui/radial-hud.js';
import './ui/minimap.js';
import './ui/batch-dock.js';
import './ui/command-palette.js';
import './ui/shortcuts.js';
import './ui/datepicker.js';
import './ui/list-view.js';

// 7. Telemetry & Scrum Engine
import './telemetry/telemetry-hub.js';
import './telemetry/sprint.js';
import './telemetry/briefing.js';

// 8. Integrations & Intelligence
import './sync/sync-engine.js';
import './sync/git-sync.js';
import './sync/github-client.js';
import './sync/github-sync.js';
import './ai/copilot.js';

// DOM Ready and Lifecycle
window.addEventListener('load', async () => {
    if (!isDesktopApp() && (typeof d3 === 'undefined' || typeof Chart === 'undefined' || typeof JSZip === 'undefined')) {
        const banner = document.getElementById('cdn-warning-banner');
        if (banner) banner.classList.remove('hidden');
    }
    try { await hydrateDesktopSecrets(); } catch (e) {}
    if (typeof window.updateAiBadge === 'function') window.updateAiBadge();
    if (typeof window.initGitHubSync === 'function') window.initGitHubSync();
});

// Boot the application if DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        if (typeof window.initApp === 'function') window.initApp();
    });
} else {
    if (typeof window.initApp === 'function') window.initApp();
}

console.log("🌌 Apogee Celestial Engine (Modular Architecture) Initialized.");
