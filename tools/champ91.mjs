// (step 91) headless: drive a whole rally from the main menu and check the points and the championship.
//   HTML=dist/gravel-road-rally.html MAIN=rally node tools/champ91.mjs /tmp/c91      (MAIN: the main-menu id: 'rally' or 'rally:tartu')
//   KEEP=1: do not clear localStorage first; SEED_CHAMP=file.json: start with that championship (to drive a second rally into it)
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/c91'] = process.argv.slice(2);
const html = process.env.HTML || fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url)), MAIN = process.env.MAIN || 'rally';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, userDataDir: process.env.PROFILE || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1100,620'] });
const page = await browser.newPage(); await page.setViewport({ width: 1100, height: 620 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) logs.push(m.text().slice(0, 200)); });
await page.evaluateOnNewDocument((keep, champ) => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); if (!keep) { localStorage.clear(); localStorage.setItem('rally_records_epoch', '3'); } localStorage.setItem('rally_driver', 'Ats'); localStorage.setItem('rally_radio', 'loop'); if (champ) localStorage.setItem('rally_champ_v1', champ); } } catch (e) { /* */ } }, !!process.env.KEEP, process.env.SEED_CHAMP ? (await import('node:fs')).readFileSync(process.env.SEED_CHAMP, 'utf8') : '');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const key = async (k, ms = 700) => { await page.keyboard.press(k); await wait(ms); };
const loaded = () => page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
const st = () => page.evaluate(() => ({ state: window.__game.rally.state, page: window.__game.rally.page, stage: window.__game.world.stage.id, ev: window.__game.rally.event && { rally: window.__game.rally.event.rally, next: window.__game.rally.event.next, legs: window.__game.rally.event.legs.length } }));
const drive = () => page.evaluate(() => { const g = window.__game, W = g.world, R = W.road, r = g.rally, car = g.car;
  for (let s = 30; s <= W.stage.finishS + 45; s += 30) { const i = Math.round(s / W.DS); car.reset(R.rx[i], R.rz[i], Math.atan2(-R.tx[i], -R.tz[i])); r.update(1.1); if (r.state === 'done') break; }
  return { state: r.state, t: +r.time.toFixed(1) }; });
const nav = (fn) => Promise.all([page.waitForNavigation({ timeout: 900000, waitUntil: 'load' }), fn()]);
const svcGo = async () => { const n = page.waitForNavigation({ timeout: 900000, waitUntil: 'load' }); await page.keyboard.press('Enter');
  for (let k = 0; k < 3; k++) { await wait(1500); let ask = false; try { ask = await page.evaluate(() => !!document.querySelector('[data-ask]')); } catch (e) { break; } if (!ask) break; await page.keyboard.press('Enter'); }
  await n; };
const res = { steps: [] }; const _p = res.steps.push.bind(res.steps); res.steps.push = (x) => { console.error(new Date().toISOString().slice(11, 19), JSON.stringify(x)); return _p(x); };
await page.goto('file://' + html + '?q=low&hour=15'); await loaded(); await wait(2000);
res.menu = await page.evaluate(() => [...document.querySelectorAll('[data-main]')].map((b) => b.dataset.main));
await page.screenshot({ path: out + '_0main.png' });
// pick the rally on the main menu (another rally reloads its first stage), then the season page: Enter reloads SS1 with the car page
const pick = () => page.click(`[data-main="${MAIN}"]`);
const s0 = await st();
if (MAIN === 'rally' && s0.stage === 'sauga1') await pick(); else { await nav(pick); await loaded(); }
await wait(1500); res.steps.push(['rallyPage', await st()]); await page.screenshot({ path: out + '_1rally.png' });
await nav(() => key('Enter', 0)); await loaded(); await wait(1500); res.steps.push(['car', await st()]);
await key('Enter', 1200); await key('Enter', 1200); // car > service > grid
for (let k = 0; ; k++) {
  if (k > 0) { await svcGo(); await loaded(); await wait(2500); }
  res.steps.push(['grid' + k, await st()]);
  await key('Enter'); await page.waitForFunction(() => window.__game.rally.state === 'run', { timeout: 300000, polling: 500 });
  res.steps.push(['drive' + k, await drive()]);
  await page.waitForFunction(() => window.__game.rally.resultsShown, { timeout: 120000, polling: 300 }); await wait(800);
  await key('Enter', 1500); await key('Enter', 2500);
  const s = await st(); res.steps.push(['after' + k, s]);
  if (s.page === 'podium') { await page.screenshot({ path: out + '_2podium.png' }); await key('Enter', 1500); }
  if (s.page === 'final' || s.page === 'podium') break;
  if (k > 8) break;
}
await page.screenshot({ path: out + '_3final.png' });
for (let t = 0; t < 2; t++) { await key('Tab', 500); await page.screenshot({ path: out + `_3final_tab${t + 1}.png` }); }
res.final = await page.evaluate(() => document.getElementById('rallyCard').innerText.slice(0, 900));
res.champ = await page.evaluate(() => JSON.parse(localStorage.getItem('rally_champ_v1') || 'null'));
res.best = await page.evaluate(() => JSON.parse(localStorage.getItem('rally_event_best_v1') || '[]').map((r) => [r.rally, r.name, +r.total.toFixed(1), r.legs.length]));
await key('Enter', 1500); // main menu
await page.click('[data-main="champ"]'); await wait(1200); await page.screenshot({ path: out + '_4champ.png' });
res.champPage = await page.evaluate(() => document.getElementById('rallyCard').innerText.slice(0, 1200));
res.logs = logs;
console.log(JSON.stringify(res, null, 1));
await browser.close();
