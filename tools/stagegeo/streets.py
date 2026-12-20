"""python3 tools/stagegeo/streets.py <dir> <CONST> <out.js> [max distance m] (rally step 97, town stages): the town's paved ground along a stage -
every ETAK road line (streets, lanes, footways: tee_j) buffered by half its width + 3 m (kerb and pavement), with the ETAK road areas
(parking, pedestrian squares such as Raekoja plats, junction areas: tee_a), within max distance of the route (default 140 m), joined, cut
in 20 m cells and triangulated -> <out.js>: export const <CONST> = [E0, N0, then triangles as E, N offsets in half metres] (the format of
tartu1_paved.js). world.js drives it as tarmac and grows no grass or trees there; scene.js colours it as asphalt (stage pavedStyle 'street')."""
import json, os, sys
from shapely.geometry import shape, LineString, box
from shapely.ops import unary_union, triangulate
d, CONST, OUT = sys.argv[1], sys.argv[2], sys.argv[3]; DMAX = float(sys.argv[4]) if len(sys.argv) > 4 else 140
R = LineString(json.load(open(os.path.join(d, 'route.json')))['EN']); near = R.buffer(DMAX)
parts = []
for f in json.load(open(os.path.join(d, 'etak_e_501_tee_j.json')))['features']:
    g = shape(f['geometry'])
    if not g.intersects(near): continue
    P = f['properties'] or {}; w = max(2.0, P.get('laius') or 0)
    if P.get('teekate_tekst') in ('Pinnas', None) and w < 3: continue  # (an earth path in a park stays grass)
    parts.append(g.buffer(w / 2 + 3.0, cap_style=2, join_style=2))
for f in json.load(open(os.path.join(d, 'etak_e_501_tee_a.json')))['features']:
    g = shape(f['geometry'])
    if g.intersects(near) and (f['properties'] or {}).get('tyyp_tekst') in ('Parkla', 'Jalakäijate ala', 'Liiklusala'): parts.append(g.buffer(0.5))
U = unary_union(parts).intersection(near).buffer(0).simplify(0.4)
out = []; C = 20; x0, y0, x1, y1 = U.bounds
for x in range(int(x0) // C * C, int(x1) + C, C):
    for y in range(int(y0) // C * C, int(y1) + C, C):
        piece = U.intersection(box(x, y, x + C, y + C))
        if piece.is_empty or piece.area < 0.5: continue
        for t in triangulate(piece):
            if piece.contains(t.representative_point()) and t.area > 0.05: out += list(t.exterior.coords)[:3]
E0, N0 = round(x0), round(y0)
flat = [v for e, n in out for v in (round((e - E0) * 2), round((n - N0) * 2))]
open(OUT, 'w').write('// (step 97) %s: the town\'s paved ground (streets + pavements from ETAK widths, squares, parking), tools/stagegeo/streets.py. [E0, N0, then triangles as E, N offsets in half metres]\nexport const %s = %s;\n' % (os.path.basename(d), CONST, json.dumps([E0, N0] + flat, separators=(',', ':'))))
print('streets: %.0f m2 from %d pieces, %d triangles -> %s %d KB' % (U.area, len(parts), len(out) // 3, OUT, os.path.getsize(OUT) // 1024))
