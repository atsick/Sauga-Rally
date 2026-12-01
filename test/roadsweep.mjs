// (step 35) Is anything standing ON the stage road? Drives the camera along the whole stage in 200 m steps (so the streamed cells are
// built) and at every road sample shoots rays straight down across the road (centre and +-0.4 half width) and asks the collision
// world (collideCircle) there. Prints every hit that is not the road / ground / water: what it is (material name), where (s, side),
// how high above the road. node test/roadsweep.mjs [stages=0,1,2,3] [q=low]   env HTML
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [stages = '0,1,2,3', q = 'low'] = process.argv.slice(2);
const html = process.env.HTML || fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 3600000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=320,180'] });
for (const stage of stages.split(',')) {
  const page = await browser.newPage(); await page.setViewport({ width: 320, height: 180 });
  const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message));
  await page.goto('file://' + html + '?q=' + q + '&stage=' + stage + '&weather=sun&police=0&traffic=0');
  await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
  await page.evaluate(() => window.__game.rally.start());
  const L = await page.evaluate(() => { const W = window.__game.world; return (W.M - 1) * W.DS; });
  const found = [];
  for (let s0 = 0; s0 < L; s0 += 200) {
    await page.evaluate((s0) => { const g = window.__game, W = g.world, R = W.road, i = Math.min(W.M - 1, Math.round((s0 + 100) / W.DS)); g.car.reset(R.rx[0], R.rz[0], 0); window.__camOverride = { pos: [R.rx[i], W.heightAt(R.rx[i], R.rz[i]) + 30, R.rz[i]], target: [R.rx[i] + 1, W.heightAt(R.rx[i], R.rz[i]), R.rz[i]] }; g.sc.prime(R.rx[i], R.rz[i]); }, s0);
    await new Promise((r) => setTimeout(r, 2500));
    found.push(...await page.evaluate((s0, skipSrc) => {
      const g = window.__game, W = g.world, R = W.road, T = window.__THREE || null, out = [];
      const sc = g.sc.scene, skip = new RegExp(skipSrc, "i");
      const meshes = []; sc.traverse((o) => { if ((o.isMesh || o.isInstancedMesh) && o.visible && o.material && !skip.test(o.material.name || '') && !o.isSkinnedMesh) { let p = o, car = false; while (p) { if (p === g.carMesh || (p.userData && p.userData.car)) car = true; p = p.parent; } if (!car) meshes.push(o); } });
      const RC = g.raycaster || (g.makeRaycaster && g.makeRaycaster());
      for (let i = Math.round(s0 / W.DS); i < Math.min(W.M, Math.round((s0 + 200) / W.DS)); i++) {
        const nx = -R.tz[i], nz = R.tx[i], y = R.ry[i];
        for (const o of [-0.4, 0, 0.4]) {
          const x = R.rx[i] + nx * o * W.halfW * 2, z = R.rz[i] + nz * o * W.halfW * 2;
          const h = W.collideCircle(x, z, 0.3);
          if (h) out.push({ s: Math.round(i * W.DS), side: o, what: 'COLLIDER kind ' + h.kind, h: 0 });
          if (RC) {
            RC.set({ x, y: y + 8, z }, { x: 0, y: -1, z: 0 }); RC.far = 8.2;
            const hits = RC.intersectObjects(meshes, false);
            for (const hh of hits) if (hh.point.y > y + 0.12 && !(/tree|leaf/.test(hh.object.material.name) && hh.point.y > y + 3.2)) { out.push({ s: Math.round(i * W.DS), side: o, what: (hh.object.material.name || '?') + '/' + (hh.object.name || hh.object.type), h: +(hh.point.y - y).toFixed(2) }); break; }
          }
        }
      }
      return out;
    }, s0, process.env.SKIP || '^(road|terrain|ground|water|sky|SkyShader|impostor|grass|shoulder|ditch|verge)$'));
  }
  // one line per object: group hits within 6 m
  const groups = [];
  for (const f of found) { const g = groups.find((g) => g.what === f.what && Math.abs(g.s1 - f.s) <= 6); if (g) { g.s1 = f.s; g.n++; g.h = Math.max(g.h, f.h); g.sides.add(f.side); } else groups.push({ what: f.what, s0: f.s, s1: f.s, n: 1, h: f.h, sides: new Set([f.side]) }); }
  console.log(`== stage ${stage} (${Math.round(L)} m): ${groups.length} things on the road`);
  for (const g of groups) console.log(`  s ${g.s0}-${g.s1}  ${g.what}  hits ${g.n}  up to ${g.h} m  across ${[...g.sides].join('/')}`);
  if (logs.length) console.log(logs);
  await page.close();
}
await browser.close();
