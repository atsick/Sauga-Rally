// (step 33) the model-pack people on a stage: prints how many there are (by where they stand) and takes pictures of some of them.
// node test/peopleshots.mjs outPrefix stageIndex [what=post,bend,jump,crowd,start,stop] [n per kind=1] [q=low]
// Each picture: the camera DIST (6) m from the figure at eye height, looking at it, the car on the road CARAT (25) m before the nearest road point (so the
// figures turn towards it; CARAT=-400 puts it far away). JUMPCROWD=1 adds a view from the road at each jump, looking at the crowd and the photographers.
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/ppl', stage = '0', what = 'post,bend,jump,crowd,start,stop', nPer = '1', q = 'low'] = process.argv.slice(2);
const html = process.env.HTML || fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=960,540'] });
const page = await browser.newPage(); await page.setViewport({ width: 960, height: 540 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) logs.push(m.text().slice(0, 200)); });
await page.goto('file://' + html + '?q=' + q + '&hour=' + (process.env.HOUR || '14') + '&stage=' + stage + '&weather=sun&police=0&traffic=0');
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
await page.addStyleTag({ content: '#ui,#rallyCard,#rallyBig,#rallyBar,#banner,#fps{display:none!important}' });
await page.evaluate(() => window.__game.rally.start());
await page.waitForFunction(() => window.__game.rally.state === 'run' || window.__game.rally.state === 'count', { timeout: 300000, polling: 300 });
const info = await page.evaluate(() => {
  const f = window.__game.stageFx.furniture, W = window.__game.world, by = {};
  for (const p of f.packList) { const r = W.nearestRoad(p.x, p.z, 40); p.s = r ? r.s : null; p.d = r ? Math.hypot(r.x - p.x, r.z - p.z) : null; (by[p.what] = by[p.what] || []).push(p); }
  return { pack: f.pack, packTris: f.packTris, people: f.people, by: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, v.map((p) => ({ name: p.name, x: p.x, z: p.z, s: p.s, d: p.d }))])) };
});
console.log('pack figures', info.pack, 'triangles', info.packTris, 'people.js spectators', info.people);
for (const k in info.by) console.log(' ', k, info.by[k].length, info.by[k].map((p) => `${p.name}@${p.s ? Math.round(p.s) : '?'}(${p.d ? p.d.toFixed(1) : '?'} m)`).join(' '));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (name, set) => { await page.evaluate(set); await wait(Number(process.env.WAIT) || 7000); await page.screenshot({ path: `${out}_${name}.jpg`, type: 'jpeg', quality: 82 }); };
for (const k of what.split(',')) for (const p of (info.by[k] || []).slice(0, Number(nPer))) {
  await shot(`${k}_${p.name}_${Math.round(p.s)}`, new Function(`
    const g = window.__game, W = g.world, R = W.road, r = W.nearestRoad(${p.x}, ${p.z}, 40), i = Math.round(r.s / W.DS), c = Math.max(0, Math.min(W.M - 1, i - Math.round(Number(${JSON.stringify(process.env.CARAT || '25')}) / W.DS)));
    g.car.reset(R.rx[c], R.rz[c], Math.atan2(-R.tx[c], -R.tz[c]));
    g.setPhoto(true); for (const id of ['rallyCard', 'rallyBig', 'rallyBar', 'ui']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; }
    // the camera between the road and the figure, DIST (6) m from it
    let dx = R.rx[i] - ${p.x}, dz = R.rz[i] - ${p.z}; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const D = Number(${JSON.stringify(process.env.DIST || '6')}), cx = ${p.x} + dx * D, cz = ${p.z} + dz * D, gy = W.heightAt(${p.x}, ${p.z});
    window.__camOverride = { pos: [cx, W.heightAt(cx, cz) + 1.7, cz], target: [${p.x}, gy + 1.1, ${p.z}] };
    g.sc.prime(cx, cz);`));
}
if (process.env.JUMPCROWD) for (const J of await page.evaluate(() => window.__game.world.jumps.map((j) => j.s))) {
  await shot(`jumpview_${Math.round(J)}`, new Function(`
    const g = window.__game, W = g.world, R = W.road, i = Math.round(${J} / W.DS), b = Math.max(0, i - Math.round(30 / W.DS)), e = Math.min(W.M - 1, i + Math.round(30 / W.DS));
    g.car.reset(R.rx[i], R.rz[i], Math.atan2(-R.tx[i], -R.tz[i]));
    g.setPhoto(true); for (const id of ['rallyCard', 'rallyBig', 'rallyBar', 'ui']) { const el = document.getElementById(id); if (el) el.style.visibility = 'hidden'; }
    window.__camOverride = { pos: [R.rx[b], R.ry[b] + 3.2, R.rz[b]], target: [R.rx[e], R.ry[e] + 0.5, R.rz[e]] };
    g.sc.prime(R.rx[b], R.rz[b]);`));
}
console.log(JSON.stringify(logs));
await browser.close();
