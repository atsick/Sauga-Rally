// (step 75/76) look at the wheel effects and the road: drive a stage in real time (an autopilot steers through window.__input) and take
// screenshots. usage: node tools/fxshots.mjs <stage> <weather> <skip m> <tag> [hour|'sunfront'] [roadPos] [frozen|slush]
// weather: sun / rain / cloud / snow / frozen / slush. roadPos: pretend to start this far down the order (road evolution).
import { createRequire } from 'node:module'; const puppeteer = createRequire('/home/claude/sauga-rally/package.json')('puppeteer-core');
const html = '/home/claude/sauga-rally/dist/gravel-road-rally.html';
const tele = /^t/.test(process.argv[4] || ''), speed = +(process.env.KMH || 90);
const [st, wx, skip, tag, hourArg, posArg] = [+(process.argv[2] || 0), process.argv[3] || 'sun', +String(process.argv[4] || 300).replace('t', ''), process.argv[5] || 'x', process.argv[6] || '', +(process.argv[7] || 0)];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const page = await browser.newPage(); await page.setViewport({ width: +(process.env.VW || 1100), height: +(process.env.VH || 560) });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') logs.push('CONSOLE ' + m.text()); });
await page.evaluateOnNewDocument(() => { try { localStorage.setItem('rally_radio', 'loop'); localStorage.setItem('rally_driver', 'Ats'); } catch (e) {} });
const wq = wx === 'rain' ? 'weather=rain&rain=0.8' : 'weather=' + wx;
await page.goto('file://' + html + '?q=low&' + wq + '&wchange=none&stage=' + st + (process.env.Q ? '&' + process.env.Q : ''));
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
await wait(800);
if (process.env.CAR) { await page.evaluate((n) => window.__game.setBody(n), process.env.CAR); await wait(500); } // (step 79: CAR=solarN)
await page.evaluate(() => { const g = window.__game; g.setTyre('gravel'); g.rally.start(); }); await wait(500); await page.evaluate(() => window.__game.rally.update(6)); await wait(300);
if (posArg) await page.evaluate((p) => { const g = window.__game; Object.defineProperty(g.rally, 'roadPos', { get: () => p, configurable: true }); }, posArg);
// skip ahead by stepping the physics (no frames), to the spot to look at (or 't1234': put the car there at KMH)
if (tele) await page.evaluate((sM, v) => { const g = window.__game; g.teleport(sM / (g.world.M * g.world.DS), v); window.__vmax = v / 3.6; }, skip - 40, speed);
else await page.evaluate((skipM) => { const g = window.__game, c = g.car, W = g.world, R = W.road, inp = { up: false, down: false, left: false, right: false, hand: false };
  for (let k = 0; k < 240 * 400 && g.rally.state === 'run' && g.rally.progress < skipM; k++) {
    if (k % 4 === 0) { const r = W.nearestRoad(c.px, c.pz, 40); if (r) { const i0 = Math.round(r.s / W.DS), i = Math.min(R.rx.length - 1, i0 + Math.round((6 + c.speed * 0.45) / W.DS)); const ang = Math.atan2(-(R.rx[i] - c.px), -(R.rz[i] - c.pz)); let e = ang - c.yaw; while (e > Math.PI) e -= 2 * Math.PI; while (e < -Math.PI) e += 2 * Math.PI;
      let bend = 0; for (let j = i0; j < Math.min(R.rx.length - 1, i0 + Math.round(60 / W.DS)); j++) bend = Math.max(bend, Math.abs(R.curv[j] || 0));
      const vmax = Math.min(24, Math.sqrt(6 / Math.max(bend, 1e-3))); inp.left = e > 0.025; inp.right = e < -0.025; inp.up = c.speed < vmax; inp.down = c.speed > vmax + 3; } }
    c.step(1 / 240, g.rally.input(inp)); g.rally.update(1 / 240);
  } }, skip);
