/**
 * Apogee Core Constants
 */
export const orbitRadii = { inner: 160, middle: 320, outer: 480 };

if (typeof window !== 'undefined') {
    window.orbitRadii = orbitRadii;
}
