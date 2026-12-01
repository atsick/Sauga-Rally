// (27 Nov) the stage seen straight down from ALT m (north up), to compare with the aerial photo: node test/topshots.mjs outPrefix stage "s1,s2" [alt]
// prints each spot's centre (game x, z) and the visible width in metres
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/top', stage = '3', list = '100', alt = '230'] = process.argv.slice(2);
const html = process.env.HTML || fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=800,800'] });
const page = await browser.newPage(); await page.setViewport({ width: 800, height: 800 });
await page.goto('file://' + html + '?q=' + (process.env.Q || 'medium') + '&hour=13&stage=' + stage + '&weather=sun&police=0&traffic=0');
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
await page.evaluate(() => window.__game.rally.start());
await page.waitForFunction(() => window.__game.rally.state === 'run' || window.__game.rally.state === 'count', { timeout: 300000, polling: 300 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (const s of list.split(',').map(Number)) {
  const info = await page.evaluate((s, alt) => {
    const g = window.__game, W = g.world, R = W.road, i = Math.round(s / W.DS), x = R.rx[i], z = R.rz[i], y = R.ry[i];
    g.car.reset(R.rx[0], R.rz[0], 0); g.setPhoto(true);
    for (const id of ['rallyCard', 'rallyBig', 'rallyBar', 'ui']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; }
    document.querySelectorAll('body > div').forEach((d) => { if (d.id !== 'loading' && getComputedStyle(d).position === 'fixed') d.style.visibility = 'hidden'; });
    window.__camOverride = { pos: [x, y + alt, z], target: [x, y, z - 0.001] };
    g.sc.prime(x, z);
    const fov = g.camera ? g.camera.fov : 60;
    return { x, z, width: 2 * alt * Math.tan(fov * Math.PI / 360), fov };
  }, s, Number(alt));
  await wait(9000); await page.screenshot({ path: `${out}_s${String(s).padStart(5, '0')}.png` });
  console.log(JSON.stringify({ s, ...info }));
}
await browser.close();
