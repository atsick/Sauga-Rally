// runs the built-in benchmark for a few seconds in headless Chrome (software GL: the fps mean nothing here, this only proves it runs
// and reports). usage: node test/benchsmoke.mjs [html] [query]
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url));
const [html = path.join(here, '../dist/gravel-road.html'), query = 'bench=low,medium&benchsecs=3'] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=480,270'] });
const page = await browser.newPage();
await page.setViewport({ width: 480, height: 270 });
const logs = [];
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' || m.type() === 'warn' || m.type() === 'warning') && !/GL Driver|GPU stall|ReadPixels/.test(t)) logs.push(m.type() + ': ' + t.slice(0, 500)); });
await page.goto('file://' + path.resolve(html) + '?' + query);
await page.waitForFunction(() => window.__bench, { timeout: 1700000 });
console.log(await page.evaluate(() => window.__bench.text));
console.log(await page.evaluate(() => JSON.stringify({ quality: window.__game.sc.quality, paused: false, scale: window.__game.post.scale, traffic: window.__game.traffic ? window.__game.traffic.cfg.count : null })));
console.log(logs.length ? logs.slice(0, 10).join('\n') : 'no console errors');
await browser.close();
