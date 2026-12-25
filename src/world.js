// Procedural countryside: terrain height, a looping road with changing surfaces,
// villages, forests and telegraph poles. Pure JS so physics can be tested in node.
import { makeNoise, mulberry32, hash2 } from './noise.js';
import { stageRoad, stageSurf, stageGround, stageBuildings, geoDecode } from './stagegeo.js';
import { STAGE_OBJECTS } from './geo/objects.js'; // (step 74) signs, bus stops, boulders, transformers, culverts from open data

export const SURF = { TARMAC: 0, GRAVEL: 1, DIRT: 2, GRASS: 3, MUD: 4 };
export const SURF_NAMES = ['Tarmac', 'Gravel', 'Dirt', 'Grass', 'Mud'];

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

// opt.stage: a rally stage from stages.js. Then the road is that stage's real route (open, with a start and a finish) instead of the
// generated loop, and the land, forest, river, houses and poles follow the stage notes (stagegeo.js). Everything else works the same.
export function createWorld(seed = 11, opt = {}) {
  const N = makeNoise(seed);
  const rnd = mulberry32(seed * 7919 + 13);
  const ST = opt.stage || null, open = !!ST;
  const halfW = ST ? ST.halfW || 2.7 : 3.6;
  const shoulder = 14;
  const DS = 3; // metres between road samples

  // ---------- base terrain ----------
  let stageG = null; // (stage: the ground comes from stagegeo.js)
  function baseH(x, z) {
    if (stageG) return stageG.baseH(x, z);
    return (
      46 * N.fbm(x / 820, z / 820, 4) +
      7 * N.fbm(x / 140 + 50, z / 140 - 20, 3) +
      0.8 * N.n2(x / 17, z / 17)
    );
  }

  // ---------- road loop ----------
  const R = 1150;
  let M, L, rx, rz, stageInfo = null, stageRy = null;
  if (ST) {
    const sr = stageRoad(ST, DS, N);
    M = sr.M; L = sr.L; rx = sr.rx; rz = sr.rz; stageRy = sr.ry;
    stageInfo = { lines: ST.lines || [], cobbles: ST.cobbles || [], id: ST.id, name: ST.name, short: ST.short, place: ST.place, finishS: sr.finishS, splits: ST.splits.slice(), startS: ST.startS, gate: ST.gate, tower: ST.tower || null, chimney: ST.chimney || null, spire: ST.spire || null, houseCell: ST.houseCell || 0, toome: ST.toome || null, geo: !!ST.geo, crowds: ST.crowds || [], ads: ST.ads || [], hour: ST.hour, mist: ST.mist || 0, lamps: !!ST.lamps, shelters: ST.shelters || false, yards: !!(ST.geo && (ST.geo.yards || ST.geo.sport)), pavedStyle: ST.pavedStyle || (ST.geo && !ST.paved && (ST.geo.yards || ST.geo.gyards || ST.geo.sport) ? 'street' : ''), town: !!ST.town, streetLamps: ST.streetLamps || 0, light: ST.light || '', marshals: ST.marshals || [], walls: ST.walls || [], railx: ST.railx || 0, gateXZ: null, signs: ST.signs || [], title: ST.title || (ST.short + ' ' + ST.name) };
  } else {
  const ph = [], harm = [[2, 0.2], [3, 0.11], [5, 0.06], [8, 0.03], [34, 11], [58, 4.5], [89, 1.6]];
  for (let i = 0; i < harm.length; i++) ph.push(rnd() * Math.PI * 2);
  function loopPt(th) {
    let r = R;
    for (let i = 0; i < harm.length; i++) {
      const [m, a] = harm[i];
      r += (a < 1 ? a * R : a) * Math.sin(m * th + ph[i]);
    }
    return [Math.cos(th) * r, Math.sin(th) * r];
  }
  // dense polyline then resample to even spacing
  const dense = [];
  const DN = 20000;
  for (let i = 0; i <= DN; i++) dense.push(loopPt((i / DN) * Math.PI * 2));
  const cum = [0];
  for (let i = 1; i <= DN; i++) {
    cum.push(cum[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  }
  const L0 = cum[DN];
  M = Math.floor(L0 / DS);
  L = M * DS;
  rx = new Float32Array(M); rz = new Float32Array(M);
  {
    let j = 0;
    for (let i = 0; i < M; i++) {
      const target = (i / M) * L0;
      while (cum[j + 1] < target) j++;
      const t = (target - cum[j]) / (cum[j + 1] - cum[j]);
      rx[i] = dense[j][0] + (dense[j + 1][0] - dense[j][0]) * t;
      rz[i] = dense[j][1] + (dense[j + 1][1] - dense[j][1]) * t;
    }
  }
  }
  const tx = new Float32Array(M), tz = new Float32Array(M), curv = new Float32Array(M);
  const prevI = (i) => (open ? Math.max(0, i - 1) : (i + M - 1) % M), nextI = (i) => (open ? Math.min(M - 1, i + 1) : (i + 1) % M);
  for (let i = 0; i < M; i++) {
    const a = prevI(i), b = nextI(i);
    const dx = rx[b] - rx[a], dz = rz[b] - rz[a];
    const l = Math.hypot(dx, dz);
    tx[i] = dx / l; tz[i] = dz / l;
  }
  for (let i = 0; i < M; i++) {
    const b = nextI(i), a = prevI(i);
    const cross = tx[a] * tz[b] - tz[a] * tx[b];
    curv[i] = Math.asin(Math.max(-1, Math.min(1, cross))) / (2 * DS);
  }
  // road height: terrain sampled along the centreline, then smoothed so grades stay driveable
  let ry = stageRy || new Float32Array(M);
  if (!ST) for (let i = 0; i < M; i++) ry[i] = baseH(rx[i], rz[i]);
  if (!ST) for (let pass = 0; pass < 3; pass++) {
    const out = new Float32Array(M);
    const win = 60;
    for (let i = 0; i < M; i++) {
      let s = 0;
      for (let k = -win; k <= win; k++) s += ry[(i + k + M * 4) % M];
      out[i] = s / (2 * win + 1);
    }
    ry = out;
  }
  // (step 31) JUMPS on a rally stage (his wish: 'a few made-up jumps, signed, with crowds; the rest of the road as measured'): two or
  // three per stage on long straight stretches, on a crest if there is one, away from villages, bridges, splits, the start and the
  // finish, at least 1.4 km apart. The road rises 1.1 m (gravel) / 0.75 m (tarmac) over 28 m and drops away over 14 m: a fast car
  // takes off from about 70 km/h. The ground beside the road swells with it (heightRoad). Physics untouched: it only sees the ground.
  const jumps = [];
  if (ST && ST.jumps !== false) {
    const sf = stageSurf(ST), fin = ST.finishNew || ST.finishS || (M - 1) * DS, zoneAt = (s) => (ST.zones || []).find((z) => s >= z[0] && s < z[1]);
    const away = (s) => s > (ST.startS || 0) + 500 && s < fin - 300 && !(ST.splits || []).some((x) => Math.abs(x - s) < 150) && !(ST.river && Math.abs(ST.river.s - s) < 160)
      && !(ST.railx && Math.abs(ST.railx - s) < 120) && !(ST.crowds || []).some((c) => Math.abs(c.s - s) < 60);
    const cand = [];
    for (let i = 40; i < M - 40; i += 3) {
      const s = i * DS; if (!away(s)) continue;
      const z = zoneAt(s); if (z && (z[2] === 'V' || z[3] === 'V' || z[2] === 'Y' || z[3] === 'Y')) continue;
      let k = 0; for (let j = i - 30; j <= i + 25; j++) k = Math.max(k, Math.abs(curv[j]));
      if (k > 1 / 300) continue;
      const crest = ry[i] - (ry[i - 10] + ry[i + 10]) / 2;
      cand.push({ i, s, sc: crest * 3 - k * 400, tar: sf(s) === SURF.TARMAC });
    }
    cand.sort((a, b) => b.sc - a.sc);
    const want = fin < 6000 ? 2 : 3;
    for (const c of cand) { if (jumps.length >= want) break; if (jumps.some((j) => Math.abs(j.s - c.s) < 1400)) continue; jumps.push({ s: c.s, h: c.tar ? 0.75 : 1.1, tar: c.tar }); }
    // (step 120) map-data stages: the jumps stand where they were first put (STAGE_OBJECTS jumps, map coordinates)
    const pin = ST.geo && STAGE_OBJECTS[ST.id] && STAGE_OBJECTS[ST.id].jumps;
    if (pin) { const D = geoDecode(ST.geo); jumps.length = 0; for (const [E, N] of pin) { const [x, z] = D.xzOf(E, N); let b = 1e18, i = 0; for (let k = 0; k < M; k++) { const d = (rx[k] - x) ** 2 + (rz[k] - z) ** 2; if (d < b) { b = d; i = k; } } const tar = sf(i * DS) === SURF.TARMAC; jumps.push({ s: i * DS, h: tar ? 0.75 : 1.1, tar }); } }
    jumps.sort((a, b) => a.s - b.s);
    for (let i = 0; i < M; i++) ry[i] += jumpAt(i * DS);
  }
  function jumpAt(s) { for (const j of jumps) { const u = s - j.s; if (u > -28 && u < 14) return j.h * (u < 0 ? smooth((u + 28) / 28) : 1 - smooth(u / 14)); } return 0; }

  // spatial grid of road samples
  const CELL = 24;
  const grid = new Map();
  const key = (cx, cz) => (cx + 4096) * 8192 + (cz + 4096);
  for (let i = 0; i < M; i++) {
    const k = key(Math.floor(rx[i] / CELL), Math.floor(rz[i] / CELL));
    let a = grid.get(k);
    if (!a) grid.set(k, (a = []));
    a.push(i);
  }
  const q = { d: 1e9, idx: 0, t: 0, s: 0, side: 0 }; // reused result (read immediately)
  function nearestRoad(x, z, maxD) {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    let best = 1e18, bi = -1, bt = 0;
    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        const a = grid.get(key(cx + ox, cz + oz));
        if (!a) continue;
        for (let n = 0; n < a.length; n++) {
          const i = a[n];
          if (open && i + 1 === M) continue; // (an open road has no segment from the last sample back to the first)
          const j = i + 1 === M ? 0 : i + 1;
          const sx = rx[j] - rx[i], sz = rz[j] - rz[i];
          let t = ((x - rx[i]) * sx + (z - rz[i]) * sz) / (sx * sx + sz * sz);
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const px = rx[i] + sx * t - x, pz = rz[i] + sz * t - z;
          const d2 = px * px + pz * pz;
          if (d2 < best) { best = d2; bi = i; bt = t; }
        }
      }
    }
    if (bi < 0) return null;
    const d = Math.sqrt(best);
    if (maxD !== undefined && d > maxD) return null;
    q.d = d; q.idx = bi; q.t = bt; q.s = (bi + bt) * DS;
    // signed side: + = left of travel direction
    const j = bi + 1 === M ? (open ? bi : 0) : bi + 1;
    const cxp = rx[bi] + (rx[j] - rx[bi]) * bt, czp = rz[bi] + (rz[j] - rz[bi]) * bt;
    q.side = tx[bi] * (z - czp) - tz[bi] * (x - cxp) >= 0 ? 1 : -1;
    return q;
  }
  const roadYAt = (idx, t) => ry[idx] + (ry[idx + 1 === M ? (open ? idx : 0) : idx + 1] - ry[idx]) * t;
  if (ST) stageG = stageGround({ rx, rz, ry, tx, tz, M, DS, ST, N, halfW });
  // (step 92) wide paved ground beside the stage road (Tartu SS1: the Raadi runway, the old runway, the taxiways; ST.paved = [E0, N0,
  // then triangles in half-metre map offsets]): drives as tarmac, grows no grass, drawn as concrete by stagefx.js. pavedAt = a 2 m grid.
  let pavedTri = null, pavedAt = null, sandAt = null, stoneAt = null, yardAt = null, courtAt = null;
  const YARDS = ST && ST.geo && !ST.paved && (ST.geo.yards || ST.geo.gyards || ST.geo.sport) ? ST.geo : null, SPORT = (ST && ST.geo && ST.geo.sport) || []; // (step 121) the real yards and car parks beside the road, asphalt / gravel (tools/stagegeo/land.py), drawn by the ground's own shader
  if (ST && (ST.paved || YARDS) && ST.geo) {
    const D = geoDecode(ST.geo);
    const toXZ = (P) => { const n = (P.length - 2) / 2, T = new Float32Array(n * 2); for (let k = 0; k < n; k++) { const [x, z] = D.xzOf(P[0] + P[2 + k * 2] / 2, P[1] + P[3 + k * 2] / 2); T[k * 2] = x; T[k * 2 + 1] = z; } return T; };
    const PV = ST.paved || YARDS.yards, SV = ST.pavedSand || (YARDS && YARDS.gyards); pavedTri = PV ? toXZ(PV) : new Float32Array(0); const sandTri = SV ? toXZ(SV) : new Float32Array(0);
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const T of [pavedTri, sandTri, ST.paved && ST.geo.yards ? toXZ(ST.geo.yards) : pavedTri, ...SPORT.map((s) => toXZ(s.slice(1)))]) for (let k = 0; k < T.length; k += 2) { x0 = Math.min(x0, T[k]); x1 = Math.max(x1, T[k]); z0 = Math.min(z0, T[k + 1]); z1 = Math.max(z1, T[k + 1]); }
    const PC = 2, nx = Math.ceil((x1 - x0) / PC) + 1, nz = Math.ceil((z1 - z0) / PC) + 1, G = new Uint8Array(nx * nz);
    const mark = (T, val) => { for (let k = 0; k < T.length / 2; k += 3) { // each triangle: mark the cells whose centre is inside it (1 concrete, 2 a heap)
      const ax = T[k * 2], az = T[k * 2 + 1], bx = T[k * 2 + 2], bz = T[k * 2 + 3], cx = T[k * 2 + 4], cz = T[k * 2 + 5];
      const i0 = Math.floor((Math.min(ax, bx, cx) - x0) / PC), i1 = Math.floor((Math.max(ax, bx, cx) - x0) / PC), j0 = Math.floor((Math.min(az, bz, cz) - z0) / PC), j1 = Math.floor((Math.max(az, bz, cz) - z0) / PC);
      const s0 = Math.sign((bx - ax) * (cz - az) - (bz - az) * (cx - ax)) || 1;
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const px = x0 + (i + 0.5) * PC, pz = z0 + (j + 0.5) * PC;
        const e1 = (bx - ax) * (pz - az) - (bz - az) * (px - ax), e2 = (cx - bx) * (pz - bz) - (cz - bz) * (px - bx), e3 = (ax - cx) * (pz - cz) - (az - cz) * (px - cx);
        if (e1 * s0 >= -0.5 && e2 * s0 >= -0.5 && e3 * s0 >= -0.5) G[i * nz + j] = val;
      }
    } };
    mark(pavedTri, 1); mark(sandTri, 2); if (ST.paved && ST.geo.yards) mark(toXZ(ST.geo.yards), 4); SPORT.forEach((s, k) => mark(toXZ(s.slice(1)), 5 + k)); // (4: asphalt yards and car parks beside the runway, step 121)
    if (ST.pavedStone) mark(toXZ(ST.pavedStone), 3); // (3: stone squares and streets, step 121)
    const at = (x, z) => { const i = Math.floor((x - x0) / PC), j = Math.floor((z - z0) / PC); return i >= 0 && j >= 0 && i < nx && j < nz ? G[i * nz + j] : 0; };
    pavedAt = (x, z) => { const v = at(x, z); return v === 1 || v === 3; }; yardAt = (x, z) => at(x, z) >= 4; courtAt = (x, z) => { const v = at(x, z); return v >= 5 ? SPORT[v - 5][0] : -1; }; /* (a sports ground's own colour) */ stoneAt = (x, z) => at(x, z) === 3; sandAt = (x, z) => at(x, z) === 2;
  }

  const rivers = stageG && stageG.river ? [stageG.river] : [];
  const ponds = stageG ? stageG.ponds : [];
  // (stage: land farther than this from the road is not built at all: no terrain chunks, no trees)
  const inCorridor = stageG && stageG.corridor < 1e8 ? (x, z, pad) => stageG.roadDist(x, z) < stageG.corridor + (pad || 0) : null;
  const bridges = rivers.map((r) => ({ s0: r.s - (r.span || 15), s1: r.s + (r.span || 15), name: r.name, rail: !!r.rail }));

  // (20 Nov) gravel roads on the rally stages: a raised crown (the middle a few cm above the edges, so the rain runs off) and, in a FEW
  // places only, a ditch (stage note `ditches: [[s0, s1, side]]`, side +1 left / -1 right / 0 both; 20 Nov evening, Ats: 'too many and
  // too deep, the car jumps from one to the other': first everywhere along fields and forest, now 5-10 % of that, picked from the
  // satellite / Street View, and shallower). None at bridges.
  // crownA[i] = height of the crown at sample i (m), ditchA[2i] / [2i+1] = 0..1 ditch on the left / right. Ramped over ~15 m.
  const CROWN = 0.085, DITCH = 0.28, hwRib = halfW * 1.14; // (hwRib = the ribbon's half width, textures.js ROAD_WIDTH_FACTOR)
  let crownA = null, ditchA = null;
  if (ST) {
    const sf = stageSurf(ST), DL = ST.ditches || [];
    const ditchNote = (s, side) => DL.some(([a, b, sd]) => s >= a && s < b && (!sd || sd === side));
    const gr = new Float32Array(M), dl = new Float32Array(M), dr = new Float32Array(M);
    for (let i = 0; i < M; i++) {
      const s = i * DS, su = sf(s), g = su === SURF.GRAVEL || su === SURF.DIRT ? 1 : 0;
      let br = 0; for (const b of bridges) if (s > b.s0 - 22 && s < b.s1 + 22) br = 1;
      gr[i] = g && !br ? 1 : 0;
      const ok = !br && s > 25 ? 1 : 0;
      dl[i] = ok && ditchNote(s, 1) ? 1 : 0; dr[i] = ok && ditchNote(s, -1) ? 1 : 0;
    }
    const box = (a, w) => { const o = new Float32Array(M); for (let i = 0; i < M; i++) { let t = 0, n = 0; for (let k = -w; k <= w; k++) { const j = i + k; if (j >= 0 && j < M) { t += a[j]; n++; } } o[i] = smooth(t / n); } return o; };
    const g2 = box(gr, 4), l2 = box(dl, 5), r2 = box(dr, 5); // (the ditch fades in and out over ~30 m)
    crownA = new Float32Array(M); ditchA = new Float32Array(M * 2);
    for (let i = 0; i < M; i++) { crownA[i] = CROWN * g2[i]; ditchA[i * 2] = l2[i]; ditchA[i * 2 + 1] = r2[i]; }
  }
  const lerpA = (a, idx, t, st, o) => { const j = idx + 1 >= M ? idx : idx + 1; return a[idx * st + o] + (a[j * st + o] - a[idx * st + o]) * t; };
  // cross-section of the ditch past the road edge (e = metres beyond the edge): foreslope, a flat bottom, the back slope up to the bank
  const ditchBump = (e) => (e < 2.3 ? smooth((e - 0.4) / 1.6) : 1 - smooth((e - 2.3) / 1.4)); // (gentle foreslope 0.4-2.0 m)
  const crownAt = (idx, t, d) => (crownA && d < hwRib ? lerpA(crownA, idx, t, 1, 0) * (1 - d / hwRib) : 0);
  const ditchAt = (idx, t, side) => (ditchA ? lerpA(ditchA, idx, t, 2, side > 0 ? 0 : 1) : 0);

  const GEO = !!(ST && ST.geo); // (27 Nov: a stage built from map data; the ground beside the road is the LiDAR ground, ditches and all)
  const VMAX = GEO && ST.geo.vergeMax ? ST.geo.vergeMax : 0;
  function heightRoad(x, z) {
    const b = baseH(x, z) + featureDelta(x, z);
    const r = nearestRoad(x, z, halfW + 0.4 + 3.5 + shoulder);
    if (!r) return b;
    const y = roadYAt(r.idx, r.t);
    const e = r.d - (halfW + 0.4);
    if (e <= 0) return y + crownAt(r.idx, r.t, r.d);
    const jb = jumps.length ? jumpAt(r.s) * (1 - smooth(e / (3.5 + shoulder))) : 0; // (the ground swells with a jump)
    if (GEO) {
      for (let k = 0; k < bridges.length; k++) if (r.s > bridges[k].s0 - 4 && r.s < bridges[k].s1 + 4) return y + (b - y) * smooth(e / 1.4);
      if (VMAX) { const d = b + jb - y; return y + d * smooth(e / Math.max(1.6, Math.abs(d) * 1.5 / VMAX)); } // (step 98, Rally Tartu: off the road edge no steeper than vergeMax, however far the ground falls)
      return y + (b + jb - y) * smooth(e / 1.6); // (from the road edge straight onto the measured ground)
    }
    // on a bridge the ground falls away right at the edge of the deck (under the rails) instead of a bank, so the river runs underneath
    for (let k = 0; k < bridges.length; k++) if (r.s > bridges[k].s0 - 4 && r.s < bridges[k].s1 + 4) return y + (b - y) * smooth(e / 1.4);
    // a shallow roadside ditch, then the bank blends into the natural terrain
    const ditch = 0.35 * smooth(e / 1.2) + (e < 3.7 ? DITCH * ditchAt(r.idx, r.t, r.side) * ditchBump(e) : 0);
    const t = smooth((e - 3.5) / shoulder);
    return y - ditch * (1 - t) + (b + jb - y) * t;
  }


  // ---------- destinations away from the loop: a forest lake and a gravel quarry ----------
  const features = [];
  const bumps = []; // jump mounds (filled in with the places to find, further down)
  if (!ST) {
    const cands = [];
    for (let gx = -900; gx <= 900; gx += 60) for (let gz = -900; gz <= 900; gz += 60) {
      let d2 = 1e18; for (let i = 0; i < M; i += 4) d2 = Math.min(d2, (rx[i] - gx) ** 2 + (rz[i] - gz) ** 2);
      const d = Math.sqrt(d2);
      if (d > 260 && d < 520) cands.push([gx, gz, d]);
    }
    const pick = (kind, R, avoid) => {
      let best = null, bs = -1e9;
      for (const c of cands) {
        let ok = true; for (const f of avoid) if (Math.hypot(f.x - c[0], f.z - c[1]) < 700) ok = false;
        if (!ok) continue;
        const sc = hash2(Math.floor(c[0]), Math.floor(c[1]), kind === 'lake' ? 31 : 37) - Math.abs(c[2] - 330) / 600;
        if (sc > bs) { bs = sc; best = c; }
      }
      if (!best) return;
      const f = { kind, x: best[0], z: best[1], R, b0: baseH(best[0], best[1]) };
      f.floor = kind === 'quarry' ? f.b0 - 13 : f.b0 - 7;
      f.waterY = kind === 'lake' ? f.b0 - 2.2 : -1e9;
      features.push(f);
    };
    pick('lake', 95, []);
    pick('quarry', 85, features);
  }
  function featureDelta(x, z) {
    let dsum = 0;
    for (let i = 0; i < features.length; i++) {
      const f = features[i], d = Math.hypot(x - f.x, z - f.z);
      if (d > f.R * 1.35) continue;
      const b = baseH(x, z);
      if (f.kind === 'lake') {
        const flat = f.b0 + (b - f.b0) * smooth((d - f.R * 0.8) / (f.R * 0.55));
        const dip = 7 * smooth(1 - d / f.R);
        dsum += flat - dip - b;
      } else {
        const wall = 30, t = smooth((d - (f.R - wall)) / wall);
        dsum += f.floor + (b - f.floor) * t - b;
      }
    }
    return dsum;
  }
  function featureMask(x, z) {
    let m = 0;
    for (const f of features) m = Math.max(m, smooth((f.R * 1.2 - Math.hypot(x - f.x, z - f.z)) / (f.R * 0.25)));
    return m;
  }

  // ---------- side tracks: forest roads across the middle and spurs to the lake and quarry ----------
  const TW = ST && ST.cross ? ST.cross.halfW : 2.4; // track half width (a stage that ends on a main road has that road as its only track, and it is wider)
  const tracks = [];
  const nearVillage = (x, z, r) => villagesPre.some((v) => Math.hypot(v.x - x, v.z - z) < r);
  const villagesPre = [0.03, 0.2, 0.37, 0.54, 0.7, 0.89].map((f) => { const i = Math.floor((f * M) % M); return { x: rx[i], z: rz[i] }; });
  function addTrack(pts, surf, name) {
    // resample to DS spacing
    const out = [[pts[0][0], pts[0][1]]];
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
      const l = Math.hypot(bx - ax, bz - az);
      let t = DS - acc;
      while (t <= l) { out.push([ax + (bx - ax) * (t / l), az + (bz - az) * (t / l)]); t += DS; }
      acc = l - (t - DS);
    }
    if (ST && pts.length > 1) { const lp = pts[pts.length - 1], lo = out[out.length - 1]; if (Math.hypot(lp[0] - lo[0], lp[1] - lo[1]) > 0.3) out.push([lp[0], lp[1]]); } // (step 32: keep the last point on a stage: a junction end)
    const n = out.length, x = new Float32Array(n), z = new Float32Array(n);
    for (let i = 0; i < n; i++) { x[i] = out[i][0]; z[i] = out[i][1]; }
    let y = new Float32Array(n);
    for (let i = 0; i < n; i++) y[i] = heightRoad(x[i], z[i]);
    for (let pass = 0; pass < 4; pass++) {
      const o = new Float32Array(n), w = 11;
      for (let i = 0; i < n; i++) { let sm = 0, c = 0; for (let k = -w; k <= w; k++) { const j = i + k; if (j < 0 || j >= n) continue; sm += y[j]; c++; } o[i] = sm / c; }
      y = o;
    }
    // ends that touch the loop take the road's own height
    for (const e of [0, n - 1]) { const r = nearestRoad(x[e], z[e], halfW + 6); if (r) { const ry0 = roadYAt(r.idx, r.t); const dy = ry0 - y[e]; for (let k = 0; k < 30; k++) { const j = e === 0 ? k : n - 1 - k; if (j >= 0 && j < n) y[j] += dy * smooth(1 - k / 30); } } }
    const T = { x, z, y, n, surf, name }; tracks.push(T); return T;
  }
  function wander(ax, az, bx, bz, seedK, amp) {
    const pts = [], L0 = Math.hypot(bx - ax, bz - az), steps = Math.max(8, Math.ceil(L0 / 25));
    const px = -(bz - az) / L0, pz = (bx - ax) / L0;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, env = Math.sin(Math.PI * t);
      const off = env * amp * (N.fbm(t * 3.1 + seedK * 7.3, seedK * 1.7, 3) * 1.6) + env * 0.25 * amp * Math.sin(t * 17 + seedK);
      pts.push([ax + (bx - ax) * t + px * off, az + (bz - az) * t + pz * off]);
    }
    return pts;
  }
  // start a track at loop sample i, a few metres in from the edge toward the inside of the loop
  const loopIn = (i) => { const nx = -tz[i], nz = tx[i], toC = -(rx[i] * nx + rz[i] * nz) >= 0 ? 1 : -1; return [rx[i] + nx * toC * (halfW - 0.5), rz[i] + nz * toC * (halfW - 0.5)]; };
  const freeIdx = (f) => { let i = Math.floor(f * M) % M; for (let k = 0; k < 200 && nearVillage(rx[i], rz[i], 170); k++) i = (i + 7) % M; return i; };
  // three cross-country forest roads
  if (!ST) [[0.12, 0.6, 'Metsa tee'], [0.31, 0.79, 'Raba tee'], [0.47, 0.95, 'Kruusa tee']].forEach(([fa, fb, name], k) => {
    const ia = freeIdx(fa), ib = freeIdx(fb), A = loopIn(ia), B = loopIn(ib);
    addTrack(wander(A[0], A[1], B[0], B[1], k + 1, 140), k === 1 ? SURF.DIRT : SURF.GRAVEL, name);
  });
  // spurs to the destinations
  for (const f of features) {
    let bi = 0, bd = 1e18;
    for (let i = 0; i < M; i += 3) { if (nearVillage(rx[i], rz[i], 170)) continue; const d = (rx[i] - f.x) ** 2 + (rz[i] - f.z) ** 2; if (d < bd) { bd = d; bi = i; } }
    const A = loopIn(bi), dx = f.x - A[0], dz = f.z - A[1], l = Math.hypot(dx, dz);
    const stop = f.kind === 'lake' ? f.R * 0.62 : 0;
    addTrack(wander(A[0], A[1], f.x - (dx / l) * stop, f.z - (dz / l) * stop, f.kind === 'lake' ? 11 : 13, 60), f.kind === 'lake' ? SURF.DIRT : SURF.GRAVEL, f.kind === 'lake' ? 'Järve tee' : 'Karjääri tee');
  }
  // the main road a stage ends on (stage note `cross`, 15 Nov: SS1 ends in a T-junction with road 92): a tarmac road straight across the end
  // of the stage road. Its centre line starts one half width past the last road sample, so the two meet edge to edge, and its height at the
  // junction is the stage road's own (level), going over to the land's height farther out.
  if (ST && ST.cross) {
    const C = ST.cross, e = M - 1, hx = tx[e], hz = tz[e], nx = -hz, nz = hx, cx = rx[e] + hx * C.halfW, cz = rz[e] + hz * C.halfW, pts = [];
    for (let u = -C.len; u <= C.len + 0.1; u += 12) { const b = (C.bend || 0) * (u / C.len) * (u / C.len); pts.push([cx + nx * u + hx * b, cz + nz * u + hz * b]); }
    const T = addTrack(pts, SURF.TARMAC, C.name || 'Maantee'), y0 = ry[e];
    for (let k = 0; k < T.n; k++) { const d = Math.hypot(T.x[k] - cx, T.z[k] - cz); T.y[k] = y0 + (T.y[k] - y0) * smooth((d - 14) / 50); }
    T.lines = true; // painted: edge lines and a dashed centre line (stagefx.js)
  }
  // (27 Nov) map data: every other road near the stage road (streets, farm roads, field tracks) as a side track, so the junctions are there
  if (GEO) {
    const SF = { 'Püsikate': SURF.TARMAC, 'Kruuskate': SURF.GRAVEL, 'Pinnas': SURF.DIRT, ...(ST.town ? { 'Kivikate': SURF.TARMAC } : {}) }; // (step 97: in town the cobbled streets are paved, not gravel)
    // (step 32) JUNCTIONS: the map's side roads stopped at or short of the stage road's edge (up to ~10 m off where the map line and the
    // game road differ), leaving a gap or a square end with a triangle of grass. Now an end within 20 m of the stage road (a crossroads node at the apex of a corner the game road rounds off) that comes
    // towards it is carried on to 1 m inside the road's edge (under the road ribbon, which is drawn over the side roads), and its last
    // metres widen into rounded corners (T.wk, used by scene.js)
    const joinEnd = (pts) => { // pts[0] is the end; returns how many points were added
      const [ex, ez] = pts[0]; let r = nearestRoad(ex, ez, 20); if (!r) return -1;
      const d0 = r.d, si = r.idx, st = r.t; let ix = 1, acc = 0; while (ix < pts.length - 1 && acc < 10) { acc += Math.hypot(pts[ix][0] - pts[ix - 1][0], pts[ix][1] - pts[ix - 1][1]); ix++; }
      const r2 = nearestRoad(pts[ix][0], pts[ix][1], 40); if (r2 && r2.d < d0 + 0.5) return -1; // (it runs along the road, not into it)
      const j = Math.min(M - 1, si + 1), fx = rx[si] + (rx[j] - rx[si]) * st, fz = rz[si] + (rz[j] - rz[si]) * st, dx = ex - fx, dz = ez - fz, dl = Math.hypot(dx, dz) || 1;
      const inn = Math.max(0, halfW - 1), tx0 = fx + dx / dl * inn, tz0 = fz + dz / dl * inn, gap = Math.hypot(tx0 - ex, tz0 - ez);
      if (d0 <= inn) return 0;
      const add = []; for (let k = Math.ceil(gap / 2); k >= 1; k--) { const u = k / Math.ceil(gap / 2); add.push([ex + (tx0 - ex) * u, ez + (tz0 - ez) * u]); }
      pts.unshift(...add); return add.length;
    };
    for (const t of ST.geo.side || []) {
      let pts = []; for (let k = 2; k < t.length; k += 2) pts.push([t[k], t[k + 1]]); if (pts.length < 2) continue;
      const j0 = joinEnd(pts); pts.reverse(); const j1 = joinEnd(pts); pts.reverse();
      const T = addTrack(pts, SF[t[0]] !== undefined ? SF[t[0]] : SURF.GRAVEL, t[1] || '');
      // (step 100, town) close to the stage road a side street keeps to its height (two streets beside each other used to differ by up to 2 m: a cliff in the pavement)
      if (ST.town) for (let k = 0; k < T.n; k++) { const r = nearestRoad(T.x[k], T.z[k], 16); if (r) { const y0 = roadYAt(r.idx, r.t), lim = 0.12 * Math.max(0, r.d - halfW) + 0.05 + 1.5 * Math.max(0, r.d - 11); T.y[k] = Math.max(y0 - lim, Math.min(y0 + lim, T.y[k])); } }
      if (j0 >= 0 || j1 >= 0) { // the flare: up to 2.2x the width at the road's edge, back to 1x 9 m out
        T.wk = new Float32Array(T.n).fill(1);
        for (let k = 0; k < T.n; k++) { const r = nearestRoad(T.x[k], T.z[k], 14); if (!r) continue; const e = Math.max(0, r.d - halfW); if (e < 9) T.wk[k] = 1 + 1.2 * (1 - e / 9) ** 2; }
        for (const e of [j0 >= 0 ? 0 : -1, j1 >= 0 ? T.n - 1 : -1]) if (e >= 0) for (let k = 0; k < 12; k++) { const i = e === 0 ? k : T.n - 1 - k; if (i < 0 || i >= T.n) break; const r = nearestRoad(T.x[i], T.z[i], halfW + 0.5); if (r) T.y[i] = roadYAt(r.idx, r.t) - 0.05; } // (5 cm under the stage road where they overlap, so the stage road shows)
      }
    }
  }
  // (3 Dec, step 61, Ats: 'hide a few ramps on the stages, off course, with a path leading up to them; how far the car jumps is what counts,
  // as in the rallies in Estonia and Finland') HIDDEN JUMPS: two or three per stage, each at the end of a dirt path that leaves the stage road
  // (no sign: the opening in the verge is the clue). The path runs ~45 m to an earth kicker (2.1 m over 13 m, steepest at the lip: about
  // 18 deg) and goes on 115 m as the landing strip (trees kept back by the path). Chosen where the ground is fairly level and the landing
  // does not climb, away from water, other tracks, the start, the finish, the stage's own jumps and each other (1.2 km). bumpAt is the shape.
  const hiddenJumps = []; let quarryGate = null;
  if (ST && ST.hidden !== false) {
    const fin = ST.finishNew || ST.finishS || (M - 1) * DS, s0 = (ST.startS || 0) + 600;
    const TCELL = 12, tcell = new Set(); for (const T of tracks) for (let k = 0; k < T.n; k++) tcell.add(key(Math.floor(T.x[k] / TCELL), Math.floor(T.z[k] / TCELL)));
    if (GEO) for (const w of ST.geo.walls || []) for (let k = 1; k + 1 < w.length; k += 2) tcell.add(key(Math.floor(w[k] / TCELL), Math.floor(w[k + 1] / TCELL))); // (the map's fences and walls: not across a landing)
    const nearTrackPre = (x, z) => { const cx = Math.floor(x / TCELL), cz = Math.floor(z / TCELL); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (tcell.has(key(cx + a, cz + b))) return true; return false; };
    const APP = 45, LAND = 115, cands = [];
    // (step 120) map-data stages: where they were first put (STAGE_OBJECTS hidden / quarry), so a corrected road does not move them (or onto somebody's house)
    const PO = ST.geo && STAGE_OBJECTS[ST.id] && STAGE_OBJECTS[ST.id].hidden ? STAGE_OBJECTS[ST.id] : null;
    const pinned = (P) => { const D = geoDecode(ST.geo), [x0, z0] = D.xzOf(P[0], P[1]), [x1, z1] = D.xzOf(P[2], P[3]), l = Math.hypot(x1 - x0, z1 - z0); let b = 1e18, i = 0; for (let k = 0; k < M; k++) { const d = (rx[k] - x0) ** 2 + (rz[k] - z0) ** 2; if (d < b) { b = d; i = k; } } return { i, s: i * DS, ux: (x1 - x0) / l, uz: (z1 - z0) / l, ex: x0, ez: z0, sc: 0 }; };
    if (PO) for (const P of PO.hidden) cands.push(pinned(P));
    else for (let i = Math.ceil(s0 / DS); i < (fin - 500) / DS; i += 11) {
      const s = i * DS; if (jumps.some((j) => Math.abs(j.s - s) < 250)) continue;
      for (const sd of [-1, 1]) {
        const nx = -tz[i] * sd, nz = tx[i] * sd, rot = 0.42 * (hash2(i, sd + 3, 611) - 0.5); // (a little off square to the road)
        const ux = nx * Math.cos(rot) + tx[i] * Math.sin(rot), uz = nz * Math.cos(rot) + tz[i] * Math.sin(rot);
        const ex = rx[i] + nx * (halfW - 0.5), ez = rz[i] + nz * (halfW - 0.5);
        let ok = true, lo = 1e9, hi = -1e9, hLip = 0, hEnd = 0;
        for (let d = 6; d <= APP + LAND && ok; d += 5) {
          const x = ex + ux * d, z = ez + uz * d;
          if (d > 14 && nearestRoad(x, z, halfW + (d > 30 ? 28 : 6))) ok = false;
          else if (waterAt(x, z) > -1e8 || nearTrackPre(x, z)) ok = false;
          else if (GEO && stageG.coverAt(x, z) === 7) ok = false; // (not into a bog)
          const h = heightRoad(x, z); lo = Math.min(lo, h); hi = Math.max(hi, h);
          if (Math.abs(d - APP) < 3) hLip = h; if (d > APP + LAND - 5) hEnd = h;
        }
        if (!ok || hi - lo > 7 || hEnd - hLip > 2.5) continue;
        cands.push({ i, s, ux, uz, ex, ez, sc: -(hi - lo) - Math.max(0, hEnd - hLip) * 2 + hash2(i, sd, 612) * 1.5 });
      }
    }
    cands.sort((a, b) => b.sc - a.sc);
    const want = PO ? cands.length : fin < 6000 ? 2 : 3;
    for (const c of cands) {
      if (hiddenJumps.length >= want) break;
      if (!PO && hiddenJumps.some((h) => Math.abs(h.s - c.s) < 1200)) continue;
      const pts = []; for (let d = 0; d <= APP + LAND; d += 5) pts.push([c.ex + c.ux * d, c.ez + c.uz * d]);
      const T = addTrack(pts, SURF.DIRT, ''); T.bump = true; T.hidden = true;
      const lx = c.ex + c.ux * APP, lz = c.ez + c.uz * APP;
      bumps.push({ x: lx, z: lz, ux: c.ux, uz: c.uz, w: 6, h: 2.1, len: 13, kick: true });
      hiddenJumps.push({ s: c.s, x: lx, z: lz, ux: c.ux, uz: c.uz, found: false });
      for (const [px, pz] of pts) tcell.add(key(Math.floor(px / TCELL), Math.floor(pz / TCELL))); // (the next one keeps away from it)
    }
    hiddenJumps.sort((a, b) => a.s - b.s);
    // (3 Dec, step 62) THE OLD QUARRY's tunnel (quarry.js): one more dirt path, 70 m, to a tunnel mouth in a limestone mound; a small
    // rusty sign at the road. Open in the free drive only. Away from the hidden jumps (600 m); the most level place left.
    let best = PO && PO.quarry ? pinned(PO.quarry) : null;
    if (!PO) for (const c of cands) {
      if (hiddenJumps.some((h) => Math.abs(h.s - c.s) < 600)) continue;
      let ok = true; for (let d = 0; d <= 80 && ok; d += 5) { const x = c.ex + c.ux * d, z = c.ez + c.uz * d; if (nearTrackPre(x, z) && d > 10) ok = false; }
      if (ok && (!best || c.sc > best.sc)) best = c;
    }
    if (best) {
      const c = best, pts = []; for (let d = 0; d <= 70; d += 5) pts.push([c.ex + c.ux * d, c.ez + c.uz * d]);
      const T = addTrack(pts, SURF.DIRT, ''); T.hidden = true;
      quarryGate = { s: c.s, x: c.ex + c.ux * 72, z: c.ez + c.uz * 72, ux: c.ux, uz: c.uz, rx: c.ex, rz: c.ez };
    }
  }
  // track grid
  const tgrid = new Map();
  tracks.forEach((t, ti) => { for (let k = 0; k < t.n - 1; k++) { const kk = key(Math.floor(t.x[k] / CELL), Math.floor(t.z[k] / CELL)); let a = tgrid.get(kk); if (!a) tgrid.set(kk, (a = [])); a.push(ti * 65536 + k); } });
  const tq = { d: 0, ti: 0, k: 0, t: 0, y: 0, surf: 0 };
  function nearestTrack(x, z, maxD) {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    let best = 1e18, bti = -1, bk = 0, bt = 0;
    for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
      const a = tgrid.get(key(cx + ox, cz + oz));
      if (!a) continue;
      for (let n = 0; n < a.length; n++) {
        const ti = a[n] >> 16, k = a[n] & 65535, T = tracks[ti];
        const sx = T.x[k + 1] - T.x[k], sz = T.z[k + 1] - T.z[k];
        let t = ((x - T.x[k]) * sx + (z - T.z[k]) * sz) / (sx * sx + sz * sz || 1);
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const px = T.x[k] + sx * t - x, pz = T.z[k] + sz * t - z, d2 = px * px + pz * pz;
        if (d2 < best) { best = d2; bti = ti; bk = k; bt = t; }
      }
    }
    if (bti < 0) return null;
    const d = Math.sqrt(best);
    if (maxD !== undefined && d > maxD) return null;
    const T = tracks[bti];
    tq.d = d; tq.ti = bti; tq.k = bk; tq.t = bt; tq.y = T.y[bk] + (T.y[bk + 1] - T.y[bk]) * bt; tq.surf = T.surf;
    return tq;
  }
  // a jump: the ground rises gently for 10 m along (ux, uz) to a lip, then falls away in 1.6 m
  function bumpAt(x, z) {
    let h = 0;
    for (let i = 0; i < bumps.length; i++) {
      const B = bumps[i], dx = x - B.x, dz = z - B.z, Lr = B.len || 10;
      if (dx * dx + dz * dz > (Lr + 4) * (Lr + 4)) continue;
      const a = dx * B.ux + dz * B.uz, l = Math.abs(-dx * B.uz + dz * B.ux);
      if (a < -Lr || a > 1.6 || l > B.w / 2 + 2) continue;
      // (step 61: a kicker 'kick' is steepest at the lip, (a / L + 1)^2; the old mounds ease into it)
      const side = 1 - smooth((l - B.w / 2) / 2), k = a <= 0 ? (B.kick ? ((a + Lr) / Lr) ** 2 : smooth((a + Lr) / Lr)) : 1 - smooth(a / 1.6);
      h = Math.max(h, B.h * k * side);
    }
    return h;
  }
  function heightAt(x, z) { return bumps.length ? heightAt0(x, z) + bumpAt(x, z) : heightAt0(x, z); }
  // (step 100, town) beside the stage road the ground is the mean of five points 1 m apart: where two side streets lie close together at
  // different heights the ground used to jump from one to the other
  function heightAt0(x, z) {
    if (!(ST && ST.town) || nearestRoad(x, z, halfW + 1.6) || !nearestRoad(x, z, 18)) return heightRaw(x, z);
    return (heightRaw(x, z) + heightRaw(x + 1, z) + heightRaw(x - 1, z) + heightRaw(x, z + 1) + heightRaw(x, z - 1)) / 5;
  }
  function heightRaw(x, z) {
    const b = heightRoad(x, z);
    const tr = nearestTrack(x, z, TW + 8);
    if (!tr) return b;
    // (step 89) the road itself stays the road; from its edge the ground eases over 2.5 m into the side track's height -- it used to switch
    // at halfW + 0.6 in one go, a step of up to ~0.4 m beside a bend where a track meets the road, which a car cutting the corner took as a bank face (damage)
    const rd = nearestRoad(x, z, halfW + 3.1);
    if (rd && rd.d <= halfW + 0.6) return b;
    const e = tr.d - TW;
    const ht = e <= 0 ? tr.y : tr.y - 0.18 * smooth(e / 1.0) * (1 - smooth(e / 8)) + (b - tr.y) * smooth(e / 8);
    return rd ? b + (ht - b) * smooth((rd.d - halfW - 0.6) / 2.5) : ht;
  }
  function waterAt(x, z) { // water surface height if (x, z) is in a lake, else -1e9
    if (stageG) for (const LK of stageG.lakes) if (x > LK.box[0] - 2 && x < LK.box[1] + 2 && z > LK.box[2] - 2 && z < LK.box[3] + 2 && LK.sd(x, z) < 1.0) return LK.waterY; // (stage lakes: also the very edge, for reeds)
    for (const f of features) if (f.kind === 'lake' && Math.hypot(x - f.x, z - f.z) < f.R * 1.1) return f.waterY;
    return -1e9;
  }

  // road surface along the loop (fraction of lap -> surface)
  const stSurf = ST ? stageSurf(ST) : null;
  function roadSurfAt(s) {
    if (stSurf) return stSurf(s);
    const f = (((s % L) + L) % L) / L;
    if (f < 0.28) return SURF.TARMAC;
    if (f < 0.58) return SURF.GRAVEL;
    if (f < 0.82) {
      if ((f > 0.665 && f < 0.7) || (f > 0.755 && f < 0.775)) return SURF.MUD;
      return SURF.DIRT;
    }
    return SURF.TARMAC;
  }
  // (4 Dec, step 67, Ats: 'the hidden entrances are very very obvious ... make them more hidden, so when just racing I might ignore and pass
  // them') THE HIDDEN PATHS (the hidden jumps' and the quarry's) start as plain roadside: their first HIDE_IN metres from the stage road are
  // not drawn, grow grass and drive as grass (the ground under them is still cleared and level, so the way in is there if you know it).
  // openTrack = nearestTrack without that part (the surface, the grass, the drawn ground); trees and the height use the whole path.
  const HIDE_IN = 15;
  function openTrack(x, z, maxD) { const tr = nearestTrack(x, z, maxD); return tr && tracks[tr.ti].hidden && (tr.k + tr.t) * DS < HIDE_IN ? null : tr; }
  function surfaceAt(x, z) {
    const r = nearestRoad(x, z, halfW);
    if (r) return roadSurfAt(r.s);
    const tr = openTrack(x, z, TW);
    if (tr) return tr.surf;
    for (const f of features) {
      const d = Math.hypot(x - f.x, z - f.z);
      if (f.kind === 'quarry' && d < f.R * 1.05) return SURF.GRAVEL;
      if (f.kind === 'lake' && d < f.R * 1.1 && heightAt(x, z) < f.waterY + 0.25) return SURF.MUD;
    }
    if (pavedAt) { const v = pavedAt(x, z) || yardAt(x, z) ? SURF.TARMAC : sandAt(x, z) ? SURF.GRAVEL : -1; if (v >= 0) return v; } // (step 92) the runway's concrete; its sand heaps
    if (GEO) return stageG.coverAt(x, z) === 7 ? SURF.MUD : SURF.GRASS; // (map data: only the wetlands are soft)
    if (N.n2(x / 35 + 300, z / 35 + 300) > 0.58) return SURF.MUD;
    return SURF.GRASS;
  }

  // ---------- villages and houses ----------
  const villages = [];
  const houses = [];
  let stageSB = null;
  if (ST) { const sb = stageSB = stageBuildings({ rx, rz, tx, tz, M, DS, ST, halfW }, rnd); villages.push(...sb.villages); houses.push(...sb.houses); }
  else for (const f of [0.03, 0.2, 0.37, 0.54, 0.7, 0.89]) {
    const i0 = Math.floor((f * M) % M);
    villages.push({ x: rx[i0], z: rz[i0], s: i0 * DS });
    const count = 5 + Math.floor(rnd() * 5);
    for (let n = 0; n < count; n++) {
      const i = (i0 + Math.floor((rnd() - 0.5) * 60) + M) % M;
      const side = rnd() < 0.5 ? 1 : -1;
      const off = halfW + 8 + rnd() * 12;
      const nx = -tz[i] * side, nz = tx[i] * side; // left normal * side
      const x = rx[i] + nx * off, z = rz[i] + nz * off;
      // skip if it would overlap an existing house
      let ok = true;
      for (const h of houses) if (Math.hypot(h.x - x, h.z - z) < 16) { ok = false; break; }
      if (!ok) continue;
      const rot = Math.atan2(-tx[i], -tz[i]) + Math.PI / 2; // long side (local x) runs along the road
      const big = rnd() < 0.25;
      houses.push({
        x, z, rot,
        w: big ? 12 + rnd() * 4 : 7 + rnd() * 3,
        d: big ? 8 + rnd() * 2 : 6 + rnd() * 2,
        h: 3 + rnd() * 1.5,
        style: Math.floor(rnd() * 4),
        barn: big,
      });
    }
  }
  // (4 Dec, rally step 81, Ats: 'add the old barn and the brick house but don't overuse them, they should be unique') HIS TWO DOWNLOADED
  // BUILDINGS, ONE EACH IN THE WHOLE RALLY: the old wooden field barn alone in the open on SS2, the brick farmhouse with its barn on SS4
  // (by a farm track when there is one). Searched from the middle of the stage outwards: open ground (no forest), 22-40 m from the road and
  // clear of every bit of road and side road, of water and of the other buildings, nearly level; the long side along the road. They join
  // the houses list (collisions, no trees inside) marked `glb`, so houses.js leaves them to stagefx.js, which draws the models.
  if (ST && (ST.id === 'sauga2' || ST.id === 'sauga4')) {
    const brick = ST.id === 'sauga4', W2 = brick ? 9.3 : 4.8, D2 = brick ? 12.8 : 8.0, R2 = Math.hypot(W2, D2) / 2;
    let best = null;
    for (const needTrack of brick ? [true, false] : [false]) for (let k = 0; k < M / 2 && !best; k += 3) for (const i of [Math.floor(M * 0.45) + k, Math.floor(M * 0.45) - k]) {
      if (best || i < M * 0.15 || i > M * 0.85) continue;
      for (const side of [1, -1]) for (const off of [22, 27, 32, 38]) {
        if (best) break;
        const nx = tz[i] * side, nz = -tx[i] * side, x = rx[i] + nx * (off + D2 / 2 - 4), z = rz[i] + nz * (off + D2 / 2 - 4);
        if (forestAt(x, z) > 0.12 || nearestRoad(x, z, halfW + R2 + 5) || nearestTrack(x, z, TW + R2 + 2) || waterAt(x, z) > -1e8) continue;
        if (houses.some((h) => Math.hypot(h.x - x, h.z - z) < R2 + Math.max(h.w, h.d) / 2 + 10)) continue;
        let lo = 1e9, hi = -1e9; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) { const y = heightAt(x + a * R2 * 0.7, z + b * R2 * 0.7); lo = Math.min(lo, y); hi = Math.max(hi, y); }
        if (hi - lo > (brick ? 1.0 : 1.4)) continue;
        if (needTrack && !nearestTrack(x, z, TW + R2 + 30)) continue; // (a farmhouse: a farm track within 30 m when there is such a spot)
        best = { x, z, rot: Math.atan2(tx[i], tz[i]), w: W2, d: D2, h: brick ? 5.2 : 5.8, style: 0, barn: !brick, kind: brick ? 'house' : 'barn', glb: brick ? 'brick' : 'barn' };
      }
    }
    if (best) houses.push(best);
  }
  for (const h of houses) {
    let lo = 1e9;
    const c = Math.cos(h.rot), s = Math.sin(h.rot);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) {
      const lx = sx * h.w / 2, lz = sz * h.d / 2;
      lo = Math.min(lo, heightAt(h.x + lx * c + lz * s, h.z - lx * s + lz * c));
    }
    h.y = lo;
    if (h.rk) h.h += Math.min(2, Math.max(0, heightAt(h.x, h.z) - lo)); // (step 120: the measured heights are above the ground at the middle, the walls start at the lowest corner)
  }

  // (step 61) no building on a hidden jump's path or landing strip
  for (const T of tracks) if (T.hidden) for (let n = houses.length - 1; n >= 0; n--) { const h = houses[n], R = Math.max(h.w, h.d) / 2 + 7; for (let k = 0; k < T.n; k += 2) if (Math.hypot(T.x[k] - h.x, T.z[k] - h.z) < R) { houses.splice(n, 1); break; } }
  // ---------- poles along the road ----------
  const poles = [];
  if (ST) { for (const p of GEO ? stageSB.poles : stageBuildings({ rx, rz, tx, tz, M, DS, ST: { buildings: [], poles: ST.poles }, halfW }, rnd).poles) { p.y = heightAt(p.x, p.z); poles.push(p); } }
  else for (let i = 10; i < M; i += 14) {
    const nx = -tz[i], nz = tx[i];
    const x = rx[i] + nx * (halfW + 2.6), z = rz[i] + nz * (halfW + 2.6);
    poles.push({ x, z, y: heightAt(x, z), r: 0.18 });
  }

  // coarse grid for houses and poles
  const OG = 40;
  const ogrid = new Map();
  function addO(k, o) { let a = ogrid.get(k); if (!a) ogrid.set(k, (a = [])); a.push(o); }
  for (const h of houses) {
    const rad = Math.hypot(h.w, h.d) / 2;
    for (let cx = Math.floor((h.x - rad) / OG); cx <= Math.floor((h.x + rad) / OG); cx++)
      for (let cz = Math.floor((h.z - rad) / OG); cz <= Math.floor((h.z + rad) / OG); cz++)
        addO(key(cx, cz), { house: h });
  }
  for (const p of poles) addO(key(Math.floor(p.x / OG), Math.floor(p.z / OG)), { pole: p });

  // ---------- places to find: sites beside the road, things hidden in the woods, jumps in the fields, crates to collect ----------
  // Placed from the seed, on the terrain as it is (only the jumps change the ground). Each site clears the trees around it and has
  // simple round colliders (laid out in the site's own frame: local x = (cos rot, -sin rot), local z = (sin rot, cos rot), z toward the road).
  const POI_KINDS = [
    // kind, names, mode, tree-free radius, colliders [lx, lz, r]
    ['gas', ['Tankla', 'Vana tankla'], 'main', 17, [[-3, 0, 0.5], [3, 0, 0.5], [-3, -4, 0.3], [3, -4, 0.3], [-3, 4, 0.3], [3, 4, 0.3], [0, -10, 3.2], [-3, -10, 3], [3, -10, 3]]],
    ['swing', ['Külakiik', 'Kiigeplats'], 'main', 11, [[-2.2, 0, 0.35], [2.2, 0, 0.35]]],
    ['sawmill', ['Saeveski'], 'road', 22, [[0, -8, 4], [-5, -8, 4], [5, -8, 4], [-9, 3, 2.2], [9, 2, 2.4]]],
    ['junkyard', ['Romula'], 'road', 22, [[-7, -6, 2.2], [-2, -8, 2.2], [4, -7, 2.2], [8, -3, 2.2], [-8, 2, 1.4], [6, 4, 1.5]]],
    ['ramp', ['Hüppemägi', 'Tramplin', 'Lennumägi', 'Suur hüpe', 'Põlluhüpe'], 'field', 13, []],
    ['hay', ['Heinapallid', 'Heinamaa'], 'field', 14, [[-4, 0, 1.1], [0, 2, 1.1], [3, -3, 1.1], [5, 3, 1.1], [-2, -5, 1.1]]],
    ['tower', ['Vaatetorn', 'Jahitorn'], 'wild', 10, [[-1.6, -1.6, 0.3], [1.6, -1.6, 0.3], [-1.6, 1.6, 0.3], [1.6, 1.6, 0.3]]],
    ['mast', ['Raadiomast'], 'wild', 14, [[0, 0, 1.2], [5, -4, 2.2]]],
    ['ruin', ['Mõisavaremed', 'Vana veski varemed'], 'wild', 16, [[-6, -4, 1.2], [-3, -4, 1.2], [0, -4, 1.2], [3, -4, 1.2], [6, -4, 1.2], [-6, -1, 1.2], [-6, 2, 1.2], [6, -1, 1.2], [6, 3, 1.2], [2, 4, 1.2]]],
    ['plane', ['Lennukivrakk'], 'wild', 15, [[0, 0, 1.5], [0, 3, 1.4], [0, -3, 1.3], [0, -6, 1.1], [4, 1, 1], [-4, 1, 1]]],
    ['boulder', ['Rändrahn', 'Suur kivi', 'Hiiekivi'], 'wild', 8, [[0, 0, 2.6]]],
    ['circle', ['Kiviring'], 'wild', 13, [[7, 0, 0.8], [4.9, 4.9, 0.8], [0, 7, 0.8], [-4.9, 4.9, 0.8], [-7, 0, 0.8], [-4.9, -4.9, 0.8], [0, -7, 0.8], [4.9, -4.9, 0.8]]],
    ['bunker', ['Punker'], 'wild', 12, [[0, -2, 3], [-3, -2, 2.6], [3, -2, 2.6]]],
    ['camp', ['Laagriplats', 'Lõkkeplats'], 'wild', 12, [[-3.5, -2, 1.5], [3.5, -2.5, 1.5], [0, 2, 0.7]]],
  ];
  const pois = [], crates = [], clearings = [], clearGrid = new Map(); // clearGrid: the clearings on a 32 m grid, for the tree lookup
  if (!ST) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < M; i += 8) { x0 = Math.min(x0, rx[i]); x1 = Math.max(x1, rx[i]); z0 = Math.min(z0, rz[i]); z1 = Math.max(z1, rz[i]); }
    const cands = [];
    for (let gx = x0 - 320; gx <= x1 + 320; gx += 42) for (let gz = z0 - 320; gz <= z1 + 320; gz += 42) {
      const x = gx + (hash2(gx, gz, seed + 51) - 0.5) * 30, z = gz + (hash2(gx, gz, seed + 52) - 0.5) * 30;
      let d2 = 1e18, bi = 0;
      for (let i = 0; i < M; i += 2) { const d = (rx[i] - x) ** 2 + (rz[i] - z) ** 2; if (d < d2) { d2 = d; bi = i; } }
      const dRoad = Math.sqrt(d2), tr = nearestTrack(x, z, 400), dTr = tr ? tr.d : 1e9;
      if (dRoad < halfW + 9 || dTr < TW + 7 || waterAt(x, z) > -1e8) continue;
      let ok = true;
      for (const f of features) if (Math.hypot(f.x - x, f.z - z) < f.R * 1.5) ok = false;
      for (const v of villages) if (Math.hypot(v.x - x, v.z - z) < 110) ok = false;
      for (const h of houses) if (Math.hypot(h.x - x, h.z - z) < 40) ok = false;
      if (!ok) continue;
      const hc = heightAt(x, z);
      let slope = 0;
      for (let a = 0; a < 6; a++) slope = Math.max(slope, Math.abs(heightAt(x + Math.cos(a * 1.047) * 9, z + Math.sin(a * 1.047) * 9) - hc));
      if (slope > 1.7) continue;
      cands.push({ x, z, y: hc, dRoad, dAcc: Math.min(dRoad - halfW, dTr - TW), bi, slope, forest: forestAt(x, z), r: hash2(Math.floor(x), Math.floor(z), seed + 53) });
    }
    const far = (c, list, d) => { for (const p of list) if (Math.hypot(p.x - c.x, p.z - c.z) < d) return false; return true; };
    for (const [kind, names, mode, clearR, cols] of POI_KINDS) {
      for (let n = 0; n < names.length; n++) {
        let best = null, bs = -1e9;
        for (const c of cands) {
          if (mode === 'road' && (c.dAcc < 13 || c.dAcc > 26)) continue;
          if (mode === 'main' && (c.dRoad - halfW < 13 || c.dRoad - halfW > 26)) continue; // on the loop itself, not up a forest track
          if (mode === 'field' && (c.dRoad < 30 || c.dRoad > 110 || c.forest > 0.2 || c.slope > 1.0)) continue;
          if (mode === 'wild' && (c.dRoad < 70 || c.dRoad > 430)) continue;
          if (!far(c, pois, kind === 'ramp' ? 170 : 250)) continue;
          const sc = c.r + (kind === 'tower' || kind === 'mast' ? c.y / 25 : 0) - (mode === 'wild' ? Math.abs(c.dRoad - 160) / 500 : 0);
          if (sc > bs) { bs = sc; best = c; }
        }
        if (!best) continue;
        let ax = rx[best.bi], az = rz[best.bi];
        { const t = nearestTrack(best.x, best.z, 60); if (t && t.d < best.dRoad) { ax = tracks[t.ti].x[t.k]; az = tracks[t.ti].z[t.k]; } }
        const rot = mode === 'field' ? Math.atan2(tx[best.bi], tz[best.bi]) : Math.atan2(ax - best.x, az - best.z); // jumps run along the road, sites face the road or track they stand by
        const P = { id: kind + n, kind, name: names[n], x: best.x, z: best.z, y: best.y, rot, r: clearR, colliders: [] };
        const c = Math.cos(rot), sn = Math.sin(rot);
        for (const [lx, lz, r] of cols) P.colliders.push({ x: P.x + lx * c + lz * sn, z: P.z - lx * sn + lz * c, r });
        // a place out in the country gets a dirt turn-off from the road or track it faces, cut through the trees, so it can be seen and reached
        if (mode === 'wild' || mode === 'road') {
          const dx = P.x - ax, dz = P.z - az, len = Math.hypot(dx, dz), e0 = (ax === rx[best.bi] ? halfW : TW) + 0.8, e1 = len - clearR * 0.6;
          if (e1 > e0 + 4) { P.path = { x0: ax + dx / len * e0, z0: az + dz / len * e0, x1: ax + dx / len * e1, z1: az + dz / len * e1 }; for (let d = e0; d < e1; d += 4) clearings.push({ x: ax + dx / len * d, z: az + dz / len * d, r: 4.6 }); }
        }
        pois.push(P); clearings.push({ x: P.x, z: P.z, r: clearR });
        if (kind === 'ramp') bumps.push({ x: P.x, z: P.z, ux: sn, uz: c, w: 7, h: 1.25 + 0.5 * best.r });
      }
    }
    for (const P of pois) { P.y = heightAt(P.x, P.z); for (const o of P.colliders) addO(key(Math.floor(o.x / OG), Math.floor(o.z / OG)), { pole: o }); }
    // crates: small things to collect, scattered where a car can get to
    const order = cands.slice().sort((a, b) => a.r - b.r); // (a seeded shuffle, so they end up all over the map)
    for (const c of order) {
      if (crates.length >= 30) break;
      if (c.dRoad > 240 || !far(c, crates, 260) || !far(c, pois, 45)) continue;
      crates.push({ id: crates.length, x: c.x, z: c.z, y: c.y });
      clearings.push({ x: c.x, z: c.z, r: 3.5 });
    }
    for (const c of clearings) for (let gx = Math.floor((c.x - c.r) / 32); gx <= Math.floor((c.x + c.r) / 32); gx++) for (let gz = Math.floor((c.z - c.r) / 32); gz <= Math.floor((c.z + c.r) / 32); gz++) { const k = key(gx, gz); let a = clearGrid.get(k); if (!a) clearGrid.set(k, (a = [])); a.push(c); }
  }

  // ---------- forest (infinite, deterministic per cell) ----------
  const TC = 7;
  const treeCache = new Map();
  function forestAt(x, z) {
    if (stageG) return stageG.forestAt(x, z);
    return smooth((N.fbm(x / 300 + 90, z / 300 - 40, 3) + 0.14) / 0.35) * (1 - featureMask(x, z));
  }
  // (27 Nov) map data: the trees the LiDAR shows (near the road and everywhere in the open, at their measured height), by 7 m cell;
  // the forest farther than ~45 m from the road (where the data keeps only the cover) is filled in as before, to the measured density
  let geoTrees = null;
  const inHouse = (x, z, m) => { const a = ogrid.get(key(Math.floor(x / OG), Math.floor(z / OG))); if (a) for (const o of a) { const h = o.house; if (!h) continue; const c = Math.cos(h.rot), sn = Math.sin(h.rot), dx = x - h.x, dz = z - h.z, lx = dx * c - dz * sn, lz = dx * sn + dz * c; if (Math.abs(lx) < h.w / 2 + m && Math.abs(lz) < h.d / 2 + m) return true; } return false; };
  function geoTreeCells() {
    geoTrees = new Map();
    for (const [x, z, h, kd] of stageG.geo.trees) { if (h < 2.5 || (pavedAt && (pavedAt(x, z) || sandAt(x, z) || yardAt(x, z)))) continue; /* (step 92: none on the runway concrete) */ const k = key(Math.floor(x / TC), Math.floor(z / TC)); let a = geoTrees.get(k); if (!a) geoTrees.set(k, (a = [])); a.push([x, z, h, kd]); }
  }
  function treesInCell(cx, cz) {
    const k = key(cx, cz);
    let list = treeCache.get(k);
    if (list) return list;
    list = [];
    treeCache.set(k, list);
    if (GEO) {
      if (!geoTrees) geoTreeCells();
      const ex = geoTrees.get(k), x = (cx + hash2(cx, cz, seed + 1)) * TC, z = (cz + hash2(cx, cz, seed + 2)) * TC;
      const kindOf = (x, z, h, n) => { const fk = stageG.kindAt(x, z), r = hash2(n, cz, seed + 4), m = fk >= 0 && fk < 3 ? null : stageG.geo.mixAt(...stageG.geo.enOf(x, z)); if (m) return r >= m[0] ? 2 : r < m[0] * m[1] ? 1 : 0; /* (step 120: the real mix of this 16 m cell; the rows of his notes stay) */ return fk >= 0 && fk < 3 ? fk : fk === 3 ? (r < 0.72 ? 2 : r < 0.88 ? 0 : 1) : h < 9 ? (r < 0.75 ? 2 : 0) : r < 0.5 ? 0 : r < 0.8 ? 1 : 2; };
      if (ex) {
        for (let n = 0; n < ex.length; n++) {
          const [tx0, tz0, th, tk] = ex[n];
          // (28 Nov) a trunk stands at least 2.2 m off the road edge (the ETAK line and the tree tops are each good to a metre or two), and a tree
          // within 6 m of the edge is never a spruce: our spruces have branches to the ground, a real roadside one is cut back / high-crowned
          if (nearestRoad(tx0, tz0, halfW + 2.2) || nearestTrack(tx0, tz0, TW + 0.6) || inHouse(tx0, tz0, 0.6) || rivers.some((r) => !r.rail && r.dist(tx0, tz0) < r.w / 2 + 2.5)) continue; // (step 120: nor in a river)
          const row = stageG.kindAt(tx0, tz0); let kd = tk >= 0 && !(row >= 0 && row < 3) ? tk : kindOf(tx0, tz0, th, n + cx); if (kd === 0 && nearestRoad(tx0, tz0, halfW + 6)) kd = 1;
          // (step 34) site, for the tree models (foliage.js): 1 by a house (fruit trees, old oaks and lindens), 2 an alley, 3 leafy forest
          const fk = stageG.kindAt(tx0, tz0), site = fk === 2 ? 2 : fk === 3 ? 3 : kd === 2 && inHouse(tx0, tz0, 16) ? 1 : 0;
          list.push({ x: tx0, z: tz0, y: heightAt(tx0, tz0), r: 0.18 + Math.min(0.32, th * 0.014), h: th, kind: kd, site, rot: hash2(cx + n, cz, seed + 7) * 6.28 });
        }
        return list;
      }
      const cp = stageG.canopy(x, z);
      if (!cp || cp[0] < 0.5 || nearestRoad(x, z, 46)) return list; // (open land and the roadside: only the measured trees)
      if (hash2(cx, cz, seed + 3) > cp[0] * 1.05) return list;
      if (nearestTrack(x, z, TW + 3) || inHouse(x, z, 1.5) || waterAt(x, z) > -1e8) return list;
      const th = Math.max(6, cp[1] * (0.8 + 0.4 * hash2(cx, cz, seed + 6)));
      { const fk = stageG.kindAt(x, z); list.push({ x, z, y: heightAt(x, z), r: 0.22 + hash2(cx, cz, seed + 5) * 0.2, h: th, kind: kindOf(x, z, th, cx), site: fk === 2 ? 2 : fk === 3 ? 3 : 0, rot: hash2(cx, cz, seed + 7) * 6.28 }); }
      return list;
    }
    const x = (cx + hash2(cx, cz, seed + 1)) * TC;
    const z = (cz + hash2(cx, cz, seed + 2)) * TC;
    const p = forestAt(x, z) * 0.9 + 0.012;
    if (hash2(cx, cz, seed + 3) > p) return list;
    const rd = nearestRoad(x, z, halfW + 4.5);
    if (rd) return list;
    if (nearestTrack(x, z, TW + 3)) return list;
    for (const v of villages) if (!v.noClear && Math.hypot(v.x - x, v.z - z) < 60) return list;
    for (const h of houses) if (Math.hypot(h.x - x, h.z - z) < 14) return list;
    { const a = clearGrid.get(key(Math.floor(x / 32), Math.floor(z / 32))); if (a) for (const c of a) if (Math.hypot(c.x - x, c.z - z) < c.r) return list; }
    if (N.n2(x / 35 + 300, z / 35 + 300) > 0.58) return list;
    const kind = hash2(cx, cz, seed + 4);
    const fk = stageG ? stageG.kindAt(x, z) : -1; // (stage notes can ask for a kind: a birch alley, a spruce hedge, leafy forest)
    list.push({
      x, z, y: heightAt(x, z),
      r: 0.22 + hash2(cx, cz, seed + 5) * 0.2,
      h: (fk === 2 ? 15 : 9) + hash2(cx, cz, seed + 6) * (fk === 2 ? 8 : 11), // (alley trees are big old ones)
      kind: fk >= 0 && fk < 3 ? fk : fk === 3 ? (kind < 0.72 ? 2 : kind < 0.88 ? 0 : 1) : kind < 0.55 ? 0 : kind < 0.85 ? 1 : 2, // spruce, pine, birch
      site: fk === 2 ? 2 : fk === 3 ? 3 : 0,
      rot: hash2(cx, cz, seed + 7) * 6.28,
    });
    return list;
  }

  // ---------- collisions ----------
  // Extra solid things registered by the modules that draw them (roadside boulders: foliage.js; farm fences: houses.js; bridge rails,
  // the gate, fences and stone walls of a rally stage: stagefx.js). A round one is a `pole`, a straight run (rail, fence, wall) a
  // `wall` = a line with a thickness. Each goes into every 40 m cell it can be reached from, because collideCircle reads one cell.
  let extraCount = 0;
  const addToCells = (x0, z0, x1, z1, o) => { extraCount++; for (let cx = Math.floor((Math.min(x0, x1) - 2.5) / OG); cx <= Math.floor((Math.max(x0, x1) + 2.5) / OG); cx++) for (let cz = Math.floor((Math.min(z0, z1) - 2.5) / OG); cz <= Math.floor((Math.max(z0, z1) + 2.5) / OG); cz++) addO(key(cx, cz), o); };
  // (step 36) `rock` = the size of a boulder (m, the drawn stone): main.js scales the crash damage by it (a small stone dents the body
  // only, a big boulder does the full damage); 0 for posts, rails and everything else
  function addCollider(x, z, r, rock, h) { addToCells(x - r, z - r, x + r, z + r, { pole: { x, z, r, rock: rock || 0, h } }); } // (h: its height, step 62)
  function addWall(x0, z0, x1, z1, r) { const dx = x1 - x0, dz = z1 - z0; addToCells(x0 - r, z0 - r, x1 + r, z1 + r, { wall: { x0, z0, dx, dz, l2: dx * dx + dz * dz || 1e-9, r: r || 0.1 } }); }
  const hit = { nx: 0, nz: 0, pen: 0, kind: 0, rock: 0 }; // kind: 1 tree, 2 pole (also boulders, rails, fences, walls), 3 house; rock: boulder size (step 36)
  // (step 38, Ats: 'a very narrow tree does the same damage as a big trunk') a tree's trunk as DRAWN (foliage.js sets W.trunkOf: the model's
  // trunk radius times its scale; worked out once, the first time something touches the tree). A thin one (under THIN m radius) is hit at
  // its own size, the hit is logged with that size (stagecare.js scales the damage by it) and a broken one (stagecare -> W.onTreeBreak)
  // is not solid any more
  const THIN = 0.13;
  // (3 Dec, step 59, Ats: 'cars can jump over trees, buildings, rocks: now 20 m above a tree the car still crashes into it, as if it had an
  // invisible part up in the air') y = the bottom of the car's body (the player's car passes it; traffic, chase and the pace notes do not):
  // everything has a TOP now and a car above it passes over. A tree: its own height; a house: walls + roof; a power pole 9 m; a boulder
  // about its size; the other small solids (posts, signs, fences) 3 m; walls 2.2 m.
  const topOfPole = (o) => (o.top !== undefined ? o.top : (o.top = (o.y !== undefined ? o.y : heightAt(o.x, o.z)) + (o.h || (o.rock ? 0.3 + o.rock * 1.3 : o.r >= 0.15 && o.y !== undefined ? 9 : 3))));
  const topOfWall = (w) => (w.top !== undefined ? w.top : (w.top = heightAt(w.x0 + w.dx / 2, w.z0 + w.dz / 2) + 2.2));
  function collideCircle(x, z, r, y) {
    const air = y !== undefined;
    let bestPen = 0, bestTree = null;
    const tcx = Math.floor(x / TC), tcz = Math.floor(z / TC);
    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        const ts = treesInCell(tcx + ox, tcz + oz);
        for (let i = 0; i < ts.length; i++) {
          const t = ts[i];
          if (t.broken) continue;
          const dx = x - t.x, dz = z - t.z;
          let rr = r + t.r;
          const d2 = dx * dx + dz * dz;
          if (d2 < rr * rr) {
            if (t.tr === undefined) t.tr = W.trunkOf ? W.trunkOf(t) : 0;
            if (air && y > (t.y || 0) + (t.hDrawn || t.h || 12)) continue; // (step 59: over the top of it; hDrawn: a shrub is drawn lower)
            if (t.tr > 0 && t.tr < THIN) { rr = r + Math.max(0.07, t.tr * 1.15); if (d2 >= rr * rr) continue; }
            const d = Math.sqrt(d2) || 0.001;
            const pen = rr - d;
            if (pen > bestPen) { bestPen = pen; hit.nx = dx / d; hit.nz = dz / d; hit.kind = 1; hit.rock = t.tr || 0; bestTree = t; }
          }
        }
      }
    }
    const a = ogrid.get(key(Math.floor(x / OG), Math.floor(z / OG)));
    if (a) {
      for (let i = 0; i < a.length; i++) {
        const o = a[i];
        if (o.pole) {
          if (air && y > topOfPole(o.pole)) continue;
          const dx = x - o.pole.x, dz = z - o.pole.z;
          const rr = r + o.pole.r;
          const d2 = dx * dx + dz * dz;
          if (d2 < rr * rr) {
            const d = Math.sqrt(d2) || 0.001;
            const pen = rr - d;
            if (pen > bestPen) { bestPen = pen; hit.nx = dx / d; hit.nz = dz / d; hit.kind = 2; hit.rock = o.pole.rock; }
          }
        } else if (o.wall) {
          const w = o.wall; if (air && y > topOfWall(w)) continue;
          const t = Math.max(0, Math.min(1, ((x - w.x0) * w.dx + (z - w.z0) * w.dz) / w.l2));
          const dx = x - (w.x0 + w.dx * t), dz = z - (w.z0 + w.dz * t), rr = r + w.r, d2 = dx * dx + dz * dz;
          if (d2 < rr * rr) {
            const d = Math.sqrt(d2);
            const pen = rr - d;
            if (pen > bestPen) {
              bestPen = pen; hit.kind = 2; hit.rock = 0;
              if (d > 1e-4) { hit.nx = dx / d; hit.nz = dz / d; } else { const l = Math.sqrt(w.l2); hit.nx = -w.dz / l; hit.nz = w.dx / l; } // (dead centre on the line: push out square to it)
            }
          }
        } else {
          const h = o.house;
          if (air && y > (h.y || 0) + (h.h || 4) + (h.rk ? h.rh + 0.5 : (h.d || 6) * 0.5) + 0.5) continue; // (walls + the roof)
          const c = Math.cos(h.rot), s = Math.sin(h.rot);
          const dx = x - h.x, dz = z - h.z;
          // into house-local axes (inverse of the render rotation)
          const lx = dx * c - dz * s, lz = dx * s + dz * c;
          const hx = h.w / 2, hz = h.d / 2;
          const cxp = Math.max(-hx, Math.min(hx, lx)), czp = Math.max(-hz, Math.min(hz, lz));
          let ex = lx - cxp, ez = lz - czp;
          let d2 = ex * ex + ez * ez, pen, nlx, nlz;
          if (d2 > 1e-8) {
            const d = Math.sqrt(d2);
            if (d >= r) continue;
            pen = r - d; nlx = ex / d; nlz = ez / d;
          } else {
            // centre inside the box: push out through the nearest face
            const px = hx - Math.abs(lx), pz = hz - Math.abs(lz);
            if (px < pz) { nlx = lx >= 0 ? 1 : -1; nlz = 0; pen = px + r; }
            else { nlx = 0; nlz = lz >= 0 ? 1 : -1; pen = pz + r; }
          }
          if (pen > bestPen) {
            bestPen = pen;
            hit.nx = nlx * c + nlz * s; hit.nz = -nlx * s + nlz * c; hit.kind = 3; hit.rock = 0;
          }
        }
      }
    }
    if (bestPen <= 0) return null;
    hit.pen = bestPen;
    if (W.hitLog) { W.hitLog.push(hit.kind, hit.rock); if (hit.kind === 1 && W.treeHits) W.treeHits.push(bestTree); } // (step 36: main.js reads what the player's car touched in a physics step; step 38: the trees)
    return hit;
  }

  const spawnIdx = ST ? Math.round(ST.startS / DS) : Math.floor(0.015 * M);
  const spawn = {
    x: rx[spawnIdx], z: rz[spawnIdx],
    yaw: Math.atan2(-tx[spawnIdx], -tz[spawnIdx]),
    s: spawnIdx * DS,
  };

  // (step 74) the roadside objects from open data (src/geo/objects.js, map coordinates): signs onto the road (s, side) like the stage's own
  // `signs`, the rest into this frame (foliage.js draws the stones, stagefx.js the transformers and the culvert ends)
  if (stageInfo && ST.geo && STAGE_OBJECTS[ST.id]) {
    const O = STAGE_OBJECTS[ST.id], D = geoDecode(ST.geo), near = (x, z) => { let b = 1e18, bi = 0; for (let i = 0; i < M; i++) { const d = (rx[i] - x) ** 2 + (rz[i] - z) ** 2; if (d < b) { b = d; bi = i; } } return bi; };
    const own = stageInfo.signs.slice();
    for (const [E, N, side, kind, text] of O.signs) { const [x, z] = D.xzOf(E, N), i = near(x, z); if (i > 2 && i < M - 3) own.push([i * DS, side, kind, text]); }
    stageInfo.signs = own.sort((a, b) => a[0] - b[0]);
    stageInfo.mapObj = {
      stones: O.stones.map(([E, N, size, pile]) => { const [x, z] = D.xzOf(E, N); return { x, z, size, pile }; }),
      trafo: O.trafo.map(([E, N]) => { const [x, z] = D.xzOf(E, N); return { x, z }; }),
      towers: (O.towers || []).map(([E, N, kind, h, wall, roof]) => { const [x, z] = D.xzOf(E, N); return { x, z, kind, h, wall, roof }; }),
      culverts: O.culverts.map(([E1, N1, E2, N2]) => { const [x1, z1] = D.xzOf(E1, N1), [x2, z2] = D.xzOf(E2, N2); return { x1, z1, x2, z2 }; }),
    };
  }
  // (step 73) a church spire given in map coordinates ([E, N, h], SS6: Suure-Jaani church, the spot SS4 has it)
  if (stageInfo && ST.solar && ST.geo) { const D = geoDecode(ST.geo); stageInfo.solar = []; for (const [e0, e1, n0, count, dn, de] of ST.solar) for (let k = 0; k < count; k++) stageInfo.solar.push([...D.xzOf(e0 + de * k, n0 + dn * k), ...D.xzOf(e1 + de * k, n0 + dn * k)]); } // (step 121) rows of solar panels, read off the orthophoto
  if (stageInfo && ST.spireEN && ST.geo) { const [x, z] = geoDecode(ST.geo).xzOf(ST.spireEN[0], ST.spireEN[1]); stageInfo.spire = { x, z, h: ST.spireEN[2] }; }
  // (step 92) ERM at Raadi (Tartu SS1): [E, N of the low end, E, N of the high end, width, height] -> stagefx.js draws it
  if (stageInfo && ST.ermEN && ST.geo) { const D = geoDecode(ST.geo), [E1, N1, E2, N2, w, h] = ST.ermEN, [lx, lz] = D.xzOf(E1, N1), [hx, hz] = D.xzOf(E2, N2); stageInfo.erm = { lx, lz, hx, hz, w, h }; }
  // (step 73) a gate given in map coordinates ([E, N, dirE, dirN], SS6): its place and facing in this stage's frame
  if (stageInfo && ST.gateEN && ST.geo) { const D = geoDecode(ST.geo), [E, N, dE, dN] = ST.gateEN, [x, z] = D.xzOf(E, N), [x2, z2] = D.xzOf(E + dE * 5, N + dN * 5), l = Math.hypot(x2 - x, z2 - z) || 1; stageInfo.gateXZ = { x, z, tx: (x2 - x) / l, tz: (z2 - z) / l, y: heightAt(x, z) }; }
  const W = { // (step 36: named, so collideCircle can see W.hitLog)
    hitLog: null, treeHits: null, trunkOf: null, onTreeBreak: null, THIN, crownA, ditchA, ditchAt, DITCH, seed, halfW, geoWalls: GEO ? (ST.geo.walls || []).map((w) => ({ kind: w[0], pts: w.slice(1) })) : null, coverAt: stageG && stageG.coverAt, cropAt: stageG && stageG.cropAt, streams: stageG && stageG.streams, lakes: stageG ? stageG.lakes : [], shoulder, L, M, DS, R, closed: !open, stage: stageInfo, rivers, bridges, ponds, lake: stageG ? stageG.lake : null, inCorridor,
    road: { rx, rz, ry, tx, tz, curv }, jumps,
    spawn, villages, houses, poles,
    baseH, heightAt, surfaceAt, roadSurfAt, nearestRoad, roadYAt,
    tracks, TW, nearestTrack, openTrack, HIDE_IN, features, featureMask, waterAt, pois, crates, bumps, hiddenJumps, quarryGate,
    treesInCell, TC, inHouse, collideCircle, addCollider, addWall, get extraColliders() { return extraCount; }, forestAt, pavedTri, pavedAt, stoneAt, sandAt, yardAt, courtAt,
    N,
  };
  return W;
}
