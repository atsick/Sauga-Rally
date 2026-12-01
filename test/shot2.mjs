// usage: node test/shot2.mjs out.png [frac speedKmh side] [query] [hour]
import puppeteer from 'puppeteer-core';
const [out = '/tmp/s.png', frac, spd, side, q = '?q=medium', hour] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1280,720'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
const logs = [];
page.on('console', (m) => { const t = m.text(); if (!/GL Driver|GPU stall/.test(t)) logs.push(m.type() + ': ' + t.slice(0, 300)); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
const t0 = Date.now();
await page.goto('file:///home/claude/rally/dist/gravel-road.html' + (q === '-' ? '' : q));
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 150000 }).catch((e) => logs.push('wait: ' + e.message));
console.log('load ms', Date.now() - t0);
await page.keyboard.press('h');
if (frac !== undefined && frac !== '-') await page.evaluate((f, s, sd) => window.__game.teleport(+f, +s, +sd || 0), frac, spd || 0, side || 0);
if (hour) await page.evaluate((h) => window.__game.sc.setTimeOfDay(+h), hour);
await new Promise((r) => setTimeout(r, 2500));
await page.screenshot({ path: out });
console.log(JSON.stringify(await page.evaluate(() => { const g = window.__game; return { calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles }; })));
console.log(logs.slice(0, 12).join('\n') || 'no console output');
await browser.close();
