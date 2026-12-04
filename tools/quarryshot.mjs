// (step 82) the quarry's games: pictures of the bowl line, the hill climb's start, arrows and finish; the clock running.
// usage: node tools/quarryshot.mjs <tag>
import { createRequire } from 'node:module'; const puppeteer = createRequire('/home/claude/sauga-rally/package.json')('puppeteer-core');
const tag = process.argv[2] || 'q';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const page = await browser.newPage(); await page.setViewport({ width: 1100, height: 560 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/TUNNEL/.test(m.text())) logs.push('CONSOLE ' + m.text()); });
await page.evaluateOnNewDocument(() => { try { sessionStorage.setItem('rally_freeroam', '1'); localStorage.setItem('rally_radio', 'loop'); } catch (e) {} });
await page.goto('file:///home/claude/sauga-rally/dist/gravel-road-rally.html?q=low&weather=sun&wchange=none&stage=0');
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
await wait(800); await page.evaluate(() => { const g = window.__game; g.rally.start(); }); await wait(500);
await page.evaluate(() => window.__game.enterQuarry()); await wait(3000);
console.log(await page.evaluate(() => JSON.stringify({ st: window.__game.rally.state, inQ: window.__game.inQuarry })));
const shots = JSON.parse(process.env.SHOTS || '[]');
const views = shots.length ? shots : [
  ['bowl', [172 - 20, 6, 6 - 70], [172, 3, 6 - 30]],
  ['climbstart', [-199 * 0.55, 4, -110 * 0.55], [-199 * 0.8, 2, -110 * 0.8]],
  ['finish', [333 - 40, 30, 90 - 30], [333, 25, 90]],
];
if (process.env.DUMP) { // (step 84) beside the dumper, wherever it is now
  await page.evaluate(() => { const g = window.__game, d = g.quarry.dumper, y = g.quarry.heightAt(d.x, d.z); window.__camOverride = { pos: [d.x + 6, y + 3, d.z + 5], target: [d.x, y + 1.2, d.z] }; });
  await wait(1500); await page.screenshot({ path: `/tmp/qs_${tag}_dumpnear.jpg`, type: 'jpeg', quality: 85 });
}
for (const [nm, pos, tgt] of views) {
  await page.evaluate((pos, tgt) => { const g = window.__game, X = 40000, Z = 40000; window.__camOverride = { pos: [pos[0] + X, pos[1] + g.quarry.heightAt(pos[0] + X, pos[2] + Z), pos[2] + Z], target: [tgt[0] + X, tgt[1] + g.quarry.heightAt(tgt[0] + X, tgt[2] + Z), tgt[2] + Z] }; }, pos, tgt);
  await wait(2500); await page.screenshot({ path: `/tmp/qs_${tag}_${nm}.jpg`, type: 'jpeg', quality: 85 });
}
// the clock: the car put just below the climb's start line, rolling up the first haul road
await page.evaluate(() => { window.__camOverride = null; const g = window.__game, c = g.car, G = 40000; const a = -2.5, q = (d) => 1 + d / 200, p = (d) => [230 * q(d) * Math.cos(a) + G, 170 * q(d) * Math.sin(a) + G];
  const [x0, z0] = p(-44), [x1, z1] = p(-30), l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l; c.reset(x0, z0, Math.atan2(-ux, -uz)); c.vx = ux * 12; c.vz = uz * 12; for (const w of c.wheels) w.omega = 12 / 0.31; });
await wait(2500); await page.screenshot({ path: `/tmp/qs_${tag}_clock.jpg`, type: 'jpeg', quality: 85 });
console.log(await page.evaluate(() => JSON.stringify(window.__game.qGames.state.climb)));
console.log(logs.slice(0, 5).join('\n') || 'no errors');
await browser.close();
