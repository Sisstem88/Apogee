/**
 * Minimap Radar HUD & Viewport Tracking.
 */
import { state } from "../core/state.js";

        /* --- 3. MINIMAP RADAR HUD --- */
        function toggleMinimap() {
            isMinimapCollapsed = !isMinimapCollapsed;
            const body = document.getElementById('minimap-body');
            const icon = document.getElementById('minimap-toggle-icon');
            if (isMinimapCollapsed) {
                body.classList.add('hidden');
                icon.className = "fa-solid fa-chevron-up text-[9px]";
            } else {
                body.classList.remove('hidden');
                icon.className = "fa-solid fa-chevron-down text-[9px]";
                updateMinimap();
            }
        }

        let minimapRafId = null;
        function scheduleMinimapUpdate() {
            if (isMinimapCollapsed || minimapRafId) return;
            if (typeof requestAnimationFrame === 'function') {
                minimapRafId = requestAnimationFrame(() => {
                    minimapRafId = null;
                    updateMinimap();
                });
            } else {
                updateMinimap();
            }
        }

        function updateMinimap() {
            if (isMinimapCollapsed) return;
            const svgMini = document.getElementById('minimap-svg');
            const vp = document.getElementById('minimap-viewport');
            if (!svgMini || !vp || !svg) return;

            const mapW = 140, mapH = 100;
            const all = [...activeCores, ...activeTasks];
            
            let minX = -width / 2, maxX = width * 1.5, minY = -height / 2, maxY = height * 1.5;
            if (all.length > 0) {
                minX = Infinity; maxX = -Infinity; minY = Infinity; maxY = -Infinity;
                all.forEach(d => {
                    const x = d.x || width / 2;
                    const y = d.y || height / 2;
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                });
                const pad = 350;
                minX -= pad; maxX += pad; minY -= pad; maxY += pad;
            }

            const worldW = Math.max(maxX - minX, 200);
            const worldH = Math.max(maxY - minY, 200);
            const scale = Math.min(mapW / worldW, mapH / worldH);
            const offsetX = (mapW - worldW * scale) / 2;
            const offsetY = (mapH - worldH * scale) / 2;

            function toMiniX(wx) { return offsetX + (wx - minX) * scale; }
            function toMiniY(wy) { return offsetY + (wy - minY) * scale; }

            let dotsSvg = '';
            activeCores.forEach(c => {
                const cx = toMiniX(c.x || width / 2);
                const cy = toMiniY(c.y || height / 2);
                dotsSvg += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3.5" fill="var(--core-stroke, #38bdf8)" stroke="var(--core-fill, #0f172a)" stroke-width="0.8"/>`;
            });

            activeTasks.forEach(t => {
                const tx = toMiniX(t.x || width / 2);
                const ty = toMiniY(t.y || height / 2);
                const color = t.status === 'Completed' ? '#10b981' : (t.phase === 'inner' ? 'var(--orbit-inner, #0ea5e9)' : (t.phase === 'middle' ? 'var(--orbit-middle, #fbbf24)' : 'var(--orbit-outer, #64748b)'));
                dotsSvg += `<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="1.5" fill="${color}"/>`;
            });

            if (svgMini._lastDotsSvg !== dotsSvg) {
                svgMini.innerHTML = dotsSvg;
                svgMini._lastDotsSvg = dotsSvg;
            }

            try {
                const t = d3.zoomTransform(svg.node());
                const leftW = -t.x / t.k;
                const topW = -t.y / t.k;
                const rightW = (width - t.x) / t.k;
                const bottomW = (height - t.y) / t.k;

                const vx = Math.max(0, toMiniX(leftW));
                const vy = Math.max(0, toMiniY(topW));
                const vw = Math.min(mapW - vx, (rightW - leftW) * scale);
                const vh = Math.min(mapH - vy, (bottomW - topW) * scale);

                vp.style.left = `${vx.toFixed(1)}px`;
                vp.style.top = `${vy.toFixed(1)}px`;
                vp.style.width = `${Math.max(vw, 6).toFixed(1)}px`;
                vp.style.height = `${Math.max(vh, 6).toFixed(1)}px`;
            } catch (err) {}
        }

        function handleMinimapClick(e) {
            if (!svg || !d3Zoom) return;
            const rect = document.getElementById('minimap-body').getBoundingClientRect();
            const clickX = e.clientX - rect.left;
            const clickY = e.clientY - rect.top;

            const mapW = 140, mapH = 100;
            const all = [...activeCores, ...activeTasks];
            let minX = -width / 2, maxX = width * 1.5, minY = -height / 2, maxY = height * 1.5;
            if (all.length > 0) {
                minX = Infinity; maxX = -Infinity; minY = Infinity; maxY = -Infinity;
                all.forEach(d => {
                    const x = d.x || width / 2;
                    const y = d.y || height / 2;
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                });
                const pad = 350;
                minX -= pad; maxX += pad; minY -= pad; maxY += pad;
            }

            const worldW = Math.max(maxX - minX, 200);
            const worldH = Math.max(maxY - minY, 200);
            const scale = Math.min(mapW / worldW, mapH / worldH);
            const offsetX = (mapW - worldW * scale) / 2;
            const offsetY = (mapH - worldH * scale) / 2;

            const targetWx = minX + (clickX - offsetX) / scale;
            const targetWy = minY + (clickY - offsetY) / scale;

            svg.transition().duration(350).call(d3Zoom.translateTo, targetWx, targetWy);
        }


let minimapResizeTimer = null;
if (typeof window !== "undefined") {
    window.toggleMinimap = toggleMinimap;
    window.toggleMinimapCollapse = toggleMinimap;
    window.scheduleMinimapUpdate = scheduleMinimapUpdate;
    window.updateMinimap = updateMinimap;
    window.handleMinimapClick = handleMinimapClick;
    window.addEventListener('resize', () => {
        if (minimapResizeTimer) clearTimeout(minimapResizeTimer);
        minimapResizeTimer = setTimeout(() => {
            updateMinimap();
        }, 100);
    });
}
export {
    toggleMinimap,
    updateMinimap,
    handleMinimapClick
};

