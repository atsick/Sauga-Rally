// (step 38) pictures: the start countdown (no big lights on screen), a thin tree snapped by the car, the loading picture between stages; and
// the forecast shown vs the weather the stage really has (3 rally starts). node test/vis38.mjs outPrefix
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/v38'] = process.argv.slice(2);
const html = fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(); await page.setViewport({ width: 1288, height: 620 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message));
await page.evaluateOnNewDocument(() => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.clear(); localStorage.setItem('rally_driver', 'Ats'); localStorage.setItem('rally_season', 'summer'); } } catch (e) { /* */ } });
const loaded = () => page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), key = async (k, ms = 900) => { await page.keyboard.press(k); await wait(ms); };
const res = { wx: [] };
const wxNow = () => page.evaluate(() => { const g = window.__game, card = [...document.querySelectorAll('#rallyCard div')].find((d) => !d.children.length && /^At the start/.test(d.textContent)); return { plan: g.wxPlan.start, rally: g.rally.plan ? g.rally.plan.start : '?', now: g.wxNow, wet: +(+g.roadWet).toFixed(2), shown: card ? card.textContent : '' }; });
await page.goto('file://' + html + '?q=low&police=0&traffic=0'); await loaded(); await wait(1500);
// ---- the rally: SS1 service (forecast vs scene), then grid, countdown picture ----
await page.evaluate(() => window.__game.rally.startRally()); await wait(1000);
await Promise.all([page.waitForNavigation({ timeout: 900000 }), key('Enter', 0)]); await loaded(); await wait(1500);
await key('Enter', 1500); res.wx.push(await wxNow());
await key('Enter', 1500); for (let k = 0; k < 2; k++) if (await page.evaluate(() => !!document.querySelector('[data-ask]'))) await key('Enter', 1500);
res.wx.push(Object.assign(await wxNow(), { at: 'grid' }));
await key('Enter', 400); await page.evaluate(() => window.__game.rally.update(2.2)); await wait(2500); // (3 lights left)
await page.screenshot({ path: out + '_1countdown.jpg', type: 'jpeg', quality: 85 });
res.count = await page.evaluate(() => { const b = document.getElementById('rallyBig'); const r = b.getBoundingClientRect(); return { text: b.textContent.slice(0, 90), top: Math.round(r.top), bottom: Math.round(r.bottom) }; });
await page.evaluate(() => window.__game.rally.update(3)); await wait(1500);
res.wx.push(Object.assign(await wxNow(), { at: 'running' }));
// ---- a thin tree: the nearest thin one by the road, the car aimed at it ----
res.tree = await page.evaluate(() => {
  const g = window.__game, W = g.world, R = W.road, car = g.car;
  let pick = null;
  for (let i = 200; i < R.rx.length - 200 && !pick; i += 3) {
    const x = R.rx[i], z = R.rz[i];
    for (let ox = -1; ox <= 1 && !pick; ox++) for (let oz = -1; oz <= 1 && !pick; oz++) for (const t of W.treesInCell(Math.floor(x / W.TC) + ox, Math.floor(z / W.TC) + oz)) {
      const d = Math.hypot(t.x - x, t.z - z); if (d < 6 || d > 11 || t.broken) continue;
      const tr = W.trunkOf(t); if (tr < 0.1 && tr > 0.04 && t.h > 6) { pick = { t, i, tr }; break; }
    }
  }
  if (!pick) return null;
  const t = pick.t, dx = t.x - R.rx[pick.i - 5], dz = t.z - R.rz[pick.i - 5], L = Math.hypot(dx, dz), yaw = Math.atan2(-dx, -dz);
  const sx = t.x - (dx / L) * 22, sz = t.z - (dz / L) * 22;
  car.repair(); car.reset(sx, sz, yaw); car.vx = (dx / L) * 15; car.vz = (dz / L) * 15; for (const w of car.wheels) w.omega = 15 / 0.31; car.gear = 3;
  window.__tree = t; window.__dmg0 = car.dmg.front + car.dmg.rear + car.dmg.left + car.dmg.right;
  return { tr: +pick.tr.toFixed(3), h: +t.h.toFixed(1), model: g.sc && g.sc.foliage ? g.sc.foliage.treeModelOf(t) : '' };
});
await page.keyboard.down('ArrowUp');
for (let k = 0; k < 40; k++) { await wait(400); if (await page.evaluate(() => window.__tree.broken)) break; }
await page.keyboard.up('ArrowUp');
await wait(2500); await page.screenshot({ path: out + '_2treesnap.jpg', type: 'jpeg', quality: 85 });
await wait(4000); await page.screenshot({ path: out + '_3treedown.jpg', type: 'jpeg', quality: 85 });
res.treeAfter = await page.evaluate(() => { const c = window.__game.car; return { broken: !!window.__tree.broken, fell: !!window.__tree.fallM, kmh: Math.round(c.speed * 3.6), dmg: +(c.dmg.front + c.dmg.rear + c.dmg.left + c.dmg.right - window.__dmg0).toFixed(3) }; });
// ---- the loading picture: finish SS1, on to the service park, Enter -> SS2 loads behind the garage picture ----
await page.evaluate(() => { const g = window.__game, W = g.world, R = W.road, r = g.rally, car = g.car; for (let s = 30; s <= W.stage.finishS + 45; s += 30) { const i = Math.round(s / W.DS); car.reset(R.rx[i], R.rz[i], Math.atan2(-R.tx[i], -R.tz[i])); r.update(1.1); if (r.state === 'done') break; } car.vx = car.vz = 0; r.update(3); r.update(3); });
await wait(1500); await key('Enter', 1500); await key('Enter', 2500); res.wx.push(Object.assign(await wxNow(), { at: 'service SS2 (forecast for SS2)' }));
const nav = page.waitForNavigation({ timeout: 900000, waitUntil: 'domcontentloaded' }).catch(() => null);
await page.keyboard.press('Enter'); for (let k = 0; k < 2; k++) { await wait(1200); try { if (await page.evaluate(() => !!document.querySelector('[data-ask]'))) await page.keyboard.press('Enter'); } catch (e) { break; } }
await nav; await wait(1500);
try { await page.screenshot({ path: out + '_4loading.jpg', type: 'jpeg', quality: 85 }); res.loadingShot = true; } catch (e) { res.loadingShot = String(e).slice(0, 80); }
res.loadingEl = await page.evaluate(() => { const L = document.getElementById('loading'); return L ? { cls: L.className, txt: L.textContent.slice(0, 60), img: (L.style.backgroundImage || '').length } : null; }).catch((e) => String(e).slice(0, 60));
await loaded(); await wait(2000); res.wx.push(Object.assign(await wxNow(), { at: 'SS2 loaded (grid)' }));
console.log(JSON.stringify(res, null, 1)); console.log('LOGS', logs.slice(0, 5));
await browser.close();
