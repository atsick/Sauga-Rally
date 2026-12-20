"""Build src/geo/<id>.js for a stage from the Maa- ja Ruumiamet data (rebuilt 3 Dec 2026, rally step 64, as gen1-3 of step 15).

  python3 tools/stagegeo/gen_stage.py route   <dir>    GPX + ETAK roads -> <dir>/route.json (the route the page samples the LiDAR along)
  python3 tools/stagegeo/gen_stage.py build   <dir>    everything -> src/geo/<id>.js + <dir>/pts.txt (the `pts` for stages.js)

<dir>/cfg.json   {"id": "sauga5", "const": "GEO_SAUGA5", "gpx": "ss5.gpx", "title": "SS5 Metsküla - Kildu", "start": null}
<dir>/etak.json  {layer name: GeoJSON FeatureCollection in EPSG:3301}   (chrome_kit.js etak())
<dir>/dtm.json   {"rh": [cm per metre of route], "prof": [[5 cm steps per offset] per 5 m], "grid": {"E0","N0","cs","cells": [[j, i, dm]]}}
<dir>/ndsm.json  {"tops": [[E, N, h]], "can": {"I0","J0","cells": [[J, I, cover 0..1, canopy h]]}}
<dir>/roofs.json {"<feature id>": 0xRRGGBB}
ETAK layer / field names are in LAYERS / F below: CHECK them against GetCapabilities the first time (marked TO CHECK).
"""
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import geopack as gp, route as rt
from shapely.geometry import shape, LineString, Point, Polygon, MultiPolygon, box
from shapely.strtree import STRtree
from shapely.prepared import prep
from shapely.ops import unary_union

# ---------------- ETAK names (checked 4 Dec 2026 against GetCapabilities of gsavalik.envir.ee/geoserver/etak; field names TO CHECK) ----------------
LAYERS = {
    'roads': 'etak:e_501_tee_j', 'buildings': 'etak:e_401_hoone_ka', 'fences': 'etak:e_405_piire_j', 'power': 'etak:e_601_elektriliin_j',
    'still_water': 'etak:e_202_seisuveekogu_a', 'streams': 'etak:e_203_vooluveekogu_j',
    'cover': {  # layer -> COVER code (stagegeo.js COVER)
        'etak:e_303_haritav_maa_a': 1, 'etak:e_304_lage_a': 2, 'etak:e_302_ou_a': 3, 'etak:e_301_muu_kolvik_a': 9,
        'etak:e_305_puittaimestik_a': 5, 'etak:e_306_margala_a': 7, 'etak:e_307_turbavali_a': 7, 'etak:e_202_seisuveekogu_a': 8,
        'etak:e_203_vooluveekogu_a': 8,
    },
}
F = {'road_surface': 'teekate_tekst', 'road_name': 'nimetus', 'road_type': 'tyyp_tekst', 'bld_type': 'tyyp_tekst', 'bld_height': 'korgus_m',
     'fence_type': 'tyyp_tekst', 'water_name': 'nimetus', 'cover_type': 'tyyp_tekst'}   # checked on the SS5 download, 4 Dec
SKIP_ROAD = ('kergliiklus', 'jalgtee', 'trepp')      # ETAK road types here: 'Kõrvalmaantee', 'Muu tee', 'Rada' (tracks stay in)
HOUSE_WORDS = ('elamu', 'elu')                               # residential -> 'house'; else 'out'; 'vare' -> 'ruin'; 'katusealune' -> 'shelter'
BUSH_WORDS = ('põõsas',)
R_HOUSES, R_SIDE, R_GRID, R_COVER, R_TREES_NEAR, R_WALLS, R_POWER = 300, 170, 480, 300, 45, 150, 250
OFFS = [-25, -23, -21, -19, -17, -15, -14, -13, -12, -11, -10, -9, -8, -7, -6, -5, -4, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 17, 19, 21, 23, 25]

