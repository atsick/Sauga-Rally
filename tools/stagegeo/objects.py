"""python3 tools/stagegeo/objects.py [ids...]: the roadside objects of the stages from open data (step 74), in map coordinates (L-EST97),
into src/geo/objects.js (one entry per stage id; world.js places them on the stage road through the stage's geo frame):
  signs     [E, N, side, kind, text]: 'village' name signs (EHAK villages), 571 'asula' / 572 'asulaEnd' (EHAK tiheasustus), 'bus' 541a +
            the stop's name (Transpordiamet's stops within 35 m), side +1 left / -1 right of the direction of travel
  stones    [E, N, size m, 1 = a pile]: ETAK e_101_kivi_p within 40 m ('Üksik kivi' a boulder, 'Kivihunnik' a pile of field stones)
  trafo     [E, N]: ETAK e_602_tehnopaigaldis_p 'Trafo' within 60 m (a pole-mounted transformer on two poles)
  culverts  [E1, N1, E2, N2]: ETAK e_206_truup_j with an end within 14 m of the road (the concrete pipe ends in the ditches)
Fetches what it needs from gsavalik.envir.ee (WFS); route lines from stages.js pts (/tmp/stagepts.json, see the step-74 NOTES)."""
import json, os, sys, urllib.request
from pyproj import Transformer
from shapely.geometry import LineString, Point, shape
T = Transformer.from_crs(4326, 3301, always_xy=True)
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
WFS = 'https://gsavalik.envir.ee/geoserver/wfs?service=WFS&version=1.0.0&request=GetFeature&outputFormat=application/json&srsName=EPSG:3301'
def wfs(layers, bb):
    u = WFS + '&bbox=%d,%d,%d,%d&typeName=%s' % (bb + (','.join(layers),))
    return json.loads(urllib.request.urlopen(u, timeout=300).read())['features']
ST = json.load(open('/tmp/stagepts.json')); want = sys.argv[1:] or [s['id'] for s in ST]
out_path = os.path.join(root, 'src', 'geo', 'objects.js')
OBJ = {}
if os.path.exists(out_path):
    t = open(out_path, encoding='utf-8').read(); OBJ = json.loads(t[t.index('{'):t.rindex('}') + 1])
for S in ST:
    if S['id'] not in want: continue
    R = LineString([T.transform(p[1], p[0]) for p in S['pts']]); L = R.length
    x0, y0, x1, y1 = R.buffer(400).bounds; bb = (x0, y0, x1, y1)
    def side_of(p):
        s = R.project(p); a = R.interpolate(max(0, s - 3)); b = R.interpolate(min(L, s + 3))
        return 1 if ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) > 0 else -1
    def at_s(s, side, off=6.0):  # a point `off` m beside the road at s (the sign's spot; world.js snaps it back to the road)
        a = R.interpolate(max(0, s - 3)); b = R.interpolate(min(L, s + 3)); l = a.distance(b) or 1; ux, uy = (b.x - a.x) / l, (b.y - a.y) / l
        p = R.interpolate(s); return [round(p.x - uy * off * side, 1), round(p.y + ux * off * side, 1)]
    signs = []
    def crossings(feats):
        ev = []
        for f in feats:
            g = shape(f['geometry']).buffer(0); I = R.intersection(g)
            for p in getattr(I, 'geoms', [I]):
                if p.is_empty or p.length < 25: continue
                a, b = sorted((R.project(p.interpolate(0)), R.project(p.interpolate(p.length)))); ev.append((a, b, f['properties'].get('nimi') or ''))
        return sorted(ev)
    dense = crossings(wfs(['baasandmed:ehak_tiheasustus'], bb))
    for a, b, nm in crossings(wfs(['baasandmed:ehak_asustus'], bb)):
        nm = nm.replace(' küla', '').replace(' linn', '').replace(' alevik', '').replace(' alev', '')
        if a > 30 and not any(abs(a - d[0]) < 80 for d in dense): signs.append([round(a + 8)] + [-1, 'village', nm])
    # (step 93) one town limit where the road runs along its edge: pieces of the same place closer than 150 m are one stretch, a corner clipped under 60 m none
    mg = []
    for a, b, nm in dense:
        if mg and mg[-1][2] == nm and a - mg[-1][1] < 150: mg[-1][1] = max(mg[-1][1], b)
        else: mg.append([a, b, nm])
    dense = [tuple(m) for m in mg if m[1] - m[0] >= 60]
    for a, b, nm in dense:
        nm = nm.replace(' linn', '').replace(' alevik', '').replace(' alev', '').replace(' küla', '')
        if a > 30: signs.append([round(a + 4), -1, 'asula', nm])
        if b < L - 30: signs.append([round(b - 4), -1, 'asulaEnd', nm])
    for f in wfs(['huvipunkt:bussipeatus'], bb):
        P = f['properties']; p = Point(P['x'], P['y'])
        if R.distance(p) <= 35: signs.append([round(R.project(p)), side_of(p), 'bus', P['nimi']])
    signs.sort()
    sg = [at_s(s, side) + [side, kind, text] for s, side, kind, text in signs]
    E3 = wfs(['etak:e_101_kivi_p', 'etak:e_602_tehnopaigaldis_p', 'etak:e_206_truup_j'], bb)
    stones, trafo, culv = [], [], []
    for f in E3:
        k = f['id'].split('.')[0]; t = f['properties'].get('tyyp_tekst') or ''; g = shape(f['geometry'])
        if k == 'e_101_kivi_p' and R.distance(g) < 40 and R.distance(g) > 4:
            stones.append([round(g.x, 1), round(g.y, 1), 1.6 if 'Üksik' in t else 1.0, 0 if 'Üksik' in t else 1])
        elif k == 'e_602_tehnopaigaldis_p' and 'Trafo' in t and R.distance(g) < 60 and R.distance(g) > 5:
            trafo.append([round(g.x, 1), round(g.y, 1)])
        elif k == 'e_206_truup_j':
            for part in (list(g.geoms) if hasattr(g, 'geoms') else [g]):
                c = list(part.coords); A, B = Point(c[0]), Point(c[-1])
                if part.length < 45 and min(R.distance(A), R.distance(B)) < 14:
                    culv.append([round(A.x, 1), round(A.y, 1), round(B.x, 1), round(B.y, 1)])
    OBJ[S['id']] = {**{k: v for k, v in OBJ.get(S['id'], {}).items() if k in ('towers', 'jumps', 'hidden', 'quarry', 'sfix')}, 'signs': sg, 'stones': stones, 'trafo': trafo, 'culverts': culv} # (step 120: the towers and the pinned spots are kept)
    print('%s: %d signs (%s), %d stones, %d transformers, %d culverts' % (S['id'], len(sg), ', '.join(sorted(set(s[3] for s in sg))), len(stones), len(trafo), len(culv)))
with open(out_path, 'w', encoding='utf-8') as f:
    f.write('// Roadside objects of every stage from open data (tools/stagegeo/objects.py, step 74), in map coordinates (L-EST97 E, N):\n')
    f.write('// signs [E, N, side, kind, text] (EHAK villages, tiheasustus, Transpordiamet bus stops), stones [E, N, size, pile], trafo [E, N],\n')
    f.write('// culverts [E1, N1, E2, N2] (ETAK). Source: "Maa- ja Ruumiamet 2026", "Transpordiamet. Ühistranspordi infosüsteem".\n')
    f.write('export const STAGE_OBJECTS = ' + json.dumps(OBJ, ensure_ascii=False, separators=(',', ':')) + ';\n')
print('wrote', out_path, os.path.getsize(out_path) // 1024, 'KB')
