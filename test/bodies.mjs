// usage: node test/bodies.mjs outPrefix hour dirt ; renders every body from a front and a rear three-quarter view
import puppeteer from 'puppeteer-core';
const [prefix = '/tmp/claude-0/shots/b', hour = '14', dirt = '0.3'] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1000,620'] });
const page = await browser.newPage();
await page.setViewport({ width: 1000, height: 620 });
const logs = [];
page.on('console', (m) => { const t = m.text(); if (m.type() === 'error') logs.push(t.slice(0, 300)); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await page.goto('file:///home/claude/rally/dist/gravel-road.html?q=medium&hour=' + hour);
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 400000 });
await page.keyboard.press('h');
const names = await page.evaluate(() => ['rally', 'muscle', 'sedan', 'hatch', 'suv', 'van']);
for (const name of names) {
  for (const [tag, rel] of [['f', '-3.6,1.15,-5.4'], ['r', '3.4,1.3,5.6']]) {
    await page.evaluate((name, rel, hour, dirt) => {
      const g = window.__game; g.setBody(name); g.setDirt(+dirt); g.sc.setTimeOfDay(+hour);
      const [dx, dy, dz] = rel.split(',').map(Number), c = g.car, cy = Math.cos(c.yaw), sy = Math.sin(c.yaw);
      window.__camOverride = { pos: [c.px + dx * cy + dz * sy, c.y + dy - 0.5, c.pz - dx * sy + dz * cy], target: [c.px, c.y + 0.25, c.pz] };
    }, name, rel, hour, dirt);
    await new Promise((r) => setTimeout(r, 3500));
    await page.screenshot({ path: `${prefix}_${name}_${tag}.png` });
  }
}
console.log(logs.slice(0, 8).join('\n') || 'no errors');
await browser.close();
