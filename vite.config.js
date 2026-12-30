import { defineConfig } from 'vite';
import seo from './tools/seo.js';

// Relative base: the build works at facundosorasio.com and under /WebCV/ on GitHub Pages.
export default defineConfig({ base: './', plugins: [seo()] });
