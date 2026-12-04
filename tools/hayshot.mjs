// (step 80) the hay bales of a stage: how many, where; a picture of a site from beside the road; the car driven into one (its speed
// before / after, the damage, how many broke). usage: node tools/hayshot.mjs <stage> [site] [kmh] [tag]
import { createRequire } from 'node:module'; const puppeteer = createRequire('/home/claude/sauga-rally/package.json')('puppeteer-core');
const html = '/home/claude/sauga-rally/dist/gravel-road-rally.html';
const [st, site, kmh, tag] = [+(process.argv[2] || 0), +(process.argv[3] || 0), +(process.argv[4] || 70), process.argv[5] || 'h'];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const page = await browser.newPage(); await page.setViewport({ width: +(process.env.VW || 1100), height: +(process.env.VH || 560) });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') logs.push('CONSOLE ' + m.text()); });
await page.goto('file://' + html + '?q=low&weather=sun&wchange=none&stage=' + st);
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
await wait(800);
const info = await page.evaluate(() => { const h = window.__game.stageFx.hay; if (!h) return null; const W = window.__game.world, R = W.road;
  const near = (it) => { let b = 1e9, bs = 0; for (let k = 0; k < R.rx.length; k++) { const d = Math.hypot(R.rx[k] - it.x, R.rz[k] - it.z); if (d < b) { b = d; bs = k * W.DS; } } return [Math.round(bs), +b.toFixed(1)]; };
  const sites = []; let prev = null; for (const it of h.items) { const [s, d] = near(it); if (!prev || Math.abs(s - prev.s) > 40) sites.push(prev = { s, type: it.type, n: 0, d, x: it.x, z: it.z, y: it.y, rot: it.rot }); prev.n++; }
  return { n: h.items.length, sites }; });
console.log(JSON.stringify(info));
if (info && info.sites[site]) {
  const S = info.sites[site];
  await page.evaluate(() => { const g = window.__game; g.setTyre('gravel'); g.rally.start(); }); await wait(400); await page.evaluate(() => window.__game.rally.update(6)); await wait(300);
  // the camera beside the road, looking at the bales
  await page.evaluate((S) => { const g = window.__game, tx = Math.sin(S.rot), tz = Math.cos(S.rot); g.teleport(S.s / (g.world.M * g.world.DS) - 0.002, 0);
    window.__camOverride = { pos: [S.x - tx * 9 - tz * 4, S.y + 2.2, S.z - tz * 9 + tx * 4], target: [S.x + tx * 2, S.y + 0.6, S.z + tz * 2] }; }, S);
  await wait(4000); await page.screenshot({ path: `/tmp/hay_${tag}_look.jpg`, type: 'jpeg', quality: 85 });
  if (process.env.SIDECAM) await page.evaluate(() => { window.__keepCam = 1; });
  // drive into the first bale: from 14 m before it, along the road's direction there
  const r = await page.evaluate((S, v, back) => { const g = window.__game, c = g.car, tx = Math.sin(S.rot), tz = Math.cos(S.rot); if (!window.__keepCam) window.__camOverride = null;
    c.reset(S.x - tx * back, S.z - tz * back, Math.atan2(-tx, -tz)); c.vx = tx * v / 3.6; c.vz = tz * v / 3.6; for (const w of c.wheels) w.omega = v / 3.6 / 0.31;
    window.__v0 = Math.hypot(c.vx, c.vz); window.__b0 = g.world.breakables.broken; return { v0: window.__v0 * 3.6 }; }, S, kmh, +(process.env.BACK || 14));
  await wait(+(process.env.W0 || 250)); await page.screenshot({ path: `/tmp/hay_${tag}_hit0.jpg`, type: 'jpeg', quality: 85 });
  for (let k = 1; k <= 3; k++) { await wait(+(process.env.WK || 500)); await page.screenshot({ path: `/tmp/hay_${tag}_hit${k}.jpg`, type: 'jpeg', quality: 85 }); }
  const r2 = await page.evaluate(() => { const g = window.__game, c = g.car; return { v1: Math.hypot(c.vx, c.vz) * 3.6, broken: g.world.breakables.broken - window.__b0, dmg: JSON.stringify(g.breakage && g.breakage.state ? g.breakage.state : null).slice(0, 200), drawn: g.stageFx.hay.drawn, hayHit: g.stageFx.hay.items.filter((it) => it.hidden).length }; });
  console.log(JSON.stringify({ ...r, ...r2 }));
}
console.log(logs.slice(0, 5).join('\n') || 'no errors');
await browser.close();
