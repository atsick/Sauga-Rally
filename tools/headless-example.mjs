// A worked example of driving the game headless (puppeteer-core, Chrome with SwiftShader): load a stage, start the rally,
// drive by stepping the physics in the page, retire, play the replay, take screenshots. Copy and change it for new checks.
// usage: node tools/headless-example.mjs <stage 0-3> <seconds to drive> [steer sign]
import { createRequire } from 'node:module'; const puppeteer = createRequire('/home/claude/sauga-rally/package.json')('puppeteer-core');
const html='/home/claude/sauga-rally/dist/gravel-road-rally.html';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const st = +(process.argv[2] || 0), drive = +(process.argv[3] || 60);
const page = await browser.newPage(); await page.setViewport({ width: 1288, height: 620 });
const logs=[]; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') logs.push('CONSOLE ' + m.text()); });
await page.evaluateOnNewDocument(() => { try { localStorage.setItem('rally_radio', 'loop'); localStorage.setItem('rally_driver', 'Ats'); } catch (e) {} });
await page.goto('file://' + html + '?q=low&weather=sun&wchange=none&stage=' + st);
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
await wait(1000);
await page.evaluate(() => { const g = window.__game; g.setTyre('gravel'); g.rally.start(); }); await wait(800); await page.evaluate(() => window.__game.rally.update(6)); await wait(300);
console.log('state', await page.evaluate(() => window.__game.rally.state));
console.log('drove', await page.evaluate((secs, SG) => { const g = window.__game, c = g.car, W = g.world, R = W.road, inp = { up: false, down: false, left: false, right: false, hand: false }; const dbg = [];
  for (let k = 0; k < secs * 240 && g.rally.state === 'run'; k++) {
    if (k % 4 === 0) { const r = W.nearestRoad(c.px, c.pz, 40); if (r) { const i0 = Math.round(r.s / W.DS), i = Math.min(R.rx.length - 1, i0 + Math.round((6 + c.speed * 0.45) / W.DS)); const ang = Math.atan2(-(R.rx[i] - c.px), -(R.rz[i] - c.pz)); let e = ang - c.yaw; while (e > Math.PI) e -= 2 * Math.PI; while (e < -Math.PI) e += 2 * Math.PI;
      let bend = 0; for (let j = i0; j < Math.min(R.rx.length - 1, i0 + Math.round(60 / W.DS)); j++) bend = Math.max(bend, Math.abs(R.curv[j] || 0));
      const vmax = Math.min(24, Math.sqrt(6 / Math.max(bend, 1e-3))); inp.left = e * SG > 0.025; inp.right = e * SG < -0.025; inp.up = c.speed < vmax; inp.down = c.speed > vmax + 3; } }
    if (k % 960 === 0) dbg.push([Math.round(g.rally.progress), Math.round(c.speed * 3.6), c.dents.length]);
    c.step(1 / 240, g.rally.input(inp)); g.rally.update(1 / 240); g.replay.record(g.rally, 1 / 240);
  }
  return { dbg: JSON.stringify(dbg), t: +g.rally.time.toFixed(1), prog: Math.round(g.rally.progress), v: Math.round(c.speed * 3.6), n: g.replay.samples, dents: c.dents.length };
}, drive, +(process.argv[4] || 1)));
await page.evaluate(() => { const g = window.__game; g.rally.retire('test: end'); for (let k = 0; k < 100; k++) g.rally.update(0.1); });
await wait(4000);
console.log('ready', await page.evaluate(() => ({ dents: window.__game.car.dents.length, parts: JSON.stringify(window.__game.car.parts), ready: window.__game.replay.ready, st: window.__game.rally.state, btn: !!document.querySelector('[data-replay]') })));
await page.screenshot({ path: `/tmp/r52_card.jpg`, type: 'jpeg', quality: 75 });
await page.keyboard.press('KeyL'); await wait(500);
console.log('playing', await page.evaluate(() => ({ p: window.__game.replay.playing, len: window.__game.replay.length.toFixed(1), cams: window.__game.replay.cams.map((c) => c.kind[0] + Math.round(c.d1 - c.d0)).join(' ') })));
for (let k = 0; k < 3; k++) { if (k) for (let j = 0; j < 3; j++) await page.keyboard.press('ArrowRight'); await wait(2500); await page.screenshot({ path: `/tmp/r52_${k}.jpg`, type: 'jpeg', quality: 78 }); console.log('shot', k, await page.evaluate(() => ({ dents: window.__game.car.dents.length, parts: JSON.stringify(window.__game.car.parts), t: window.__game.replay.playing && window.__game.replay.length, p: window.__game.replay.playing, s: Math.round(window.__game.replay.s), fov: window.__game.camera.fov.toFixed(1) }))); }
await page.keyboard.press('Escape'); await wait(800);
console.log('after', await page.evaluate(() => ({ p: window.__game.replay.playing, card: document.querySelector('[data-replay]') && document.querySelector('[data-replay]').offsetParent !== null, menu: !!document.querySelector('.menu.open') })));
await page.screenshot({ path: `/tmp/r52_after.jpg`, type: 'jpeg', quality: 70 });
console.log(logs.join('\n'));
await browser.close();