def P(d, f): return os.path.join(d, f)
def load(d, f): return json.load(open(P(d, f), encoding='utf-8'))
def load_etak(d):
    """etak.json as {layer: FC}, or every etak*.json in <dir> as saved from the WFS links (one FeatureCollection each, several
    layers mixed: the layer is the feature id's prefix)"""
    out = {}
    for fn in sorted(os.listdir(d)):
        if not (fn.startswith('etak') and fn.endswith('.json')): continue
        D = load(d, fn)
        if D.get('type') != 'FeatureCollection':
            for k, v in D.items(): out.setdefault(k, {'type': 'FeatureCollection', 'features': []})['features'] += v['features']
            continue
        for f in D['features']:
            layer = 'etak:' + str(f.get('id', '')).split('.')[0]
            out.setdefault(layer, {'type': 'FeatureCollection', 'features': []})['features'].append(f)
    return out
def feats(E, layer): return (E.get(layer) or {}).get('features', [])
def prop(f, k, dflt=''): v = (f.get('properties') or {}).get(k); return dflt if v is None else v
def lines_of(g):
    g = shape(g); return [list(g.coords)] if g.geom_type == 'LineString' else [list(x.coords) for x in getattr(g, 'geoms', [])]

# ---------------- step 1: the route ----------------
def step_route(d):
    C = load(d, 'cfg.json'); E = load_etak(d)
    gpx = rt.clean_gpx(P(d, C['gpx']))
    lines = []
    for f in feats(E, LAYERS['roads']):
        t = str(prop(f, F['road_type'])).lower()
        if any(w in t for w in SKIP_ROAD): continue
        for L in lines_of(f['geometry']): lines.append((f.get('properties') or {}, [(p[0], p[1]) for p in L]))
    G = rt.build_graph(lines)
    path, used = rt.chain(gpx, G)
    line = LineString(path).simplify(0.25)
    R = rt.report(path, gpx)
    print('route: %.0f m, %d points; GPX to route max %.1f m mean %.1f m; route to GPX max %.1f m' % (R['length'], len(line.coords), R['gpx_to_path_max'], R['gpx_to_path_mean'], R['path_to_gpx_max']))
    names = []
    for li in used:
        n = lines[li][0].get(F['road_name']) or ''
        if n and (not names or names[-1] != n): names.append(n)
    print('roads along it:', ' > '.join(names))
    json.dump({'EN': [[round(x, 2), round(y, 2)] for x, y in line.coords], 'offs': OFFS, 'step': 5, 'gridR': R_GRID, 'gridCs': 10,
               'roads': names}, open(P(d, 'route.json'), 'w'))

# ---------------- step 2: everything else ----------------
def min_rects(poly, maxn=3):
    """a footprint as 1-3 rectangles: its smallest turned rectangle, or split in two (an L) when that fills it better"""
    poly = poly.buffer(0)
    r = poly.minimum_rotated_rectangle
    if poly.area / max(r.area, 1e-6) > 0.83 or maxn == 1: return [r]
    best = None
    c = list(r.exterior.coords)[:4]
    for a, b in ((c[0], c[1]), (c[1], c[2])):  # cut across each axis at the footprint's corners
        ux, uy = b[0] - a[0], b[1] - a[1]; L = math.hypot(ux, uy); ux, uy = ux / L, uy / L
        for v in poly.exterior.coords:
            t = (v[0] - a[0]) * ux + (v[1] - a[1]) * uy
            if t < 2 or t > L - 2: continue
            far = 1e4; cx, cy = a[0] + ux * t, a[1] + uy * t
            half = Polygon([(cx - uy * far, cy + ux * far), (cx + uy * far, cy - ux * far), (cx + uy * far - ux * far, cy - ux * far - uy * far), (cx - uy * far - ux * far, cy + ux * far - uy * far)])
            p1, p2 = poly.intersection(half), poly.difference(half)
            if p1.is_empty or p2.is_empty or p1.area < 6 or p2.area < 6: continue
            rr = [p1.minimum_rotated_rectangle, p2.minimum_rotated_rectangle]
            fill = poly.area / unary_union(rr).area if unary_union(rr).area else 0
            if not best or fill > best[0]: best = (fill, rr)
    if best and best[0] > poly.area / r.area + 0.05: return best[1][:maxn]
    return [r]

