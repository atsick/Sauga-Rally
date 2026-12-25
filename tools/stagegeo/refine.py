"""python3 tools/stagegeo/refine.py <work dir> <lod2 dir> [stage ids...] (step 120): corrects the finished stage data (src/geo/<id>.js) from
the sources the Chase project uses and two more. Safe to run again. <work dir> as for verify.py plus cir/ and forest/ (verify_fetch.py).
  grid     the 10 m ground grid is read again from the 1 m ground model (SS2 / SS3 were up to 19 m out; everywhere the pieces of rows with
           a gap had been lost: flat land where the stage doubles back)
  houses   [11..13] = the real roof: kind x / y / h / f, eave and ridge height above the ground (roofshape.py)
  tk, ck   the kind of every measured tree (0 spruce, 1 pine, 2 leaf tree) and of every 16 m forest cell (conifers 0-4 x 5 + pines among
           them 0-4): spring infrared photo (evergreens are bright in infrared and dark in red while leaf trees are bare) + the main species
           of the stand in the forest register (metsaregister:eraldis)
  lakes    RIVERS: a river's own polygon (ETAK e_203) near the road, drawn as water"""
import json, math, os, subprocess, sys, collections
import numpy as np
from shapely import contains_xy
from shapely.geometry import LineString, Point, shape, Polygon
from shapely.strtree import STRtree
W, LOD = sys.argv[1:3]; ids = sys.argv[3:]; sys.argv = ['verify', W]
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); ROOT = os.path.abspath(HERE + '/../..')
import verify as V, geopack as gp, roofshape as RS
RIVERS = {'tartu6': ('Emajõgi', 320)}
CONIFER = {'MA': .83, 'KU': .09, 'SD': .8, 'LH': .3, 'NU': .05, 'EB': .05, 'TS': .05}  # main species -> share of pines among its conifers

def hsh(a, b): return (np.sin(np.asarray(a) * 12.9898 + np.asarray(b) * 78.233) * 43758.5453) % 1

