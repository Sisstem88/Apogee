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
    const toast = document.createElement('div');
    toast.className = `toast-enter bg-slate-800 border border-slate-600 text-white px-4 py-3 rounded shadow-lg flex items-center justify-between gap-4`;
    toast.innerHTML = `<div class="flex items-center gap-3"><i class="fa-solid ${icon} ${color} text-lg"></i> <span class="text-sm font-medium">${escapeHtml(msg)}</span></div>`;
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

export default {
    escapeHtml,
    hexToRgba,
    getContrastColor,
    lightenOrDarkenColor,
    showToast
};
