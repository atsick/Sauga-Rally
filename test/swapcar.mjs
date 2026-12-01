// Browser smoke test of the car swap (no screenshots): loads dist/gravel-road.html, puts a damaged car next to the player, swaps with G,
// checks the new body/damage, the car left behind, the mesh cache and that nothing logged an error. Slow load (~60 s in SwiftShader).
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const html = fileURLToPath(new URL('../dist/gravel-road.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1280,720'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
const logs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warn' || m.type() === 'warning') logs.push(m.type() + ': ' + m.text().slice(0, 300)); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await page.goto('file://' + html + '?q=low&police=0&traffic=6');
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 240000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await wait(1500);
const out = await page.evaluate(async () => {
  const g = window.__game, T = g.traffic, wait = (ms) => new Promise((r) => setTimeout(r, ms)), res = {};
  g.teleport(0.3, 14, 0); // player on the road, 14 m/s, traffic cleared and repopulated
  T.clear(); await wait(300);
  const s = T.playerS();
  res.bodyBefore = g.body;
  const t1 = T.place(g.body === 'hatch' ? 'sedan' : 'hatch', s + 6, 1, 14);
  t1.A.applyDamage(0.35, 1.3, 0.2, 0, -1, 9); t1.mesh.paintMat.color.setHex(0x2244aa);
  await wait(3500); // let a few frames run so every ordinary shader exists
  const kids0 = g.sc.scene.children.length, progs0 = g.renderer.info.programs.length;
  const tg = T.swapTarget(); res.target = tg && { ok: tg.ok, d: +tg.d.toFixed(1), rel: +tg.rel.toFixed(1), name: tg.T.name };
  const tag = [...document.body.children].find((e) => e.style && e.style.zIndex === '15' && e.textContent.includes('Take'));
  res.tagShown = !!tag && tag.style.display !== 'none';
  const dents = t1.A.dents.length, name1 = t1.name;
  res.blocked = g.swapBlocked(); res.cool = g.swapCool;
  res.swap1 = g.swap();
  await wait(300);
  res.bodyAfter = g.body; res.expectBody = name1;
  res.dentsKept = g.car.dents.length === dents && dents > 0;
  res.speed = +Math.hypot(g.car.vx, g.car.vz).toFixed(1);
  res.leftActive = T.active.filter((t) => t.name !== name1).length;
  res.takenGone = !t1.active;
  res.visibleBodies = [...g.sc.scene.children].filter((c) => c.visible && c.isGroup).length;
  // too soon: cooldown refuses a second swap
  res.swapAgainFast = g.swap();
  await wait(1500);
  const tg2 = T.swapTarget(); res.target2 = tg2 && { ok: tg2.ok, d: +tg2.d.toFixed(1) };
  res.swapBack = g.swap(); // back into the car he left (the old, undamaged body)
  await wait(300);
  res.bodyBack = g.body;
  // keyboard path and the V key still work
  for (let i = 0; i < 6; i++) { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyV' })); await wait(60); }
  res.kidsGrowth = g.sc.scene.children.length - kids0; res.progsGrowth = g.renderer.info.programs.length - progs0;
  res.carFinite = [g.car.px, g.car.pz, g.car.vx, g.car.vz, g.car.yaw, g.camera.position.x].every(Number.isFinite);
  return res;
});
console.log(JSON.stringify(out, null, 1));
console.log(logs.slice(0, 10).join('\n') || 'no errors');
await browser.close();
