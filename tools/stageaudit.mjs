// (step 100) every stage: anything that does not add up on or beside the road, without a browser.
// usage: node tools/stageaudit.mjs [stage id ...]
import { STAGES } from '../src/stages.js';
import { createWorld } from '../src/world.js';
const want = process.argv.slice(2);
for (const [si, S] of STAGES.entries()) {
  if (want.length && !want.includes(S.id)) continue;
  const W = createWorld(11, { stage: S }), R = W.road, DS = W.DS, M = W.M, hw = W.halfW, st = W.stage, out = [];
  const P = (i, o) => [R.rx[i] - R.tz[i] * o, R.rz[i] + R.tx[i] * o];
  const runs = (name, test, gap = 15) => { const r = []; for (let i = 5; i < M - 5; i++) { const v = test(i); if (v === false || v === undefined) continue; const s = i * DS, l = r[r.length - 1]; if (l && s - l.b < gap) { l.b = s; if (v > l.v) l.v = v; } else r.push({ a: s, b: s, v }); } if (r.length) out.push(name + ' ' + r.length + ': ' + r.slice(0, 14).map((q) => Math.round(q.a) + (q.b - q.a > 3 ? '-' + Math.round(q.b) : '') + (typeof q.v === 'number' ? '(' + q.v.toFixed(2) + ')' : '')).join(' ')); };
  runs('SOLID on road', (i) => { for (const o of [-hw + 0.3, -hw / 2, 0, hw / 2, hw - 0.3]) { const h = W.collideCircle(...P(i, o), 0.5); if (h) return 'k' + h.kind; } return false; });
  runs('WATER over road', (i) => { for (const o of [-hw, 0, hw]) { const [x, z] = P(i, o), w = W.waterAt(x, z); if (w > W.heightAt(x, z) + 0.02) return w - W.heightAt(x, z); } return false; });
  runs('STEP in road >12cm/0.5m', (i) => { let m = 0; for (const o of [-hw + 0.4, 0, hw - 0.4]) { const a = W.heightAt(...P(i, o)), [x, z] = P(i, o), b = W.heightAt(x + R.tx[i] * 0.5, z + R.tz[i] * 0.5); m = Math.max(m, Math.abs(a - b)); } return m > 0.12 ? m : false; });
  runs('GRADE >11% over 30 m', (i) => { const n = Math.round(15 / DS); if (i < n || i > M - n - 1) return false; const g = Math.abs(R.ry[i + n] - R.ry[i - n]) / (2 * n * DS); return g > 0.11 ? g : false; });
  runs('PIT/HUMP >0.8m in 40 m', (i) => { const n = Math.round(20 / DS); if (i < n || i > M - n - 1) return false; const d = Math.abs(R.ry[i] - (R.ry[i - n] + R.ry[i + n]) / 2); return d > 0.8 ? d : false; });
  runs('CROSS camber >12%', (i) => { const g = Math.abs(W.heightAt(...P(i, hw - 0.4)) - W.heightAt(...P(i, -hw + 0.4))) / (2 * hw - 0.8); return g > 0.12 ? g : false; });
  runs('BEND radius <7 m', (i) => { const n = Math.max(1, Math.round(2 / DS)); if (i < n || i > M - n - 1) return false; const c = Math.abs(R.tx[i - n] * R.tz[i + n] - R.tz[i - n] * R.tx[i + n]) / (2 * n * DS); return c > 1 / 7 ? c : false; });
  runs('VERGE face >45deg, 0-8 m', (i) => { if (i % 4) return false; let m = 0; for (const sd of [-1, 1]) { let p = W.heightAt(...P(i, sd * hw)); for (let o = hw + 0.25; o < hw + 8; o += 0.25) { const h = W.heightAt(...P(i, sd * o)); m = Math.max(m, Math.abs(h - p) / 0.25); p = h; } } return m > 1.05 ? m : false; }, 25);
  let self = []; for (let i = 0; i < M; i += 5) for (let j = i + Math.round(60 / DS); j < M; j += 5) { const dx = R.rx[i] - R.rx[j], dz = R.rz[i] - R.rz[j]; if (dx * dx + dz * dz < (2 * hw + 1) ** 2) self.push(Math.round(i * DS) + '~' + Math.round(j * DS)); }
  if (self.length) out.push('ROAD meets itself ' + self.length + ': ' + self.filter((_, k) => k % Math.ceil(self.length / 6) === 0).join(' '));
  let hs = []; for (const h of W.houses) { const n = W.nearestRoad(h.x, h.z, 40); if (!n) continue; const g = W.heightAt(h.x, h.z), c = Math.cos(h.rot), sn = Math.sin(h.rot); let lo = 1e9, hi = -1e9; for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const y = W.heightAt(h.x + c * a * h.w / 2 + sn * b * h.d / 2, h.z - sn * a * h.w / 2 + c * b * h.d / 2); lo = Math.min(lo, y); hi = Math.max(hi, y); } if (hi - lo > 3) hs.push(h.kind + (hi - lo).toFixed(1)); }
  if (hs.length) out.push('HOUSE on a >3 m slope ' + hs.length + ': ' + hs.slice(0, 6).join(' '));
  const sp = st.splits || [], bad = []; if (sp.some((s, k) => s <= st.startS || s >= st.finishS || (k && s <= sp[k - 1]))) bad.push('splits ' + sp); for (const c of (S.crowds || [])) if (c.s > W.L) bad.push('crowd ' + c.s); if (bad.length) out.push('DATA ' + bad.join(', '));
  if (Math.abs(S.km - (st.finishS - st.startS) / 1000) > 0.06) out.push('KM shown ' + S.km + ' real ' + ((st.finishS - st.startS) / 1000).toFixed(2));
  const zs = (S.zones || []); console.log('\n== ' + si + ' ' + S.id + ' ' + S.name + ' L ' + W.L.toFixed(0) + ' start ' + st.startS + ' finish ' + st.finishS + ' hw ' + hw + ' hour ' + S.hour + ' zones ' + zs.length + ' houses ' + W.houses.length); console.log(out.join('\n') || 'nothing');
}
