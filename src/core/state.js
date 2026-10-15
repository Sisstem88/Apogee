/**
 * Core Application State & Defaults for Apogee.
 */

export function createDefaultSprint() {
    return {
        number: 1,
        startDate: new Date().toISOString().split('T')[0],
        endDate: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
        targetPoints: 40,
        dailySnapshots: []
    };
}

export function createInitialState() {
    return {
        cores: [],
        tasks: [],
        theme: 'default',
        coreCompletionStyle: 'hybrid', // 'solar' | 'pulsar' | 'dyson' | 'hybrid'
        animationsEnabled: false, 
        animationSpeed: 1,
        blockerWellsEnabled: true,
        eventHorizonEnabled: true,
        eventHorizonDays: 30,
        keyboardShortcutsEnabled: true,
        isCanvasLocked: false,
        orbitalClusteringEnabled: true,
        orbitalClusterThreshold: 8,
        focusFilter: null,
        sprint: createDefaultSprint(),
        sprintHistory: [],
        workflow: {
            categories: ['Engineering', 'Design', 'Marketing', 'Product'],
            statuses: ['Not Started', 'In Progress', 'On Hold', 'Blocked', 'Completed', 'Cancelled'],
            types: [
                { name: 'Task', icon: 'fa-clipboard-list' },
                { name: 'Bug', icon: 'fa-bug' },
                { name: 'Feature', icon: 'fa-star' },
                { name: 'Story', icon: 'fa-book-open' }
            ]
        },
        taskTemplates: [
            { id: 'tt-1', name: 'Bug', type: 'Bug', category: 'Engineering', placeholder: 'E.g., Fix login crash...' },
            { id: 'tt-2', name: 'Feature', type: 'Feature', category: 'Product', placeholder: 'E.g., Add dark mode...' },
            { id: 'tt-3', name: 'Meeting Follow-up', type: 'Task', category: 'Engineering', placeholder: 'E.g., Sync with Design...' },
            { id: 'tt-4', name: 'Research Spike', type: 'Story', category: 'Engineering', placeholder: 'E.g., Investigate new API...' }
        ]
    };
}

export let state = createInitialState();

export function getState() {
    return state;
}

export function setState(newState) {
    state = newState;
    if (typeof window !== 'undefined') {
        window.state = state;
    }
    return state;
}

export function updateSprintUI() {
    const sprintPillLabel = document.getElementById('sprint-pill-label');
    if (sprintPillLabel && state && state.sprint) {
        sprintPillLabel.textContent = `Sprint ${state.sprint.number || 1}`;
    }
    const sprintModalTitle = document.getElementById('sprint-modal-title');
    if (sprintModalTitle && state && state.sprint) {
        sprintModalTitle.textContent = `Sprint ${state.sprint.number || 1} Orbit Ceremony`;
    }
}

if (typeof window !== 'undefined') {
    window.state = state;
    window.createDefaultSprint = createDefaultSprint;
    window.updateSprintUI = updateSprintUI;
    window.getState = getState;
    window.setState = setState;
}

export default {
    state,
    getState,
    setState,
    createDefaultSprint,
    createInitialState,
    updateSprintUI
};
