// (step 121, Ats: 'the Uru stage start and the houses there ... ideally built') the farm at the start of SS1, the finish of SS5 and the start of SS6, built after
// the laser roof models (LOD2: eaves, ridges, dormers to the decimetre), ETAK's outlines and Fotoladu's slanted photos of 2021-2023; the yellow
// plaster and dark brown boarded gables are from Ats's own photo. Placed by tools/stagegeo/farm.py; called by houses.js for its house rows marked
// h.farm. Not visible on any photo, so guessed: the windows' exact places, the front door, what the four small boxes by the greenhouse are (drawn as beehives).
export function drawUru(h, c) {
  const { W, NR, B, lin, world, box } = c, { wallB, plasterB, metalB, stoneB, winB, wallD, metalD, stoneD } = B, white = [1, 1, 1];
  const mul = (a, k) => a.map((v) => v * k);
  // a flat face through 3 or 4 local points; the normal points towards `n`, texture metres t
  const face = (M, P, n, col, t = 1.2, U = null) => {
    const nw = NR(...n), ax = Math.abs(n[0]) > Math.abs(n[2]) ? 2 : 0, up = Math.abs(n[1]) > 0.5, k = P.map((p) => M.v(W(...p), nw, U ? U(p)[0] : p[up ? 0 : ax] / t, U ? U(p)[1] : up ? Math.hypot(p[2], p[1]) / t : p[1] / t, col));
    if (k.length === 4) M.quad(...k); else M.tri(...k);
  };
  const norm = (a, b, d, up) => { const u = b.map((v, i) => v - a[i]), w = d.map((v, i) => v - a[i]); let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n) || 1; n = n.map((v) => v / l); return n[1] * up < 0 ? n.map((v) => -v) : n; };
  const roof = (P, col, t = 1.5) => { const n = norm(P[0], P[1], P[2], 1); face(metalB, P, n, col, t, (p) => [p[0] / t, Math.hypot(p[1], p[2]) / t]); }; // (u along the ridge)
  // an upright wall from a to b (local x, z) with its own top height at each end
  const wall = (M, a, b, y0, ya, yb, n, col, t = 1.2) => {
    const lo = mul(col, 0.72), y1 = y0 + 0.9, len = Math.hypot(b[0] - a[0], b[1] - a[1]), nw = NR(n[0], 0, n[1]), v = (p, y, u, cc) => M.v(W(p[0], y, p[1]), nw, u / t, y / t, cc);
    if (y0 === 0 || y0 === 0.3) { M.quad(v(a, y0, 0, lo), v(b, y0, len, lo), v(b, y1, len, col), v(a, y1, 0, col)); M.quad(v(a, y1, 0, col), v(b, y1, len, col), v(b, yb, len, col), v(a, ya, 0, col)); }
    else M.quad(v(a, y0, 0, col), v(b, y0, len, col), v(b, yb, len, col), v(a, ya, 0, col));
  };
  // a window (0-2) or door (3) on a wall: axis 'z' = a wall facing +-z at z, 'x' = facing +-x at x; t = its middle along the wall
  const win = (ax, side, at, t, y, w, hh, kind = 0, col = white) => {
    const f = at + side * 0.03, p = (q, yy) => ax === 'z' ? W(q, yy, f) : W(f, yy, q), n = ax === 'z' ? NR(0, 0, side) : NR(side, 0, 0), u0 = kind / 4 + 0.001, u1 = (kind + 1) / 4 - 0.001;
    winB.quad(winB.v(p(t - w / 2, y), n, u0, 0, col), winB.v(p(t + w / 2, y), n, u1, 0, col), winB.v(p(t + w / 2, y + hh), n, u1, 1, col), winB.v(p(t - w / 2, y + hh), n, u0, 1, col));
  };
  const trim = lin(0xefece4);

  if (h.farm === 'house') {
    // local x = east along the ridge, z = south; the middle of the main block. Heights over h.y (= the lowest corner) from the absolute ones
    const Y = (abs) => abs - h.y, ye = Y(42.75), yr = Y(49.1), hw = 5.2, hd = 5.4, sl = (yr - ye) / hd, o = 0.35, og = 0.45;
    const yel = lin(0xd6b65a), brd = lin(0x4a3426), rN = lin(0x6a4a3e), rS = lin(0xa9a29f), red = lin(0x86404a), Y2 = (abs) => Y(abs);
    box(stoneB, 0, -1.6, 0, 2 * hw + 0.2, 1.9, 2 * hd + 0.2, lin(0x8a847a), 1.0);
    for (const s of [1, -1]) {
      wall(plasterB, [-hw, s * hd], [hw, s * hd], 0.3, ye, ye, [0, s], yel, 3);
      wall(plasterB, [s * hw, -hd], [s * hw, hd], 0.3, ye, ye, [s, 0], yel, 3);
      face(wallB, [[s * hw, ye, -hd], [s * hw, ye, hd], [s * hw, yr - 0.05, 0]], [s, 0, 0], brd); // the boarded gable
      const e = [hd + o, ye - o * sl]; // the eave with its overhang
      roof([[-hw - og, e[1], s * e[0]], [hw + og, e[1], s * e[0]], [hw + og, yr, 0], [-hw - og, yr, 0]], s < 0 ? rN : rS);
      for (const g of [1, -1]) { const x = g * (hw + og); face(wallD, [[x, e[1], s * e[0]], [x, yr, 0], [x, yr - 0.24, 0], [x, e[1] - 0.24, s * e[0]]], [g, 0, 0], brd); } // barge boards
      face(wallD, [[-hw - og, e[1], s * e[0]], [hw + og, e[1], s * e[0]], [hw + og, e[1] - 0.18, s * e[0]], [-hw - og, e[1] - 0.18, s * e[0]]], [0, 0, s], brd);
      // the wide dormer with its nearly flat roof, its front in the plane of the wall
      const [x0, x1] = s < 0 ? [-2.73, 2.0] : [-1.45, 1.9], yf = Y(45.7), yb = Y(46.62), zb = (yr - yb) / sl;
      wall(wallB, [x0, s * (hd + 0.02)], [x1, s * (hd + 0.02)], ye - 0.35, yf, yf, [0, s], brd);
      for (const [x, g] of [[x0, -1], [x1, 1]]) face(wallB, [[x, ye, s * hd], [x, yf, s * hd], [x, yb, s * zb]], [g, 0, 0], brd);
      roof([[x0 - 0.3, yf - 0.02, s * (hd + 0.45)], [x1 + 0.3, yf - 0.02, s * (hd + 0.45)], [x1 + 0.3, yb + 0.08, s * (zb - 0.1)], [x0 - 0.3, yb + 0.08, s * (zb - 0.1)]], lin(0xb9b2a6));
      face(wallD, [[x0 - 0.3, yf - 0.02, s * (hd + 0.45)], [x1 + 0.3, yf - 0.02, s * (hd + 0.45)], [x1 + 0.3, yf - 0.24, s * (hd + 0.45)], [x0 - 0.3, yf - 0.24, s * (hd + 0.45)]], [0, 0, s], trim);
      const n = s < 0 ? 3 : 2; for (let k = 0; k < n; k++) win('z', s, s * (hd + 0.02), x0 + (x1 - x0) * (k + 0.5) / n, ye + 0.75, 1.1, 1.35, k % 3);
    }
    for (const x of [-3.7, -0.4, 3.2]) win('z', -1, -hd, x, 1.3, 1.3, 1.4, 1);
    win('z', 1, hd, -2.6, 1.3, 1.3, 1.4, 0);
    for (const z of [-2.7, 2.4]) win('x', 1, hw, z, 1.3, 1.3, 1.4, 2);
    for (const z of [-1.3, 1.3]) win('x', 1, hw, z, ye + 0.7, 1.1, 1.35, 1);
    win('x', 1, hw, 0, ye + 3.5, 0.7, 0.8, 0); win('x', -1, -hw, -1.2, ye + 0.7, 1.1, 1.35, 1); win('x', -1, -hw, 1.2, ye + 0.7, 1.1, 1.35, 2); win('x', -1, -hw, -3.2, 1.3, 1.2, 1.4, 0);
    box(metalD, 0, yr - 0.06, 0, 2 * (hw + og), 0.12, 0.36, mul(rN, 0.9), 1.5);
    box(plasterB, 0.6, yr - 1.2, -0.75, 0.75, 2.2, 0.75, lin(0xb5aca0), 3); box(stoneD, 0.6, yr + 1.0, -0.75, 0.95, 0.12, 0.95, lin(0x6a6660), 1.0);
    // the west annexe (4.4 m eaves, a low red roof) and its corner behind the house
    const ea = Y(42.5), ra = Y(43.4), zm = 4.3, X0 = -8.7, Z0 = 0.15, Z1 = 8.25, X1 = -4.2;
    box(stoneB, (X0 - hw) / 2, -1.6, (Z0 + Z1) / 2, 3.7, 1.9, Z1 - Z0 + 0.2, lin(0x8a847a), 1.0); box(stoneB, -4.7, -1.6, 6.9, 1.1, 1.9, 2.8, lin(0x8a847a), 1.0);
    wall(plasterB, [X0, Z0], [-hw, Z0], 0.3, ea, ea, [0, -1], yel, 3); wall(plasterB, [X0, Z1], [X1, Z1], 0.3, ea, ea, [0, 1], yel, 3); wall(plasterB, [X1, hd], [X1, Z1], 0.3, ea, ea, [1, 0], yel, 3);
    wall(plasterB, [X0, Z0], [X0, zm], 0.3, ea, ra, [-1, 0], yel, 3); wall(plasterB, [X0, zm], [X0, Z1], 0.3, ra, ea, [-1, 0], yel, 3); face(plasterB, [[X1, ea, 5.4], [X1, ea, Z1], [X1, ra - 0.25, 5.4]], [1, 0, 0], yel, 3);
    roof([[X0 - 0.35, ea - 0.06, Z0 - 0.35], [-hw, ea - 0.06, Z0 - 0.35], [-hw, ra, zm], [X0 - 0.35, ra, zm]], red); roof([[X0 - 0.35, ea - 0.06, Z1 + 0.35], [X1 + 0.3, ea - 0.06, Z1 + 0.35], [X1 + 0.3, ra, zm], [X0 - 0.35, ra, zm]], red);
    win('z', -1, Z0, -6.9, 0.3, 1.1, 2.2, 3); for (const z of [2.2, 5.9]) win('x', -1, X0, z, 1.4, 1.3, 1.3, 1); win('z', 1, Z1, -6.6, 1.4, 1.3, 1.3, 0);
    box(stoneD, -6.9, -0.3, Z0 - 0.7, 1.9, 0.5, 1.3, lin(0x9a958c), 1.0);
    // the south veranda: a lean-to with a red roof and a row of windows
    const v0 = -0.1, v1 = 5.15, zv = 8.2, yh = Y(41.8), yl = Y(40.95);
    box(stoneB, (v0 + v1) / 2, -1.6, 6.8, v1 - v0 + 0.1, 1.9, 2.8, lin(0x8a847a), 1.0);
    wall(plasterB, [v0, zv], [v1, zv], 0.3, yl, yl, [0, 1], yel, 3); wall(plasterB, [v0, hd], [v0, zv], 0.3, yh, yl, [-1, 0], yel, 3); wall(plasterB, [v1, hd], [v1, zv], 0.3, yh, yl, [1, 0], yel, 3);
    roof([[v0 - 0.3, yl - 0.08, zv + 0.35], [v1 + 0.3, yl - 0.08, zv + 0.35], [v1 + 0.3, yh + 0.05, hd], [v0 - 0.3, yh + 0.05, hd]], red);
    for (let k = 0; k < 4; k++) win('z', 1, zv, v0 + 0.7 + k * 1.28, 0.95, 1.15, 1.15, 1);
    box(plasterB, hw + 1.1, -0.35, -1.0, 2.2, 0.55, 2.6, lin(0xa8a49b), 3); // the pale slab at the east end
    // ---------- the yard, by map position (E, N)
    const P = (E, N) => { const e = E - 289.4, n = N - 943.2, x = e * 0.973 - n * 0.231 - hw, z = -e * 0.231 - n * 0.973 - hd, p = W(x, 0, z); return [x, world.heightAt(p[0], p[2]) - h.y, z]; }; // (the last three digits)
    { // the greenhouse: a plastic tunnel on arches
      const [gx, gy, gz] = P(329.6, 951.2), L = 3.4, r = 1.55, S = 7, gl = lin(0xdfe8e6); let q = null;
      for (let k = 0; k <= S; k++) {
        const a = Math.PI * k / S, y = gy + 0.35 + Math.sin(a) * r * 1.15, z = gz - Math.cos(a) * r;
        if (q) { const n = norm([gx - L, q[0], q[1]], [gx + L, q[0], q[1]], [gx + L, y, z], 1); face(metalB, [[gx - L, q[0], q[1]], [gx + L, q[0], q[1]], [gx + L, y, z], [gx - L, y, z]], n, gl, 1.5, (p) => [0.3 + p[0] * 0.001, 0.3]); for (let m = 0; m < 5; m++) { const x0 = gx - L + m * L / 2; box(wallD, x0, Math.min(y, q[0]), (z + q[1]) / 2, 0.06, Math.abs(y - q[0]) + 0.06, Math.abs(z - q[1]) + 0.05, lin(0x9aa09c)); } }
        q = [y, z];
      }
      for (const s of [1, -1]) for (let k = 1; k < S; k++) { const f = (j) => [gx + s * L, gy + 0.35 + Math.sin(Math.PI * j / S) * r * 1.15, gz - Math.cos(Math.PI * j / S) * r]; face(wallB, [[gx + s * L, gy + 0.35, gz - r], f(k), f(k + 1)], [s, 0, 0], lin(0xd8dcd8)); }
      box(stoneD, gx, gy - 0.3, gz, 2 * L + 0.2, 0.68, 2 * r + 0.2, lin(0x7d786e), 1.0);
      win('x', -1, gx - L, gz, gy + 0.35, 0.8, 1.5, 3, [0.9, 0.9, 0.9]);
    }
    for (const [E, N, w2, d2] of [[318.1, 953.6, 2.3, 11.5], [313.6, 954, 1.0, 9.5], [322.2, 954.2, 1.0, 9]]) { const [x, y, z] = P(E, N); box(wallD, x, y - 0.3, z, w2, 0.4, d2, lin(0x9a8a6e)); box(plasterB, x, y - 0.2, z, w2 - 0.18, 0.33, d2 - 0.18, lin(0x6e5741), 3); } // garden beds
    [[329.6, 946.9, 0xe4e2da], [331.9, 944.6, 0xa9bcc4], [335.6, 942.6, 0xd9c98a], [338.6, 941.4, 0xe4e2da]].forEach(([E, N, cc]) => { const [x, y, z] = P(E, N); box(wallD, x, y + 0.2, z, 0.62, 0.72, 0.7, lin(cc)); box(metalD, x, y + 0.92, z, 0.74, 0.07, 0.82, lin(0xb9bcbc), 1.5); for (const s of [1, -1]) box(wallD, x + s * 0.22, y - 0.2, z, 0.08, 0.42, 0.5, lin(0x6a5a48)); });
    { const [x, y, z] = P(322.8, 976.2); for (const s of [1, -1]) for (const g of [1, -1]) face(wallD, [[x + g * 1.1 - 0.06, y, z + s * 2.3], [x + g * 1.1 + 0.06, y, z + s * 2.3], [x + 0.06, y + 2.6, z + s * 2.3], [x - 0.06, y + 2.6, z + s * 2.3]], [0, 0, s], lin(0x7a6a55)); box(wallD, x, y + 2.52, z, 0.12, 0.12, 5, lin(0x7a6a55)); for (const s of [0.6, -0.6]) for (const g of [0.22, -0.22]) box(wallD, x, y + 0.55, z + s + g, 0.025, 2.0, 0.025, lin(0x55504a)); for (const s of [0.6, -0.6]) box(wallD, x, y + 0.5, z + s, 0.24, 0.05, 0.55, lin(0x8a6a48)); } // the swing
    for (const [E, N, n, L] of [[340.8, 995, 7, 5.6], [351, 1015, 8, 5.2]]) { const [x, y, z] = P(E, N); for (let r2 = 0; r2 < 3; r2++) for (let k = 0; k < n - r2; k++) { const j = 0.85 + ((k * 7 + r2 * 3) % 5) * 0.07; box(wallD, x + (k - (n - r2 - 1) / 2) * 0.34, y - 0.08 + r2 * 0.29, z, 0.31, 0.3, L - ((k + r2) % 3) * 0.3, mul(lin(k % 3 ? 0x7d6a55 : 0x9a8468), j)); } } // logs
    { // the open rail fence from the forest's edge to the barn's corner
      const F = [[303.5, 973.6], [306.4, 972.9], [309.3, 972.1], [312.2, 971.4], [315.1, 970.7], [318, 970], [320.9, 969.4]].map(([E, N]) => P(E, N)), wd = lin(0x7d6f5c);
      F.forEach(([x, y, z], k) => { box(wallD, x, y - 0.3, z, 0.12, 1.45, 0.12, mul(wd, 0.85)); if (!k) return; const [a, b, d] = F[k - 1], A = W(a, 0, d), C = W(x, 0, z); for (const e of [0.45, 0.95]) { face(wallD, [[a, b + e, d + 0.05], [x, y + e, z + 0.05], [x, y + e + 0.13, z + 0.05], [a, b + e + 0.13, d + 0.05]], [0, 0, 1], wd); face(wallD, [[a, b + e, d - 0.01], [x, y + e, z - 0.01], [x, y + e + 0.13, z - 0.01], [a, b + e + 0.13, d - 0.01]], [0, 0, -1], wd); } if (world.addWall) world.addWall(A[0], A[2], C[0], C[2], 0.08); });
    }
    return;
  }

  if (h.farm === 'barn') {
    // local x = north along the ridge, z = east. Grey boards, the red metal roof running on down over three side bays
    const yr = 43.5 - h.y, t = 0.577, top = (z) => yr - Math.abs(z) * t, L0 = -8.35, L1 = 8.35, a = -2.75, b = -3.05, c2 = 3.25, zw = -4.35, zW = -6.85, ze = 4.1, zE = 6.53, g = lin(0x7f7a72), red = lin(0x84413f), o = 0.4;
    const S = (p, q, n) => wall(wallB, p, q, 0, top(p[1]), top(q[1]), n, g);
    box(stoneB, 0, -1.6, (zw + ze) / 2, L1 - L0 + 0.1, 1.75, ze - zw + 0.1, lin(0x8a847a), 1.0);
    S([L0, zW], [L0, 0], [-1, 0]); S([L0, 0], [L0, zE], [-1, 0]); S([L1, zw], [L1, 0], [1, 0]); S([L1, 0], [L1, zE], [1, 0]);
    S([L0, zW], [a, zW], [0, -1]); S([a, zW], [a, zw], [1, 0]); S([a, zw], [L1, zw], [0, -1]);
    S([L0, zE], [b, zE], [0, 1]); S([b, ze], [b, zE], [1, 0]); S([b, ze], [c2, ze], [0, 1]); S([c2, ze], [c2, zE], [-1, 0]); S([c2, zE], [L1, zE], [0, 1]);
    const strip = (x0, x1, z) => { const e = z + Math.sign(z) * o; roof([[x0, top(e), e], [x1, top(e), e], [x1, yr, 0], [x0, yr, 0]], red); face(wallD, [[x0, top(e), e], [x1, top(e), e], [x1, top(e) - 0.16, e], [x0, top(e) - 0.16, e]], [0, 0, Math.sign(z)], mul(g, 0.8)); };
    strip(L0 - o, a + 0.25, zW); strip(a + 0.25, L1 + o, zw); strip(L0 - o, b + 0.25, zE); strip(b + 0.25, c2 - 0.25, ze); strip(c2 - 0.25, L1 + o, zE);
    box(metalD, 0, yr - 0.05, 0, L1 - L0 + 2 * o, 0.1, 0.4, lin(0xb9b0ac), 1.5);
    const dk = [0.6, 0.56, 0.5]; win('z', -1, zw, 1.4, 0.05, 2.9, 2.9, 3, dk); win('z', 1, ze, 0.1, 0.05, 3.0, 2.9, 3, dk); win('x', -1, L0, 0.6, 0.05, 1.2, 2.1, 3, dk); win('x', -1, L0, 0, 3.4, 0.9, 1.0, 3, dk); win('x', 1, L1, 0, 3.4, 0.9, 1.0, 3, dk);
    win('x', -1, L0, -3.4, 1.0, 0.9, 0.8, 0); win('x', -1, L0, 3.6, 1.0, 0.9, 0.8, 0); win('z', -1, zW, -5.6, 0.9, 0.9, 0.8, 0);
  }
}
