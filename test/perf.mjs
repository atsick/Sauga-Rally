// usage: node test/perf.mjs [html] [presets] [extra query]  -> per preset: draw calls, triangles (main + shadow pass, by category),
// geometry / texture memory, JS heap and CPU time of the scene update, averaged over fixed points on the loop.
// The rear-view mirror is counted on its own (what one mirror picture costs, and how often it is drawn); main/shadow numbers are the main view only.
// SPOTS_S=100,2420,5000 node test/perf.mjs ... = measure at those distances along the road (rally stage) instead of the default spots.
// SwiftShader has no GPU: the numbers that mean something here are counts, bytes and CPU-side milliseconds, NOT fps.
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url));
const [html = path.join(here, '../dist/gravel-road.html'), presets = 'low,medium,high,ultra', extra = ''] = process.argv.slice(2);
const SPOTS = [0.05];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=480,270', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
for (const q of presets.split(',')) {
  const page = await browser.newPage();
  await page.setViewport({ width: 480, height: 270 });
  page.on('pageerror', (e) => console.log('PAGEERROR: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) console.log('console.error: ' + m.text().slice(0, 300)); });
  await page.goto('file://' + path.resolve(html) + '?police=0&traffic=0&q=' + q + (extra ? '&' + extra : ''), { timeout: 0 });
  await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 1500000 });
  if (process.env.SPOTS_S) await page.evaluate((v) => { window.__spotsS = v; }, process.env.SPOTS_S.split(',').map(Number));
  // (20 Nov) rally game: the menu pages now show the garage instead of the stage, so start the stage (countdown) to measure the stage view;
  // GARAGE=1 measures the garage instead
  if (!process.env.GARAGE) await page.evaluate(() => { const r = window.__game.rally; if (r && r.state === 'ready') r.start(); });
  const res = await page.evaluate(async (SPOTS) => {
    SPOTS = SPOTS.slice();
    const g = window.__game, R = g.renderer, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), raf = () => new Promise((r) => requestAnimationFrame(r));
    const cat = {}, catCalls = {}, mirCat = {}; let shadowTris = 0, shadowCalls = 0, mainTris = 0, mainCalls = 0, mirTris = 0, mirCalls = 0;
    const mcam = g.mirror ? g.mirror.camera : null; let mirN = 0;
    const orig = R.renderBufferDirect.bind(R);
    let on = false;
    R.renderBufferDirect = (camera, scene, geometry, material, object, group) => {
      if (on) {
        let n = geometry.index ? geometry.index.count : geometry.attributes.position.count;
        const dr = geometry.drawRange; if (dr && isFinite(dr.count)) n = Math.min(n, dr.count);
        if (group) n = group.count;
        n = n / 3 * (object.isInstancedMesh ? object.count : (geometry.isInstancedBufferGeometry ? Math.min(geometry.instanceCount, geometry._maxInstanceCount === undefined ? Infinity : geometry._maxInstanceCount) : 1));
        const shadow = material.isMeshDepthMaterial || material.isMeshDistanceMaterial || (material.userData && material.userData.shadowPass);
        if (object.isLine || object.isPoints) n = 0;
        if (mcam && camera === mcam) { mirTris += n; mirCalls++; const nm = (object.material && object.material.name) || material.name || 'other'; mirCat[nm] = (mirCat[nm] || 0) + n; }
        else if (shadow) { shadowTris += n; shadowCalls++; } else if (camera !== g.camera) { /* post passes, the mirror's copy to the screen */ } else {
          mainTris += n; mainCalls++;
          const name = (object.material && object.material.name) || material.name || 'other';
          cat[name] = (cat[name] || 0) + n; catCalls[name] = (catCalls[name] || 0) + 1;
        }
      }
      return orig(camera, scene, geometry, material, object, group);
    };
    let frames = 0, calls = 0, tris = 0, updMs = 0, updMax = 0, updLong = 0;
    R.info.autoReset = false;
    { // first two spots: the stretch of road with the most forest along it (what the built-in benchmark drives), third: SPOTS[0]
      const w0 = g.world, rd = w0.road; let best = -1, bi = 0;
      for (let i = 0; i < w0.M; i += 10) { let f = 0; for (let k = 0; k < 200; k += 20) { const j = (i + k) % w0.M; f += w0.forestAt(rd.rx[j] - rd.tz[j] * 30, rd.rz[j] + rd.tx[j] * 30) + w0.forestAt(rd.rx[j] + rd.tz[j] * 30, rd.rz[j] - rd.tx[j] * 30); } if (f > best) { best = f; bi = i; } }
      SPOTS = [bi / w0.M, ((bi + 100) % w0.M) / w0.M, SPOTS[0]];
      if (window.__spotsS) SPOTS = window.__spotsS.map((m) => m / (w0.M * w0.DS)); // SPOTS_S=100,2420,... (metres along the road) measures there instead
    }
    for (const f of SPOTS) {
      g.teleport(f, 0, 0);
      await raf(); await raf();
      for (let k = 0; k < 2; k++) { g.sc.prime(g.camera.position.x, g.camera.position.z); await raf(); }
      for (let k = 0; k < 600; k++) g.sc.update(g.camera.position.x, g.camera.position.z, { x: g.car.px, y: g.car.y, z: g.car.pz }, 0, 4); // let the grass finish streaming in
      await sleep(300); await raf();
      for (let k = 0; k < 6; k++) { // (6 frames: the mirror is drawn on every 2nd or 3rd of them)
        const m0 = g.mirror ? g.mirror.renders : 0;
        R.info.reset(); on = true; await raf(); on = false;
        if (g.mirror) mirN += g.mirror.renders - m0;
        frames++; calls += R.info.render.calls; tris += R.info.render.triangles;
      }
      // streaming cost: slide the camera 150 m at 30 m/s in 1/60 s steps and time every scene update (CPU only, nothing is drawn)
      for (let k = 0; k < 300; k++) { const t0 = performance.now(); g.sc.update(g.camera.position.x + k * 0.5, g.camera.position.z, { x: g.car.px + k * 0.5, y: g.car.y, z: g.car.pz }, 1 / 60, 4); const ms = performance.now() - t0; updMs += ms / 300; if (ms > updMax) updMax = ms; if (ms > 8) updLong++; }
    }
    // CPU side of one mirror picture against one whole main frame (three.js work + sending the draw commands; not the GPU's time)
    let mirMs = null, mainMs = null;
    { const N = 40; let t0 = performance.now(); for (let k = 0; k < N; k++) g.post.render(0, 0); mainMs = (performance.now() - t0) / N;
      if (g.mirror && g.mirror.enabled) { t0 = performance.now(); for (let k = 0; k < N; k++) g.mirror.renderNow(); mirMs = (performance.now() - t0) / N; } }
    let geoBytes = 0, texBytes = 0; const seenG = new Set(), seenT = new Set();
    const addTex = (t) => { if (!t || !t.isTexture || seenT.has(t)) return; seenT.add(t); const im = t.image; if (im && im.width) texBytes += im.width * im.height * 4 * (t.generateMipmaps === false ? 1 : 1.33); };
    g.sc.scene.traverse((o) => {
      const ge = o.geometry; if (ge && !seenG.has(ge)) { seenG.add(ge); for (const k in ge.attributes) { const a = ge.attributes[k]; geoBytes += (a.data ? a.data.array : a.array).byteLength; } if (ge.index) geoBytes += ge.index.array.byteLength; }
      const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of ms) for (const k in m) addTex(m[k]);
    });
    if (window.gc) window.gc();
    const r = (v) => Math.round(v);
    const c2 = {}; for (const k in cat) c2[k] = r(cat[k] / frames);
    const c3 = {}; for (const k in catCalls) c3[k] = r(catCalls[k] / frames);
    const mc = {}; for (const k in mirCat) mc[k] = r(mirCat[k] / Math.max(1, mirN));
    return { mirror: g.mirror && g.mirror.enabled ? { on: true, size: g.mirror.target.width + 'x' + g.mirror.target.height, far: g.mirror.spec.far, every: g.mirror.every, picturesIn: mirN + '/' + frames, callsEach: r(mirCalls / Math.max(1, mirN)), trisEach: r(mirTris / Math.max(1, mirN)), callsPerFrame: r(mirCalls / frames), trisPerFrame: r(mirTris / frames), cat: mc, cpuMsEach: +mirMs.toFixed(2) } : { on: false }, mainCpuMs: +mainMs.toFixed(2),
      calls: r(calls / frames), tris: r(tris / frames), mainCalls: r(mainCalls / frames), mainTris: r(mainTris / frames), shadowCalls: r(shadowCalls / frames), shadowTris: r(shadowTris / frames), cat: c2, catCalls: c3,
      geometries: R.info.memory.geometries, textures: R.info.memory.textures, programs: R.info.programs.length, geoMB: +(geoBytes / 1048576).toFixed(1), texMB: +(texBytes / 1048576).toFixed(1),
      heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null, sceneUpdateMs: +(updMs / SPOTS.length).toFixed(3), sceneUpdateMaxMs: +updMax.toFixed(1), updatesOver8ms: updLong };
  }, SPOTS);
  console.log(q, JSON.stringify(res)); console.error(q + ' done ' + Math.round(performance.now() / 1000) + 's');
  await page.close();
}
await browser.close();