def rect_tuple(r, toxz):
    c = list(r.exterior.coords)[:4]
    pts = [toxz(*p) for p in c]
    e1 = (pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]); e2 = (pts[2][0] - pts[1][0], pts[2][1] - pts[1][1])
    w, dd = math.hypot(*e1), math.hypot(*e2)
    if dd > w: e1, e2, w, dd = e2, e1, dd, w                    # w = the long side
    cx = sum(p[0] for p in pts) / 4; cz = sum(p[1] for p in pts) / 4
    rot = math.atan2(-e1[1], e1[0])                              # houses.js: local x along (cos rot, -sin rot)
    return cx, cz, rot, w, dd

def road_fixes(C, E, EN, rh, prof, offs, step):
    """(step 96, Rally Tartu) cfg 'bridges': true -> where a stream or river (ETAK e_203) crosses the route, the 1 m ground model has no
    bridge deck, only the bed: the road is lifted onto a straight line between the highest ground within 30 m either side (lift only).
    cfg 'ease': [[s0, s1], ...] -> a bank too steep to drive (a LiDAR line cutting across a slope) is spread smoothly over s0..s1.
    The ground within 8 m of the centre moves with the road (a causeway / a cut ramp); further out it keeps its height."""
    rh = list(rh); n = len(rh); orig = list(rh)
    R = LineString(EN)
    if C.get('bridges'):
        xs = set()
        for lay in ('etak:e_203_vooluveekogu_j', 'etak:e_203_vooluveekogu_a'):
            for f in feats(E, lay):
                g = shape(f['geometry'])
                if not g.intersects(R): continue
                x = g.intersection(R)
                for p in getattr(x, 'geoms', [x]): xs.add(round(R.project(p.centroid)))
        for sc in sorted(xs):
            a0, a1 = max(0, sc - 30), min(n - 1, sc + 30)
            if a1 - a0 < 10: continue
            la = max(range(a0, sc + 1), key=lambda k: rh[k]); lb = max(range(sc, a1 + 1), key=lambda k: rh[k])
            if lb <= la: continue
            lift = 0
            for k in range(la, lb + 1):
                line = rh[la] + (rh[lb] - rh[la]) * (k - la) / (lb - la)
                if line > rh[k]: lift = max(lift, line - rh[k]); rh[k] = round(line)
            if lift > 80: print('  bridge at %d m: road lifted up to %.1f m (%d..%d)' % (sc, lift / 100, la, lb))
    for s0, s1 in C.get('ease', []):
        a, b = rh[s0], rh[s1]
        for k in range(s0, s1 + 1):
            t = (k - s0) / (s1 - s0); rh[k] = round(a + (b - a) * t * t * (3 - 2 * t))
        print('  eased %d..%d m: %.1f -> %.1f m' % (s0, s1, a / 100, b / 100))
    for r, row in enumerate(prof): # (prof: 5 cm steps relative to the road height at that 5 m row)
        k = min(n - 1, r * step); d = (rh[k] - orig[k]) / 5
        if abs(d) < 0.5: continue
        for j, o in enumerate(offs):
            if abs(o) > 8: row[j] = round(row[j] - d)
    return rh

