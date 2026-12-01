// Headless check of the menus and the driver name, plus pictures along the stage: node test/menu.mjs outPrefix [low] [shots: 1/0]
// main menu -> controls -> stage -> car -> run (car moved along by hand) -> results, a name typed on the real keyboard -> standings.
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/menu', q = 'low', shots = '1'] = process.argv.slice(2);
const html = process.env.HTML || fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1100,620'] });
const page = await browser.newPage(); await page.setViewport({ width: 1100, height: 620 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) logs.push(m.text().slice(0, 200)); });
await page.evaluateOnNewDocument(() => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.removeItem('rally_driver'); localStorage.setItem('rally_stage_best_v1', JSON.stringify({ sauga1: { all: { t: 300, car: 'ridge', splits: [105, 205] }, byCar: { ridge: 300 }, runs: [{ t: 300, car: 'ridge', splits: [105, 205], date: '13.11.2026' }, { t: 318.4, car: 'trio', splits: [112, 219], date: '13.11.2026' }] } })); } } catch (e) { /* */ } });
await page.goto('file://' + html + '?q=' + q + '&hour=15');
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 600000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const key = async (k, ms = 700) => { await page.keyboard.press(k); await wait(ms); };
const st = () => page.evaluate(() => ({ state: window.__game.rally.state, page: window.__game.rally.page }));
const res = {};
await wait(3000);
res.helpHidden = await page.evaluate(() => document.getElementById('help').classList.contains('hide'));
res.open = await st(); await page.screenshot({ path: out + '_1main.png' });
await key('KeyH', 1000); res.controls = await page.evaluate(() => ({ open: document.getElementById('menu').classList.contains('open'), tab: (document.querySelector('#menu .tab.on') || { dataset: {} }).dataset.t })); await key('Escape', 900); // (20 Nov: the keys are a tab of the Esc menu; H opens it) // (main menu since 14 Nov: Start rally, Single stage, Standings, Controls, Driver name) await page.screenshot({ path: out + '_2controls.png' });
await key('ArrowDown'); await key('Enter'); res.stage = await st(); await page.screenshot({ path: out + '_3stage.png' });
await key('Enter', 1500); res.car = await st(); res.body0 = await page.evaluate(() => window.__game.body);
await key('ArrowRight', 1500); res.body1 = await page.evaluate(() => window.__game.body); await key('ArrowLeft', 1500); await page.screenshot({ path: out + '_4car.png' });
await key('Backspace'); res.backFromCar = await st(); await key('Enter', 1500);
await key('Enter'); res.tyresPage = await st(); await key('Enter'); res.afterStart = await st(); // (15 Nov: car -> weather + tyres -> start)
await page.waitForFunction(() => window.__game.rally.state === 'run', { timeout: 300000, polling: 500 });
res.helpHiddenInRun = await page.evaluate(() => document.getElementById('help').classList.contains('hide'));
res.end = await page.evaluate(() => {
  const g = window.__game, W = g.world, R = W.road, r = g.rally, car = g.car;
  const put = (s) => { const i = Math.round(s / W.DS); car.reset(R.rx[i], R.rz[i], Math.atan2(-R.tx[i], -R.tz[i])); };
  for (let s = 30; s <= W.stage.finishS + 20; s += 30) { put(s); r.update(1.1); if (r.state === 'done') break; }
  return { state: r.state, t: +r.time.toFixed(1), nameBox: !!document.querySelector('#rallyCard [data-name]'), focused: document.activeElement && document.activeElement.tagName };
});
await page.waitForFunction(() => window.__game.rally.resultsShown, { timeout: 120000, polling: 300 }); await wait(1000); res.focusedAfter = await page.evaluate(() => document.activeElement && document.activeElement.tagName);
await page.keyboard.type('Ats', { delay: 120 }); await wait(500); await page.screenshot({ path: out + '_5results_name.png' });
res.bodyWhileTyping = await page.evaluate(() => window.__game.body); // (typing must not reach the game keys)
await key('Enter', 1500); await page.screenshot({ path: out + '_6results_saved.png' });
res.saved = await page.evaluate(() => { const b = JSON.parse(localStorage.getItem('rally_stage_best_v1')).sauga1; return { runs: b.runs.map((r) => [r.name || '', +r.t.toFixed(1), r.car]), record: [b.all.name || '', +b.all.t.toFixed(1)], driver: localStorage.getItem('rally_driver'), state: window.__game.rally.state }; });
await key('Enter', 2500); res.again = await st();
await key('Backspace'); await key('Backspace'); await key('Backspace'); /* (drive again lands on the tyres page since 15 Nov) */ await key('ArrowDown'); await key('ArrowDown'); await key('Enter'); res.standings = await st(); await page.screenshot({ path: out + '_7standings.png' });
await key('Backspace');
res.furniture = await page.evaluate(() => window.__game.stageFx && window.__game.stageFx.furniture);
if (shots === '1') {
  const shot = async (name, s, rel, look) => {
    await page.evaluate((s, rel, look) => {
      const g = window.__game, W = g.world, R = W.road, i = Math.round(s / W.DS), tx = R.tx[i], tz = R.tz[i], nx = -tz, nz = tx;
      const [a, up, side] = rel, x = R.rx[i] - tx * a + nx * side, z = R.rz[i] - tz * a + nz * side;
      const j = Math.min(W.M - 1, Math.round((s + look[0]) / W.DS));
      g.car.reset(R.rx[i], R.rz[i], Math.atan2(-R.tx[i], -R.tz[i]));
      g.setPhoto(true); for (const id of ['rallyCard', 'rallyBig', 'rallyBar', 'ui']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; }
      window.__camOverride = { pos: [x, W.heightAt(x, z) + up, z], target: [R.rx[j] + nx * look[1], R.ry[j] + look[2], R.rz[j] + nz * look[1]] };
      g.sc.prime(x, z);
    }, s, rel, look);
    await wait(9000); await page.screenshot({ path: `${out}_s${String(s).padStart(4, '0')}_${name}.png` });
  };
  const list = (process.env.LIST || '').split(',').filter(Boolean);
  const ALL = [['start', 70, [10, 2.2, 0], [40, 0, 1]], ['hairpin', 100, [8, 2.2, 0], [40, 0, 1]], ['cross', 490, [8, 2.2, 0], [50, 0, 1]], ['bridge', 880, [8, 2.2, 0], [50, 0, 1]], ['tohvriIn', 2390, [8, 2.4, 0], [50, 0, 1]],
    ['blocks', 2530, [8, 2.4, 0], [60, 0, 1.5]], ['tower', 2960, [8, 2.4, 0], [60, 0, 3]], ['white', 3080, [8, 2.4, 0], [60, 0, 1.5]], ['turn', 3150, [8, 2.4, 0], [50, 0, 1]], ['barn', 3370, [8, 2.4, 0], [60, 0, 1]],
    ['field', 4200, [8, 2.4, 0], [80, 0, 1]], ['tee', 4800, [8, 2.4, 0], [60, 0, 1]], ['lines', 5000, [8, 2.4, 0], [80, 0, 1]], ['open', 5760, [8, 2.4, 0], [80, 0, 1]], ['hedge', 6130, [8, 2.4, 0], [80, 0, 2]], ['chimney', 6800, [8, 2.4, 0], [70, 0, 3]], ['alley', 7000, [8, 2.4, 0], [80, 0, 2]], ['finish', 7200, [8, 2.4, 0], [70, 0, 2]]];
  for (const a of ALL) if (!list.length || list.includes(a[0])) await shot(...a);
}
res.logs = logs;
console.log(JSON.stringify(res, null, 1));
await browser.close();
