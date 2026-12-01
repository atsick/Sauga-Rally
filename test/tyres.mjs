// Headless check of the weather forecast + tyre choice (15 Nov): node test/tyres.mjs outPrefix [low]
//  1. single stage, cloudy with a forced change to rain: stage -> car -> WEATHER + TYRES page, choose a tyre, run; the rain comes during the
//     stage, the road gets wet, the grip multipliers follow the tyre and the wetness
//  2. the rally: SS1 -> service park (forecast of SS2 + tyre choice) -> SS2 loads with that forecast and those tyres (grid page)
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/tyres', q = 'low'] = process.argv.slice(2);
const html = process.env.HTML || fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1100,700'] });
const page = await browser.newPage(); await page.setViewport({ width: 1100, height: 700 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) logs.push(m.text().slice(0, 200)); });
await page.evaluateOnNewDocument(() => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.clear(); localStorage.setItem('rally_driver', 'Ats'); } } catch (e) { /* */ } });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const key = async (k, ms = 700) => { await page.keyboard.press(k); await wait(ms); };
const loaded = () => page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
const st = () => page.evaluate(() => { const g = window.__game; return { state: g.rally.state, page: g.rally.page, stage: g.world.stage.id, tyre: g.tyre, wxNow: g.wxNow, plan: g.wxPlan, wet: +g.sc.wetTarget.toFixed(2), gk: g.WEATHER.gk && { ...g.WEATHER.gk } }; });
// move the car along the road to distance s (or the finish), 30 m at a time, the clock 1.1 s per step
const driveTo = (to) => page.evaluate((to) => {
  const g = window.__game, W = g.world, R = W.road, r = g.rally, car = g.car;
  for (let s = Math.max(30, r.progress + 30); s <= Math.min(to, W.stage.finishS + 20); s += 30) { const i = Math.round(s / W.DS); car.reset(R.rx[i], R.rz[i], Math.atan2(-R.tx[i], -R.tz[i])); r.update(1.1); if (r.state === 'done') break; }
  return { state: r.state, prog: Math.round(r.progress), turned: r.turned, outcome: r.outcome };
}, to);
const res = {};
// ---- 1. single stage, cloud -> rain forced ----
await page.goto('file://' + html + '?q=' + q + '&hour=15&stage=0&weather=cloud&wchange=rain'); await loaded(); await wait(2000);
res.plan = (await st()).plan;
await page.evaluate(() => window.__game.rally.go('stage')); await key('Enter', 1200); res.carPage = (await st()).page;
await key('Enter', 1200); res.tyresPage = await st(); await page.screenshot({ path: out + '_1tyres.png' });
await key('ArrowRight', 800); res.afterRight = (await st()).tyre; // gravel -> soft
res.uniform = await page.evaluate(() => 'ok');
await key('Enter'); await page.waitForFunction(() => window.__game.rally.state === 'run', { timeout: 300000, polling: 500 });
await wait(1500); res.dryRun = await st();
res.mid = await driveTo(5000); await wait(6000); res.rainNow = await st(); await page.screenshot({ path: out + '_2rain.png' });
res.end = await driveTo(1e9); await page.waitForFunction(() => window.__game.rally.resultsShown, { timeout: 120000, polling: 300 }); await wait(1000); res.result = await st(); await page.screenshot({ path: out + '_3result.png' });
res.runSaved = await page.evaluate(() => { const r = window.__game.rally.lastRun; return { tyre: r.tyre, wx: r.wx }; });
// ---- 2. the rally ----
await key('Enter', 1500); // (the name, prefilled, is saved)
await page.evaluate(() => window.__game.rally.startRally()); await wait(1500);
await Promise.all([page.waitForNavigation({ timeout: 900000, waitUntil: 'load' }), page.keyboard.press('Enter')]); /* (28 Nov: the season on the rally page, Enter loads SS1 again with it) */ await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 }); await wait(1500);
res.rallyCar = await st(); await key('Enter', 1000); res.rallyTyres = await st(); await key('ArrowLeft', 600); // soft -> gravel (20 Nov: rally overview > car > service park before SS1)
await key('Enter', 1200); await key('Enter'); await page.waitForFunction(() => window.__game.rally.state === 'run', { timeout: 300000, polling: 500 });
res.ss1 = await driveTo(1e9); await page.waitForFunction(() => window.__game.rally.resultsShown, { timeout: 120000, polling: 300 }); await wait(1000); await key('Enter', 1500); await key('Enter', 2500);
res.service = await page.evaluate(() => { const g = window.__game; return { page: g.rally.page, ev: g.rally.event }; }); await page.screenshot({ path: out + '_4service.png' });
await key('ArrowRight', 600); await key('ArrowRight', 600); res.serviceTyre = await page.evaluate(() => ({ tyre: window.__game.tyre, ev: window.__game.rally.event.tyre })); // -> slick
await page.screenshot({ path: out + '_5service_slick.png' });
await Promise.all([page.waitForNavigation({ timeout: 900000, waitUntil: 'load' }), page.keyboard.press('Enter')]);
await loaded(); await wait(2500);
res.ss2 = await st(); res.ss2.ev = await page.evaluate(() => window.__game.rally.event);
await page.screenshot({ path: out + '_6grid.png' });
res.planCarried = JSON.stringify(res.ss2.plan) === JSON.stringify(res.ss2.ev.wx);
res.logs = logs;
console.log(JSON.stringify(res, null, 1));
await browser.close();
