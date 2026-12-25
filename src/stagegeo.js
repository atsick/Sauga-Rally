// Rally stage geometry: turns a stage from stages.js (a GPX route + notes on what stands along it) into what world.js needs:
// an open road (x, z, height every DS metres), the ground around it, where the forest is, the river, the buildings and the poles.
// x = east, z = south (so the M map has north at the top, like Google Maps), metres from the first GPX point.
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ---------- the road ----------
export function stageRoad(ST, DS, N) {
  const lat0 = ST.pts[0][0], lon0 = ST.pts[0][1];
  const kx = 6371000 * Math.PI / 180 * Math.cos(lat0 * Math.PI / 180), kz = 6371000 * Math.PI / 180;
  const P = [];
  for (const [la, lo, e] of ST.pts) {
    const p = [(lo - lon0) * kx, -(la - lat0) * kz, e];
    if (P.length && Math.hypot(p[0] - P[P.length - 1][0], p[1] - P[P.length - 1][1]) < 0.8) continue;
    P.push(p);
  }
  // (step 120) map-data stages: the curve below swings 5-10 m wide of the real road beside a corner between long straight pieces (found by
  // tools/stagegeo/verify.py at 15 junctions): a point 5 m either side of every bend point holds it on the ETAK line
  if (ST.geo) for (let i = P.length - 2; i >= 0; i--) {
    const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 14) continue;
    const at = (d) => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * d / l); P.splice(i + 1, 0, at(5), at(l - 5));
  }
  const nGpx = P.length;
  { // the run-out after the finish: straight on, level
    const a = P[nGpx - 2], b = P[nGpx - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
    for (let k = 1; k <= 4; k++) P.push([b[0] + ux * ST.runout * k / 4, b[1] + uz * ST.runout * k / 4, b[2]]);
  }
  // centripetal Catmull-Rom through the points (no loops or cusps at sharp corners), about every metre
  const dense = [], finishAt = [];
  const tj = (a, b) => Math.pow(Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, 0.5);
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    const t0 = 0, t1 = t0 + (p0 === p1 ? 1e-3 : tj(p0, p1)), t2 = t1 + tj(p1, p2), t3 = t2 + (p3 === p2 ? 1e-3 : tj(p2, p3));
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1])));
    if (i === nGpx - 1) finishAt.push(dense.length);
    for (let s = 0; s < n; s++) {
      const t = t1 + (t2 - t1) * s / n, f = s / n;
      const L = (a, b, ta, tb, k) => ((tb - t) * a[k] + (t - ta) * b[k]) / (tb - ta);
      const pt = [0, 1].map((k) => {
        const A1 = L(p0, p1, t0, t1, k), A2 = L(p1, p2, t1, t2, k), A3 = L(p2, p3, t2, t3, k);
        const B1 = ((t2 - t) * A1 + (t - t0) * A2) / (t2 - t0), B2 = ((t3 - t) * A2 + (t - t1) * A3) / (t3 - t1);
        return ((t2 - t) * B1 + (t - t1) * B2) / (t2 - t1);
      });
      dense.push([pt[0], pt[1], p1[2] + (p2[2] - p1[2]) * f]);
    }
  }
  dense.push(P[P.length - 1].slice());
  const cum = [0];
  for (let i = 1; i < dense.length; i++) cum.push(cum[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  const L0 = cum[cum.length - 1], M = Math.floor(L0 / DS) + 1, L = (M - 1) * DS;
  let rx = new Float64Array(M), rz = new Float64Array(M), ry = new Float32Array(M);
  for (let i = 0, j = 0; i < M; i++) {
    const target = i * DS;
    while (j < dense.length - 2 && cum[j + 1] < target) j++;
    const t = clamp((target - cum[j]) / (cum[j + 1] - cum[j] || 1), 0, 1);
    rx[i] = dense[j][0] + (dense[j + 1][0] - dense[j][0]) * t;
    rz[i] = dense[j][1] + (dense[j + 1][1] - dense[j][1]) * t;
    ry[i] = dense[j][2] + (dense[j + 1][2] - dense[j][2]) * t;
  }
  // round off what is left of sharp corners (a car cannot turn tighter than about 6 m), keeping both ends where they are
  for (let pass = 0; pass < 5; pass++) {
    const ox = rx.slice(), oz = rz.slice();
    for (let i = 2; i < M - 2; i++) { rx[i] = (ox[i - 2] + ox[i - 1] + ox[i] + ox[i + 1] + ox[i + 2]) / 5; rz[i] = (oz[i - 2] + oz[i - 1] + oz[i] + oz[i + 1] + oz[i + 2]) / 5; }
  }
  // (27 Nov) a stage from map data: the heights are the 1 m LiDAR ground model along the real centre line, kept as they are (only the
  // metre-to-metre noise is taken out); nothing invented
  if (ST.geo) {
    const D = geoDecode(ST.geo), h = new Float32Array(M);
    for (let i = 0; i < M; i++) { const ns = D.nearS(rx[i], rz[i], 2); h[i] = ns ? D.hAtS(ns[0]) : (i ? h[i - 1] : D.hAtS(0)); }
    for (let i = 0; i < M; i++) { let sm = 0, c = 0; for (let k = -1; k <= 1; k++) { const j = i + k; if (j >= 0 && j < M) { sm += h[j]; c++; } } ry[i] = sm / c; }
    for (let i = M - Math.ceil(ST.runout / DS) - 2; i < M; i++) if (i > 0 && !D.nearS(rx[i], rz[i], 1)) ry[i] = ry[i - 1]; // (the run-out past the data: level)
  } else {
  for (let pass = 0; pass < 3; pass++) {
    const o = ry.slice(), w = 10;
    for (let i = 0; i < M; i++) { let sm = 0, c = 0; for (let k = -w; k <= w; k++) { const j = i + k; if (j < 0 || j >= M) continue; sm += o[j]; c++; } ry[i] = sm / c; }
  }
  const surfAt = stageSurf(ST);
  for (let i = 0; i < M; i++) {
    const s = i * DS, k = surfAt(s) === 0 ? 0.35 : 1, fade = smooth(s / 60) * smooth((L - s) / 60);
    ry[i] += (0.42 * N.n2(s / 34 + 3.3, 7.1) + 0.12 * N.n2(s / 11 + 9.1, 2.7)) * k * fade;
  }
  }
  // finish line: where the drawn route ends (the run-out comes after it)
  let finishS = L - ST.runout;
  if (finishAt.length) finishS = cum[finishAt[0]];
  if (ST.finishS) finishS = Math.min(ST.finishS, L - 40); // (a finish line placed by hand, e.g. just before a junction)
  const f32 = (a) => Float32Array.from(a);
  return { rx: f32(rx), rz: f32(rz), ry, M, L, finishS };
}

// ---------- surface along the road ----------
const SURF_ID = { tarmac: 0, gravel: 1, dirt: 2, mud: 4 };
export function stageSurf(ST) {
  const list = ST.surfaces.map(([s, n]) => [s, SURF_ID[n]]);
  return (s) => { let v = list[0][1]; for (const [s0, id] of list) if (s >= s0) v = id; return v; };
}

// ---------- the ground, the forest and the river ----------
// Two grids filled once at load by 'stamping' outward from the road: a coarse one with the road height (so the land around follows the
// real climbs and dips, the river valley included) and a fine one with distance, position along the road and side (for the forest).
export function stageGround(o) {
  const { rx, rz, ry, tx, tz, M, DS, ST, N, halfW } = o;
  const GD = ST.geo ? geoDecode(ST.geo) : null; // (27 Nov: a stage from map data)
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < M; i++) { x0 = Math.min(x0, rx[i]); x1 = Math.max(x1, rx[i]); z0 = Math.min(z0, rz[i]); z1 = Math.max(z1, rz[i]); }

  // road height spread over the land (48 m cells, 1.5 km out), then blurred
  const HC = 48, HR = 1500, hx0 = x0 - HR - HC, hz0 = z0 - HR - HC, HW = Math.ceil((x1 - x0 + 2 * HR) / HC) + 3, HH = Math.ceil((z1 - z0 + 2 * HR) / HC) + 3;
  let hg = new Float32Array(HW * HH).fill(NaN); const hd = new Float32Array(HW * HH).fill(1e18);
  for (let i = 0; i < M; i += 8) {
    const cx = Math.floor((rx[i] - hx0) / HC), cz = Math.floor((rz[i] - hz0) / HC), r = Math.ceil(HR / HC);
    for (let a = Math.max(0, cx - r); a <= Math.min(HW - 1, cx + r); a++) for (let b = Math.max(0, cz - r); b <= Math.min(HH - 1, cz + r); b++) {
      const dx = hx0 + (a + 0.5) * HC - rx[i], dz = hz0 + (b + 0.5) * HC - rz[i], d2 = dx * dx + dz * dz, k = b * HW + a;
      if (d2 < hd[k]) { hd[k] = d2; hg[k] = ry[i]; }
    }
  }
  for (let k = 0; k < hg.length; k++) if (Number.isNaN(hg[k])) hg[k] = ry[0];
  for (let pass = 0; pass < 3; pass++) {
    const o2 = new Float32Array(hg.length);
    for (let b = 0; b < HH; b++) for (let a = 0; a < HW; a++) { let sm = 0, c = 0; for (let db = -1; db <= 1; db++) for (let da = -1; da <= 1; da++) { const aa = a + da, bb = b + db; if (aa < 0 || bb < 0 || aa >= HW || bb >= HH) continue; sm += hg[bb * HW + aa]; c++; } o2[b * HW + a] = sm / c; }
    hg = o2;
  }
  const CORR = ST.corridor || 1e9;
  const roadDist = (x, z) => { // metres to the nearest road sample, to the nearest 48 m cell (good enough to decide what to build)
    const a = Math.floor((x - hx0) / HC), b = Math.floor((z - hz0) / HC);
    if (a < 0 || b < 0 || a >= HW || b >= HH) return 1e9;
    return Math.sqrt(hd[b * HW + a]);
  };
  const H = GD ? (x, z) => { const g = GD.ground(x, z); return g === g ? g : Hroad(x, z); } : (x, z) => Hroad(x, z);
  const Hroad = (x, z) => {
    const fx = clamp((x - hx0) / HC - 0.5, 0, HW - 1.001), fz = clamp((z - hz0) / HC - 0.5, 0, HH - 1.001), a = Math.floor(fx), b = Math.floor(fz), u = fx - a, v = fz - b;
    const k = b * HW + a;
    return (hg[k] * (1 - u) + hg[k + 1] * u) * (1 - v) + (hg[k + HW] * (1 - u) + hg[k + HW + 1] * u) * v;
  };

  // distance / s / side to the road (12 m cells, 240 m out)
  const LC = 12, LR = 240, lx0 = x0 - LR - LC, lz0 = z0 - LR - LC, LW = Math.ceil((x1 - x0 + 2 * LR) / LC) + 3, LH = Math.ceil((z1 - z0 + 2 * LR) / LC) + 3;
  const ld = new Float32Array(LW * LH).fill(1e9), ls = new Float32Array(LW * LH), lside = new Int8Array(LW * LH);
  for (let i = 0; i < M; i += 2) {
    const cx = Math.floor((rx[i] - lx0) / LC), cz = Math.floor((rz[i] - lz0) / LC), r = Math.ceil(LR / LC);
    for (let a = Math.max(0, cx - r); a <= Math.min(LW - 1, cx + r); a++) for (let b = Math.max(0, cz - r); b <= Math.min(LH - 1, cz + r); b++) {
      const dx = lx0 + (a + 0.5) * LC - rx[i], dz = lz0 + (b + 0.5) * LC - rz[i], d = Math.hypot(dx, dz), k = b * LW + a;
      if (d < ld[k]) { ld[k] = d; ls[k] = i * DS; lside[k] = tx[i] * dz - tz[i] * dx >= 0 ? -1 : 1; } // (lside +1 = left of the direction of travel: with x east and z south, (tz, -tx) points left)
    }
  }
  const cellOf = (x, z) => { const a = Math.floor((x - lx0) / LC), b = Math.floor((z - lz0) / LC); return a < 0 || b < 0 || a >= LW || b >= LH ? -1 : b * LW + a; };

  // the river: a meandering line through the lowest point of the road near ST.river.s, crossing under the bridge
  let river = null;
  if (ST.river) {
    const R = ST.river;
    let bi = Math.round(R.s / DS);
    if (!R.exact) for (let i = Math.max(0, Math.round((R.s - 220) / DS)); i <= Math.min(M - 1, Math.round((R.s + 220) / DS)); i++) if (ry[i] < ry[bi]) bi = i; // (exact: the crossing is where the note says, e.g. a railway under a viaduct)
    const pts = [], GR = GD && ST.geo.river;
    if (GR) { let bd = 1e18; const c = bi; for (let i = Math.max(0, c - Math.round(60 / DS)); i <= Math.min(M - 1, c + Math.round(60 / DS)); i++) for (let k = 0; k < GR.length - 2; k += 2) { const sx = GR[k + 2] - GR[k], sz = GR[k + 3] - GR[k + 1], t = clamp(((rx[i] - GR[k]) * sx + (rz[i] - GR[k + 1]) * sz) / (sx * sx + sz * sz), 0, 1), d = (GR[k] + sx * t - rx[i]) ** 2 + (GR[k + 1] + sz * t - rz[i]) ** 2; if (d < bd) { bd = d; bi = i; } } } // (the bridge where the river really crosses: 18 m off on Tartu SS3, 9 m on SS5)
    if (GR) for (let k = 0; k < GR.length; k += 2) pts.push([GR[k], GR[k + 1]]); // (step 121) the river's own line on the map (tools/stagegeo/land.py)
    else if (R.via) { // a path read off the map: metres from the bridge (x east, z south), through [0, 0]; smoothed, with small meanders
      const V = R.via.map(([x, z]) => [rx[bi] + x, rz[bi] + z]);
      let u = 0;
      for (let k = 0; k < V.length - 1; k++) {
        const p0 = V[Math.max(0, k - 1)], p1 = V[k], p2 = V[k + 1], p3 = V[Math.min(V.length - 1, k + 2)];
        const l = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), n = Math.max(2, Math.round(l / 12)), dx = (p2[0] - p1[0]) / l, dz = (p2[1] - p1[1]) / l;
        for (let j = 0; j < n; j++, u += l / n) {
          const t = j / n, t2 = t * t, t3 = t2 * t; // uniform Catmull-Rom
          const c = (q) => 0.5 * ((2 * p1[q]) + (-p0[q] + p2[q]) * t + (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * t2 + (-p0[q] + 3 * p1[q] - 3 * p2[q] + p3[q]) * t3);
          const near = Math.min(...V.map((p, i) => (i === R.via.findIndex((v) => v[0] === 0 && v[1] === 0) ? Math.hypot(c(0) - p[0], c(1) - p[1]) : 1e9)));
          const m = R.rail ? 0 : smooth(near / 40) * (6 * Math.sin(u / 33 + 1.1) + 3 * N.n2(u / 21, 4.4)); // (a railway does not meander)
          pts.push([c(0) - dz * m, c(1) + dx * m]);
        }
      }
      pts.push(V[V.length - 1]);
    } else {
      const nx = -tz[bi], nz = tx[bi], ca = Math.cos(R.angle || 0), sa = Math.sin(R.angle || 0);
      const ux = nx * ca - nz * sa, uz = nx * sa + nz * ca, vx = -uz, vz = ux;
      for (let u = -R.len / 2; u <= R.len / 2 + 1; u += 15) {
        const m = smooth(Math.abs(u) / 45) * (22 * Math.sin(u / 74 + 0.6) + 9 * Math.sin(u / 29 + 2.1) + 5 * N.n2(u / 40, 4.4));
        pts.push([rx[bi] + ux * u + vx * m, rz[bi] + uz * u + vz * m]);
      }
    }
    let mid = 0, md = 1e9; pts.forEach((p, k) => { const d = Math.hypot(p[0] - rx[bi], p[1] - rz[bi]); if (d < md) { md = d; mid = k; } });
    river = { pts, w: R.w || 7, waterY: ry[bi] - (R.drop || 2.3), s: bi * DS, idx: bi, mid, name: R.name || '', rail: !!R.rail, span: R.span || 15 };
    if (GD) { let lo = 1e9; for (const [px, pz] of pts) if (Math.hypot(px - rx[bi], pz - rz[bi]) < 90 && Math.hypot(px - rx[bi], pz - rz[bi]) > 8) { const g = GD.ground(px, pz); if (g === g) lo = Math.min(lo, g); } if (lo < 1e8) river.waterY = Math.min(lo - 0.15, ry[bi] - 1.5); }
    // distance to the river on its own 6 m grid
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const p of pts) { a0 = Math.min(a0, p[0]); a1 = Math.max(a1, p[0]); b0 = Math.min(b0, p[1]); b1 = Math.max(b1, p[1]); }
    const RC = 6, RM = 140, rx0 = a0 - RM, rz0 = b0 - RM, RW = Math.ceil((a1 - a0 + 2 * RM) / RC) + 1, RH = Math.ceil((b1 - b0 + 2 * RM) / RC) + 1;
    const rd = new Float32Array(RW * RH);
    for (let b = 0; b < RH; b++) for (let a = 0; a < RW; a++) {
      const x = rx0 + a * RC, z = rz0 + b * RC; let best = 1e18;
      for (let k = 0; k < pts.length - 1; k++) {
        const [px, pz] = pts[k], sx = pts[k + 1][0] - px, sz = pts[k + 1][1] - pz;
        const t = clamp(((x - px) * sx + (z - pz) * sz) / (sx * sx + sz * sz), 0, 1), dx = px + sx * t - x, dz = pz + sz * t - z, d2 = dx * dx + dz * dz;
        if (d2 < best) best = d2;
      }
      rd[b * RW + a] = Math.sqrt(best);
    }
    river.dist = (x, z) => {
      const fx = (x - rx0) / RC, fz = (z - rz0) / RC;
      if (fx < 0 || fz < 0 || fx >= RW - 1 || fz >= RH - 1) return 1e9;
      const a = Math.floor(fx), b = Math.floor(fz), u = fx - a, v = fz - b, k = b * RW + a;
      return (rd[k] * (1 - u) + rd[k + 1] * u) * (1 - v) + (rd[k + RW] * (1 - u) + rd[k + RW + 1] * u) * v;
    };
  }

  // ponds: small round hollows with water, placed by distance along the road, side and offset
  const ponds = GD ? (ST.geo.ponds || []).filter((p) => !p[3]).map(([x, z, r]) => ({ x, z, r: Math.max(3, r), waterY: 0, geo: true })) : (ST.ponds || []).map((p) => {
    const i = Math.max(0, Math.min(M - 1, Math.round(p.s / DS))), sd = p.side || 1;
    const x = rx[i] + tz[i] * sd * p.off, z = rz[i] - tx[i] * sd * p.off; // (left of travel = (tz, -tx))
    return { x, z, r: p.r, waterY: 0 };
  });
  for (const p of ponds) p.waterY = H(p.x, p.z) - (p.geo ? 0.2 : 0.6); // (map data: the ground model over a pond is its water surface)
  // (20 Nov) a LAKE traced as a polygon (stage note `lake: { ll: [[lat, lon], ...] }`): one flat water surface, the ground dug out under
  // it and lifted to just above the water at the shore, so the water's edge is the traced shore. sd(x, z) = metres to the shore, < 0 inside.
  const lakes = [];
  // (step 121) ponds with their own outline from the map: small lakes with a short bank (SH m of shore instead of 14), not dug as deep
  for (const LK of GD ? [...(ST.geo.lakes || []), ...(ST.geo.ponds || []).filter((p) => p[3]).map((p) => ({ xz: p[3], name: '' }))] : ST.lake ? [ST.lake] : []) {
    const lat0 = ST.pts[0][0], lon0 = ST.pts[0][1], kx = 6371000 * Math.PI / 180 * Math.cos(lat0 * Math.PI / 180), kz = 6371000 * Math.PI / 180;
    const P = LK.xz ? LK.xz.reduce((a, v, k) => (k & 1 ? a[a.length - 1].push(v) : a.push([v]), a), []) : LK.ll.map(([la, lo]) => [(lo - lon0) * kx, -(la - lat0) * kz]), n = P.length;
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const [px, pz] of P) { a0 = Math.min(a0, px); a1 = Math.max(a1, px); b0 = Math.min(b0, pz); b1 = Math.max(b1, pz); }
    const SH = LK.xz ? 5 : 14, PAD = LK.xz ? 14 : 40;
    const sd = (x, z) => {
      if (x < a0 - PAD || x > a1 + PAD || z < b0 - PAD || z > b1 + PAD) return 1e9;
      let d2 = 1e18, inside = false;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const [xi, zi] = P[i], [xj, zj] = P[j];
        if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
        const ex = xj - xi, ez = zj - zi, t = Math.max(0, Math.min(1, ((x - xi) * ex + (z - zi) * ez) / (ex * ex + ez * ez || 1e-9))), dx = xi + ex * t - x, dz = zi + ez * t - z;
        d2 = Math.min(d2, dx * dx + dz * dz);
      }
      return inside ? -Math.sqrt(d2) : Math.sqrt(d2);
    };
    lakes.push({ P, sd, SH, pond: !!LK.xz, waterY: 0, name: LK.name, box: [a0, a1, b0, b1] });
  }
  const lake = lakes.find((l) => !l.pond) || null;
  const lakeSd = (x, z) => { let d = 1e9, w = null; for (const L of lakes) { const v = L.sd(x, z); if (v < d) { d = v; w = L; } } return [d, w]; };
  // (step 121) streams and big ditches at least 6 m wide, each with its own falling water level: the bed is dug under them; [distance, level, width]
  const streams = GD && ST.geo.streams ? ST.geo.streams.map((s) => { const pts = []; for (let k = 1; k < s.length; k += 3) pts.push([s[k], s[k + 1], s[k + 2] - 0.1]); return { w: s[0], pts }; }) : null, stCell = new Map();
  if (streams) for (const S of streams) for (let k = 0; k < S.pts.length - 1; k++) {
    const a = S.pts[k], b = S.pts[k + 1], q = [a, b, S.w];
    for (let i = Math.floor((Math.min(a[0], b[0]) - 14) / 16); i <= Math.floor((Math.max(a[0], b[0]) + 14) / 16); i++) for (let j = Math.floor((Math.min(a[1], b[1]) - 14) / 16); j <= Math.floor((Math.max(a[1], b[1]) + 14) / 16); j++) { const key = i * 65536 + j; if (!stCell.has(key)) stCell.set(key, []); stCell.get(key).push(q); }
  }
  function streamAt(x, z) {
    const L = stCell.get(Math.floor(x / 16) * 65536 + Math.floor(z / 16)); if (!L) return null; let best = null;
    for (const [a, b, w] of L) { const sx = b[0] - a[0], sz = b[1] - a[1], t = clamp(((x - a[0]) * sx + (z - a[1]) * sz) / (sx * sx + sz * sz || 1e-9), 0, 1), d = Math.hypot(a[0] + sx * t - x, a[1] + sz * t - z); if (!best || d < best[0]) best = [d, a[2] + (b[2] - a[2]) * t, w]; }
    return best;
  }
  function baseH(x, z) {
    const b = baseH0(x, z);
    if (!lakes.length) return b;
    const [d, LK] = lakeSd(x, z);
    if (d >= 14 || d >= LK.SH) return b;
    const w = LK.waterY;
    if (LK.pond) return d < 0 ? Math.min(b, w - 0.15) - 0.9 * smooth(-d / 3) : w + 0.08 + (b - w - 0.08) * smooth(d / LK.SH);
    return d < 0 ? Math.min(b, w - 0.3) - 1.8 * smooth(-d / 12) : w + 0.12 + (b - w - 0.12) * smooth(d / 14); // (inside: below the water; the shore: just above it)
  }
  function baseH0(x, z) {
    let b = H(x, z);
    for (let k = 0; k < ponds.length; k++) { const p = ponds[k], d = Math.hypot(x - p.x, z - p.z); if (d < p.r + 14) b = Math.min(b, p.waterY - 1.0 + (b - p.waterY + 1.0) * smooth((d - p.r * 0.7) / 14)); }
    const dr = river ? river.dist(x, z) : 1e9;
    if (GD) { // (map data: the valley is in the ground model; only the bed under the water is dug out)
      if (streams) { const q = streamAt(x, z); if (q && q[0] < q[2] / 2 + 5) b = Math.min(b, q[1] - 0.9 + (b - q[1] + 0.9) * smooth((q[0] - q[2] / 2 + 1.2) / 5)); }
      if (river && dr < river.w / 2 + 7) b = Math.min(b, river.waterY - 1.3 + (b - river.waterY + 1.3) * smooth((dr - river.w / 2 + 1.5) / 6.5));
      return b;
    }
    b += (3.0 * N.fbm(x / 170 + 11, z / 170 - 7, 3) + 0.6 * N.n2(x / 17, z / 17)) * (dr < 160 ? smooth(dr / 160) : 1);
    if (dr < 120) {
      const w2 = river.w / 2, flood = river.waterY + 0.7, bed = river.waterY - 1.3;
      b = Math.min(b, flood + (b - flood) * smooth((dr - w2 - 3) / 60));
      if (dr < w2 + 7) b = Math.min(b, bed + (flood - bed) * smooth((dr - w2 + 1.5) / 6.5));
    }
    return b;
  }

  // what grows where: the zones from the stage notes near the road, ordinary mixed forest farther out
  // (added 14 Nov: D = leafy forest (mostly birch), o = a small clearing with the forest 55 m back, and three ROWS of trees right at the
  // roadside with open land behind them: A = big leafy trees (an alley), S = a spruce hedge, P = a line of pines)
  const DENS = { F: 1, D: 1, f: 0.55, B: 0.28, O: 0, o: 0, Y: 0, V: 0.07, A: 0, S: 0, P: 0 }, WIDE = { F: 0, D: 0, f: 0, B: 70, O: 170, o: 55, Y: 34, V: 105, A: 150, S: 150, P: 150 };
  const ROW = { A: 2, S: 0, P: 1 }, ROW_W = 20; // (tree kind of a row: 0 spruce, 1 pine, 2 birch; trees stand within ROW_W m of the road centre)
  const zones = ST.zones;
  const zoneAt = (s, side) => { for (const z of zones) if (s >= z[0] && s < z[1]) return side > 0 ? z[2] : z[3]; return 'F'; };
  const outer = (x, z) => clamp(0.62 + 0.6 * N.fbm(x / 260 + 90, z / 260 - 40, 3), 0, 1);
  // (map data) forest cover from the LiDAR surface model, bilinear between the 16 m cells
  const canopy = (x, z) => {
    const [E, N2] = GD.enOf(x, z), cs = 16, fi = E / cs - 0.5, fj = N2 / cs - 0.5, i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j;
    let c = 0, h = 0, w = 0;
    for (const [di, dj, ww] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) { const a = GD.canAt((i + di + 0.5) * cs, (j + dj + 0.5) * cs); if (a) { c += a[0] * ww; h += a[1] * ww; w += ww; } }
    return w > 0.2 ? [c / w, h / w] : null;
  };
  function forestAt(x, z) {
    const k = cellOf(x, z);
    let v;
    if (GD) {
      const cp = canopy(x, z); v = cp ? clamp(cp[0] * 1.1, 0, 1) : outer(x, z);
    } else if (k < 0 || ld[k] > LR - 10) v = outer(x, z);
    else {
      const d = ld[k] + 14 * N.n2(x / 41 + 3, z / 41 - 8), s = ls[k], side = lside[k];
      // blend across zone boundaries (40 m) so field edges are not cut straight across the road
      let dens = 0, wsum = 0;
      for (const ds of [-20, 0, 20]) {
        const t = zoneAt(s + ds, side), val = ROW[t] !== undefined && ld[k] < ROW_W ? 1 : DENS[t] + (outer(x, z) - DENS[t]) * smooth((d - WIDE[t]) / 40);
        const w = ds === 0 ? 2 : 1; dens += val * w; wsum += w;
      }
      v = dens / wsum;
      if (ld[k] > LR - 60) v += (outer(x, z) - v) * smooth((ld[k] - (LR - 60)) / 50);
    }
    if (river && !GD) { const dr = river.dist(x, z); if (dr < 40) v *= smooth((dr - river.w / 2 - 2) / 30) * 0.7 + 0.3 * smooth((dr - river.w / 2 - 2) / 6); }
    for (const p of ponds) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r + 10) v *= smooth((d - p.r - 2) / 8); }
    // the edge of the stage: a wall of forest, then nothing (the land beyond is not built at all)
    const rd = roadDist(x, z);
    if (rd > CORR) return 0;
    if (rd > CORR - 130) v = Math.max(v, smooth((rd - (CORR - 130)) / 40));
    if (lakes.length) { const d = lakeSd(x, z)[0]; if (d < 12) v *= smooth((d - 3) / 9); } // (no trees in the lake or right on its shore)
    return clamp(v, 0, 1);
  }
  // which tree grows here, where the stage notes say so: 0 spruce, 1 pine, 2 birch, 3 = mostly birch, -1 = the usual mix
  const kindAt = (x, z) => {
    const k = cellOf(x, z); if (k < 0 || ld[k] > 150) return -1;
    const t = zoneAt(ls[k], lside[k]);
    if (ROW[t] !== undefined) return ld[k] < ROW_W + 8 ? ROW[t] : -1;
    return t === 'D' ? 3 : -1;
  };
  // the lake's water level: below the lowest point of its shore, and well below the road wherever the road passes near it
  for (const LK of lakes) {
    let w = 1e9;
    if (GD) { // (map data: the ground model over the water is the water surface; take the low edge of it)
      const hs = []; for (const [px, pz] of LK.P) hs.push(baseH0(px, pz)); hs.sort((a, b) => a - b); w = hs[Math.floor(hs.length * 0.1)] - 0.15;
    } else for (const [px, pz] of LK.P) w = Math.min(w, baseH0(px, pz) - 0.5);
    if (!LK.pond) for (let i = 0; i < M; i += 2) if (LK.sd(rx[i], rz[i]) < 40) w = Math.min(w, ry[i] - 1.2);
    LK.waterY = w;
  }
  // (map data) what covers the ground: field, meadow, yard, garden, forest, bush, wetland, water (COVER), -1 outside the data
  const coverAt = GD ? (x, z) => { const [E, N2] = GD.enOf(x, z); return GD.coverAtEN(E, N2); } : null;
  return { baseH, forestAt, kindAt, river, H, ponds, lake, lakes, roadDist, corridor: CORR, coverAt, cropAt: GD ? (x, z) => { const [E, N2] = GD.enOf(x, z); return GD.cropAtEN(E, N2); } : null, streams, canopy: GD ? canopy : null, geo: GD };
}

