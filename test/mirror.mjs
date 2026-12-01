// Browser check of the rear-view mirror by numbers (no pictures are saved): node test/mirror.mjs [preset] after a build. Slow load in SwiftShader.
// Checks: the mirror is drawn every Nth frame; a car behind on the LEFT shows up in the LEFT half of the mirror on screen; a police car's
// mirror-only glow adds blue; photo mode and the map hide it; X and the menu switch toggle and save it; no shadow pass, no new shader
// programs and no console errors while it runs, also at night.
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const html = fileURLToPath(new URL('../dist/gravel-road.html', import.meta.url));
const preset = process.argv[2] || 'low';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 3600000,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=640,360'] });
const page = await browser.newPage();
await page.setViewport({ width: 640, height: 360 });
const logs = [];
page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warn' || m.type() === 'warning') && !/GL Driver|GPU stall/.test(m.text())) logs.push(m.type() + ': ' + m.text().slice(0, 300)); });
page.on('console', (m) => { if (m.text().startsWith('STEP')) console.error(m.text() + ' ' + Math.round(performance.now() / 1000) + 's'); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await page.evaluateOnNewDocument(() => { try { localStorage.removeItem('rally_mirror'); } catch (e) { /* */ } });
await page.goto('file://' + html + '?q=' + preset + '&traffic=6', { timeout: 0 });
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 600000 });
const out = await page.evaluate(async () => {
  const g = window.__game, T = g.traffic, M = g.mirror, R = g.renderer, W = g.world, rd = W.road, res = {};
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), raf = () => new Promise((r) => requestAnimationFrame(r));
  const key = (code) => dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
  res.onByDefault = M.enabled; res.size = M.target.width + 'x' + M.target.height; res.every = M.every; res.far = M.spec.far; res.samples = M.target.samples;
  // the straightest 150 m of the loop, so a car 40-120 m behind is in plain sight
  let bi = 60, bd = 1e9;
  for (let i = 60; i < W.M; i += 5) { const a = i - 50; let dev = 0; const ux = rd.rx[i] - rd.rx[a], uz = rd.rz[i] - rd.rz[a], l = Math.hypot(ux, uz); for (let k = a; k <= i; k += 5) dev = Math.max(dev, Math.abs((rd.rx[k] - rd.rx[a]) * uz - (rd.rz[k] - rd.rz[a]) * ux) / l + Math.abs(rd.ry[k] - (rd.ry[a] + (rd.ry[i] - rd.ry[a]) * (k - a) / 50)) * 2); if (dev < bd) { bd = dev; bi = i; } }
  g.police.setEnabled(false); g.teleport(bi / W.M, 0, 0); T.clear();
  for (let k = 0; k < 6; k++) await raf();
  console.log('STEP cadence');
  // 1. cadence
  { const r0 = M.renders; for (let k = 0; k < 12; k++) await raf(); res.picturesIn12Frames = M.renders - r0; }
  const progs0 = R.info.programs.length;
  // read the mirror as it is on screen (RGBA8 from the canvas, straight after drawing)
  const gl = R.getContext(), pr = R.getPixelRatio();
  const w = Math.round(Math.max(220, Math.min(480, innerWidth * 0.26))), h = Math.round(w / 4), x = Math.round((innerWidth - w) / 2), top = 10;
  const grab = (mirrorDraw) => { M.renderNow(); g.post.render(0, 0); if (mirrorDraw) M.draw(); const b = new Uint8Array(w * pr * h * pr * 4); R.setRenderTarget(null); gl.readPixels(x * pr, (innerHeight - top - h) * pr, w * pr, h * pr, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
  const stat = (a, b) => { let s = 0, sx = 0, blue = 0; const ww = w * pr, hh = h * pr; for (let j = 0; j < hh; j++) for (let i = 0; i < ww; i++) { const o = (j * ww + i) * 4, d = Math.abs(a[o] - b[o]) + Math.abs(a[o + 1] - b[o + 1]) + Math.abs(a[o + 2] - b[o + 2]); if (d > 24) { s++; sx += i / ww; blue += (a[o + 2] - b[o + 2]) - (a[o] - b[o]); } } return { pixels: s, centreX: s ? +(sx / s).toFixed(2) : null, blueGain: s ? Math.round(blue / s) : 0 }; };
  console.log('STEP pixels');
  g.setPaused(true); await raf(); await raf(); T.clear();
  const fwd = [-Math.sin(g.car.yaw), -Math.cos(g.car.yaw)], left = [fwd[1], -fwd[0]]; // (left of the direction of travel)
  const put = (t, back, side) => { const A = t.A; A.px = g.car.px - fwd[0] * back + left[0] * side; A.pz = g.car.pz - fwd[1] * back + left[1] * side; A.yaw = g.car.yaw; A.y = W.heightAt(A.px, A.pz) + (g.car.y - W.heightAt(g.car.px, g.car.pz)); t.mesh.sync(A); t.mesh.update(A, 0, 0); };
  const empty = grab(true), noMirror = grab(false);
  res.mirrorDrawnOnScreen = stat(empty, noMirror).pixels; // how many pixels of that rectangle the mirror changes
  { const o = (2 * pr * w * pr + Math.floor(w * pr / 2)) * 4; res.housingPixel = [empty[o], empty[o + 1], empty[o + 2]]; } // 2 px in from the bottom edge: the dark frame
  { const c0 = T.pool.find((t) => !t.cop), bk = [0.1, 0.2, 0.3, 0.45, 1e9], o = bk.map(() => ({ parts: 0, tris: 0 }));
    const f = (n) => { if (!n.isMesh) return; if (!n.geometry.boundingSphere) n.geometry.computeBoundingSphere(); const r = n.geometry.boundingSphere.radius, i = bk.findIndex((b) => r < b), ge = n.geometry; o[i].parts++; o[i].tris += Math.round((ge.index ? ge.index.count : ge.attributes.position.count) / 3); };
    c0.mesh.root.traverse(f); for (const wl of c0.mesh.wheels) wl.group.traverse(f); res.carPartsByRadius = { body: c0.name, 'under0.1': o[0], 'under0.2': o[1], 'under0.3': o[2], 'under0.45': o[3], bigger: o[4] }; }
  // 2. a car 25 m behind, 5 m to the LEFT
  const c1 = T.place(null, T.playerS() - 25, 1, 0); put(c1, 25, 5);
  const withCar = grab(true); res.carBehindLeft = stat(withCar, empty);
  put(c1, 25, -5); const withCarR = grab(true); res.carBehindRight = stat(withCarR, empty);
  put(c1, 150, 0); res.carAt150m = stat(grab(true), empty).pixels;
  put(c1, 4000, 0);
  // 3. a police car 90 m behind: its glow (mirror only)
  const cop = T.spawnCop({ mode: 'chase', s: T.playerS() - 90, dir: 1, v: 0 });
  res.copHasGlow = !!(cop && cop.glow);
  if (cop) { put(cop, 90, 0); cop.glow.visible = false; const a = grab(true); cop.glow.visible = true; const b = grab(true); res.copGlowAt90m = stat(b, a);
    // and the main view must not draw the glow
    const m0 = (() => { g.post.render(0, 0); return 0; })(); let seen = 0; const orig = R.renderBufferDirect.bind(R); R.renderBufferDirect = (cam, sc, ge, ma, ob, gr) => { if (ob === cop.glow && cam === g.camera) seen++; return orig(cam, sc, ge, ma, ob, gr); }; g.post.render(0, 0); R.renderBufferDirect = orig; res.glowDrawnInMainView = seen; }
  // 4. what one mirror picture draws: the empty road, then with one car 12 m behind and one 20 m ahead (stand-ins in the mirror only, real parts in the main view only); no shadow pass
  {
    const count = (fn) => { const o = { drawCalls: 0, triangles: 0, shadowPassDraws: 0, playerCarDraws: 0, standIns: 0, standInsInOtherViews: 0 }; const orig = R.renderBufferDirect.bind(R); const mine = new Set(); g.carMesh.root.traverse((n) => mine.add(n));
      R.renderBufferDirect = (cam, sc, ge, ma, ob, gr) => { if (cam === M.camera) { o.drawCalls++; o.triangles += Math.round((ge.index ? ge.index.count : ge.attributes.position.count) / 3); if (ma.isMeshDepthMaterial || ma.isMeshDistanceMaterial) o.shadowPassDraws++; if (mine.has(ob)) o.playerCarDraws++; if (ob.userData.mirrorOnly) o.standIns++; } else if (ob.userData.mirrorOnly) o.standInsInOtherViews++; return orig(cam, sc, ge, ma, ob, gr); };
      fn(); R.renderBufferDirect = orig; return o; };
    T.clear(); res.mirrorPictureEmptyRoad = count(() => { M.renderNow(); });
    g.setPaused(false); const near = T.place(null, T.playerS() - 12, 1, 0), ahead = T.place(null, T.playerS() + 20, 1, 0); await raf(); await raf(); g.setPaused(true); await raf();
    res.standInTrianglesPerCar = T.pool.map((t) => t.name + (t.cop ? '-cop ' : ' ') + t.standIn + ' in ' + t.standInMeshes).filter((v, i, a) => a.indexOf(v) === i);
    res.mirrorPictureCar12mBehind = count(() => { M.renderNow(); g.post.render(0, 0); });
    res.carBehindDistance = near ? +Math.hypot(near.A.px - g.car.px, near.A.pz - g.car.pz).toFixed(1) : null;
  }
  res.shadowsOn = R.shadowMap.enabled; res.shadowAutoUpdateAfter = R.shadowMap.autoUpdate;
  g.setPaused(false); T.clear();
  console.log('STEP hide');
  // 5. hidden in photo mode and on the map
  { g.setPhoto(true); await raf(); await raf(); const r0 = M.renders; for (let k = 0; k < 12; k++) await raf(); res.picturesInPhotoMode = M.renders - r0; g.setPhoto(false); for (let k = 0; k < 6; k++) await raf(); const r1 = M.renders; for (let k = 0; k < 12; k++) await raf(); res.picturesAfterPhotoMode = M.renders - r1; }
  { g.hud.openMap(true); await raf(); await raf(); const r0 = M.renders; for (let k = 0; k < 12; k++) await raf(); res.picturesOnMap = M.renders - r0; g.hud.openMap(false); }
  console.log('STEP switches');
  // 6. the key and the menu switch
  key('KeyX'); res.afterX = M.enabled; res.savedAfterX = localStorage.getItem('rally_mirror');
  { await raf(); const r0 = M.renders; for (let k = 0; k < 12; k++) await raf(); res.picturesWhenOff = M.renders - r0; }
  key('Escape'); await raf();
  [...document.querySelectorAll('#menu .tab')].find((b) => b.dataset.t === 'Camera').click();
  const on = document.querySelector('#menu [data-mir="1"]'); res.menuHasSwitch = !!on; if (on) on.click();
  res.afterMenuOn = M.enabled; res.savedAfterMenu = localStorage.getItem('rally_mirror');
  key('Escape'); await raf();
  console.log('STEP night');
  // 7. night, traffic and police back on, drive for a while: shader programs must not grow because of the mirror
  M.setEnabled(false); g.sc.setTimeOfDay(23); g.police.setEnabled(true); T.populate(); g.police.setHeat(3);
  window.__input.up = true; for (let k = 0; k < 60; k++) await raf(); window.__input.up = false;
  res.cops = T.cops.length; res.programsNightMirrorOff = R.info.programs.length; const pk = new Set(R.info.programs.map((p) => p.cacheKey));
  M.setEnabled(true); for (let k = 0; k < 12; k++) await raf(); res.programsNightMirrorOn = R.info.programs.length; // must be the same number
  res.newPrograms = R.info.programs.filter((p) => !pk.has(p.cacheKey)).map((p) => p.name + ' ' + p.cacheKey.slice(0, 60));
  return res;
});
console.log(JSON.stringify(out, null, 1));
console.log(logs.length ? 'LOGS:\n' + logs.join('\n') : 'no console errors or warnings');
await browser.close();
