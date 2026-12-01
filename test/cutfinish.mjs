// Headless check (15 Nov, Ats: 'the time does not stop at the blue arch'): the stage progress must not freeze when a bend is cut across a
// field (car more than 30 m off the road, back on it 90+ m further on), and driving through the arch must always end the stage.
// node test/cutfinish.mjs   (needs a build; prints one JSON line)
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const html = process.env.HTML || fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=960,540'] });
const page = await browser.newPage(); await page.setViewport({ width: 960, height: 540 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await page.evaluateOnNewDocument(() => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.clear(); localStorage.setItem('rally_driver', 'Ats'); } } catch (e) { /* */ } });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const key = async (k, ms = 700) => { await page.keyboard.press(k); await wait(ms); };
await page.goto('file://' + html + '?q=low&stage=0&weather=sun');
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
await wait(2000);
await page.evaluate(() => window.__game.rally.go('stage')); await key('Enter', 1200); await key('Enter', 800); await key('Enter', 800); // (stage -> car -> tyres -> start)
await page.waitForFunction(() => window.__game.rally.state === 'run', { timeout: 300000, polling: 500 });
const res = await page.evaluate(() => {
  const g = window.__game, W = g.world, R = W.road, r = g.rally, car = g.car, fin = W.stage.finishS, out = {};
  const put = (s, off = 0) => { const i = Math.round(s / W.DS), tx = R.tx[i], tz = R.tz[i]; car.reset(R.rx[i] - tz * off, R.rz[i] + tx * off, Math.atan2(-tx, -tz)); r.update(0.05); };
  for (let s = 30; s <= 7560; s += 30) put(s);
  out.progAt7560 = Math.round(r.progress);
  // the car leaves the road for a field 60 m away at 7620, drives through the field, and is back on the road at 7790 (a 170 m cut)
  put(7620, 60); put(7700, 60); put(7760, 60); out.progInField = Math.round(r.progress);
  put(7790); out.progBackOnRoad = Math.round(r.progress);
  put(fin - 12); out.stateBeforeArch = r.state;
  put(fin + 6); out.stateAfterArch = r.state; out.progAfterArch = Math.round(r.progress);
  out.bannerFirst = document.getElementById('rallyBig').style.display === 'block' && !r.resultsShown; // (20 Nov: FINISH banner, then the results card)
  return out;
});
await page.waitForFunction(() => window.__game.rally.resultsShown, { timeout: 120000, polling: 300 });
res.card = await page.evaluate(() => { const card = document.getElementById('rallyCard'); return card ? { shown: getComputedStyle(card).display !== 'none', text: card.innerText.replace(/\s+/g, ' ').slice(0, 260) } : null; });
console.log(JSON.stringify({ ...res, logs }));
await browser.close();
