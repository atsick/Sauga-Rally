// (step 81) where his barn / brick house stand on a stage, and a picture of each from the road. usage: node tools/landshot.mjs <stage> <tag>
import { createRequire } from 'node:module'; const puppeteer = createRequire('/home/claude/sauga-rally/package.json')('puppeteer-core');
const [st, tag] = [+(process.argv[2] || 1), process.argv[3] || 'l'];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const page = await browser.newPage(); await page.setViewport({ width: 1100, height: 560 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message));
await page.goto('file:///home/claude/sauga-rally/dist/gravel-road-rally.html?q=low&weather=sun&wchange=none&stage=' + st);
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
await wait(800);
const L = await page.evaluate(() => { const g = window.__game, W = g.world, R = W.road; return g.stageFx.landmarks.map((m) => { let b = 1e9, bi = 0; for (let k = 0; k < R.rx.length; k++) { const d = Math.hypot(R.rx[k] - m.position.x, R.rz[k] - m.position.z); if (d < b) { b = d; bi = k; } } return { name: m.name, x: m.position.x, y: m.position.y, z: m.position.z, rot: m.rotation.y, d: +b.toFixed(1), s: bi * W.DS, bi }; }); });
console.log(JSON.stringify(L));
await page.evaluate(() => { const g = window.__game; g.setTyre('gravel'); g.rally.start(); }); await wait(400); await page.evaluate(() => window.__game.rally.update(6)); await wait(300);
let n = 0;
for (const m of L) for (const back of [45, -25]) {
  await page.evaluate((m, back) => { const g = window.__game, W = g.world, R = W.road, i = Math.max(0, Math.min(R.rx.length - 1, m.bi - Math.round(back / W.DS)));
    g.teleport(i / W.M, 0); window.__camOverride = { pos: [R.rx[i], W.heightAt(R.rx[i], R.rz[i]) + 1.6, R.rz[i]], target: [m.x, m.y + 2.5, m.z] }; }, m, back);
  await wait(3500); await page.screenshot({ path: `/tmp/land_${tag}_${n++}.jpg`, type: 'jpeg', quality: 85 });
}
for (const m of L) { // close: 14 m from it, from the road's side
  await page.evaluate((m) => { const c = Math.cos(m.rot), s = Math.sin(m.rot), g = window.__game; const px = m.x + 13 * c + 6 * s, pz = m.z - 13 * s + 6 * c;
    window.__camOverride = { pos: [px, g.world.heightAt(px, pz) + 2.0, pz], target: [m.x, m.y + 2.2, m.z] }; }, m);
  await wait(3000); await page.screenshot({ path: `/tmp/land_${tag}_${n++}.jpg`, type: 'jpeg', quality: 85 });
}
console.log(logs.slice(0, 5).join('\n') || 'no errors');
await browser.close();
