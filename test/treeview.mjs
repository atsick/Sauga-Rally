// (step 34) Renders the tree models on their own (test/treeview_entry.js): node test/treeview.mjs out.png [lod=0] [only=a,b]
import puppeteer from 'puppeteer-core';
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/trees.png', lod = '0', only = ''] = process.argv.slice(2);
const js = (await build({ entryPoints: [fileURLToPath(new URL('./treeview_entry.js', import.meta.url))], bundle: true, format: 'iife', write: false, target: 'es2020', logLevel: 'warning', define: { __RALLY__: 'true' } })).outputFiles[0].text;
writeFileSync('/tmp/treeview.html', '<!doctype html><html><body><script>' + js.replace(/<\/script/gi, '<\\/script') + '</script></body></html>');
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(); await page.setViewport({ width: 2000, height: 1100 });
const logs = []; page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 300)); }); page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await page.goto('file:///tmp/treeview.html?lod=' + lod + (only ? '&only=' + only : '') + (process.env.VQ || ''));
await page.waitForFunction(() => window.__done, { timeout: 300000 });
console.log((await page.evaluate(() => window.__done)).join(' | '));
await (await page.$('canvas')).screenshot({ path: out });
console.log(logs.slice(0, 6).join('\n') || 'no errors');
await browser.close();
