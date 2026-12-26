import { readdirSync } from 'node:fs';
import { defineConfig } from 'vite';
import { folders } from './scripts/pages.mjs'; // writes the pages of the site first, however the build is started
import './scripts/pro.mjs'; // and those of the white version

const input = { main: 'index.html', pro: 'pro/index.html' };
folders.forEach((name) => { input[name] = `${name}/index.html`; });
readdirSync('pro', { withFileTypes: true }).filter((entry) => entry.isDirectory()).forEach(({ name }) => { input[`pro-${name}`] = `pro/${name}/index.html`; });

export default defineConfig({ appType: 'mpa', build: { rollupOptions: { input } } });
