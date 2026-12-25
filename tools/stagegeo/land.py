"""python3 tools/stagegeo/land.py <work dir> [stage ids...] (step 121): real fields and real water in src/geo/<id>.js. Safe to run again.
  cover    crop fields (code 1) become codes 10-14 = 1 + the crop (scene.js FIELD: 0 ripe, 1 green, 2 stubble / straw, 3 bare soil, 4 light green):
           ETAK's arable areas cut where the crop changes on the orthophoto (they were chance 90 m patches)
  ponds    [x, z, r, [x0, z0, x1, z1, ...]]: the pond's own outline (ETAK e_202) instead of a circle
  river    the centre line of the river the stage bridge crosses (ETAK e_203), [x, z, ...], instead of a few points by hand
  streams  the other streams and big ditches at least 6 m wide near the road: [width, x, z, h, ...] h = water level from the ground model
  sport    clay courts, running tracks: [colour on the orthophoto, E0, N0, triangles as below]
  yards    asphalt yards, car parks and aprons, gyards the gravel ones (by their colour on the orthophoto): ETAK e_501 road areas within 150 m
           of the road without the roads themselves; [E0, N0, then triangles as E, N offsets in half metres] as tartu6_paved.js
"""
import json, os, sys, math, collections
import numpy as np, cv2
from shapely import contains_xy
from shapely.geometry import shape, LineString, Point, Polygon, box
from shapely.ops import linemerge, unary_union, triangulate
W = sys.argv[1]; ids = sys.argv[2:]; sys.argv = ['verify', W]; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); ROOT = os.path.abspath(HERE + '/../..')
import verify as V, geopack as gp
RIVER = {'sauga4': 'Lemmjõgi', 'sauga1': 'Raudna jõgi', 'sauga6': 'Lemmjõgi', 'tartu3': 'Amme jõgi', 'tartu5': 'Elva jõgi'}  # stages.js `river` (sauga2's is a railway)

def feats(sid, n):
    f = f'{W}/etak/{sid}.{n}.json'
    if not os.path.exists(f): return []
    d = json.load(open(f)); return [(shape(x['geometry']), x['properties']) for x in (d['features'] if isinstance(d, dict) else d)]

def crops(lab, inside):
    """which crop on every 6 m cell of the arable land: colour groups in one field, small bits joined to their neighbour"""
    out = np.full(inside.shape, -1, np.int8); n, L, st, _ = cv2.connectedComponentsWithStats(inside.astype(np.uint8), connectivity=4)
    for k in range(1, n):
        x, y, w, h, a = st[k]
        if a < 12: out[L == k] = 1; continue
        m = L[y:y + h, x:x + w] == k; X = (lab[y:y + h, x:x + w][m] * [1, 1.7, 1.4]).astype(np.float32); K = 1; best = np.zeros(len(X), int); C = X.mean(0)[None]
        for q in range(2, 6 if a > 1500 else 4 if a > 300 else 3):
            _, lb, ce = cv2.kmeans(X, q, None, (3, 20, .5), 3, cv2.KMEANS_PP_CENTERS); D = np.linalg.norm(ce[:, None] - ce[None], axis=2) + np.eye(q) * 99
            if D.min() < 9: break
            K, best, C = q, lb[:, 0], ce
        g = np.zeros((K, h, w), np.float32)
        for q in range(K): t = np.zeros((h, w), np.float32); t[m] = best == q; g[q] = cv2.GaussianBlur(t, (0, 0), 3.2)
        r = g.argmax(0)
        for q in range(K):  # bits under 0.7 ha go to the crop round them
            nn, LL, ss, _ = cv2.connectedComponentsWithStats(((r == q) & m).astype(np.uint8), connectivity=4)
            for j in range(1, nn):
                if ss[j, 4] < 200 and ss[j, 4] < .7 * a:
                    b = LL == j; e = cv2.dilate(b.astype(np.uint8), np.ones((3, 3))).astype(bool) & m & ~b; v = r[e]
                    if len(v): r[b] = np.bincount(v).argmax()
        for q in range(K):
            nn, LL = cv2.connectedComponents(((r == q) & m).astype(np.uint8), connectivity=4)
            for j in range(1, nn):
                b = LL == j; c = np.median(lab[y:y + h, x:x + w][b], 0); L_, A, B = c
                crop = (1 if L_ < 50 or A < -10 else 4) if A < -4.5 else 3 if L_ < 52 or A > 2.5 and L_ < 60 else 4 if A < -2.5 and B > 19 else 0 if B > 17 else 2
                out[y:y + h, x:x + w][b] = crop
    return out

