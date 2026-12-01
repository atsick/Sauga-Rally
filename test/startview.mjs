// (28 Nov) a free camera: node test/startview.mjs out.png stage "px,pz,up,tx,tz,tup" [hour] - from (px, pz) 'up' m over the ground towards (tx, tz) 'tup' m over it
// (used to compare the SS1 start house with his photo)
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/view.png', stage = '0', list = '40,-25,6,3,11,3', hour = '13'] = process.argv.slice(2);
const html = fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=800,800'] });
const page = await browser.newPage(); await page.setViewport({ width: 800, height: 800 });
await page.goto('file://' + html + '?q=' + (process.env.Q || 'medium') + '&hour=' + hour + '&stage=' + stage + '&weather=sun&police=0&traffic=0');
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
await page.evaluate(() => window.__game.rally.start());
await page.waitForFunction(() => window.__game.rally.state === 'run' || window.__game.rally.state === 'count', { timeout: 300000, polling: 300 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
{
  const [px, pz, up, tx, tz, tup] = list.split(',').map(Number);
  await page.evaluate((px, pz, up, tx, tz, tup) => {
    const g = window.__game, W = g.world, R = W.road;
    g.car.reset(R.rx[0], R.rz[0], Math.atan2(R.tx[0], R.tz[0])); g.setPhoto(true);
    for (const id of ['rallyCard', 'rallyBig', 'rallyBar', 'ui']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; }
    document.querySelectorAll('body > div').forEach((d) => { if (d.id !== 'loading' && getComputedStyle(d).position === 'fixed') d.style.visibility = 'hidden'; });
    window.__camOverride = { pos: [px, W.heightAt(px, pz) + up, pz], target: [tx, W.heightAt(tx, tz) + tup, tz] };
    g.sc.prime(px, pz);
  }, px, pz, up, tx, tz, tup);
  await wait(9000); await page.screenshot({ path: out });
}
await browser.close();
