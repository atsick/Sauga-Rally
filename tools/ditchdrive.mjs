// (step 98) drive off the road across the verge into the ditch / down the bank at given places, print the damage it did.
// usage: node tools/ditchdrive.mjs <html> <stage index> <s,side;s,side;...>
import { createRequire } from 'node:module'; const puppeteer = createRequire('/home/claude/sauga-rally/package.json')('puppeteer-core');
const [html, stage, list] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); await p.setViewport({ width: 640, height: 360 });
await p.goto('file://' + html + '?q=low&weather=sun&wchange=none&stage=' + stage);
await p.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
await p.evaluate(() => { const g = window.__game; g.setTyre('gravel'); g.rally.start(); }); await new Promise((r) => setTimeout(r, 400)); await p.evaluate(() => window.__game.rally.update(6));
for (const it of list.split(';')) { const [s, sd] = it.split(',').map(Number);
  for (const v of [14, 22]) {
    await p.evaluate((s, sd, v) => { const g = window.__game, c = g.car, W = g.world, R = W.road, k = Math.round(s / W.DS), nx = -R.tz[k] * sd, nz = R.tx[k] * sd;
      const ax = R.tx[k] * 0.8 + nx * 0.6, az = R.tz[k] * 0.8 + nz * 0.6, L = Math.hypot(ax, az), ux = ax / L, uz = az / L; // ~37 deg off the road, towards that side
      const x0 = R.rx[k] - ux * 10, z0 = R.rz[k] - uz * 10;
      c.reset(x0, z0, Math.atan2(-ux, -uz)); c.vx = ux * v; c.vz = uz * v; for (const w of c.wheels) w.omega = v / 0.31; c.dmg = Object.fromEntries(Object.keys(c.dmg).map((q) => [q, 0]));
      window.__d0 = JSON.stringify(c.dmg); }, s, sd, v);
    await new Promise((r) => setTimeout(r, 2400));
    console.log('s', s, sd > 0 ? 'R' : 'L', 'v', v, await p.evaluate(() => { const c = window.__game.car, d = c.dmg; return Object.entries(d).filter(([k, x]) => typeof x === 'number' && x > 0.005).map(([k, x]) => k + ' ' + x.toFixed(2)).join(', ') || 'no damage'; }));
  }
}
await b.close();
