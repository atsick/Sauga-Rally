// (step 34) tree numbers: per-prototype triangles and how many trees are drawn near / as billboards, at a few places of a stage
// node test/treestat.mjs [html] [stage] [s,s,...] [q]
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [html = fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url)), stage = '0', list = '1300', q = 'low'] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=480,270'] });
const page = await browser.newPage(); await page.setViewport({ width: 480, height: 270 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) logs.push(m.text().slice(0, 200)); });
await page.goto('file://' + html + '?q=' + q + '&stage=' + stage + '&weather=sun&police=0&traffic=0');
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
await page.evaluate(() => window.__game.rally.start());
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (const s of list.split(',').map(Number)) {
  await page.evaluate((s) => { const g = window.__game, W = g.world, R = W.road, i = Math.round(s / W.DS); g.car.reset(R.rx[i], R.rz[i], Math.atan2(-R.tx[i], -R.tz[i])); g.sc.prime(R.rx[i], R.rz[i]); }, s);
  await wait(8000);
  console.log(s, JSON.stringify(await page.evaluate(() => {
    const out = { lod: [[0, 0, 0], [0, 0, 0]], near: 0, nearTris: 0, impTrees: 0, meshes: 0 }; // (lod: model trees, [meshes, instances, triangles] of lod 0 / lod 1)
    window.__game.sc.scene.traverse((o) => {
      if (o.isInstancedMesh && o.visible && o.count > 0 && o.material && /leaf|bark|tree/.test(o.material.name)) {
        const t = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
        out.meshes++; out.nearTris += t * o.count; out.near += o.material.name === 'bark' ? 0 : o.count;
        if (o.userData.j !== undefined) { const L = out.lod[o.userData.j]; L[0]++; L[1] += o.count; L[2] += t * o.count; }
      }
      if (o.isMesh && o.material && o.material.name === 'impostor' && o.visible) out.impTrees += o.geometry.index.count / 6 / (window.__game.sc.foliage.impInfo ? window.__game.sc.foliage.impInfo().IS : 1);
    });
    return out;
  })));
}
console.log(JSON.stringify(logs));
await browser.close();
