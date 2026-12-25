"""python3 tools/stagegeo/verify.py <work dir> [stage ids...] (step 120): every stage AS THE GAME BUILDS IT against freshly fetched open data,
the way the Chase project checks its towns. <work dir> holds dump/<id>.json (worlddump.mjs), etak/<id>.<layer>.json, ndsm/, dtm/, cir/
(verify_fetch.py) and lod2/*.obj. Prints a report per stage and writes <work dir>/report/<id>.json.

  road line   the driven centre line to the nearest ETAK road axis            surface  ETAK teekate against the stage's surfaces
  width       ETAK laius against the game road                                heights  the 1 m ground model against road and roadside
  buildings   ETAK footprints drawn / missing / no longer on the map; ridge height against the laser (nDSM); roof shape against LOD2
  trees       forest and open land where the laser has them; conifer / leaf tree against the leaf-off spring infrared photo
  things      signs, bus stops, bridges, railways, masts, chimneys, water"""
import json, math, os, sys, glob, collections
import numpy as np, rasterio
from shapely.geometry import LineString, Point, Polygon, shape
from shapely.strtree import STRtree
from shapely.ops import unary_union
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
W = sys.argv[1]; IDS = sys.argv[2:] or [os.path.basename(f)[:-5] for f in sorted(glob.glob(W + '/dump/*.json'))]
os.makedirs(W + '/report', exist_ok=True)

class Rasters:
    """point samples from a folder of GeoTIFFs"""
    def __init__(s, d):
        s.f = [(r.bounds, r) for r in (rasterio.open(p) for p in sorted(glob.glob(d + '/*.tif')))]; s.c = collections.OrderedDict()
    def at(s, E, N, fill=np.nan):
        E, N = np.asarray(E, float), np.asarray(N, float); out = None
        for k, (b, r) in enumerate(s.f):
            m = (E >= b.left) & (E < b.right) & (N > b.bottom) & (N <= b.top)
            if not m.any(): continue
            if k not in s.c:
                s.c[k] = r.read();
                if len(s.c) > (3 if r.count == 3 else 12): s.c.popitem(last=False)
            a = s.c[k]; i = ((E[m] - b.left) / r.res[0]).astype(int).clip(0, r.width - 1); j = ((b.top - N[m]) / r.res[1]).astype(int).clip(0, r.height - 1)
            if out is None: out = np.full((r.count,) + E.shape, fill, float)
            v = a[:, j, i].astype(float); v[(v < -500) | (v > 1e5)] = np.nan; out[:, m] = v
        return out

def runs(S, bad, gap=20, least=10):
    r = []
    for s, v in zip(S, bad):
        if v is None or v is False: continue
        if r and s - r[-1][1] <= gap and (v == r[-1][2] or not isinstance(v, str)): r[-1][1] = s; r[-1][2] = v if isinstance(v, str) else max(v, r[-1][2])
        else: r.append([s, s, v])
    return [q for q in r if q[1] - q[0] >= least]

