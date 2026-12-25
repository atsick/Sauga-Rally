// (step 122) how well the billboards stand in for the tree models: the same view with every tree a model, then with every tree beyond 30 m a
// billboard. Prints the mean colour difference (0-255) and the share of pixels that differ a lot. node tools/impmatch.mjs <html> [stage] [s,s] [q] [outPrefix]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const [html, stage = '0', list = '1300,3000', q = 'low', out = ''] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=960,540'] });
const page = await browser.newPage(); await page.setViewport({ width: 960, height: 540 });
page.on('pageerror', (e) => console.log('PAGEERROR ' + e.message));
await page.goto('file://' + html + '?q=' + q + '&stage=' + stage + '&weather=sun&wchange=none&hour=14&wind=0&dres=0&police=0&traffic=0');
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
await page.addStyleTag({ content: '#ui,#rallyCard,#rallyBig,#rallyBar,#banner,#fps{display:none!important}' });
await page.evaluate(() => { const g = window.__game, F = g.sc.foliage, u = F.updateTrees; g.rally.start(); g.setPhoto(true); window.__near = 30; F.updateTrees = (x, z, T, b, t) => u(x, z, (window.__T && window.__T.near === window.__near) ? window.__T : (window.__T = { ...T, near: window.__near, lod0M: window.__near, lodM: window.__near > 100 ? 300 : 12, dist: 250, shadows: false }), 1e9, t); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (const s of list.split(',').map(Number)) {
  const pics = [];
  for (const near of [300, 30]) {
    await page.evaluate((s, near) => { const g = window.__game, W = g.world, R = W.road, i = Math.round(s / W.DS), nx = -R.tz[i], nz = R.tx[i], x = R.rx[i], z = R.rz[i], y = W.heightAt(x, z) + 9; window.__near = near; g.car.reset(R.rx[Math.max(0, i - 200)], R.rz[Math.max(0, i - 200)], 0); window.__camOverride = { pos: [x, y, z], target: [x + nx * 40 + R.tx[i] * 60, y - 1, z + nz * 40 + R.tz[i] * 60] }; g.camera.near = 60; g.camera.updateProjectionMatrix(); g.sc.prime(x, z); }, s, near); // (nothing nearer than 60 m is drawn: only what is a model in one picture and a billboard in the other)
    if (process.env.ALPHA) await page.evaluate((a) => window.__game.sc.foliage.treeGroup.traverse((o) => { if (o.material && o.material.name === 'impostor') o.material.alphaTest = a; }), +process.env.ALPHA); // (try another edge)
    await wait(9000);
    pics.push(await page.screenshot({ type: 'png', encoding: 'base64' }));
  }
  if (out) pics.forEach((b, i) => fs.writeFileSync(`${out}_${s}_${i ? 'billboards' : 'models'}.png`, Buffer.from(b, 'base64')));
  console.log(s, JSON.stringify(await page.evaluate(async (P) => { const D = []; for (const b of P) { const im = new Image(); im.src = 'data:image/png;base64,' + b; await im.decode(); const c = new OffscreenCanvas(im.width, im.height), x = c.getContext('2d'); x.drawImage(im, 0, 0); D.push(x.getImageData(0, 0, im.width, im.height).data); }
    let sum = 0, big = 0, n = D[0].length / 4; for (let i = 0; i < D[0].length; i += 4) { const d = (Math.abs(D[0][i] - D[1][i]) + Math.abs(D[0][i + 1] - D[1][i + 1]) + Math.abs(D[0][i + 2] - D[1][i + 2])) / 3; sum += d; if (d > 40) big++; } return { meanDiff: +(sum / n).toFixed(2), bigPct: +(100 * big / n).toFixed(2) }; }, pics)));
}
await browser.close();
