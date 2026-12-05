// (step 89) drive across the inner verge of the first bends of SS6 where a side track meets the road, print the damage. usage: node tools/cutdrive.mjs
import { createRequire } from 'node:module'; const puppeteer = createRequire('/home/claude/sauga-rally/package.json')('puppeteer-core');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); await p.setViewport({ width: 640, height: 360 });
await p.goto('file:///home/claude/sauga-rally/dist/gravel-road-rally.html?q=low&weather=sun&wchange=none&stage=5');
await p.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
const spots = await p.evaluate(() => { const W = window.__game.world, R = W.road, hw = W.halfW, out = [];
  for (let k = 5; k < 400 && out.length < 4; k++) { const sd = Math.sign(R.curv[k]); if (Math.abs(R.curv[k]) < 0.01) continue; const nx = -R.tz[k] * sd, nz = R.tx[k] * sd, o = hw + 0.6;
    const x = R.rx[k] + nx * o, z = R.rz[k] + nz * o; if (!W.nearestTrack(x, z, 7)) continue; if (out.length && k - out[out.length - 1].k < 8) continue;
    out.push({ k, x, z, nx, nz, tx: R.tx[k], tz: R.tz[k] }); } return out; });
await p.evaluate(() => { const g = window.__game; g.setTyre('gravel'); g.rally.start(); }); await new Promise((r) => setTimeout(r, 400)); await p.evaluate(() => window.__game.rally.update(6));
for (const o of spots) for (const v of [18, 25]) {
  const r = await p.evaluate((o, v) => { const g = window.__game, c = g.car; // aim across the inner verge at ~25 deg from the road
    const ax = o.tx * 0.9 + o.nx * 0.42, az = o.tz * 0.9 + o.nz * 0.42, L = Math.hypot(ax, az), ux = ax / L, uz = az / L;
    c.reset(o.x - ux * 14, o.z - uz * 14, Math.atan2(-ux, -uz)); c.vx = ux * v; c.vz = uz * v; for (const w of c.wheels) w.omega = v / 0.31;
    window.__d0 = JSON.stringify(c.dmg); return 1; }, o, v);
  await new Promise((r) => setTimeout(r, 2200));
  console.log('k', o.k, 'v', v, await p.evaluate(() => { const c = window.__game.car; return JSON.stringify({ d0: window.__d0, d1: c.dmg, v: Math.hypot(c.vx, c.vz).toFixed(1) }); }));
}
await b.close();
