// Renders car bodies on their own (no world, loads in seconds): node test/carview.mjs out.png [cars=a,b] [dirt] [paint hex] [night] [open=trunk,hood,doorL]
// Four views per car in a row: front three-quarter, side, rear three-quarter, from above behind. Also prints the triangle count per car.
import puppeteer from 'puppeteer-core';
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/cars.png', cars = '', dirt = '0.15', paint = '', night = '', open = ''] = process.argv.slice(2);
const js = (await build({ entryPoints: [fileURLToPath(new URL('./carview_entry.js', import.meta.url))], bundle: true, format: 'iife', write: false, target: 'es2020', logLevel: 'warning' })).outputFiles[0].text;
writeFileSync('/tmp/carview.html', '<!doctype html><html><body><script>' + js.replace(/<\/script/gi, '<\\/script') + '</script></body></html>');
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(); const n = cars ? cars.split(',').length : 11;
await page.setViewport({ width: Number(process.env.VW || 2080), height: Number(process.env.VH || 300) * n });
const logs = []; page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.text().slice(0, 400)); }); page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await page.goto('file:///tmp/carview.html?dirt=' + dirt + (cars ? '&cars=' + cars : '') + (paint ? '&paint=' + paint : '') + (night ? '&night=1' : '') + (open ? '&open=' + open : '') + (process.env.HI ? '&hi=1' : '') + (process.env.KIT ? '&kit=1' : '') + (process.env.CLAY ? '&clay=1' : '') + (process.env.DENT ? '&dent=1' : '') + (process.env.VQ || ''));
await page.waitForFunction(() => window.__done, { timeout: 300000 });
console.log(JSON.stringify(await page.evaluate(() => window.__done)));
await (await page.$('canvas')).screenshot({ path: out });
console.log(logs.slice(0, 6).join('\n') || 'no errors');
await browser.close();
