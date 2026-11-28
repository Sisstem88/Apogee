import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function generateApogeeHtmlPlugin() {
  return {
    name: 'generate-apogee-html',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        if (ctx && ctx.server) {
          return html;
        }
        let transformed = html;
        // Remove standalone font stylesheet link (already bundled via vendor-bundle.js)
        transformed = transformed.replace(/\s*<link rel="stylesheet" href="\.\/vendor\/fonts\/fonts\.css"[^>]*>/g, '');
        // Leave an inert placeholder during HTML parsing; inject raw Tailwind in closeBundle
        transformed = transformed.replace(
          /<script src="\.\/vendor\/tailwindcss\.js"><\/script>/,
          '<!-- APOGEE_INLINE_TAILWIND -->'
        );
        return transformed;
      },
    },
    closeBundle() {
      const distPath = path.resolve(__dirname, 'dist/index.html');
      const apogeePath = path.resolve(__dirname, 'apogee.html');
      const tailwindPath = path.resolve(__dirname, 'public/vendor/tailwindcss.js');
      if (fs.existsSync(distPath)) {
        let content = fs.readFileSync(distPath, 'utf-8');
        if (fs.existsSync(tailwindPath) && content.includes('<!-- APOGEE_INLINE_TAILWIND -->')) {
          const tailwindSrc = fs.readFileSync(tailwindPath, 'utf-8').replace(/<\/script/gi, '<\\/script');
          content = content.replace('<!-- APOGEE_INLINE_TAILWIND -->', () => `<script>\n${tailwindSrc}\n</script>`);
          fs.writeFileSync(distPath, content, 'utf-8');
        }
        content = content.replace(/href="\.\/logo_mono_squircle-[^"]*\.png"/g, 'href="./logo_mono_squircle.png"');
        content = content.replace(/href="\.\/manifest-[^"]*\.json"/g, 'href="./manifest.json"');
        const iconPath = path.resolve(__dirname, 'public/logo_mono_squircle.png');
        let standaloneContent = content.replace(/\s*<link rel="manifest" href="\.\/manifest\.json"[^>]*>/g, '');
        if (fs.existsSync(iconPath)) {
          const iconDataUri = `data:image/png;base64,${fs.readFileSync(iconPath).toString('base64')}`;
          standaloneContent = standaloneContent.replace(/href="\.\/logo_mono_squircle\.png"/g, `href="${iconDataUri}"`);
        }
        fs.writeFileSync(apogeePath, standaloneContent, 'utf-8');
        console.log('✓ Successfully generated standalone offline apogee.html from dist/index.html');
      }
    },
  };
}

export default defineConfig({
  plugins: [
    generateApogeeHtmlPlugin(),
    viteSingleFile(),
  ],
  base: './',
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
  },
  envPrefix: ['VITE_', 'TAURI_ENV_*'],
  build: {
    target: 'chrome105',
    minify: !process.env.TAURI_ENV_DEBUG ? 'esbuild' : false,
    sourcemap: !!process.env.TAURI_ENV_DEBUG,
    assetsInlineLimit: 100000000,
  },
});
