import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1364,768'] });
const page = await browser.newPage();
await page.setViewport({ width: 1364, height: 768 });
const logs = [];
page.on('console', (m) => logs.push(m.type() + ': ' + m.text().slice(0, 300)));
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message + (e.stack || '').slice(0, 400)));
await page.goto('file:///home/claude/rally/dist/gravel-road.html?q=medium&heat=0&hour=16.5');
const t0 = Date.now();
try { await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 240000 }); console.log('loaded in', (Date.now() - t0) / 1000, 's'); }
catch (e) { console.log('TIMEOUT'); console.log(await page.evaluate(() => document.getElementById('loading')?.innerText)); }
console.log(logs.slice(0, 15).join('\n'));
await browser.close();
