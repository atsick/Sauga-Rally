"""python3 tools/stagegeo/paved.py <dir> [min width m] [max distance m] (rally step 92): the wide paved areas along a stage (an airfield's
runway, taxiways, a square) from the ETAK road lines' widths (asphalt / concrete 'Püsikate', laius >= min width, default 12 m, within max distance of the route, default
60 m): each line buffered by half its width, joined, cut in 20 m cells and triangulated -> <dir>/paved.json {"tri": [E1, N1, E2, N2, E3,
N3, ...]} in map coordinates (0.1 m). world.js makes them tarmac to drive on (no grass), stagefx.js draws them as concrete."""
import json, os, sys
from shapely.geometry import shape, LineString, box, Polygon, Point
from shapely.ops import unary_union, triangulate
d = sys.argv[1]; WMIN = float(sys.argv[2]) if len(sys.argv) > 2 else 12; DMAX = float(sys.argv[3]) if len(sys.argv) > 3 else 60
R = LineString(json.load(open(os.path.join(d, 'route.json')))['EN'])
parts = []
for f in json.load(open(os.path.join(d, 'etak_e_501_tee_j.json')))['features']:
    w = (f['properties'] or {}).get('laius') or 0
    if w < WMIN or (f['properties'] or {}).get('teekate_tekst') != 'Püsikate': continue  # (paved only: a wide gravel road stays gravel)
    g = shape(f['geometry'])
    if g.distance(R) > DMAX: continue
    parts.append(g.buffer(w / 2, cap_style=2, join_style=2))
U = unary_union(parts).buffer(0).simplify(0.4)
# heaps standing on the concrete (Raadi: the runway is a sand and gravel yard now, heaps up to 8 m): the ground model's 10 m cells over
# the paved area more than 0.7 m above the median of the paved cells within 60 m -> 'sand' (drawn as ground, gravel to drive on)
heaps = Polygon()
if os.path.exists(os.path.join(d, 'dtm.json')):
    import statistics
    g = json.load(open(os.path.join(d, 'dtm.json')))['grid']; cs = g['cs']
    H = {(j, i): dm / 10 for j, i, dm in g['cells']}; PU = __import__('shapely.prepared', fromlist=['prep']).prep(U)
    inside = {k: h for k, h in H.items() if PU.contains(Point(g['E0'] + (k[1] + 0.5) * cs, g['N0'] + (k[0] + 0.5) * cs))}
    r = int(60 / cs); hc = []
    for (j, i), h in inside.items():
        nb = [inside[(j + a, i + b)] for a in range(-r, r + 1) for b in range(-r, r + 1) if (j + a, i + b) in inside]
        if h > statistics.median(nb) + 0.7: hc.append(box(g['E0'] + i * cs, g['N0'] + j * cs, g['E0'] + (i + 1) * cs, g['N0'] + (j + 1) * cs))
    if hc: heaps = unary_union(hc).buffer(3, join_style=2).intersection(U)
def tris(A):
    out = []; C = 20; x0, y0, x1, y1 = A.bounds
    for x in range(int(x0) // C * C, int(x1) + C, C):
        for y in range(int(y0) // C * C, int(y1) + C, C):
            piece = A.intersection(box(x, y, x + C, y + C))
            if piece.is_empty or piece.area < 0.5: continue
            for t in triangulate(piece):
                if piece.contains(t.representative_point()) and t.area > 0.05:
                    for e, n in list(t.exterior.coords)[:3]: out += [round(e, 1), round(n, 1)]
    return out
P = U.difference(heaps); tri = tris(P); sand = tris(heaps) if not heaps.is_empty else []
json.dump({'tri': tri, 'sand': sand}, open(os.path.join(d, 'paved.json'), 'w'))
print('paved: %.0f m2 from %d lines, %d triangles; heaps %.0f m2, %d triangles' % (P.area, len(parts), len(tri) // 6, heaps.area, len(sand) // 6))
