// Close-up of the four rally tyres on one car (no world): node test/tyreview.mjs out.png [car]. One row per tyre (gravel, soft, slick, studs).
import puppeteer from 'puppeteer-core';
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/tyres.png', car = 'ridge'] = process.argv.slice(2);
const js = (await build({ entryPoints: [fileURLToPath(new URL('./tyreview_entry.js', import.meta.url))], bundle: true, format: 'iife', write: false, target: 'es2020', logLevel: 'warning' })).outputFiles[0].text;
writeFileSync('/tmp/tyreview.html', '<!doctype html><html><body><script>' + js.replace(/<\/script/gi, '<\\/script') + '</script></body></html>');
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
await page.setViewport({ width: 1260, height: 1200 });
const logs = []; page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.text().slice(0, 400)); }); page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await page.goto('file:///tmp/tyreview.html?car=' + car);
await page.waitForFunction(() => window.__done, { timeout: 300000 });
console.log(JSON.stringify(await page.evaluate(() => window.__done)));
await (await page.$('canvas')).screenshot({ path: out });
console.log(logs.slice(0, 6).join('\n') || 'no errors');
await browser.close();
