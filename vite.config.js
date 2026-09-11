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
    enforce: 'post',
    closeBundle() {
      const distPath = path.resolve(__dirname, 'dist/index.html');
      const apogeePath = path.resolve(__dirname, 'apogee.html');
      if (fs.existsSync(distPath)) {
        let content = fs.readFileSync(distPath, 'utf-8');
        // Normalize hashed asset references back to unhashed root equivalents
        content = content.replace(/href="\.\/logo_mono_squircle-[^"]*\.png"/g, 'href="./logo_mono_squircle.png"');
        content = content.replace(/href="\.\/manifest-[^"]*\.json"/g, 'href="./manifest.json"');
        fs.writeFileSync(apogeePath, content, 'utf-8');
        console.log('✓ Successfully generated root apogee.html from dist/index.html');
      }
    },
  };
}

export default defineConfig({
  plugins: [
    viteSingleFile(),
    generateApogeeHtmlPlugin(),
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

