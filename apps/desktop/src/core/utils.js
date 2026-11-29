/**
 * Core utility functions for Apogee.
 * HTML escaping, color transformations, and UI toast notifications.
 */

export function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

/**
 * Redacts GitHub tokens, Bearer headers, and Gemini keys from error messages or logs.
 */
export function redactSecrets(input) {
    if (input == null) return '';
    return String(input)
        .replace(/\b(gh[pousr]_[A-Za-z0-9_]{10,}|github_pat_[A-Za-z0-9_]{10,}|AIza[0-9A-Za-z\-_]{16,})\b/g, '[REDACTED]')
        .replace(/(Bearer\s+)[A-Za-z0-9\-._~+/]+=*/gi, '$1[REDACTED]');
}

export function hexToRgba(hex, alpha = 1) {
    if (!hex || typeof hex !== 'string') return `rgba(56, 189, 248, ${alpha})`;
    if (hex.startsWith('rgba') || hex.startsWith('rgb')) return hex;
    let clean = hex.replace('#', '').trim();
    if (clean.length === 3) clean = clean.split('').map(c => c + c).join('');
    if (clean.length === 6) {
        const num = parseInt(clean, 16);
        const r = (num >> 16) & 255;
        const g = (num >> 8) & 255;
        const b = num & 255;
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
    return `rgba(56, 189, 248, ${alpha})`;
}

export function getContrastColor(hex) {
    if (!hex || typeof hex !== 'string') return '#ffffff';
    let clean = hex.replace('#', '').trim();
    if (clean.length === 3) clean = clean.split('').map(c => c + c).join('');
    if (clean.length === 6) {
        const num = parseInt(clean, 16);
        const r = (num >> 16) & 255;
        const g = (num >> 8) & 255;
        const b = num & 255;
        const yiq = ((r * 299) + (g * 587) + (b * 114)) / 1000;
        return yiq >= 160 ? '#0f172a' : '#ffffff';
    }
    return '#ffffff';
}

export function lightenOrDarkenColor(hex, percent) {
    if (!hex || typeof hex !== 'string' || !hex.startsWith('#')) return hex;
    let clean = hex.replace('#', '').trim();
    if (clean.length === 3) clean = clean.split('').map(c => c + c).join('');
    if (clean.length !== 6) return hex;
    const num = parseInt(clean, 16);
    const r = Math.min(255, Math.max(0, ((num >> 16) & 255) + percent));
    const g = Math.min(255, Math.max(0, ((num >> 8) & 255) + percent));
    const b = Math.min(255, Math.max(0, (num & 255) + percent));
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

export function showToast(msg, icon = "fa-info-circle", color = "text-sky-400") {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const safeIcon = /^fa-[a-z0-9-]+$/i.test(String(icon || '')) ? icon : 'fa-info-circle';
    const safeColor = /^text-[a-z0-9-/]+$/i.test(String(color || '')) ? color : 'text-sky-400';
    const toast = document.createElement('div');
    toast.className = `toast-enter bg-slate-800 border border-slate-600 text-white px-4 py-3 rounded shadow-lg flex items-center justify-between gap-4`;
    toast.innerHTML = `<div class="flex items-center gap-3"><i class="fa-solid ${safeIcon} ${safeColor} text-lg"></i> <span class="text-sm font-medium">${escapeHtml(msg)}</span></div>`;
    container.appendChild(toast);
    
    requestAnimationFrame(() => {
        toast.classList.remove('toast-enter');
        toast.classList.add('toast-active');
    });
    setTimeout(() => {
        toast.classList.replace('toast-active', 'toast-leave');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

/**
 * Calculates iteration/sprint metrics, concentric ring data, and completion status for a Core.
 */
export function getCoreIterations(core, allTasks = []) {
    if (!core) {
        return {
            currentIteration: 1,
            iterations: [],
            isCoreCompleted: false,
            totalTasks: 0,
            completedTasks: 0,
            overallProgress: 0
        };
    }
    
    // Filter tasks that belong to this core and are not archived
    const coreTasks = (allTasks || []).filter(t => 
        Array.isArray(t.coreIds) && t.coreIds.includes(core.id) && t.status !== 'Archived'
    );
    
    // Find all iteration numbers
    const taskIters = coreTasks.map(t => parseInt(t.iteration) || 1);
    const maxIter = Math.max(1, ...(taskIters.length > 0 ? taskIters : [1]), parseInt(core.currentIteration) || 1);
    
    const iterations = [];
    let totalAll = 0;
    let completedAll = 0;
    
    for (let iterNum = 1; iterNum <= maxIter; iterNum++) {
        const iterTasks = coreTasks.filter(t => (parseInt(t.iteration) || 1) === iterNum);
        const total = iterTasks.length;
        const completed = iterTasks.filter(t => t.status === 'Completed').length;
        const progress = total > 0 ? (completed / total) : 0;
        const isSealed = total > 0 && completed === total;
        
        totalAll += total;
        completedAll += completed;
        
        iterations.push({
            iteration: iterNum,
            total,
            completed,
            progress,
            isSealed,
            tasks: iterTasks
        });
    }
    
    // Core is 100% completed if it has tasks and all tasks across all iterations are completed
    const latestIter = iterations[iterations.length - 1];
    const isCoreCompleted = totalAll > 0 && completedAll === totalAll;
    const overallProgress = totalAll > 0 ? (completedAll / totalAll) : 0;
    
    return {
        currentIteration: core.currentIteration || maxIter,
        iterations,
        isCoreCompleted,
        totalTasks: totalAll,
        completedTasks: completedAll,
        overallProgress,
        latestIteration: latestIter
    };
}

if (typeof window !== 'undefined') {
    window.getCoreIterations = getCoreIterations;
    window.showToast = showToast;
    window.escapeHtml = escapeHtml;
}

export default {
    escapeHtml,
    hexToRgba,
    getContrastColor,
    lightenOrDarkenColor,
    showToast,
    getCoreIterations
};
