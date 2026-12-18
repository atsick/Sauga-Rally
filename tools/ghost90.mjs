// (step 90) the ghost car, headless: drive SS1 to the finish (the ghost is recorded and saved), start it again and look at the ghost
// driving away from the standing car; draw calls with the ghost on / off. Then a rollover: the car thrown sideways off the road at
// 90 km/h, pictures while it rolls, at rest, and after the spectators push it back. usage: node tools/ghost90.mjs   (pictures in /tmp/g90_*)
import { createRequire } from 'node:module'; const puppeteer = createRequire('/home/claude/sauga-rally/package.json')('puppeteer-core');
const html = '/home/claude/sauga-rally/dist/gravel-road-rally.html';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const page = await browser.newPage(); await page.setViewport({ width: 1100, height: 560 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') logs.push('CONSOLE ' + m.text()); });
await page.evaluateOnNewDocument(() => { try { localStorage.setItem('rally_radio', 'loop'); localStorage.setItem('rally_driver', 'Ats'); } catch (e) {} });
const load = async () => { await page.goto('file://' + html + '?q=low&weather=sun&wchange=none&stage=0'); await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 }); await wait(800); };
await load();
const part = process.argv[2] || 'all';
if (part === 'all' || part === 'ghost') {
  await page.evaluate(() => { const g = window.__game; g.setPaused(true); g.setTyre('gravel'); g.rally.start(); for (let k = 0; k < 80; k++) { g.rally.update(0.1); g.ghost.update(g.rally, 0.1, g.car, g.world.stage, false); } });
  console.log('drive', await page.evaluate(() => { const g = window.__game, c = g.car, W = g.world, R = W.road; let s = W.stage.startS || 0; // (the car carried along the road at 90 km/h: a run to the finish in a few seconds)
    for (let k = 0; k < 900 * 240 && g.rally.state === 'run'; k++) {
      s += 25 / 240; const f = s / W.DS, i = Math.min(R.rx.length - 2, Math.floor(f)), u = f - i;
      c.px = R.rx[i] + (R.rx[i + 1] - R.rx[i]) * u; c.pz = R.rz[i] + (R.rz[i + 1] - R.rz[i]) * u; c.y = W.heightAt(c.px, c.pz) + 0.55; c.yaw = Math.atan2(-R.tx[i], -R.tz[i]); c.vx = R.tx[i] * 25; c.vz = R.tz[i] * 25; c.speed = 25;
      g.rally.update(1 / 240); g.ghost.update(g.rally, 1 / 240, c, W.stage, false);
    }
    const key = 'rally_ghost_v1_' + W.stage.id, o = JSON.parse(localStorage.getItem(key) || 'null');
    return { state: g.rally.state, t: +g.rally.time.toFixed(1), saved: o ? { t: +o.t.toFixed(1), car: o.car, n: o.n, kB: Math.round(localStorage.getItem(key).length / 1024) } : null };
  }));
  await load(); // a fresh page: the ghost comes from the browser's storage
  await page.evaluate(() => { const g = window.__game; g.setTyre('gravel'); g.rally.start(); });
  await page.waitForFunction(() => window.__game.rally.state === 'run', { timeout: 120000, polling: 200 });
  for (let k = 0; k < 200 && (await page.evaluate(() => window.__game.rally.time)) < 3.2; k++) await wait(150);
  await page.screenshot({ path: '/tmp/g90_ghost0.jpg', type: 'jpeg', quality: 85 });
  for (let k = 0; k < 40 && (await page.evaluate(() => window.__game.rally.time)) < 4; k++) await wait(1000);
  const info = () => page.evaluate(async () => { const g = window.__game, m = g.ghost.mesh, I = g.renderer.info; I.autoReset = false; I.reset(); await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); I.autoReset = true; const r = I.render; // (calls / triangles: everything drawn in one frame, every pass)
 return { rt: +g.rally.time.toFixed(2), st: g.rally.state, gx: +m.position.x.toFixed(1), cx: +g.car.px.toFixed(1), vis: m.visible, d: +Math.hypot(m.position.x - g.car.px, m.position.z - g.car.pz).toFixed(1), calls: r.calls, tris: r.triangles, gtris: m.geometry.index ? m.geometry.index.count / 3 : 0 }; });
  console.log('ghost on', await info()); await page.screenshot({ path: '/tmp/g90_ghost.jpg', type: 'jpeg', quality: 80 });
  await page.evaluate(() => window.__game.setCam(2)); await wait(1500); await page.screenshot({ path: '/tmp/g90_ghost2.jpg', type: 'jpeg', quality: 80 }); await page.evaluate(() => window.__game.setCam(0));
  await page.evaluate(() => window.__game.ghost.setOn(false)); await wait(600); console.log('ghost off', await info());
  await page.evaluate(() => window.__game.ghost.setOn(true));
}
if (part === 'all' || part === 'roll') {
  await load();
  await page.evaluate(() => { const g = window.__game; g.setTyre('gravel'); g.rally.start(); });
  await page.waitForFunction(() => window.__game.rally.state === 'run', { timeout: 120000, polling: 200 });
  await page.evaluate(() => { const g = window.__game, c = g.car, W = g.world, R = W.road, i = Math.round(2600 / W.DS), nx = -R.tz[i], nz = R.tx[i], v = 25;
    c.reset(R.rx[i] - nx, R.rz[i] - nz, Math.atan2(-R.tx[i], -R.tz[i])); c.vx = nx * v + R.tx[i] * v * 0.3; c.vz = nz * v + R.tz[i] * v * 0.3; });
  const st = () => page.evaluate(() => { const c = window.__game.car; return { tumble: !!c.tumble, rest: c.tumble ? c.tumble.rest : '', roll: +c.roll.toFixed(2), pitch: +c.pitch.toFixed(2), y: +(c.y - window.__game.world.heightAt(c.px, c.pz)).toFixed(2), v: +c.speed.toFixed(1), dmg: JSON.stringify(c.dmg).replace(/(\d\.\d\d)\d+/g, '$1') }; });
  for (let k = 0; k < 7; k++) { await wait(700); console.log('roll', k, await st()); await page.screenshot({ path: `/tmp/g90_roll${k}.jpg`, type: 'jpeg', quality: 78 }); }
  for (let k = 0; k < 30 && !(await st()).rest; k++) await wait(700);
  console.log('rest', await st(), await page.evaluate(async () => { let n = 0; const t0 = performance.now(); await new Promise((ok) => { const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else ok(); }; requestAnimationFrame(f); }); return { fps: n / 3, hasRU: typeof window.__game.car.rightUp, paused: window.__game.rally.state }; })); await page.screenshot({ path: '/tmp/g90_roll_rest.jpg', type: 'jpeg', quality: 78 });
  for (let k = 0; k < 120 && (await st()).tumble; k++) await wait(1000);
  await wait(1500); console.log('after', await st()); await page.screenshot({ path: '/tmp/g90_roll_after.jpg', type: 'jpeg', quality: 78 });
}
console.log(logs.join('\n'));
await browser.close();
