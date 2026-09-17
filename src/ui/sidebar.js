/**
 * Sidebar Navigation, Collapsible Panels & State Persistence.
 */


        /* --- SIDEBAR TOGGLE & PERSISTENCE --- */
        let isSidebarCollapsed = false;

        function toggleSidebar(forceState = null) {
            if (forceState !== null) {
                isSidebarCollapsed = forceState;
            } else {
                isSidebarCollapsed = !isSidebarCollapsed;
            }
            if (typeof window !== "undefined") {
                window.isSidebarCollapsed = isSidebarCollapsed;
            }
            
            const sidebar = document.getElementById('main-sidebar');
            const toggleBtn = document.getElementById('sidebar-toggle-btn');
            const toggleIcon = document.getElementById('sidebar-toggle-icon');
            const listView = document.getElementById('list-view-container');
            
            if (isSidebarCollapsed) {
                sidebar.classList.add('-translate-x-full');
                toggleBtn.classList.remove('left-80', '-translate-x-1/2');
                toggleBtn.classList.add('left-4', 'translate-x-0');
                toggleIcon.className = 'fa-solid fa-bars text-xs';
                toggleBtn.title = 'Expand Sidebar (Ctrl+B)';
                if (listView) listView.classList.add('sidebar-collapsed');
            } else {
                sidebar.classList.remove('-translate-x-full');
                toggleBtn.classList.remove('left-4', 'translate-x-0');
                toggleBtn.classList.add('left-80', '-translate-x-1/2');
                toggleIcon.className = 'fa-solid fa-chevron-left text-[11px]';
                toggleBtn.title = 'Collapse Sidebar (Ctrl+B)';
                if (listView) listView.classList.remove('sidebar-collapsed');
            }
            localStorage.setItem('apogee_sidebar_collapsed', isSidebarCollapsed ? 'true' : 'false');
            
            setTimeout(() => {
                const isList = (typeof window !== 'undefined' && window.isListView);
                if (!isList && typeof zoomToFit === 'function') {
                    zoomToFit();
                }
            }, 320);
        }

        /* --- SIDEBAR SECTIONS COLLAPSE & PERSISTENCE --- */
        let sidebarSectionStates = {
            workspace: false,
            core: false,
            task: false
        };

        function getSidebarSectionElements(key) {
            return {
                header: document.querySelector(`[aria-controls="section-body-${key}"]`),
                body: document.getElementById(`section-body-${key}`),
                icon: document.getElementById(`section-icon-${key}`)
            };
        }

        function toggleSidebarSection(key, forceState = null) {
            if (!(key in sidebarSectionStates)) return;
            const newState = forceState !== null ? forceState : !sidebarSectionStates[key];
            sidebarSectionStates[key] = newState;

            const { header, body, icon } = getSidebarSectionElements(key);
            if (body) {
                if (newState) {
                    body.classList.remove('hidden');
                } else {
                    body.classList.add('hidden');
                }
            }
            if (header) {
                header.setAttribute('aria-expanded', newState ? 'true' : 'false');
            }
            if (icon) {
                if (newState) {
                    icon.classList.remove('collapsed');
                    icon.classList.add('expanded');
                } else {
                    icon.classList.remove('expanded');
                    icon.classList.add('collapsed');
                }
            }

            if (key === 'workspace' && newState) {
                const toggle = document.getElementById('view-mode-toggle');
                if (toggle) {
                    toggle.checked = !!(typeof window !== 'undefined' ? window.isListView : false);
                }
            }

            if ((key === 'task' || key === 'core') && newState) {
                if (typeof window.updateCoreUILists === 'function') window.updateCoreUILists();
                else if (typeof updateCoreUILists === 'function') updateCoreUILists();
            }

            try {
                localStorage.setItem('apogee_sidebar_sections', JSON.stringify(sidebarSectionStates));
            } catch(e) {}
            updateToggleAllSectionsButton();
        }

        function setSidebarSection(key, isOpen) {
            toggleSidebarSection(key, isOpen);
        }

        function toggleAllSidebarSections() {
            const anyOpen = Object.values(sidebarSectionStates).some(val => val === true);
            const targetState = !anyOpen;
            ['workspace', 'core', 'task'].forEach(key => toggleSidebarSection(key, targetState));
        }

        function updateToggleAllSectionsButton() {
            const icon = document.getElementById('toggle-all-sections-icon');
            const label = document.getElementById('toggle-all-sections-label');
            const btn = document.getElementById('toggle-all-sections-btn');
            if (!icon || !label || !btn) return;
            const anyOpen = Object.values(sidebarSectionStates).some(val => val === true);
            if (anyOpen) {
                icon.className = 'fa-solid fa-angles-up text-[9px] text-slate-400 group-hover:text-sky-400 transition-transform';
                label.textContent = 'Collapse All';
                btn.title = 'Collapse all sidebar sections';
            } else {
                icon.className = 'fa-solid fa-angles-down text-[9px] text-slate-400 group-hover:text-sky-400 transition-transform';
                label.textContent = 'Expand All';
                btn.title = 'Expand all sidebar sections';
            }
        }

        function initSidebarSections() {
            try {
                const saved = localStorage.getItem('apogee_sidebar_sections');
                if (saved) {
                    const parsed = JSON.parse(saved);
                    sidebarSectionStates = { ...sidebarSectionStates, ...parsed };
                }
            } catch(e) {}
            
            ['workspace', 'core', 'task'].forEach(key => {
                toggleSidebarSection(key, sidebarSectionStates[key]);
            });
            updateToggleAllSectionsButton();

            const viewToggle = document.getElementById('view-mode-toggle');
            if (viewToggle) {
                viewToggle.checked = !!(typeof window !== 'undefined' ? window.isListView : false);
            }

            const taskTitleEl = document.getElementById('task-title');
            if (taskTitleEl) {
                taskTitleEl.addEventListener('focus', () => setSidebarSection('task', true));
            }
            const coreTitleEl = document.getElementById('core-title');
            if (coreTitleEl) {
                coreTitleEl.addEventListener('focus', () => setSidebarSection('core', true));
            }
        }

        function initSidebar() {
            if (localStorage.getItem('apogee_sidebar_collapsed') === 'true') {
                toggleSidebar(true);
            }
            initSidebarSections();
        }


if (typeof window !== "undefined") {
    window.toggleSidebar = toggleSidebar;
    window.toggleSidebarSection = toggleSidebarSection;
    window.setSidebarSection = setSidebarSection;
    window.toggleAllSidebarSections = toggleAllSidebarSections;
    window.initSidebar = initSidebar;
}

export {
    isSidebarCollapsed,
    sidebarSectionStates,
    toggleSidebar,
    toggleSidebarSection,
    setSidebarSection,
    toggleAllSidebarSections,
    initSidebar
};