def main():
    ND, DT, CI = V.Rasters(W + '/ndsm'), V.Rasters(W + '/dtm'), V.Rasters(W + '/cir')
    for sid in ids or [f[:-3] for f in sorted(os.listdir(ROOT + '/src/geo')) if f[:-3] in json.load(open(W + '/stages.json'))]:
        fn = f'{ROOT}/src/geo/{sid}.js'; t = open(fn, encoding='utf8').read(); k = t.index('export const '); head = t[:k]; const = t[k + 13:t.index(' =', k)]
        G = json.loads(t[t.index('{', k):t.rindex('}') + 1]); q, c = G['q'], G.get('c') or [585000, 6484000]
        def EN(x, z):
            a, b = np.asarray(x, float) / 1000, np.asarray(z, float) / 1000; T = [np.ones_like(a), a, b, a * a, a * b, b * b]
            return sum(q[2][i] * T[i] for i in range(6)), sum(q[3][i] * T[i] for i in range(6))
        road = LineString(np.c_[EN(G['rxz'][0::2], G['rxz'][1::2])]); say = [sid]
        # ---- the ground grid: every 10 m cell within 480 m of the road
        g = G['grid']; old = {}
        for row in g['rows']:
            p = row.split(','); d = np.cumsum([int(p[2])] + gp.unpack_ints(','.join(p[3:])))
            for k, v in enumerate(d): old[(int(p[0]), int(p[1]) + k)] = v / 10
        x0, y0, x1, y1 = road.buffer(480).bounds; I, J = np.meshgrid(np.arange(int((x0 - g['E0']) // 10), int((x1 - g['E0']) // 10) + 2), np.arange(int((y0 - g['N0']) // 10), int((y1 - g['N0']) // 10) + 2))
        E, N = g['E0'] + I * 10., g['N0'] + J * 10.; m = contains_xy(road.buffer(480), E, N); I, J = I[m], J[m]; z = DT.at(E[m], N[m])[0]; cells = {}
        for i, j, h in zip(I.tolist(), J.tolist(), z): cells[(j, i)] = float(h) if h == h else old.get((j, i))
        cells = {k: v for k, v in cells.items() if v is not None}; moved = sum(abs(cells[k] - v) > 1 for k, v in old.items() if k in cells)
        say.append('grid cells %d (were %d), moved >1 m: %d' % (len(cells), len(old), moved)); G['grid'] = gp.pack_grid(g['E0'], g['N0'], 10, cells)
        # ---- houses
        def ring(h):
            E0, N0 = EN(h[0], h[1]); E1, N1 = EN(h[0] + math.cos(h[2]) * 10, h[1] - math.sin(h[2]) * 10); return float(E0), float(N0), math.atan2(N1 - N0, E1 - E0), h[3], h[4]
        H = [h[:11] for h in G['houses']]; R = [ring(h) for h in H]
        e, n = [r[0] for r in R], [r[1] for r in R]; M = RS.Models(RS.load_models(LOD, (min(e) - 80, min(n) - 80, max(e) + 80, max(n) + 80)))
        S = RS.shapes(R, M, ND, DT); cnt = collections.Counter()
        for h, s in zip(H, S):
            cnt[(s[0], s[1])] += 1
            if s[0] and h[6] != 'ruin' and not h[9]: h += [s[1], round(s[2], 1), round(s[3], 1)]
        G['houses'] = H; say.append('roofs %s' % {'%s %s' % k: v for k, v in cnt.most_common()})
        # ---- tree kinds
        F = [(shape(a['geometry']).buffer(0), a['properties']['peapuuliik_kood']) for a in json.load(open(f'{W}/forest/{sid}.json')) if a['properties']['peapuuliik_kood']]
        FT = STRtree([f[0] for f in F])
        def stand(E, N):
            out = np.full(len(E), None, object); pts = [Point(*p) for p in zip(E, N)]
            a, b = FT.query(pts, 'within')
            for i, k in zip(a, b): out[i] = F[k][1]
            return out
        def con(E, N, st, off):
            v = np.nanmean([CI.at(E + a, N + b)[:2] for a, b in off], 0); nd = (v[0] - v[1]) / (v[0] + v[1] + 1)
            pr = np.array([0 if s is None else 1 if s in CONIFER else -1 for s in st]); return (nd - 0.30) / 0.05 + pr - np.clip((v[1] - 85) / 15, 0, 2) > 0
        T = np.array([[int(v, 36) / 10 for v in t.split('.')] for t in G['trees'].split(',')]); E, N = EN(T[:, 0], T[:, 1]); st = stand(E, N)
        cf = con(E, N, st, [(a, b) for a in (-1, 0, 1) for b in (-1, 0, 1)]); pine = np.array([CONIFER.get(s, .15 if s else .4) for s in st]); kd = np.where(cf, np.where(hsh(E, N) < pine, 1, 0), 2)
        G['tk'] = ''.join(map(str, kd)); say.append('trees: spruce %.0f%% pine %.0f%% leaf %.0f%%' % tuple(100 * (kd == k).mean() for k in range(3)))
        ck = []; tot = np.zeros(3); u = np.arange(1, 16, 2)
        for row in G['can']['rows']:
            p = row.split(','); j, i0, m = int(p[0]) + G['can']['J0'], int(p[1]) + G['can']['I0'], len(','.join(p[2:])); I = (i0 + np.arange(m)) * 16
            E = (I[:, None, None] + u[None, :, None] + np.zeros((1, 1, 8))).reshape(m, -1); N = (j * 16 + np.zeros((m, 8, 1)) + u[None, None, :]).reshape(m, -1)
            st = stand(I + 8., np.full(m, j * 16 + 8.)); c0 = CI.at(E.ravel(), N.ravel()); h = ND.at(E.ravel(), N.ravel())
            if c0 is None: ck.append('?' * m); continue
            v = c0[:2]; nd = (v[0] - v[1]) / (v[0] + v[1] + 1); pr = np.repeat([0 if s is None else 1 if s in CONIFER else -1 for s in st], 64)
            ok = ((nd - 0.30) / 0.05 + pr - np.clip((v[1] - 85) / 15, 0, 2) > 0).reshape(m, -1); hi = np.ones_like(ok) if h is None else (np.nan_to_num(h[0], nan=5) > 3).reshape(m, -1)
            f = (ok & hi).sum(1) / np.maximum(1, hi.sum(1)); pi = np.array([CONIFER.get(s, .15 if s else .4) for s in st])
            ck.append(''.join(chr(65 + int(round(a * 4)) * 5 + int(round(b * 4))) for a, b in zip(f, pi))); tot += [(f * (1 - pi)).sum(), (f * pi).sum(), (1 - f).sum()]
        G['ck'] = ck; say.append('forest cells: spruce %.0f%% pine %.0f%% leaf %.0f%%' % tuple(100 * tot / tot.sum()))
        # ---- a big river beside the road
        if sid in RIVERS:
            nm, r = RIVERS[sid]; from pyproj import Transformer
            LL = Transformer.from_crs(3301, 4326, always_xy=True); G['lakes'] = [l for l in G['lakes'] if l['name'] != nm]
            from shapely.ops import unary_union
            w = unary_union([shape(a['geometry']).buffer(0.5) for a in json.load(open(f'{W}/etak/{sid}.e_203_vooluveekogu_a.json')) if a['properties'].get('nimetus') == nm]).intersection(road.buffer(r))
            for g in getattr(w, 'geoms', [w]):
                if g.area > 2000: G['lakes'].append({'name': nm, 'll': [[round(la, 6), round(lo, 6)] for lo, la in (LL.transform(*p) for p in list(g.simplify(1.5).exterior.coords)[:-1])]}); say.append('%s %.1f ha' % (nm, g.area / 1e4))
        if 'step 120' not in head: head = head.rstrip() + '\n// (step 120) corrected by tools/stagegeo/refine.py: LOD2 roofs, tree kinds from the spring infrared photo and the forest register.\n'
        gp.write_js(fn, const, G, head); print('\n   '.join(say), '\n  ', os.path.getsize(fn) // 1024, 'KB', flush=True)
main()
