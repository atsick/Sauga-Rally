// usage: node test/places.mjs q hour ; screenshots at the lake, quarry, a forest track, a village sign
import puppeteer from 'puppeteer-core';
const [q = 'high', hour = '15'] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1364,768'] });
const page = await browser.newPage();
await page.setViewport({ width: 1364, height: 768 });
const logs = [];
page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 300)); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await page.goto(`file:///home/claude/rally/dist/gravel-road.html?q=${q}&hour=${hour}&car=sedan`);
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 400000 });
await page.keyboard.press('h');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const spots = await page.evaluate(() => {
  const w = window.__game.world, T = (n) => w.tracks.find((t) => t.name === n);
  const at = (t, k) => ({ x: t.x[k], z: t.z[k], yaw: Math.atan2(-(t.x[k + 1] - t.x[k]), -(t.z[k + 1] - t.z[k])) });
  const lake = T('Järve tee'), qu = T('Karjääri tee'), fr = T('Metsa tee');
  return { lake: at(lake, lake.n - 14), quarry: at(qu, qu.n - 30), forest: at(fr, Math.floor(fr.n * 0.4)) };
});
for (const [name, p] of Object.entries(spots)) {
  await page.evaluate((p) => { const g = window.__game; g.car.reset(p.x, p.z, p.yaw); g.sc.prime(p.x, p.z); }, p);
  await wait(4500);
  await page.screenshot({ path: `/tmp/claude-0/shots/pl_${name}.png` });
}
await page.evaluate(() => window.__game.teleport(0.178, 30, 0));
await wait(2500); await page.evaluate(() => { const g = window.__game; g.sc.prime(g.camera.position.x, g.camera.position.z); }); await wait(4000);
await page.screenshot({ path: '/tmp/claude-0/shots/pl_sign.png' });
console.log(logs.join('\n') || 'no errors');
await browser.close();
