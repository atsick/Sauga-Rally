import puppeteer from 'puppeteer-core';
const out = '/tmp/claude-0/shots/ui';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1364,768'] });
const page = await browser.newPage();
await page.setViewport({ width: 1364, height: 768 });
const logs = [];
page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 300)); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await page.goto('file:///home/claude/rally/dist/gravel-road.html?q=medium&hour=14&car=sedan');
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 400000 });
await page.keyboard.press('h');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await page.keyboard.press('Escape'); await wait(800);
await page.screenshot({ path: out + '_menu.png' });
await page.click('#menu .tab[data-t="Graphics"]'); await wait(300);
await page.screenshot({ path: out + '_menu2.png' });
await page.keyboard.press('Escape'); await wait(500);
await page.keyboard.press('KeyM'); await wait(1500);
await page.mouse.click(520, 300); await wait(500);
await page.screenshot({ path: out + '_map.png' });
await page.keyboard.press('KeyM'); await wait(500);
// orbit: drag across the canvas
await page.mouse.move(700, 400); await page.mouse.down(); await page.mouse.move(980, 380, { steps: 6 }); await page.mouse.up();
await wait(2500);
await page.screenshot({ path: out + '_orbit.png' });
console.log(logs.join('\n') || 'no errors');
await browser.close();
