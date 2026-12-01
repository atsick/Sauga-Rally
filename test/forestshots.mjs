// (step 34) pictures of the stage forest: at each road distance s, three views: along the road (1.6 m up), sideways into the forest
// from the road edge, and from 25 m up looking along the road (the billboards in the distance).
// node test/forestshots.mjs outPrefix stage s,s,... [q=low] [views=road,side,high]   env HTML, HOUR (14), WEATHER (sun), WAIT (7000)
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/forest', stage = '0', list = '1300', q = 'low', views = 'road,side,high'] = process.argv.slice(2);
const html = process.env.HTML || fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=960,540'] });
const page = await browser.newPage(); await page.setViewport({ width: 960, height: 540 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) logs.push(m.text().slice(0, 200)); });
await page.goto('file://' + html + '?q=' + q + '&hour=' + (process.env.HOUR || '14') + '&stage=' + stage + '&weather=' + (process.env.WEATHER || 'sun') + '&police=0&traffic=0' + (process.env.EXTRA || ''));
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
await page.addStyleTag({ content: '#ui,#rallyCard,#rallyBig,#rallyBar,#banner,#fps{display:none!important}' });
await page.evaluate(() => window.__game.rally.start());
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (const s of list.split(',').map(Number)) for (const v of views.split(',')) {
  await page.evaluate((s, v) => {
    const g = window.__game, W = g.world, R = W.road, i = Math.round(s / W.DS), j = Math.min(W.M - 1, i + Math.round(40 / W.DS));
    const tx = R.tx[i], tz = R.tz[i], nx = -tz, nz = tx; // (road direction and its left)
    g.car.reset(R.rx[Math.max(0, i - 200)], R.rz[Math.max(0, i - 200)], 0);
    g.setPhoto(true);
    let pos, tgt;
    if (v === 'road') { pos = [R.rx[i], W.heightAt(R.rx[i], R.rz[i]) + 1.6, R.rz[i]]; tgt = [R.rx[j], W.heightAt(R.rx[j], R.rz[j]) + 2.5, R.rz[j]]; }
    else if (v === 'side') { const x = R.rx[i] + nx * (W.halfW + 1), z = R.rz[i] + nz * (W.halfW + 1); pos = [x, W.heightAt(x, z) + 1.6, z]; tgt = [x + nx * 30 + tx * 10, pos[1] + 3, z + nz * 30 + tz * 10]; }
    else { pos = [R.rx[i], W.heightAt(R.rx[i], R.rz[i]) + 25, R.rz[i]]; const k = Math.min(W.M - 1, i + Math.round(150 / W.DS)); tgt = [R.rx[k], W.heightAt(R.rx[k], R.rz[k]) + 2, R.rz[k]]; }
    window.__camOverride = { pos, target: tgt };
    g.sc.prime(pos[0], pos[2]);
  }, s, v);
  await wait(Number(process.env.WAIT) || 7000);
  await page.screenshot({ path: `${out}_${stage}_${s}_${v}.jpg`, type: 'jpeg', quality: 84 });
}
console.log(JSON.stringify(logs));
await browser.close();
