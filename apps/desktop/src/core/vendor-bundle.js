/**
 * Bundled Vendor Libraries & Local Fonts for 100% Standalone Offline Builds.
 */
import * as d3 from 'd3';
import Chart from 'chart.js/auto';
import JSZip from 'jszip';
import '@fortawesome/fontawesome-free/css/all.min.css';
import '../../public/vendor/fonts/fonts.css';

if (typeof window !== 'undefined') {
    window.d3 = d3;
    window.Chart = Chart;
    window.JSZip = JSZip;
}
