import { existsSync, readdirSync } from 'node:fs';
import { defineConfig } from 'vite';
import './scripts/pro.mjs'; // writes the pages of /pro/ first, however the build is started

// The site and its white version, one entry per page (scripts/pro.mjs writes the pages of /pro/)
const input = { main: 'index.html' };
if (existsSync('pro')) {
  input.pro = 'pro/index.html';
  readdirSync('pro', { withFileTypes: true }).filter((entry) => entry.isDirectory()).forEach(({ name }) => { input[`pro-${name}`] = `pro/${name}/index.html`; });
}

export default defineConfig({ appType: 'mpa', build: { rollupOptions: { input } } });
