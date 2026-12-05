// (step 89) height steps in the ground round the delineator posts (2 cm walks). usage: node tools/stepscan.mjs <stage 0-5>
import { createRequire } from 'node:module'; const puppeteer = createRequire('/home/claude/sauga-rally/package.json')('puppeteer-core');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); await p.setViewport({ width: 1000, height: 560 });
await p.goto('file:///home/claude/sauga-rally/dist/gravel-road-rally.html?q=low&weather=sun&wchange=none&stage=' + (process.argv[2] || 5));
await p.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
await new Promise((r) => setTimeout(r, 1500));
console.log(await p.evaluate(() => { const W = window.__game.world, R = W.road, B = W.breakables.all.filter((q) => q.kind === 'post');
  const info = B.map((q) => { let bi = 0, bd = 1e9; for (let k = 0; k < R.rx.length; k++) { const d = (R.rx[k] - q.x) ** 2 + (R.rz[k] - q.z) ** 2; if (d < bd) { bd = d; bi = k; } }
    const side = Math.sign((q.x - R.rx[bi]) * -R.tz[bi] + (q.z - R.rz[bi]) * R.tx[bi]); return { q, bi, side }; });
  const has = new Set(info.map((o) => o.bi + ':' + o.side));
  const stepAt = (x0, z0) => { let mx = 0, at = null; const S = 0.02; for (let a = 0; a < 4; a++) { const ux = Math.cos(a * Math.PI / 4), uz = Math.sin(a * Math.PI / 4); for (let o = -3; o <= 3; o += 0.5) { const px = x0 - uz * o, pz = z0 + ux * o; let hp = W.heightAt(px - ux * 3, pz - uz * 3);
      for (let t = -3 + S; t <= 3; t += S) { const h = W.heightAt(px + ux * t, pz + uz * t), d = Math.abs(h - hp); if (d > mx) { mx = d; at = [+(px + ux * t - x0).toFixed(2), +(pz + uz * t - z0).toFixed(2), +hp.toFixed(3), +h.toFixed(3)]; } hp = h; } } } return [mx, at]; };
  const F = [], O = [];
  for (const o of info) { const first = !has.has((o.bi - 3) + ':' + o.side); const [mx, at] = stepAt(o.q.x, o.q.z); (first ? F : O).push({ mx: +mx.toFixed(3), at, bi: o.bi, side: o.side }); if (O.length > 40 && F.length > 40) break; }
  const st = (a) => { const s = a.map((v) => v.mx).sort((x, y) => x - y); return { n: s.length, med: s[s.length >> 1], max: s[s.length - 1], over5: s.filter((v) => v > 0.05).length }; };
  const why = (o) => { const x = B.find((q) => true) && null; return null; };
  const all = F.concat(O).filter((v) => v.mx > 0.05).slice(0, 12).map((v) => { const pq = info.find((o) => o.bi === v.bi && o.side === v.side).q, x = pq.x + v.at[0], z = pq.z + v.at[1];
    const rd = W.nearestRoad(x, z, 40), d = rd ? +rd.d.toFixed(2) : null, tr = W.nearestTrack(x, z, 20); return { mx: v.mx, dRoad: d, dTrack: tr ? +tr.d.toFixed(2) : null, hw: W.halfW }; });
  return JSON.stringify({ first: st(F), other: st(O), all }); }));
await b.close();
