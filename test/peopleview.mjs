// (step 30) pictures of people from src/people.js: node test/peopleview.mjs out.png [n] [query]
import puppeteer from 'puppeteer-core';
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/people.png', n = '12', extra = ''] = process.argv.slice(2);
const js = (await build({ entryPoints: [fileURLToPath(new URL('./people_entry.js', import.meta.url))], bundle: true, format: 'iife', write: false, target: 'es2020', logLevel: 'warning' })).outputFiles[0].text;
writeFileSync('/tmp/people.html', '<!doctype html><html><body style="margin:0"><script>' + js + '</script></body></html>');
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage(); await page.setViewport({ width: Number(process.env.VW || 1600), height: Number(process.env.VH || 700) });
const logs = []; page.on('pageerror', (e) => logs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text()); });
await page.goto('file:///tmp/people.html?n=' + n + extra); await page.waitForFunction(() => window.__done, { timeout: 120000 });
console.log('tris/person', await page.evaluate(() => window.__tris), logs);
await page.screenshot({ path: out }); await browser.close();
