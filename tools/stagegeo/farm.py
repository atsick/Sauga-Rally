"""python3 tools/stagegeo/farm.py (step 121): the farm at the Uru start into SS1, SS5 and SS6 (src/geo/sauga1|5|6.js): the same rows in all three, by map
position. The start house and the barn are drawn by src/uru.js (rows marked 'start' / 'urubarn'; 'uruskip' = only solid, drawn by those), the sheds by houses.js.
Outlines: ETAK e_401. Heights: Maa-amet's LOD2 roofs. Colours, hedge, fence, garden: Fotoladu 2021-2023. Safe to run again."""
import json, math, os
import geopack as gp
ROOT = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../..')
U, V = (.973, -.231), (-.231, -.973); H0 = (578289.4, 6473943.2)           # the house's own axes: along the ridge (east), south
P, Q = (.2527, .9675), (.9675, -.2527); B0 = (578328.2, 6473967.8)         # the barn's: along the ridge (north), east
at = lambda o, a, b, s, t: (o[0] + a[0] * s + b[0] * t, o[1] + a[1] * s + b[1] * t)
R = [  # (E, N), direction of w, w, d, kind, roof, paint, mark, rk, eave, ridge
    (at(H0, U, V, 5.2, 5.4), U, 10.4, 10.8, 'house', 0x6a4a3e, 0xd6b65a, 'start', None, None, None),
    (at(H0, U, V, -1.75, 9.6), U, 3.5, 8.1, 'house', 0x86404a, 0xd6b65a, 'uruskip', None, None, None),
    (at(H0, U, V, 7.7, 12.2), U, 5.3, 2.8, 'house', 0x86404a, 0xd6b65a, 'uruskip', None, None, None),
    (at(B0, P, Q, 7.95, -.12), P, 16.7, 8.45, 'out', 0x84413f, 0x7f7a72, 'urubarn', None, None, None),
    (at(B0, P, Q, 2.4, -5.6), P, 5.6, 2.5, 'out', 0x84413f, 0x7f7a72, 'uruskip', None, None, None),
    (at(B0, P, Q, 2.25, 5.3), P, 5.3, 2.4, 'out', 0x84413f, 0x7f7a72, 'uruskip', None, None, None),
    (at(B0, P, Q, 13.75, 5.3), P, 5.1, 2.4, 'out', 0x84413f, 0x7f7a72, 'uruskip', None, None, None),
    ((578335.0, 6474013.6), (.268, .963), 12.7, 7.7, 'out', 0x44484f, 0x9a4a34, 'uru', 'x', 1.9, 5.2),
    ((578339.5, 6474027.4), (.252, .968), 9.55, 6.5, 'out', 0x44484f, 0x9a4a34, 'uru', 'x', 2.1, 4.0),
    ((578274.7, 6473940.5), (.25, .968), 9.2, 4.85, 'out', 0x64544c, 0x6f5a48, 'uru', 'x', 2.5, 3.1),
    ((578269.6, 6473919.8), (.08, .997), 6.0, 4.1, 'out', 0xa8a9a6, 0x8a857c, 'uru', 'x', 2.2, 2.9)]
FENCE = [(578303.5, 6473973.6), (578309, 6473972.2), (578315, 6473970.7), (578321, 6473969.4)]
HEDGE = [(578279.3 + .1 * k, 6473972 - 1.0 * k, 2.7 + .4 * (k % 3) / 2, 0) for k in range(10)]                    # LiDAR: 2-3 m high, 9 m long, between the two drives
BUSH = [(578335.6, 6473960.6, 3.6, 2), (578327.4, 6473956.8, 2.6, 2), (578313.8, 6473943.6, 3.8, 2)]
for sid in ('sauga1', 'sauga5', 'sauga6'):
    fn = f'{ROOT}/src/geo/{sid}.js'; t = open(fn, encoding='utf8').read(); k = t.index('export const '); head = t[:k]; const = t[k + 13:t.index(' =', k)]; G = json.loads(t[t.index('{', k):t.rindex('}') + 1]); q = G['q']
    def EN(x, z):
        a, b = x / 1000, z / 1000; T = [1, a, b, a * a, a * b, b * b]; return sum(q[2][i] * T[i] for i in range(6)), sum(q[3][i] * T[i] for i in range(6))
    def XZ(E, N):
        x = z = 0.; a, b, c, d = q[2][1], q[2][2], q[3][1], q[3][2]; det = a * d - b * c
        for _ in range(14): e, n = EN(x, z); x, z = x + 1000 * (d * (E - e) - b * (N - n)) / det, z + 1000 * (-c * (E - e) + a * (N - n)) / det
        return x, z
    near = lambda x, z, r=2.5: any(math.dist(EN(x, z), p[0]) < r + max(p[2], p[3]) / 2 for p in R)
    old = [h for h in G['houses'] if near(h[0], h[1], 0)]; G['houses'] = [h for h in G['houses'] if h not in old]
    for c, u, w, d, kind, roof, paint, mark, rk, ev, rg in R:
        x, z = XZ(*c); x2, z2 = XZ(c[0] + u[0] * 10, c[1] + u[1] * 10); row = [round(x, 2), round(z, 2), round(math.atan2(-(z2 - z), x2 - x), 4), w, d, 0.0, kind, roof, paint, mark, round(w * d)]
        G['houses'].append(row + ([rk, ev, rg] if rk else []))
    G['walls'] = [w for w in G['walls'] if math.dist(EN(w[1], w[2]), FENCE[0]) > 3 and math.dist(EN(w[-2], w[-1]), FENCE[0]) > 3]  # (the rail fence is drawn by uru.js)
    T = [tuple(int(v, 36) for v in s.split('.')) for s in G['trees'].split(',')]; tk = G['tk']; add = [(XZ(e, n), h, kd) for e, n, h, kd in HEDGE + BUSH]
    keep = [i for i, a in enumerate(T) if not any(math.hypot(a[0] / 10 - p[0], a[1] / 10 - p[1]) < 1.6 for p, _, _ in add)]
    G['trees'] = gp.pack_trees_int([T[i] for i in keep] + [(round(p[0] * 10), round(p[1] * 10), round(h * 10)) for p, h, _ in add]); G['tk'] = ''.join(tk[i] for i in keep) + ''.join(str(kd) for _, _, kd in add)
    note = '// (step 121) the farm at the Uru start: tools/stagegeo/farm.py.\n'; gp.write_js(fn, const, G, ''.join(l for l in head.splitlines(True) if 'farm.py' not in l) + note); print(sid, 'replaced', len(old), 'rows,', len(add), 'bushes')
