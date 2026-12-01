import puppeteer from 'puppeteer-core';
const q = process.argv[2] || '?q=medium&hour=13';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1364,768'] });
const page = await browser.newPage();
await page.setViewport({ width: 1364, height: 768 });
const logs = [];
page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 300)); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await page.goto('file:///home/claude/rally/dist/gravel-road.html' + q);
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 400000 });
await page.keyboard.press('h');
await page.evaluate(() => { const g = window.__game; g.teleport(0.12, 40, 0); window.__input.up = true; });
for (let i = 0; i < 3; i++) {
  await new Promise((r) => setTimeout(r, 4000));
  console.log(await page.evaluate(() => ({
    fps: document.getElementById('fps')?.textContent,
    bars: [...document.querySelectorAll('#sgF i, #sgE i')].map((e) => e.style.background),
    gaugeVis: getComputedStyle(document.getElementById('gauge')).display + '/' + getComputedStyle(document.getElementById('gauge')).visibility,
    hudHidden: document.body.className, uiClass: document.querySelector('#hudui,#hud')?.className,
    speed: window.__game.car.speed, state: window.__game.state,
  })));
}
console.log(logs.join('\n') || 'no errors');
await browser.close();