def main():
    ND, DT, CI = Rasters(W + '/ndsm'), Rasters(W + '/dtm'), Rasters(W + '/cir')
    for sid in IDS:
        G = json.load(open(f'{W}/dump/{sid}.json')); rep = {'id': sid, 'name': G['name']}
        def lay(n):
            p = f'{W}/etak/{sid}.{n}.json'
            return [(shape(f['geometry']), f['properties']) for f in json.load(open(p))] if os.path.exists(p) else []
        S = np.array([r[0] for r in G['road']]); E = np.array([r[1] for r in G['road']]); N = np.array([r[2] for r in G['road']]); H = np.array([r[3] for r in G['road']])
        fin = G['finishS']; use = S <= fin + 60; line = LineString(np.c_[E, N][use])
        print(f"\n===== {sid} {G['name']}  {fin/1000:.2f} km")
        # ---- road line, surface, width
        rd = [(g, p) for g, p in lay('e_501_tee_j')]; T = STRtree([g for g, _ in rd]); dist, sur, wid, lvl, nam = [], [], [], [], []
        for k in np.nonzero(use)[0]:
            p = Point(E[k], N[k]); a, b = max(0, k - 1), min(len(E) - 1, k + 1); h = math.atan2(N[b] - N[a], E[b] - E[a]); best = None
            for q in T.query(p.buffer(25)):
                g, pr = rd[q]; d = g.distance(p)
                if d > 25: continue
                s0 = g.project(p); u, v = g.interpolate(max(0, s0 - 2)), g.interpolate(min(g.length, s0 + 2)); t = math.atan2(v.y - u.y, v.x - u.x); da = abs((t - h + math.pi / 2) % math.pi - math.pi / 2)
                c = d + 6 * min(da, 0.8)
                if best is None or c < best[0]: best = (c, d, pr)
            dist.append(best[1] if best else 25); pr = best[2] if best else {}
            sur.append(pr.get('teekate_tekst')); wid.append(float(pr.get('laius') or 0)); nam.append(pr.get('nimetus') or '')
        dist = np.array(dist); su = S[use]
        rep['road_mean'], rep['road_max'] = round(float(dist.mean()), 2), round(float(dist.max()), 1)
        off = runs(su, [float(d) if d > 2.5 else None for d in dist])
        print('ROAD LINE mean %.2f m, max %.1f m; >2.5 m off: %s' % (dist.mean(), dist.max(), ['%d-%d (%.1f)' % tuple(q) for q in off]))
        gs = lambda s: [n for a, n in G['surfaces'] if a <= s][-1]
        hard = {'Püsikate': 'tarmac', 'Kivi': 'tarmac'}
        wrong = runs(su, [f'game {gs(s)} / map {t}' if t and (hard.get(t, 'gravel') == 'tarmac') != (gs(s) == 'tarmac') else None for s, t in zip(su, sur)], gap=10, least=25)
        rep['surface_wrong'] = wrong; print('SURFACE wrong:', ['%d-%d %s' % tuple(q) for q in wrong], dict(collections.Counter(sur)))
        wid = np.array(wid); ww = wid[wid > 0]
        rep['width_map'] = [round(float(v), 1) for v in (ww.min(), np.median(ww), ww.max())]; rep['width_game'] = 2 * G['halfW']
        wr = []
        for s, v in zip(su, wid):
            if wr and wr[-1][2] == v: wr[-1][1] = s
            else: wr.append([s, s, v])
        rep['widths'] = [[int(a), int(b), v] for a, b, v in wr if b - a > 150]
        print('WIDTH game %.1f m, map min/median/max %s; mean difference %.1f' % (2 * G['halfW'], rep['width_map'], float(np.mean(2 * G['halfW'] - ww))))
        # ---- heights
        z = DT.at(E, N)[0]; d = H - z; ok = ~np.isnan(d) & use
        rep['height'] = [round(float(np.nanmedian(d[ok])), 2), round(float(np.nanpercentile(np.abs(d[ok]), 95)), 2), round(float(np.nanmax(np.abs(d[ok]))), 1)]
        print('ROAD HEIGHT game-ground median %.2f, 95%% within %.2f, worst %.1f m; >0.6 m: %s' % (*rep['height'], ['%d-%d (%.1f)' % tuple(q) for q in runs(S, [float(v) if o and abs(v) > 0.6 else None for v, o in zip(d, ok)], least=0)]))
        OF = [-60, -40, -30, -20, -12, -8, 8, 12, 20, 30, 40, 60]; tx = np.gradient(E); tn = np.gradient(N); l = np.hypot(tx, tn); tx, tn = tx / l, tn / l; sd = []
        for c, o in enumerate(OF):
            zz = DT.at(E + tn * o, N - tx * o)[0]; sd.append(np.array([r[4 + c] for r in G['road']]) - zz)
        sd = np.array(sd)[:, use]; rep['side_height'] = [round(float(np.nanpercentile(np.abs(q), 95)), 2) for q in sd]
        print('SIDE HEIGHT 95% within, at', dict(zip(OF, rep['side_height'])))
        # ---- buildings
        bl = [(g.buffer(0), p) for g, p in lay('e_401_hoone_ka') if line.distance(g) < 300]
        real = [(g, p) for g, p in bl if p['tyyp_tekst'] not in ('Vundament', 'Vare')]
        def rect(h):
            c, s = math.cos(h['ang']), math.sin(h['ang']); return Polygon([(h['E'] + c * a * h['w'] / 2 - s * b * h['d'] / 2, h['N'] + s * a * h['w'] / 2 + c * b * h['d'] / 2) for a, b in ((1, 1), (1, -1), (-1, -1), (-1, 1))])
        HR = [rect(h) for h in G['houses']]; TH = STRtree(HR); TB = STRtree([g for g, _ in bl]); miss, extra = [], []
        for g, p in real:
            hit = sum(HR[k].intersection(g).area for k in TH.query(g))
            if g.area > 12 and hit < 0.4 * g.area: miss.append((round(line.project(g.centroid)), round(line.distance(g)), round(g.area), p['tyyp_tekst'][:12], p.get('ads_lahiaadress') or ''))
        for h, r in zip(G['houses'], HR):
            hit = [(bl[k][0].intersection(r).area, k) for k in TB.query(r)]; a, k = max(hit, default=(0, -1))
            if a < 0.25 * r.area and line.distance(r) < 280: extra.append((round(line.project(r.centroid)), round(line.distance(r)), round(r.area), h['kind'], h['E'], h['N']))
        miss.sort(); extra.sort(); rep.update(buildings_map=len(real), buildings_game=len(HR), missing=miss, extra=extra)
        print('BUILDINGS map %d, game pieces %d; MISSING %d (within 60 m: %s); NOT ON MAP %d: %s' % (len(real), len(HR), len(miss), [m for m in miss if m[1] < 60][:25], len(extra), extra[:14]))
        # ridge height against the laser, 95th percentile inside the footprint
        dh = []
        for h, r in zip(G['houses'], HR):
            x0, y0, x1, y1 = r.bounds; q = r.buffer(-0.7)
            if q.is_empty or q.area < 15: continue
            X, Y = np.meshgrid(np.arange(x0 + .5, x1, 1), np.arange(y0 + .5, y1, 1)); from shapely import contains_xy
            m = contains_xy(q, X, Y); v = ND.at(X[m], Y[m]) if m.sum() > 4 else None
            if v is None: continue
            v = v[0][~np.isnan(v[0])]; v = v[v > 1.5]
            if len(v) < 5: continue
            k = h['kind']; hh = 0.5 + (h['h'] if k not in ('town', 'flats') or h.get('rk') else h['floors'] * 3.2 + .5 if k == 'town' else h['floors'] * 2.9)
            rh = h.get('rh'); rh = rh if rh is not None else h['d'] * .8 if k == 'start' else 0.9 + min(h['d'], 16) * .13 if k == 'town' else 1.2 + h['d'] * .16 if k == 'flats' else 1.4 + h['d'] * .28
            dh.append((hh + rh - np.percentile(v, 93), r.area, line.distance(r), h['E'], h['N'], k))
        a = np.array([q[0] for q in dh]); rep['ridge'] = [round(float(np.median(a)), 2), round(float(np.percentile(np.abs(a), 90)), 2), int((np.abs(a) > 2).sum()), len(a)]
        print('RIDGE HEIGHT game-laser median %.2f, 90%% within %.2f; off by >2 m: %d of %d' % tuple(rep['ridge']), [(round(float(q[0]), 1), round(q[1]), round(q[2]), q[5]) for q in sorted(dh, key=lambda q: -abs(q[0]) * (q[2] < 60))[:8]])
        rep['ridge_bad'] = [[round(float(v), 1) for v in q[:5]] + [q[5]] for q in dh if abs(q[0]) > 2]
        # ---- trees
        Tn = [t for t in G['trees'] if line.distance(Point(t[0], t[1])) < 60]
        if Tn:
            te, tn_, th, tk = map(np.array, zip(*Tn)); mx = np.nanmax([ND.at(te + a, tn_ + b)[0] for a in (-1, 0, 1) for b in (-1, 0, 1)], 0)
            rep['trees_near'] = len(te); rep['trees_nothing_there'] = round(float((mx < 2).mean()), 3)
            v = [CI.at(te + a, tn_ + b) for a in (-1, 0, 1) for b in (-1, 0, 1)]; v = np.nanmean(v, 0); ok = (th > 5) & ~np.isnan(v[0])
            con = ((v[0] - v[1]) / (v[0] + v[1] + 1) > 0.30) & (v[1] < 85); gc = tk < 2 # (evergreens: bright in infrared, dark in red, in a photo from before the leaves; calibrated on 507 surveyed stands)
            rep['conifer_map'], rep['conifer_game'], rep['kind_right'] = (round(float(v), 2) for v in (con[ok].mean(), gc[ok].mean(), (con[ok] == gc[ok]).mean()))
            print('TREES within 60 m %d; nothing there on the laser %.1f%%; conifers photo %.0f%% game %.0f%%, same kind %.0f%%' % (len(te), 100 * rep['trees_nothing_there'], *(100 * rep[k] for k in ('conifer_map', 'conifer_game', 'kind_right'))))
        # ---- other things beside the road
        def near(n, R, f=lambda p: True, txt=lambda p: p.get('tyyp_tekst')): return sorted((round(line.project(g.centroid if g.distance(line) > 0 else g.intersection(line).centroid)), round(line.distance(g)), txt(p) or '') for g, p in lay(n) if f(p) and line.distance(g) < R)
        rep['things'] = {'towers': near('e_402_korgrajatis_p', 300), 'bridges': near('e_505_liikluskorralduslik_rajatis_ka', 30) + near('e_505_liikluskorralduslik_rajatis_j', 15), 'rail': near('e_502_roobastee_j', 200),
                         'streams': near('e_203_vooluveekogu_j', .1, lambda p: (p.get('laius') or 0) >= 20, lambda p: '%s w%s' % (p.get('nimetus') or '-', p.get('laius_tekst') or p.get('laius'))),
                         'rivers': near('e_203_vooluveekogu_a', 60, txt=lambda p: p.get('nimetus')), 'lakes': near('e_202_seisuveekogu_a', 100, txt=lambda p: '%s' % (p.get('nimetus') or '-'))}
        for k, v in rep['things'].items(): print(k.upper(), v[:30])
        print('GAME geo', G['geo'], 'river', G['river'] and {k: G['river'].get(k) for k in ('s', 'name', 'w', 'rail')})
        json.dump(rep, open(f'{W}/report/{sid}.json', 'w'), ensure_ascii=False, default=float)
if __name__ == '__main__': main()