if __name__ == '__main__':
    OR, DT = V.Rasters(W + '/orto'), V.Rasters(W + '/dtm')
    for sid in ids or [f[:-3] for f in sorted(os.listdir(ROOT + '/src/geo')) if f[:-3] in json.load(open(W + '/stages.json'))]:
        fn = f'{ROOT}/src/geo/{sid}.js'; t = open(fn, encoding='utf8').read(); k = t.index('export const '); head = t[:k]; const = t[k + 13:t.index(' =', k)]
        G = json.loads(t[t.index('{', k):t.rindex('}') + 1]); q = G['q']; say = [sid]
        def EN(x, z):
            a, b = np.asarray(x, float) / 1000, np.asarray(z, float) / 1000; T = [np.ones_like(a), a, b, a * a, a * b, b * b]
            return sum(q[2][i] * T[i] for i in range(6)), sum(q[3][i] * T[i] for i in range(6))
        def XZ(E, N):  # the inverse, by steps
            E, N = np.asarray(E, float), np.asarray(N, float); x = np.zeros_like(E); z = np.zeros_like(E); J = [(q[2][1], q[2][2]), (q[3][1], q[3][2])]; det = J[0][0] * J[1][1] - J[0][1] * J[1][0]
            for _ in range(12):
                e, n = EN(x, z); de, dn = E - e, N - n; x = x + 1000 * (J[1][1] * de - J[0][1] * dn) / det; z = z + 1000 * (-J[1][0] * de + J[0][0] * dn) / det
            return x, z
        road = LineString(np.c_[EN(G['rxz'][0::2], G['rxz'][1::2])])
        # ---- fields
        CO = G['cover']; rows = {}
        for r in CO['rows']:
            p = r.split(','); arr = []; i = 0; s = p[2]
            while i < len(s):
                c = ord(s[i]) - 97; j = i + 1
                while j < len(s) and s[j].isdigit(): j += 1
                arr += [-1 if c == 25 else 1 if 10 <= c <= 14 else c] * (int(s[i + 1:j]) if j > i + 1 else 1); i = j
            rows[int(p[0])] = (int(p[1]), arr)
        j0, j1 = min(rows), max(rows); i0, i1 = min(r[0] for r in rows.values()), max(r[0] + len(r[1]) for r in rows.values()); M = np.full((j1 - j0 + 1, i1 - i0), -1, np.int16)
        for j, (a, arr) in rows.items(): M[j - j0, a - i0:a - i0 + len(arr)] = arr
        F = M == 1
        if F.any():
            jj, ii = np.nonzero(F); cs = CO['cs']; acc = np.zeros((len(jj), 3)); nn = np.zeros(len(jj))
            for de in (-2, 0, 2):
                for dn in (-2, 0, 2):
                    c = np.asarray(OR.at(CO['E0'] + (ii + i0 + .5) * cs + de, CO['N0'] + (jj + j0 + .5) * cs + dn), float)[:3].T; ok = np.isfinite(c).all(1) & (c.sum(1) > 20); acc[ok] += c[ok]; nn[ok] += 1
            rgb = np.zeros(M.shape + (3,), np.float32); ok = nn > 0; rgb[jj[ok], ii[ok]] = acc[ok] / nn[ok, None] / 255; lab = cv2.cvtColor(rgb, cv2.COLOR_RGB2LAB)
            for c in range(3):  # smooth inside the field only
                w = F.astype(np.float32); lab[:, :, c] = cv2.GaussianBlur(lab[:, :, c] * w, (0, 0), 1.6) / np.maximum(cv2.GaussianBlur(w, (0, 0), 1.6), 1e-3)
            cr = crops(lab, F); M[F] = 10 + cr[F]; say.append('fields %.0f ha: %s' % (F.sum() * cs * cs / 1e4, {('ripe', 'green', 'straw', 'soil', 'light green')[a]: round(b * cs * cs / 1e4) for a, b in collections.Counter(cr[F].tolist()).most_common()}))
            CO['rows'] = [gp.pack_cover_row(j, a, M[j - j0, a - i0:a - i0 + len(arr)].tolist()) for j, (a, arr) in rows.items()]
        # ---- ponds
        P = [p for a, _ in feats(sid, 'e_202_seisuveekogu_a') for p in (a.geoms if a.geom_type.startswith('Multi') else [a])]; n = 0
        for h in G.get('ponds') or []:
            del h[3:]; e, no = EN(h[0], h[1]); best = min(P, key=lambda p: p.distance(Point(e, no)) + abs(math.sqrt(p.area / math.pi) - h[2]) * .2, default=None)
            if best is None or best.distance(Point(e, no)) > 4 or best.area > 6 * math.pi * h[2] ** 2: continue
            c = np.array(best.simplify(.7).exterior.coords)[:-1, :2]; x, z = XZ(c[:, 0], c[:, 1]); h.append([round(float(v), 1) for p in zip(x, z) for v in p]); n += 1
        say.append('ponds %d of %d with their outline' % (n, len(G.get('ponds') or [])))
        # ---- river and streams
        L = [(g, p) for a, p in feats(sid, 'e_203_vooluveekogu_j') for g in (a.geoms if a.geom_type.startswith('Multi') else [a])]
        def chain(gs):
            m = unary_union([LineString([c[:2] for c in g.coords]) for g in gs]); m = m if m.geom_type == 'LineString' else linemerge(m); return list(m.geoms) if m.geom_type.startswith('Multi') else [m]
        used = None; G.pop('river', None); G.pop('streams', None)
        if sid in RIVER:
            C = [c for c in chain([g for g, p in L if p.get('nimetus') == RIVER[sid] and p.get('telje_staatus') == 10]) if c.distance(road) < 5]
            if C:
                c = max(C, key=lambda c: c.length); X = c.intersection(road); s = c.project(X.centroid if not X.is_empty else road.interpolate(road.project(c.centroid))); a, b = max(0, s - 900), min(c.length, s + 900)
                pt = [c.interpolate(v) for v in np.arange(a, b, 9)]; pt = [p for p in pt if p.distance(road) < 420]; x, z = XZ([p.x for p in pt], [p.y for p in pt]); G['river'] = [round(float(v), 1) for p in zip(x, z) for v in p]; used = c
                say.append('river %s %d points, crosses at %.0f' % (RIVER[sid], len(pt), road.project(c.interpolate(s))))
        wide = collections.defaultdict(list); A = [a for a, p in feats(sid, 'e_203_vooluveekogu_a')]
        for g, p in L:
            w = p.get('laius_tekst') or ''
            if g.distance(road) > 300 or p.get('telje_tyyp') != 10: continue
            if used is not None and p.get('nimetus') == RIVER[sid] and used.buffer(2).contains(g.interpolate(.5, normalized=True)): continue
            if w == '6-8 m': wide[(p.get('nimetus'), {'Jõgi': 7, 'Oja': 4.5}.get(p.get('tyyp_tekst'), 3.2))].append(g)  # (ETAK's width is bank to bank: on the photos the water in a ditch is a thin strip)
            elif w == 'Telg' and p.get('telje_staatus') == 10 and not (p.get('nimetus') in ('Emajõgi', RIVER.get(sid))):
                hit = [a for a in A if a.distance(g) < 1]; wd = 2 * hit[0].area / hit[0].length if hit else 0
                if wd >= 5: wide[(p.get('nimetus'), round(min(wd, 14)))].append(g)
        S = []
        for (nm, w), gs in wide.items():
            for c in chain(gs):
                c = c.intersection(road.buffer(300))
                for g in (c.geoms if c.geom_type.startswith('Multi') else [c]):
                    if g.geom_type != 'LineString' or g.length < 40: continue
                    pt = [g.interpolate(v) for v in np.arange(0, g.length, 9)] + [g.interpolate(g.length)]; e, no = np.array([p.x for p in pt]), np.array([p.y for p in pt])
                    h = np.min([np.asarray(DT.at(e + a, no + b))[0] for a in (-2, 0, 2) for b in (-2, 0, 2)], 0); h = np.where(np.isfinite(h), h, np.nanmedian(h)); near = np.array([p.distance(road) < 9 for p in pt])
                    if near.any() and not near.all(): h[near] = np.interp(np.nonzero(near)[0], np.nonzero(~near)[0], h[~near])
                    f = np.minimum.accumulate(h) if h[0] > h[-1] else np.minimum.accumulate(h[::-1])[::-1]; x, z = XZ(e, no)  # (water never runs uphill)
                    S.append([w] + [round(float(v), 1) for p in zip(x, z, f) for v in p]); say.append('stream %s %d m wide, %d m long, %.0f m from the road' % (nm, w, g.length, g.distance(road)))
        if S: G['streams'] = S
        # ---- yards (not in Tartu SS6: its streets and squares are in src/geo/tartu6_paved.js)
        G.pop('yards', None); G.pop('gyards', None)
        if sid != 'tartu6':
            lanes = unary_union([a.buffer(max(3, p.get('laius') or 0) / 2 + 1) for a, p in feats(sid, 'e_501_tee_j') if a.distance(road) < 200] + [road.buffer(4.6)]); K = {'yards': [], 'gyards': []}
            ref = {}  # what asphalt and gravel look like on this photo: ETAK's own paved and gravel roads near here
            for kind in ('Püsikate', 'Kruuskate'):
                pt = [g.interpolate(v) for g, p in feats(sid, 'e_501_tee_j') if p.get('teekate_tekst') == kind and g.distance(road) < 300 for v in np.arange(5, g.length, 25)]
                c = np.asarray(OR.at([q_.x for q_ in pt], [q_.y for q_ in pt]), float)[:3].T; c = c[np.isfinite(c).all(1)]; ref[kind] = np.percentile(cv2.cvtColor((c[None] / 255).astype(np.float32), cv2.COLOR_RGB2LAB)[0][:, 2], [25, 50, 75]) if len(c) > 20 else None
            A_, B_ = ref['Püsikate'], ref['Kruuskate']; lim = 7.5 if A_ is None else A_[2] + 1.5 if B_ is None else (A_[1] + B_[1]) / 2; say.append('yellowness of asphalt %s, gravel %s, limit %.1f' % (None if A_ is None else A_.round(1), None if B_ is None else B_.round(1), lim))
            for a, p in feats(sid, 'e_501_tee_a'):
                if sid == 'tartu1' and p.get('tyyp_tekst') != 'Parkla' and a.area > 6000: continue  # (the runways are in tartu1_paved.js)
                if p.get('tyyp_tekst') not in ('Liiklusala', 'Parkla', 'Jalakäijate ala', 'Muu') or a.distance(road) > 150: continue
                a = a.buffer(0).intersection(road.buffer(170)).difference(lanes).buffer(-1.6).buffer(1.6)
                if a.area < 60: continue
                x0, y0, x1, y1 = a.bounds; X, Y = np.meshgrid(np.arange(x0, x1, 1.5), np.arange(y0, y1, 1.5)); m = contains_xy(a.buffer(-.8), X, Y); c = np.asarray(OR.at(X[m], Y[m]), float)[:3].T; c = c[np.isfinite(c).all(1)]
                if len(c) < 15: continue
                l = np.median(cv2.cvtColor((c[None] / 255).astype(np.float32), cv2.COLOR_RGB2LAB)[0], 0)
                if l[1] < -5: continue  # (grown over: grass on the photo)
                K['yards' if l[2] < lim or sid == 'tartu1' else 'gyards'].append(a.buffer(.6))
            for n, P in K.items():
                U = unary_union(P).simplify(.5) if P else None; T = []
                if U is None or U.is_empty: continue
                x0, y0, x1, y1 = U.bounds
                for x in range(int(x0) // 40 * 40, int(x1) + 40, 40):
                    for y in range(int(y0) // 40 * 40, int(y1) + 40, 40):
                        g = U.intersection(box(x, y, x + 40, y + 40))
                        if g.is_empty or g.area < 1: continue
                        for t3 in triangulate(g):
                            if g.contains(t3.representative_point()) and t3.area > .3: T += list(t3.exterior.coords)[:3]
                E0, N0 = round(x0), round(y0); G[n] = [E0, N0] + [v for e, no in T for v in (round((e - E0) * 2), round((no - N0) * 2))]; say.append('%s %d m2 in %d pieces, %d triangles' % (n, U.area, len(P), len(T) // 3))
        # ---- sports grounds with a surface of their own: clay courts, running tracks, sand (not grass, not asphalt)
        G.pop('sport', None); SP = []
        for a, p in feats(sid, 'e_501_tee_a'):
            if p.get('tyyp_tekst') != 'Sport' or a.distance(road) > 200 or a.area < 80: continue
            a = a.buffer(0); x0, y0, x1, y1 = a.bounds; X, Y = np.meshgrid(np.arange(x0, x1, 1), np.arange(y0, y1, 1)); m = contains_xy(a.buffer(-1.2), X, Y); c = np.asarray(OR.at(X[m], Y[m]), float)[:3].T; c = c[np.isfinite(c).all(1)]
            if len(c) < 20: continue
            l = np.median(cv2.cvtColor((c[None] / 255).astype(np.float32), cv2.COLOR_RGB2LAB)[0], 0); r = np.median(c, 0)
            if l[1] < -4: continue
            T = [v for g in (a.geoms if a.geom_type.startswith('Multi') else [a]) for t3 in triangulate(g.simplify(.4)) if g.contains(t3.representative_point()) for v in list(t3.exterior.coords)[:3]]; E0, N0 = round(x0), round(y0)
            SP.append([int(r[0]) << 16 | int(r[1]) << 8 | int(r[2]), E0, N0] + [v for e, no in T for v in (round((e - E0) * 2), round((no - N0) * 2))]); say.append('sport #%06x %d m2, %d m from the road' % (SP[-1][0], a.area, a.distance(road)))
        if SP: G['sport'] = SP
        note = '// (step 121) crops, pond outlines, rivers, streams, yards: tools/stagegeo/land.py (ETAK, orthophoto, ground model).\n'
        gp.write_js(fn, const, G, ''.join(l for l in head.splitlines(True) if 'land.py' not in l) + note); print('\n   '.join(say), flush=True)