def step_build(d, root):
    C = load(d, 'cfg.json'); E = load_etak(d); RT = load(d, 'route.json'); DTM = load(d, 'dtm.json'); ND = load(d, 'ndsm.json')
    roofs = load(d, 'roofs.json') if os.path.exists(P(d, 'roofs.json')) else {}
    from pyproj import Transformer
    toLL = Transformer.from_crs(3301, 4326, always_xy=True)
    EN = RT['EN']; road = LineString(EN)
    lon0, lat0 = toLL.transform(*EN[0])
    def toxz(E_, N_):
        lo, la = toLL.transform(E_, N_); return gp.game_xz(la, lo, lat0, lon0)
    # the frame: the quadratic map both ways, fitted on a 250 m lattice over the box (mm-accurate over ~10 km)
    x0, y0, x1, y1 = road.buffer(R_GRID + 100).bounds
    c = (round((x0 + x1) / 200) * 100, round((y0 + y1) / 200) * 100)
    samp = []
    for e in range(int(x0), int(x1) + 1, 250):
        for n in range(int(y0), int(y1) + 1, 250): samp.append((e, n) + tuple(toxz(e, n)))
    q = gp.fit_q(samp, c)
    err = 0
    for e, n, x, z in samp[::7]:
        ee, nn = (e - c[0]) / 1000, (n - c[1]) / 1000; t = [1, ee, nn, ee * ee, ee * nn, nn * nn]
        err = max(err, math.hypot(sum(q[0][k] * t[k] for k in range(6)) - x, sum(q[1][k] * t[k] for k in range(6)) - z))
    print('frame: centre', c, 'quadratic map error max %.4f m' % err)
    def toEN_xz(x, z):
        xx, zz = x / 1000, z / 1000; t = [1, xx, zz, xx * xx, xx * zz, zz * zz]
        return (sum(q[2][k] * t[k] for k in range(6)), sum(q[3][k] * t[k] for k in range(6)))
    rxz = []; pts = []
    for (e, n), hcm in zip(EN, [None] * len(EN)):
        x, z = toxz(e, n); rxz += [round(x, 2), round(z, 2)]
    # heights at the route points for stages.js pts (from rh, per metre of the national grid)
    rh = DTM['rh']; acc = 0
    if C.get('bridges') or C.get('ease'): rh = road_fixes(C, E, EN, rh, DTM['prof'], RT['offs'], RT['step'])
    for k, (e, n) in enumerate(EN):
        if k: acc += math.dist(EN[k - 1], EN[k])
        lo, la = toLL.transform(e, n); h = rh[min(len(rh) - 1, round(acc))] / 100
        pts.append([round(la, 6), round(lo, 6), round(h, 2)])
    G = {'q': q, 'c': list(c), 'rxz': rxz, 'rh': gp.pack_rh_int(rh), 'prof': {'step': RT['step'], 'offs': RT['offs'], 'v': gp.pack_prof_int(DTM['prof'])}}
    g = DTM['grid']
    G['grid'] = gp.pack_grid(g['E0'], g['N0'], g['cs'], {(j, i): dm / 10 for j, i, dm in g['cells']})
    # forest cover 16 m
    ca = ND['can']; byj = {}
    # (step 92) the height-above-ground model includes the roofs: a 16 m cell whose centre is on a building is not forest (ERM at Raadi,
    # 22 600 m2, grew a wood on its roof; the town's big blocks would too)
    _bt = STRtree([shape(f['geometry']) for f in feats(E, LAYERS['buildings'])])
    def _roof(J, I):
        p = Point(I * 16 + 8, J * 16 + 8); return any(_bt.geometries[k].contains(p) for k in _bt.query(p))
    ca['cells'] = [c for c in ca['cells'] if not _roof(c[0], c[1])]
    for J, I, cov, h in ca['cells']: byj.setdefault(J, {})[I] = gp.can_char(cov, h)
    rows = []
    for J in sorted(byj):
        cols = sorted(byj[J]); i0 = cols[0]; s = ''.join(byj[J].get(i, gp.ALPH[0]) for i in range(i0, cols[-1] + 1))
        rows.append(gp.pack_can_row(J - ca['J0'], i0 - ca['I0'], s))
    G['can'] = {'cs': 16, 'J0': ca['J0'], 'I0': ca['I0'], 'rows': rows}
    # land cover 6 m: ETAK polygons -> cells within R_COVER of the road
    near = prep(road.buffer(R_COVER))
    polys = []
    for layer, code in LAYERS['cover'].items():
        for f in feats(E, layer):
            g2 = shape(f['geometry']).buffer(0); cd = code
            if code == 5 and any(w in str(prop(f, F['cover_type'])).lower() for w in BUSH_WORDS): cd = 6
            if not g2.is_empty and near.intersects(g2): polys.append((prep(g2), cd, g2))
    tree = STRtree([p[2] for p in polys])
    cs = 6; E0 = math.floor(x0 / cs) * cs; N0 = math.floor(y0 / cs) * cs; crow = []
    for j in range(0, int((y1 - N0) / cs) + 1):
        line_codes = []; i0 = None
        for i in range(0, int((x1 - E0) / cs) + 1):
            pt = Point(E0 + (i + 0.5) * cs, N0 + (j + 0.5) * cs)
            if not near.contains(pt): 
                if i0 is not None: line_codes.append(-1)
                continue
            code = -1
            for k in tree.query(pt):
                if polys[k][0].contains(pt): code = polys[k][1]; break
            if i0 is None: i0 = i
            line_codes.append(code)
        while line_codes and line_codes[-1] == -1: line_codes.pop()
        if i0 is not None and line_codes: crow.append(gp.pack_cover_row(j, i0, line_codes))
    G['cover'] = {'E0': E0, 'N0': N0, 'cs': cs, 'rows': crow}
    # buildings within R_HOUSES
    bl = []
    for f in feats(E, LAYERS['buildings']):
        g2 = shape(f['geometry']).buffer(0)
        if g2.is_empty or road.distance(g2) > R_HOUSES: continue
        t = str(prop(f, F['bld_type'])).lower()
        kind = 'ruin' if 'vare' in t or 'vundament' in t else 'shelter' if 'katusealune' in t else 'house' if any(w in t for w in HOUSE_WORDS) else 'out'
        hgt = float(prop(f, F['bld_height'], 0) or 0); fid = str(f.get('id', ''))
        if fid in C.get('drop', []): continue  # (step 92) a landmark drawn by the game itself (cfg 'drop': ETAK ids), e.g. ERM on Tartu SS1
        roof = int(roofs.get(fid, -1)) if fid in roofs else 0x7a6a5e
        parts = list(g2.geoms) if isinstance(g2, MultiPolygon) else [g2]
        for part in parts:
            for r in min_rects(part):
                x, z, rot, w, dd = rect_tuple(r, toxz)
                if w < 2 or dd < 2: continue
                bl.append([round(x, 2), round(z, 2), round(rot, 4), round(w, 2), round(dd, 2), round(hgt, 1), kind, roof, -1, '', round(part.area)])
    if C.get('share'):  # (step 73) a building group shared with another stage, as that stage has it (SS1's start house, barns, sheds:
        # his photo look, 'start' kind, paints): the map-data buildings within r of the centre are replaced by them
        SH = json.load(open(os.path.join(d, C['share']), encoding='utf-8')); cE, cN = SH['centre']
        bl = [b for b in bl if math.dist(toEN_xz(b[0], b[1]), (cE, cN)) > SH['r']]
        for o in SH['houses']:
            x, z = toxz(o['E'], o['N']); x2, z2 = toxz(o['E'] + o['dirE'] * 10, o['N'] + o['dirN'] * 10)
            h = list(o['h']); h[0], h[1], h[2] = round(x, 2), round(z, 2), round(math.atan2(-(z2 - z), x2 - x), 4); bl.append(h)
    if C.get('start'):  # the start house (cfg 'start': [E, N]): that building becomes the 'start' kind
        sx, sz = toxz(*C['start']); b = min(bl, key=lambda h: math.hypot(h[0] - sx, h[1] - sz)); b[9] = 'start'
    G['houses'] = bl
    # single trees: every top near the road, and in the open farther out (not where the forest cover is thick)
    bpoly = STRtree([shape(f['geometry']).buffer(0.5) for f in feats(E, LAYERS['buildings'])])
    plines = [LineString(L) for f in feats(E, LAYERS['power']) for L in lines_of(f['geometry'])]
    ptree = STRtree(plines) if plines else None
    canopy = {(J, I): cov for J, I, cov, h in ca['cells']}
    # far out (> R_TREES_NEAR) only the trees standing in the open: forest is drawn from the canopy cells (can), as on SS1-SS4
    fpolys = [shape(f['geometry']).buffer(0) for f in feats(E, 'etak:e_305_puittaimestik_a') if 'mets' in str(prop(f, F['cover_type'])).lower()]
    fpolys = [g for g in fpolys if not g.is_empty and road.distance(g) < R_HOUSES]
    forest = prep(unary_union(fpolys)) if fpolys else None
    tr = []
    for e, n, h in ND['tops']:
        p = Point(e, n); dr = road.distance(p)
        if dr > R_HOUSES: continue
        if dr > R_TREES_NEAR and (canopy.get((math.floor(n / 16), math.floor(e / 16)), 0) > 0.35 or (forest is not None and forest.contains(p))): continue
        if any(bpoly.geometries[k].contains(p) for k in bpoly.query(p)): continue
        if ptree is not None and any(ptree.geometries[k].distance(p) < 4 for k in ptree.query(p.buffer(4))): continue
        x, z = toxz(e, n); tr.append((x, z, h))
    G['trees'] = gp.pack_trees(tr)
    # fences and stone walls
    walls = []
    for f in feats(E, LAYERS['fences']):
        t = str(prop(f, F['fence_type'])).lower(); kind = 'stone' if 'kivi' in t else 'wall' if ('müür' in t or 'sein' in t) else 'plank'
        for L in lines_of(f['geometry']):
            if road.distance(LineString(L)) > R_WALLS: continue
            walls.append([kind] + [round(v, 2) for p in L for v in toxz(*p)])
    G['walls'] = walls
    # power lines: a pole every ~45 m along each line
    poles = []
    for L in plines:
        if road.distance(L) > R_POWER: continue
        n = max(1, round(L.length / 45)); run = []
        for k in range(n + 1): pp = L.interpolate(L.length * k / n); run += [round(v, 2) for v in toxz(pp.x, pp.y)]
        poles.append(run)
    G['poles'] = poles
    # water: named or bigger ones as traced lakes, small ones as round ponds
    ponds, lakes = [], []
    for f in feats(E, LAYERS['still_water']):
        g2 = shape(f['geometry']).buffer(0)
        if g2.is_empty or road.distance(g2) > R_HOUSES: continue
        part = max(g2.geoms, key=lambda a: a.area) if isinstance(g2, MultiPolygon) else g2
        if part.area < 1500:
            cc = part.centroid; x, z = toxz(cc.x, cc.y); ponds.append([round(x, 1), round(z, 1), round(math.sqrt(part.area / math.pi), 1)])
        else:
            ring = list(part.simplify(1.0).exterior.coords)[:-1]
            ll = [[round(la, 6), round(lo, 6)] for lo, la in (toLL.transform(*p) for p in ring)]
            lakes.append({'name': prop(f, F['water_name']) or 'Tiik', 'll': ll})
    G['ponds'] = ponds; G['lakes'] = lakes
    # side roads: ETAK roads within R_SIDE, not the route itself, every 6 m
    side = []; rb = road.buffer(3.5)
    for f in feats(E, LAYERS['roads']):
        t = str(prop(f, F['road_type'])).lower()
        if any(w in t for w in SKIP_ROAD): continue
        for L in lines_of(f['geometry']):
            ls = LineString(L).difference(rb)
            for part in (list(ls.geoms) if hasattr(ls, 'geoms') else [ls]):
                if part.is_empty or part.length < 12 or road.distance(part) > R_SIDE: continue
                n = max(1, round(part.length / 6)); xs = []
                for k in range(n + 1): pp = part.interpolate(part.length * k / n); xs += [round(v, 1) for v in toxz(pp.x, pp.y)]
                side.append([prop(f, F['road_surface']) or 'Pinnas', prop(f, F['road_name']) or ''] + xs)
    G['side'] = side
    out = os.environ.get('GEO_OUT') or os.path.join(root, 'src', 'geo', C['id'] + '.js')
    gp.write_js(out, C['const'], G, '// %s from open data (Maa- ja Ruumiamet): ETAK topography, the 1 m LiDAR ground and surface models, orthophoto roof colours.\n'
                '// Generated by tools/stagegeo/gen_stage.py; decoded by stagegeo.js geoDecode. Source: "Maa- ja Ruumiamet %s".' % (C['title'], C.get('year', '2026')))
    open(P(d, 'pts.txt'), 'w').write(',\n'.join(json.dumps(p) for p in pts))
    print('wrote', out, os.path.getsize(out) // 1024, 'KB: houses %d, trees %d, walls %d, power lines %d, ponds %d, lakes %d, side roads %d' % (len(bl), len(tr), len(walls), len(poles), len(ponds), len(lakes), len(side)))

if __name__ == '__main__':
    cmd, d = sys.argv[1], sys.argv[2]
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
    {'route': lambda: step_route(d), 'build': lambda: step_build(d, root)}[cmd]()