if (hourArg === 'sunfront') { // a low sun straight ahead of the car
  console.log('hour', await page.evaluate(() => { const g = window.__game, c = g.car, f = [-Math.sin(c.yaw), -Math.cos(c.yaw)]; let best = 17, bd = -9;
    for (let h = 4; h <= 21; h += 0.05) { g.sc.setTimeOfDay(h); const d = g.sc.state.sunDir; if (d.y < 0.12 || d.y > 0.26) continue; const l = Math.hypot(d.x, d.z), k = (d.x * f[0] + d.z * f[1]) / l; if (k > bd) { bd = k; best = h; } }
    g.sc.setTimeOfDay(best); g.sc.refreshEnvironment(); return [best.toFixed(2), bd.toFixed(2)]; }));
} else if (hourArg) await page.evaluate((h) => { window.__game.sc.setTimeOfDay(h); window.__game.sc.refreshEnvironment(); }, +hourArg);
// the autopilot in real time: window.__input's keys become getters, so every physics sub-step steers afresh
await page.evaluate(() => { const g = window.__game, c = g.car, W = g.world, R = W.road, inp = window.__input; let last = -1, o = {};
  const ap = () => { const t = c.px * 7 + c.pz * 13 + c.yaw; if (t === last) return o; last = t; o = {}; const r = W.nearestRoad(c.px, c.pz, 40); if (!r) return o; const i0 = Math.round(r.s / W.DS), i = Math.min(R.rx.length - 1, i0 + Math.round((6 + c.speed * 0.45) / W.DS)); const ang = Math.atan2(-(R.rx[i] - c.px), -(R.rz[i] - c.pz)); let e = ang - c.yaw; while (e > Math.PI) e -= 2 * Math.PI; while (e < -Math.PI) e += 2 * Math.PI;
    let bend = 0; for (let j = i0; j < Math.min(R.rx.length - 1, i0 + Math.round(60 / W.DS)); j++) bend = Math.max(bend, Math.abs(R.curv[j] || 0));
    const vmax = Math.min(window.__vmax || 24, Math.sqrt(6 / Math.max(bend, 1e-3))); o.left = e > 0.025; o.right = e < -0.025; o.up = c.speed < vmax; o.down = c.speed > vmax + 3; return o; };
  for (const k of ['left', 'right', 'up', 'down']) Object.defineProperty(inp, k, { get: () => !!ap()[k], set: () => {}, configurable: true }); });
if (process.env.CAM) await page.evaluate((m) => { const g = window.__game, c = g.car; const f = () => { requestAnimationFrame(f); const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw);
  const o = m === 'ahead' ? [3, 0.6, 1.3, 40] : m === 'behind' ? [-24, 5, 3.2, 12] : m === 'side' ? [-6, 9, 1.6, -4] : m === 'low' ? [-9, 2.2, 1.1, 6] : [16, 4, 2.2, -5]; // [back/forward, side, up, look ahead]
  window.__camOverride = { pos: [c.px + fx * o[0] + rx * o[1], c.y + o[2], c.pz + fz * o[0] + rz * o[1]], target: [c.px + fx * o[3], c.y + (m === 'ahead' ? -1.5 : 0.6), c.pz + fz * o[3]] }; }; f(); }, process.env.CAM);
await page.evaluate(() => { window.__fr = 0; const f = () => { window.__fr++; requestAnimationFrame(f); }; f(); });
if (process.env.EVAL) await page.evaluate(process.env.EVAL);
const NS = +(process.env.NS || 4), GAP = +(process.env.GAP || 2500);
for (let k = 0; k < NS; k++) {
  await wait(k ? GAP : 4000);
  await page.screenshot({ path: `/tmp/fx_${tag}_${k}.jpg`, type: 'jpeg', quality: 80 });
  console.log('shot', k, JSON.stringify(await page.evaluate(() => { const g = window.__game; return { hour: g.sc.state.hour.toFixed(2), sun: g.sc.state.sunDir.toArray().map((x) => x.toFixed(2)).join(','), fr: window.__fr, st: g.rally.state, t: g.rally.time && g.rally.time.toFixed(1), s: Math.round(g.rally.progress), v: Math.round(g.car.speed * 3.6), fps: g.hud && g.hud.fps ? '' : '', wet: g.roadWet.toFixed(2), evo: g.sc.roadEvo.toArray().map((x) => x.toFixed(2)).join(' '), gk: JSON.stringify(g.WEATHER.gk), surf: g.car.wheels.map((w) => w.surf).join('') }; })));
}
console.log(logs.slice(0, 8).join('\n'));
await browser.close();
