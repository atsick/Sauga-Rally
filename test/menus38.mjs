// (step 38) every rally menu page at Ats's screen size, and whether any of it needs scrolling: rally overview, car, service SS1, start line,
// the results card (each tab), service SS2 (standings + repairs), single stage list, standings, start line of a single stage.
// node test/menus38.mjs outPrefix [w] [h]   (the countdown is skipped: rally.update(5.1))
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/m38', W = '1288', H = '620'] = process.argv.slice(2);
const html = process.env.HTML || fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(); await page.setViewport({ width: Number(W), height: Number(H) });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message));
await page.evaluateOnNewDocument(() => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.clear(); localStorage.setItem('rally_driver', 'Ats'); localStorage.setItem('rally_season', 'summer'); } } catch (e) { /* */ } });
const loaded = () => page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), key = async (k, ms = 900) => { await page.keyboard.press(k); await wait(ms); };
const res = [];
// what overflows: every fixed rally panel that is on screen: its content taller than its box, or the box past the window
const check = async (name) => {
  await page.screenshot({ path: `${out}_${name}.jpg`, type: 'jpeg', quality: 82 });
  const r = await page.evaluate(() => [...document.querySelectorAll('#rallyCard,#rallyDock')].filter((e) => e.offsetParent !== null || getComputedStyle(e).display !== 'none').map((e) => { const b = e.getBoundingClientRect(); return { id: e.id, scroll: e.scrollHeight - e.clientHeight, top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right), win: innerHeight }; }));
  const bad = r.filter((p) => p.scroll > 2 || p.bottom > p.win + 1 || p.top < -1);
  res.push({ name, panels: r, ok: !bad.length, page: await page.evaluate(() => window.__game.rally.page) });
};
const svcGo = async (nav) => { const N = nav ? page.waitForNavigation({ timeout: 900000, waitUntil: 'load' }) : null; await page.keyboard.press('Enter');
  for (let k = 0; k < 3; k++) { await wait(1500); let ask = false; try { ask = await page.evaluate(() => !!document.querySelector('[data-ask]')); } catch (e) { break; } if (!ask) break; await page.keyboard.press('Enter'); }
  if (N) { await N; await loaded(); await wait(2000); } };
const runStage = async () => {
  await key('Enter', 1500); await page.evaluate(() => window.__game.rally.update(5.1)); await wait(500);
  await page.evaluate(() => { const g = window.__game, W = g.world, R = W.road, r = g.rally, car = g.car; for (let s = 30; s <= W.stage.finishS + 45; s += 30) { const i = Math.round(s / W.DS); car.reset(R.rx[i], R.rz[i], Math.atan2(-R.tx[i], -R.tz[i])); r.update(1.1); if (r.state === 'done') break; } car.vx = car.vz = 0; r.update(3); r.update(3); });
  await wait(1500);
};
await page.goto('file://' + html + '?q=low&police=0&traffic=0'); await loaded(); await wait(2000);
await check('0main');
await page.evaluate(() => window.__game.rally.startRally()); await wait(1200); await check('1rally');
await Promise.all([page.waitForNavigation({ timeout: 900000 }), key('Enter', 0)]); await loaded(); await wait(2000); await check('2car');
await key('Enter', 1500); await check('3service1');
await svcGo(false); await wait(1000); await check('4grid1');
await runStage(); await check('5result');
await key('Enter', 1500); // (the name, prefilled, saved)
for (let k = 1; k < 4; k++) { await key('ArrowRight', 800); await check('5result_tab' + k); }
await key('Enter', 2500); await check('6service2');
for (let k = 1; k < 3; k++) { await key('Tab', 800); await check('6service2_tab' + k); }
await svcGo(true); await check('7grid2');
if (!process.env.SHORT) {
  for (const n of [3, 4]) { await runStage(); await key('Enter', 1500); await key('Enter', 2500); await check('8service' + n); await svcGo(true); }
  await runStage(); await key('Enter', 1500); await check('9result4'); await key('Enter', 2500); await check('9podium'); await key('Enter', 1500); await check('9final'); await key('Tab', 800); await check('9final_tab1');
  await key('Enter', 1500); // (main menu)
  await key('ArrowDown'); await key('Enter', 1200); await check('a_stagelist');
  await key('Enter', 1500); await check('a_car');
  await key('Enter', 1500); await check('a_startline');
  await key('Backspace'); await key('Backspace'); await key('Backspace');
  await key('ArrowDown'); await key('ArrowDown'); await key('Enter', 1200); await check('b_standings'); await key('ArrowLeft', 800); await check('b_standings_rally');
}
console.log(JSON.stringify(res.map((r) => ({ n: r.name, ok: r.ok, page: r.page, p: r.panels.map((p) => `${p.id} ${p.left}-${p.right} ${p.top}-${p.bottom} sc${p.scroll}`) })), null, 0).replace(/\},\{/g, '},\n{'));
console.log('LOGS', logs.slice(0, 5));
await browser.close();