// ---------- buildings, villages and poles ----------
export function stageBuildings(o, rnd) {
  const { rx, rz, tx, tz, M, DS, ST, halfW } = o;
  const at = (s) => clamp(Math.round(s / DS), 0, M - 1);
  const houses = [], villages = [], poles = [];
  const place = (b) => {
    const i = at(b.s), side = b.side || 1, nx = tz[i] * side, nz = -tx[i] * side; // side +1 = left of travel
    const x = rx[i] + nx * b.off + tx[i] * (b.fwd || 0), z = rz[i] + nz * b.off + tz[i] * (b.fwd || 0); // (fwd: on along the road's last direction, past its end)
    if (!b.join) for (const h of houses) if (Math.hypot(h.x - x, h.z - z) < (Math.max(h.w, h.d) + Math.max(b.w || 9, b.d || 7)) * 0.45) return false;
    // keep the whole building (its rectangle, turned as it will stand) clear of the road, also where the road comes round a bend behind it
    const rot = Math.atan2(-tx[i], -tz[i]) + Math.PI / 2 + (b.turn || 0), c = Math.cos(rot), sn = Math.sin(rot), bw = (b.w || 10) / 2, bd = (b.d || 8) / 2;
    for (let k = 0; k < M; k++) {
      const dx = rx[k] - x, dz = rz[k] - z; if (dx * dx + dz * dz > 6400) continue;
      const lx = dx * c - dz * sn, lz = dx * sn + dz * c; // (the same local axes as houses.js / collideCircle)
      if (Math.hypot(Math.max(0, Math.abs(lx) - bw), Math.max(0, Math.abs(lz) - bd)) < halfW + 2.5) return false;
    }
    const big = b.kind === 'barn';
    houses.push({
      x, z, rot,
      w: b.w || 7 + rnd() * 3, d: b.d || 6 + rnd() * 2, h: b.h || 3 + rnd() * 1.5,
      style: b.style !== undefined ? b.style : Math.floor(rnd() * 4), barn: big || b.kind === 'shed',
      kind: b.kind || 'house', floors: b.floors || (b.kind === 'flats' ? 2 : 1), paint: b.paint, roof: b.roof,
    });
    return true;
  };
  if (ST.geo) { // (27 Nov) every building of the map data near the road, as it stands (1-3 rectangles each)
    for (let [x, z, rot, w, d, Ht, kind, roof, paint, oldKind, area, rk, eave, ridge, nfl, plas] of ST.geo.houses) {
      if (kind === 'ruin') continue;
      // (step 120) rk / eave / ridge: the real roof (LOD2 building models or the laser, tools/stagegeo/refine.py): 'x' ridge along w, 'y' along d, 'h' hip, 'f' flat;
      // (step 121) nfl = storeys in the building register, plas = 1: plastered or brick walls, not boards; paint = the wall colour measured on the slanted aerial photos (tools/stagegeo/paint.py)
      if (rk === 'y') { [w, d] = [d, w]; rot += Math.PI / 2; rk = 'x'; }
      const Ht0 = Ht; let rn = rnd; if (rk) Ht = ridge;
      // (never on the road itself: the game road is one width, 6 m, so a house right at a narrow lane in town is left out)
      let onRoad = false; const c = Math.cos(rot), sn = Math.sin(rot);
      for (let k = 0; k < M && !onRoad; k++) { const dx = rx[k] - x, dz = rz[k] - z; if (dx * dx + dz * dz > 6400) continue; const lx = dx * c - dz * sn, lz = dx * sn + dz * c; if (Math.hypot(Math.max(0, Math.abs(lx) - w / 2), Math.max(0, Math.abs(lz) - d / 2)) < halfW + 0.4) onRoad = true; }
      // (step 120: it is cut back to the road's edge if at least half of it is left, instead of leaving a gap in the street: 20 houses in Tartu and Suure-Jaani)
      if (onRoad) {
        let u0 = -w / 2, u1 = w / 2, v0 = -d / 2, v1 = d / 2; const R = halfW + 0.45;
        for (let pass = 0; pass < 40; pass++) {
          let worst = 0, side = -1;
          for (let k = 0; k < M; k++) {
            const dx = rx[k] - x, dz = rz[k] - z; if (dx * dx + dz * dz > 6400) continue; const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
            const q = R - Math.hypot(Math.max(0, u0 - lx, lx - u1), Math.max(0, v0 - lz, lz - v1)); if (q <= worst) continue;
            const cut = [(lx - u0 + R) * (v1 - v0), (u1 - lx + R) * (v1 - v0), (lz - v0 + R) * (u1 - u0), (v1 - lz + R) * (u1 - u0)]; worst = q; side = cut.indexOf(Math.min(...cut));
          }
          if (side < 0) break;
          if (side === 0) u0 += 0.5; else if (side === 1) u1 -= 0.5; else if (side === 2) v0 += 0.5; else v1 -= 0.5;
          if (u1 - u0 < 3 || v1 - v0 < 3) break;
        }
        if ((u1 - u0) * (v1 - v0) < 0.5 * w * d || u1 - u0 < 3 || v1 - v0 < 3) continue;
        rn = () => Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1; // (its own dice, so every other house keeps its look)
        const mu = (u0 + u1) / 2, mv = (v0 + v1) / 2; x += mu * c + mv * sn; z += -mu * sn + mv * c; w = u1 - u0; d = v1 - v0;
        let hit = false; for (let k = 0; k < M && !hit; k++) { const dx = rx[k] - x, dz = rz[k] - z; if (dx * dx + dz * dz > 6400) continue; hit = Math.hypot(Math.max(0, Math.abs(dx * c - dz * sn) - w / 2), Math.max(0, Math.abs(dx * sn + dz * c) - d / 2)) < halfW + 0.4; } if (hit) continue;
      }
      let dr = 1e9, kr = 0; for (let k = 0; k < M; k += 3) { const dx = rx[k] - x, dz = rz[k] - z; if (Math.abs(dx) < 60 && Math.abs(dz) < 60 && Math.hypot(dx, dz) < dr) { dr = Math.hypot(dx, dz); kr = k; } }
      const out = kind !== 'house', big = out && area > 110;
      let K = oldKind === 'flats' || oldKind === 'start' ? oldKind : big ? 'barn' : out ? 'shed' : 'house';
      // (step 97, stage `town`: Rally Tartu SS6) in town no barns: a building over 60 m2 or 7.5 m high (nDSM) is a plastered town building of
      // as many 3.2 m storeys as its height gives (1-8); the small wooden houses (Karlova, Tähtvere) stay houses, painted in town colours
      let floorsT = 0;
      if (ST.town && K !== 'start' && (area > 60 || Ht > 7.5) && Math.min(w, d) > 5) { K = 'town'; floorsT = nfl || clamp(Math.round((rk ? eave - 0.6 : Ht > 0 ? Ht - 1.6 : 7) / 3.2), 1, 8); }
      // (houses.js: eave line at the 0.4 m overhang, floor 0.5 m up; so the ridge and the wall top come out at the measured heights)
      const real = rk && K !== 'start' ? { rk, rh: (Ht0 > 0 || rn(), rk === 'f') ? 0.3 : Math.max(0.3, (ridge - eave) * (d + 0.8) / d) } : null;
      const rh = real ? real.rh : 1.4 + d * 0.28, wallH = real ? Math.max(out ? 1.8 : 2.4, (rk === 'f' ? eave : ridge) - 0.5 - rh) : Ht > 0 ? clamp(Ht - 0.5 - rh, out ? 2.0 : 2.4, 12) : out ? 2.6 + rn() : 3 + rn() * 1.5;
      // (step 93, stage `blocks`: Rally Tartu) a Soviet 4-5 storey block (11-17.5 m high, 9.5-16 m deep, 30 m or longer) is his Sketchfab
      // panel block cut to its length and storeys (libmodel.js libCut), the entrances and balconies towards the stage road; collider as before
      let lib = null;
      if (ST.blocks && K === 'house' && Ht >= 11 && Ht <= 17.5 && Math.min(w, d) >= 9.5 && Math.min(w, d) <= 16 && Math.max(w, d) >= 30) {
        let r2 = w > d ? rot + Math.PI / 2 : rot; if (Math.cos(r2) * (rx[kr] - x) - Math.sin(r2) * (rz[kr] - z) < 0) r2 += Math.PI; // (the model's front is its +x side)
        lib = { m: 'panel5', L: Math.max(w, d), D: Math.min(w, d), Ht, rot: r2 };
      }
      houses.push({ x, z, rot, w, d, h: wallH, style: Math.floor(rn() * 4), barn: K === 'barn' || K === 'shed', kind: K, floors: K === 'town' ? floorsT : K === 'flats' ? Math.max(2, Math.round(wallH / 2.9)) : real ? nfl || Math.max(1, Math.round((wallH - 0.4) / 2.9)) : wallH > 5.4 ? 2 : 1, paint: paint >= 0 ? paint : K === 'town' ? undefined : ST.town && K === 'house' ? [0xdcc57a, 0x86a0ae, 0xe2d8c0, 0x7f9a6a, 0xd9b48a, 0xece8de, 0xa8b4a0][Math.floor(rn() * 7)] : undefined, roof, geo: true, near: dr < 40, farm: oldKind === 'start' && ST.uru ? 'house' : oldKind === 'urubarn' ? 'barn' : oldKind === 'uruskip' ? 'skip' : undefined, tight: dr < Math.min(w, d) / 2 + 4.5, lib, ...real, plas: !!plas });
    }
    let first = true;
    // (step 98, Ats on Tartu SS3: 'several electric fences in the middle of the road') a power line's pole that the map puts on the stage road
    // or its verge (within halfW + 2.2 m of the centre) is left out: the wire runs on to the next pole and crosses the road overhead, as real lines do
    const onRoad = (x, z) => { for (let k = 0; k < M; k += 2) { const dx = rx[k] - x, dz = rz[k] - z; if (Math.abs(dx) < 8 && Math.abs(dz) < 8 && dx * dx + dz * dz < (halfW + 2.2) ** 2) return true; } return false; };
    for (const run of ST.geo.poles || []) { let brk = !first; for (let k = 0; k < run.length; k += 2) { if (onRoad(run[k], run[k + 1])) continue; poles.push({ x: run[k], z: run[k + 1], r: 0.18, brk }); brk = false; } first = false; }
  } else for (const b of ST.buildings) place(b);
  for (const [s0, s1] of ST.geo ? [] : ST.villageFill || []) {
    for (let s = s0 + 10; s < s1; s += 26 + rnd() * 30) {
      const big = rnd() < 0.18;
      place({ s, side: rnd() < 0.5 ? 1 : -1, off: halfW + 11 + rnd() * 11, kind: big ? 'barn' : 'house', w: big ? 11 + rnd() * 5 : undefined, d: big ? 7 + rnd() * 2 : undefined });
    }
  }
  // (step 96, stage `libAt`: [E, N, model]) the ETAK building nearest that spot (within 15 m) is drawn as one of his library models
  // ('observatory': the Tõravere observatory's dome wing; 'dome': a small telescope dome), stagefx.js; houses.js leaves it out, its collider stays
  if (ST.geo && ST.libAt) {
    const D = geoDecode(ST.geo);
    for (const [E, N, m] of ST.libAt) {
      const [x, z] = D.xzOf(E, N); let best = null, bd = 15;
      for (const h of houses) { const d = Math.hypot(h.x - x, h.z - z); if (d < bd && !h.lib) { bd = d; best = h; } }
      if (best) best.lib = { m, rot: best.rot };
    }
  }
  for (const v of ST.villages || []) { const i = at(v.s); villages.push({ x: rx[i], z: rz[i], s: i * DS, name: v.name, noMill: true, noClear: !!v.noClear }); }
  for (const [s0, s1, side] of ST.poles || []) {
    for (let i = at(s0); i < at(s1); i += 14) {
      const nx = tz[i] * side, nz = -tx[i] * side;
      poles.push({ x: rx[i] + nx * (halfW + 2.6), z: rz[i] + nz * (halfW + 2.6), r: 0.18 });
    }
  }
  return { houses, villages, poles };
}

