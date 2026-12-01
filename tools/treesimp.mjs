// (step 34) tree models -> prototypes, stage 2 of 3: simplify the bark (trunk + branches) of every prototype to its target.
// node tools/treesimp.mjs <work dir>   (reads <work>/<name>.json from tools/glbtrees.py, writes <work>/simp/<name>.json)
// needs the npm package meshoptimizer (MESHOPT=/path/to/meshoptimizer/index.module.js if it is not installed here).
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
const { MeshoptSimplifier: MS } = await import(process.env.MESHOPT || 'meshoptimizer');
await MS.ready;
const W = process.argv[2]; mkdirSync(W + '/simp', { recursive: true });

// weld exact duplicates (position + uv + normal): the simplifier treats equal positions with other uvs as seams
function weld(p) {
  const map = new Map(), pos = [], nrm = [], uv = [], col = [], rm = [];
  for (let i = 0; i < p.pos.length; i++) {
    const k = p.pos[i].map(v => Math.round(v * 1e4)).join() + '|' + p.uv[i].map(v => Math.round(v * 1e4)).join() + '|' + p.nrm[i].map(v => Math.round(v * 50)).join();
    let j = map.get(k);
    if (j === undefined) { j = pos.length; map.set(k, j); pos.push(p.pos[i]); nrm.push(p.nrm[i]); uv.push(p.uv[i]); col.push(p.col[i]); }
    rm.push(j);
  }
  return { ...p, pos, nrm, uv, col, idx: p.idx.map(t => t.map(i => rm[i])) };
}
// connected pieces, biggest first (by bounding-box size)
function pieces(p) {
  const par = new Int32Array(p.pos.length).map((_, i) => i), f = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  // join by position too (a branch tube touching the trunk at the same points counts as one piece)
  const pk = new Map(); p.pos.forEach((v, i) => { const k = v.map(x => Math.round(x * 1e3)).join(); if (pk.has(k)) par[f(i)] = f(pk.get(k)); else pk.set(k, i); });
  for (const t of p.idx) { const a = f(t[0]); par[f(t[1])] = a; par[f(t[2])] = a; }
  const g = new Map();
  p.idx.forEach((t, n) => { const r = f(t[0]); if (!g.has(r)) g.set(r, { tris: [], lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }); const c = g.get(r); c.tris.push(n);
    for (const i of t) for (let a = 0; a < 3; a++) { c.lo[a] = Math.min(c.lo[a], p.pos[i][a]); c.hi[a] = Math.max(c.hi[a], p.pos[i][a]); } });
  return [...g.values()].map(c => ({ ...c, size: Math.hypot(c.hi[0] - c.lo[0], c.hi[1] - c.lo[1], c.hi[2] - c.lo[2]), foot: c.lo[1] })).sort((a, b) => b.size - a.size);
}
function simplify(p, target, sloppy = true) {
  if (p.idx.length <= target) return p;
  const P = new Float32Array(p.pos.flat()), A = new Float32Array(p.pos.length * 5), I = new Uint32Array(p.idx.flat());
  p.pos.forEach((_, i) => { A.set([p.uv[i][0], p.uv[i][1], p.nrm[i][0], p.nrm[i][1], p.nrm[i][2]], i * 5); });
  let best = p.idx;
  const tri = (r) => { const o = []; for (let k = 0; k < r.length; k += 3) o.push([r[k], r[k + 1], r[k + 2]]); return o; };
  for (const e of [0.01, 0.025, 0.05, 0.1, 0.2, 0.35]) {
    const [r] = MS.simplifyWithAttributes(I, P, 3, A, 5, [0.3, 0.3, 0.15, 0.15, 0.15], null, target * 3, e, e >= 0.05 ? ['Prune'] : []);
    if (r.length) best = tri(r); // (pruning can take everything away: then keep the last result)
    if (best.length <= target * 1.1) break;
  }
  if (sloppy && best.length > target * 1.5) { // one piece that will not simplify (a closed tube with its uv seams): the coarse way
    const [r] = MS.simplifySloppy(new Uint32Array(best.flat()), P, 3, null, target * 3, 0.2);
    if (r.length >= 9) best = tri(r);
  }
  let q = { ...p, idx: best };
  if (q.idx.length > target * 1.1) {
    // still too many: drop the smallest pieces (twigs) but always keep the biggest (the trunk)
    const pc = pieces(q); let n = q.idx.length; const drop = new Set();
    for (let k = pc.length - 1; k > 0 && n > target * 1.1; k--) { pc[k].tris.forEach(t => drop.add(t)); n -= pc[k].tris.length; }
    q = { ...q, idx: q.idx.filter((_, i) => !drop.has(i)) };
  }
  return q;
}
// (step 35) wood targets raised where the trunk itself was simplified away (the HQ elm and linden: 34 k / 10 k triangles of bark)
const BARK = { elmHQ: 1100, lindenHQ: 900 };
for (const f of readdirSync(W).filter(f => f.endsWith('.json')).sort()) {
  const d = JSON.parse(readFileSync(W + '/' + f, 'utf8'));
  if (BARK[d.name]) d.bark = BARK[d.name];
  const bark = d.parts.filter(p => p.role === 'bark'), tot = bark.reduce((s, p) => s + p.idx.length, 0);
  const before = tot;
  const src = d.parts;
  d.parts = src.map(p => p.role !== 'bark' ? p : simplify(weld(p), Math.max(12, Math.round(d.bark * p.idx.length / tot))))
    .filter(p => p.idx.length);
  // the mid-distance copy (lod 1): wood to a third of the target (dead trees, all wood: half; step 35: was 22 %, the trunks tapered to a point) (tools/treepack.py thins its leaf cards)
  // (from the lod 0 wood, and never the coarse way: that can squash a trunk into a thin blade, and lod 0 and 1 must have the same trunk)
  const tot0 = d.parts.filter(p => p.role === 'bark').reduce((s, p) => s + p.idx.length, 0);
  d.parts1 = d.parts.map(p => p.role !== 'bark' ? p : simplify(weld(p), Math.max(8, Math.round(d.bark * (d.cls === 'dead' ? 0.5 : 0.33) * p.idx.length / tot0)), false))
    .filter(p => p.idx.length);
  const after = d.parts.filter(p => p.role === 'bark').reduce((s, p) => s + p.idx.length, 0);
  const leaf = d.parts.filter(p => p.role === 'leaf').reduce((s, p) => s + p.idx.length, 0);
  // keep only the vertices still used
  const compact = (p) => { const used = [...new Set(p.idx.flat())].sort((a, b) => a - b), m = new Map(used.map((v, i) => [v, i]));
    return { ...p, pos: used.map(i => p.pos[i]), nrm: used.map(i => p.nrm[i]), uv: used.map(i => p.uv[i]), col: used.map(i => p.col[i]), idx: p.idx.map(t => t.map(i => m.get(i))) }; };
  d.parts = d.parts.map(compact); d.parts1 = d.parts1.map(compact);
  writeFileSync(W + '/simp/' + f, JSON.stringify(d));
  console.log(d.name.padEnd(20), 'bark', String(before).padStart(6), '->', String(after).padStart(5), '(target', d.bark + ')', 'leaf', leaf, 'lod1 wood', d.parts1.filter(p => p.role === 'bark').reduce((s, p) => s + p.idx.length, 0));
}
