// (step 100) the running game, every stage: does anything drawn cross the road (triangles against lines 0.7 / 1.7 m above it), and one
// picture every so often, joined later into sheets. usage: node tools/stagesweep.mjs <html> <stage,stage,..> [shots per stage] [out prefix]
import { createRequire } from 'node:module'; const puppeteer = createRequire('/home/claude/sauga-rally/package.json')('puppeteer-core');
const [html, list, n = '8', pre = '/tmp/sw'] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const si of list.split(',').map(Number)) {
  const p = await b.newPage(); await p.setViewport({ width: 800, height: 420 });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) errs.push(m.text().slice(0, 160)); });
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('rally_radio', 'loop'); } catch (e) { /**/ } });
  await p.goto('file://' + html + '?q=low&weather=sun&wchange=none&stage=' + si);
  await p.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
  await p.evaluate(() => { const g = window.__game; g.rally.start(); g.rally.update(6); });
  const N = Number(n), scan = () => p.evaluate(() => {
    const g = window.__game, W = g.world, R = W.road, DS = W.DS, hw = W.halfW, hits = {}, seg = (i, o, h) => [R.rx[i] - R.tz[i] * o, W.heightAt(R.rx[i], R.rz[i]) + h, R.rz[i] + R.tx[i] * o];
    const V = [0, 1, 2].map(() => [0, 0, 0]), carP = g.car;
    const tri = (A, B, C, a, d) => { const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], q = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], det = e1[0] * q[0] + e1[1] * q[1] + e1[2] * q[2]; if (Math.abs(det) < 1e-9) return false; const f = 1 / det, s = [a[0] - A[0], a[1] - A[1], a[2] - A[2]], u = f * (s[0] * q[0] + s[1] * q[1] + s[2] * q[2]); if (u < 0 || u > 1) return false; const r = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]], v = f * (d[0] * r[0] + d[1] * r[1] + d[2] * r[2]); if (v < 0 || u + v > 1) return false; const t = f * (e2[0] * r[0] + e2[1] * r[1] + e2[2] * r[2]); return t >= 0 && t <= 1; };
    const one = (name, pos, idx, M, nT) => { for (let k = 0; k < nT; k++) { for (let c = 0; c < 3; c++) { const vi = idx ? idx.getX(3 * k + c) : 3 * k + c, x = pos.getX(vi), y = pos.getY(vi), z = pos.getZ(vi); V[c][0] = M[0] * x + M[4] * y + M[8] * z + M[12]; V[c][1] = M[1] * x + M[5] * y + M[9] * z + M[13]; V[c][2] = M[2] * x + M[6] * y + M[10] * z + M[14]; }
        const cx = (V[0][0] + V[1][0] + V[2][0]) / 3, cz = (V[0][2] + V[1][2] + V[2][2]) / 3, rad = Math.max(...V.map((v) => Math.hypot(v[0] - cx, v[2] - cz))); if (rad > 60) continue;
        const n = W.nearestRoad(cx, cz, Math.min(60, rad + hw)); if (!n) continue; const i0 = n.idx !== undefined ? n.idx : Math.round(n.s / DS), w = Math.ceil((rad + 3) / DS);
        for (let i = Math.max(2, i0 - w); i < Math.min(W.M - 4, i0 + w); i += 1) { const s = i * DS; if (s > W.stage.finishS + 30) break; let hit = false; for (const o of [-hw + 0.5, -hw / 2, 0, hw / 2, hw - 0.5]) for (const h of [0.7, 1.7]) { const a = seg(i, o, h), e = seg(i + 1, o, h); if (tri(V[0], V[1], V[2], a, [e[0] - a[0], e[1] - a[1], e[2] - a[2]])) hit = true; } if (hit) { const key = name + '@' + Math.round(s / 5) * 5; hits[key] = (hits[key] || 0) + 1; } } } };
    const S = g.scene || (() => { let q = g.stageFx.group; while (q.parent) q = q.parent; return q; })(); let nm = 0; S.updateMatrixWorld(true);
    S.traverse((m) => { if (!m.isMesh || !m.geometry || !m.geometry.attributes.position) return; let q = m; while (q) { if (q.visible === false && q !== m) return; q = q.parent; }
      const G = m.geometry, pos = G.attributes.position, idx = G.index, nT = Math.min(G.drawRange.count === Infinity ? 1e9 : G.drawRange.count, idx ? idx.count : pos.count) / 3 | 0; if (nT > 400000) return; nm++;
      const mat = Array.isArray(m.material) ? m.material[0] : m.material, name = (m.name || mat.name || m.type) + '/' + pos.count + (m.isInstancedMesh ? 'i' : '');
      if (m.isInstancedMesh) { const A = m.instanceMatrix.array, W4 = m.matrixWorld.elements; if (!G.boundingSphere) G.computeBoundingSphere(); const br = G.boundingSphere.radius + G.boundingSphere.center.length(); for (let k = 0; k < m.count; k++) { const q = A.subarray(k * 16, k * 16 + 16), M = Array.from(q); M[12] += W4[12]; M[13] += W4[13]; M[14] += W4[14]; if (Math.hypot(M[0], M[1], M[2]) < 0.01) continue; if (Math.hypot(M[12] - carP.px, M[14] - carP.pz) < 6) continue; if (!W.nearestRoad(M[12], M[14], Math.min(60, br * 2 + hw))) continue; one(name, pos, idx, M, nT); } }
      else { const e = m.matrixWorld.elements; if (Math.hypot(e[12] - carP.px, e[14] - carP.pz) < 5 && (e[12] || e[14])) return; one(name, pos, idx, e, nT); } });
    return { nm, hits };
  });
  const all = {}; let info = null;
  for (let k = 0; k < N; k++) {
    await p.evaluate((f) => { const g = window.__game, W = g.world, R = W.road, s = W.stage.startS + (W.stage.finishS - W.stage.startS) * f, i = Math.min(W.M - 5, Math.round(s / W.DS)); g.car.reset(R.rx[i], R.rz[i], Math.atan2(-R.tx[i], -R.tz[i])); window.__s = Math.round(s); }, (k + 0.35) / N);
    await new Promise((r) => setTimeout(r, 11000));
    if (k % 3 === 1 || N < 3) { info = await scan(); for (const q in info.hits) all[q] = (all[q] || 0) + info.hits[q]; }
    await p.screenshot({ path: `${pre}_${si}_${k}.jpg`, type: 'jpeg', quality: 80 });
  }
  console.log('STAGE', si, 'meshes', info && info.nm, 'errors', errs.length, errs.slice(0, 3).join(' | ')); const ks = Object.keys(all); console.log('  drawn across the road:', ks.length ? ks.slice(0, 40).join('  ') : 'nothing'); await p.close();
}
await b.close();