// ---------- (27 Nov) a stage built from open map data (stage note `geo`: src/geo/*.js) ----------
// Maa- ja Ruumiamet data, fetched and packed by the stage tools: the road centre line and its 1 m LiDAR heights, cross-sections of the
// ground every 5 m out to 25 m either side (ditches, banks, driveways), the ground on a 10 m grid out to 430 m, the forest cover from the
// LiDAR surface model (16 m cells), every single tree it shows near the road and in the open (with its height), the land cover (fields,
// meadows, yards, gardens, forest, bush, wetland, water; 6 m cells), every building footprint (as 1-3 rectangles, its height, the colour
// of its roof on the aerial photo), fences and stone walls, power lines, ponds and lakes, and the side roads. x east, z south, metres from
// the first road point (the same frame as stageRoad). Strings are packed: one character per small step (see geo4/gen3.py).
const GEO_ALPH = (() => { let s = ''; for (let c = 40; c < 127; c++) if (c !== 92) s += String.fromCharCode(c); return s; })();
const GEO_IDX = (() => { const a = new Int16Array(128).fill(-999); for (let i = 0; i < GEO_ALPH.length; i++) a[GEO_ALPH.charCodeAt(i)] = i; return a; })();
function geoVals(str, out) { // packed small integers (escape '!n!' for big ones)
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    if (c === 33) { const j = str.indexOf('!', i + 1); out.push(+str.slice(i + 1, j)); i = j; } else out.push(GEO_IDX[c] - 43);
  }
  return out;
}
export const COVER = { NONE: 0, FIELD: 1, MEADOW: 2, YARD: 3, GARDEN: 4, FOREST: 5, BUSH: 6, WET: 7, WATER: 8, PARK: 9 };
export function geoDecode(G) {
  if (G._dec) return G._dec;
  const q = G.q, [EC, NC] = G.c || [585000, 6484000], xzOf = (E, N) => { const e = (E - EC) / 1000, n = (N - NC) / 1000, t = [1, e, n, e * e, e * n, n * n]; let x = 0, z = 0; for (let k = 0; k < 6; k++) { x += q[0][k] * t[k]; z += q[1][k] * t[k]; } return [x, z]; };
  const enOf = (x, z) => { const a = x / 1000, b = z / 1000, t = [1, a, b, a * a, a * b, b * b]; let E = 0, N = 0; for (let k = 0; k < 6; k++) { E += q[2][k] * t[k]; N += q[3][k] * t[k]; } return [E, N]; };
  // road centre line (game x, z) and its height every metre along it
  const P = G.rxz, np = P.length / 2, cum = new Float64Array(np);
  for (let i = 1; i < np; i++) cum[i] = cum[i - 1] + Math.hypot(P[2 * i] - P[2 * i - 2], P[2 * i + 1] - P[2 * i - 1]);
  const rhv = geoVals(G.rh, []); for (let i = 1; i < rhv.length; i++) rhv[i] += rhv[i - 1];
  const RH = Float32Array.from(rhv, (v) => v / 100), KS = (RH.length - 1) / cum[np - 1]; // (the heights are per metre of the national grid; this frame is ~0.2 % shorter)
  // (step 100, `lift`: [[s0, s1], ...] metres along the stage) a bridge the ground model does not have (LiDAR shows the river bed under it):
  // the road runs straight from s0 to s1 (only ever up). LIFT = by how much, for the ground either side below
  const LIFT = G.lift ? new Float32Array(RH.length) : null;
  for (const [s0, s1] of G.lift || []) { const a = Math.round(s0 * KS), b = Math.round(s1 * KS), ha = RH[a], hb = RH[b]; for (let k = a; k <= b; k++) { const y = ha + (hb - ha) * (k - a) / (b - a); if (y > RH[k]) { LIFT[k] = y - RH[k]; RH[k] = y; } } }
  const hAtS = (s) => { const f = clamp(s * KS, 0, RH.length - 1.001), i = Math.floor(f); return RH[i] + (RH[i + 1] - RH[i]) * (f - i); };
  const ptAtS = (s) => { let i = 0; while (i < np - 2 && cum[i + 1] < s) i++; const t = clamp((s - cum[i]) / (cum[i + 1] - cum[i] || 1), 0, 1); return [P[2 * i] + (P[2 * i + 2] - P[2 * i]) * t, P[2 * i + 1] + (P[2 * i + 3] - P[2 * i + 1]) * t]; };
  // nearest point of the centre line: s along it (a 20 m hash of its segments)
  const SC = 20, seg = new Map(), kk = (a, b) => (a + 4096) * 8192 + (b + 4096);
  for (let i = 0; i < np - 1; i++) {
    const l = cum[i + 1] - cum[i], n = Math.ceil(l / 5);
    for (let k = 0; k <= n; k++) { const t = k / n, x = P[2 * i] + (P[2 * i + 2] - P[2 * i]) * t, z = P[2 * i + 1] + (P[2 * i + 3] - P[2 * i + 1]) * t; const key = kk(Math.floor(x / SC), Math.floor(z / SC)); let a = seg.get(key); if (!a) seg.set(key, (a = [])); if (a[a.length - 1] !== i) a.push(i); }
  }
  const nearS = (x, z, R = 1) => { // -> [s, d] or null within about R*20 m
    const cx = Math.floor(x / SC), cz = Math.floor(z / SC); let best = 1e18, bs = 0;
    for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { const L = seg.get(kk(cx + a, cz + b)); if (!L) continue; for (const i of L) { const ax = P[2 * i], az = P[2 * i + 1], ex = P[2 * i + 2] - ax, ez = P[2 * i + 3] - az, l2 = ex * ex + ez * ez || 1e-9, t = clamp(((x - ax) * ex + (z - az) * ez) / l2, 0, 1), dx = ax + ex * t - x, dz = az + ez * t - z, d = dx * dx + dz * dz; if (d < best) { best = d; bs = cum[i] + t * Math.sqrt(l2); } } }
    return best < 1e17 ? [bs, Math.sqrt(best)] : null;
  };
  // cross-sections every `step` m: centre, tangent (over +-6 m), heights at the offsets
  const PR = G.prof, offs = PR.offs, no = offs.length, pv = geoVals(PR.v, []), nr = pv.length / no;
  for (let r = 1; r < nr; r++) for (let k = 0; k < no; k++) pv[r * no + k] += pv[(r - 1) * no + k];
  const prC = new Float32Array(nr * 4), prH = new Float32Array(nr * no);
  for (let r = 0; r < nr; r++) {
    const s = r * PR.step / KS, [x, z] = ptAtS(s), [x0, z0] = ptAtS(Math.max(0, s - 6)), [x1, z1] = ptAtS(s + 6), l = Math.hypot(x1 - x0, z1 - z0) || 1;
    prC.set([x, z, (x1 - x0) / l, (z1 - z0) / l], r * 4);
    const hc = hAtS(s), up = LIFT ? LIFT[Math.min(LIFT.length - 1, Math.round(s * KS))] : 0; for (let k = 0; k < no; k++) prH[r * no + k] = hc - (up && Math.abs(offs[k]) > 8 ? up : 0) + pv[r * no + k] * 0.05; // (step 100: further out than 8 m the ground keeps its own height)
  }
  // (step 98, stage `vergeMax`, Rally Tartu; Ats: 'a ditch which I drove into by mistake, it wasn't smooth, huge front end damage') the
  // 1 m LiDAR gives ditch sides and embankments of 60-70 deg (SS3's road across the Amme valley stands on a 3.5 m bank with near-vertical
  // sides): going out from the verge on each side, no step between two offsets may rise or fall more than vergeMax x their distance
  // (0.75 = 37 deg, under the 45 deg where car.js counts a bank hit). Ditches get shallower, banks and embankments slope out over a few metres.
  // (it starts at the road's own height 3 m out, so the verge right at the road edge eases down too)
  if (G.vergeMax) for (let r = 0; r < nr; r++) for (const dir of [1, -1]) {
    let po = 3 * dir, ph = hAtS(r * PR.step / KS);
    for (let q = 0; q < no; q++) {
      const k = dir > 0 ? q : no - 1 - q, o = offs[k];
      if (o * dir < 0 || Math.abs(o) > 20) continue;
      const lim = G.vergeMax * Math.abs(o - po), i = r * no + k; prH[i] = clamp(prH[i], ph - lim, ph + lim); po = o; ph = prH[i];
    }
  }
  const profAt = (r, o) => { // height of row r at lateral offset o (+ = right of travel in the data's own sense)
    let k = 0; while (k < no - 2 && offs[k + 1] < o) k++; const t = clamp((o - offs[k]) / (offs[k + 1] - offs[k]), 0, 1);
    return prH[r * no + k] + (prH[r * no + k + 1] - prH[r * no + k]) * t;
  };
  // coarse ground: 10 m grid in the national grid
  const GR = G.grid, gRows = new Map();
  for (const row of GR.rows) { const p = row.split(','), j = +p[0], i0 = +p[1], v0 = +p[2], d = geoVals(p.slice(3).join(','), [v0]); for (let k = 1; k < d.length; k++) d[k] += d[k - 1];
    // (step 120) a row with a gap is stored in pieces: put them together (the last piece used to replace the others: flat land at road height beside the road)
    const v = Float32Array.from(d, (q) => q / 10), o = gRows.get(j); if (!o) { gRows.set(j, { i0, v }); continue; }
    const a = Math.min(o.i0, i0), m = new Float32Array(Math.max(o.i0 + o.v.length, i0 + v.length) - a).fill(NaN); m.set(o.v, o.i0 - a); m.set(v, i0 - a); gRows.set(j, { i0: a, v: m }); }
  const gAt = (j, i) => { const r = gRows.get(j); if (!r) return NaN; const k = i - r.i0; return k >= 0 && k < r.v.length ? r.v[k] : NaN; };
  const coarse = (x, z) => {
    const [E, N] = enOf(x, z), fi = (E - GR.E0) / GR.cs, fj = (N - GR.N0) / GR.cs, i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j;
    const a = gAt(j, i), b = gAt(j, i + 1), c = gAt(j + 1, i), d = gAt(j + 1, i + 1);
    if (a === a && b === b && c === c && d === d) return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
    let s = 0, w = 0; for (const [h, ww] of [[a, (1 - u) * (1 - v)], [b, u * (1 - v)], [c, (1 - u) * v], [d, u * v]]) if (h === h) { s += h * ww; w += ww; }
    return w > 0 ? s / w : NaN;
  };
  // ground height: the cross-sections near the road (exact ditches and banks), the 10 m grid beyond, blended between 18 and 24 m out
  const OMAX = offs[no - 1];
  const ground = (x, z) => {
    const c = coarse(x, z), ns = nearS(x, z, 2);
    if (!ns || ns[1] > OMAX + 2) return c;
    const rf = ns[0] * KS / PR.step, r0 = clamp(Math.floor(rf), 0, nr - 2), t = clamp(rf - r0, 0, 1);
    let h = 0;
    for (const [r, w] of [[r0, 1 - t], [r0 + 1, t]]) {
      const cx = prC[r * 4], cz = prC[r * 4 + 1], tx = prC[r * 4 + 2], tz = prC[r * 4 + 3];
      const o = (x - cx) * -tz + (z - cz) * tx; // (the page measured offsets along (ty, -tx) in E, N = (-tz, tx) here: + = right of travel)
      h += w * profAt(r, clamp(o, offs[0], OMAX));
    }
    const k = smooth((ns[1] - 18) / 6);
    return c === c ? h + (c - h) * k : h;
  };
  // forest cover (0..1) and canopy height on 16 m cells
  const CA = G.can, cRows = new Map();
  for (const row of CA.rows) { const p = row.split(','), j = +p[0], i0 = +p[1], s = p.slice(2).join(','); cRows.set(j, { i0, s, ck: G.ck ? G.ck[cRows.size] : '' }); }
  const canAt = (E, N) => { const i = Math.floor(E / CA.cs) - CA.I0, j = Math.floor(N / CA.cs) - CA.J0, r = cRows.get(j); if (!r) return null; const k = i - r.i0; if (k < 0 || k >= r.s.length) return null; const v = GEO_IDX[r.s.charCodeAt(k)]; return [Math.floor(v / 17) / 4, (v % 17) * 1.5]; };
  // (step 120) what grows in the cell: [share of conifers, share of pines among them], from the infrared photo and the forest register
  const mixAt = (E, N) => { if (!G.ck) return null; const i = Math.floor(E / CA.cs) - CA.I0, j = Math.floor(N / CA.cs) - CA.J0, r = cRows.get(j); if (!r) return null; const v = r.ck.charCodeAt(i - r.i0) - 65; return v >= 0 ? [Math.floor(v / 5) / 4, (v % 5) / 4] : null; };
  // land cover on 6 m cells
  const CO = G.cover, coRows = new Map();
  for (const row of CO.rows) { const p = row.split(','), j = +p[0], i0 = +p[1], arr = []; for (const m of p[2].matchAll(/([a-z])(\d*)/g)) { const c = m[1].charCodeAt(0) - 97, n = m[2] ? +m[2] : 1; for (let k = 0; k < n; k++) arr.push(c === 25 ? -1 : c); } coRows.set(j, { i0, a: Int8Array.from(arr) }); }
  const coverAtEN = (E, N) => { const i = Math.floor((E - CO.E0) / CO.cs), j = Math.floor((N - CO.N0) / CO.cs), r = coRows.get(j); if (!r) return -1; const k = i - r.i0; return k >= 0 && k < r.a.length ? (r.a[k] >= 10 ? 1 : r.a[k]) : -1; };
  const cropAtEN = (E, N) => { const i = Math.floor((E - CO.E0) / CO.cs), j = Math.floor((N - CO.N0) / CO.cs), r = coRows.get(j), v = r ? r.a[i - r.i0] : 0; return v >= 10 ? v - 10 : -1; }; // (step 121) codes 10-14 = a field with its real crop
  // single trees
  const trees = [];
  for (const t of G.trees.split(',')) { const [a, b, c] = t.split('.'); trees.push([parseInt(a, 36) / 10, parseInt(b, 36) / 10, parseInt(c, 36) / 10, G.tk ? +G.tk[trees.length] : -1]); } // (step 120: the 4th = its kind, 0 spruce 1 pine 2 leaf tree)
  G._dec = { xzOf, enOf, hAtS, ptAtS, nearS, ground, coarse, canAt, mixAt, coverAtEN, cropAtEN, trees, length: cum[np - 1] };
  return G._dec;
}
