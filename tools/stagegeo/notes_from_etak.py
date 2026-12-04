"""python3 tools/stagegeo/notes_from_etak.py <dir>: a first draft of a stage's notes (stages.js) from the ETAK data along route.json:
surfaces and widths (from the road lines), zones per side every 50 m (land cover 8-40 m out; buildings within 60 m make it 'V'),
junctions (side roads meeting the route), farms / building clusters. Distances along the route (L-EST97 metres)."""
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gen_stage as gs, route as rt
from shapely.geometry import LineString, Point, shape
from shapely.strtree import STRtree
d = sys.argv[1]; E = gs.load_etak(d); RT = json.load(open(os.path.join(d, 'route.json'))); R = LineString(RT['EN'])
L = R.length
def at(s):
    p = R.interpolate(s); a = R.interpolate(max(0, s - 3)); b = R.interpolate(min(L, s + 3)); l = math.hypot(b.x - a.x, b.y - a.y) or 1
    return p, (b.x - a.x) / l, (b.y - a.y) / l
# land cover
cov = []
for layer, code in gs.LAYERS['cover'].items():
    for f in gs.feats(E, layer):
        g = shape(f['geometry']).buffer(0); t = str(f['properties'].get('tyyp_tekst', '')).lower()
        letter = {1: 'O', 2: 'O', 3: 'Y', 9: 'Y', 5: 'F', 7: 'B', 8: 'W'}[code]
        if code == 5 and 'põõsas' in t: letter = 'B'
        if not g.is_empty and R.distance(g) < 60: cov.append((g, letter))
ct = STRtree([c[0] for c in cov])
blds = [shape(f['geometry']).buffer(0) for f in gs.feats(E, gs.LAYERS['buildings'])]
blds = [b for b in blds if R.distance(b) < 120]
bt = STRtree(blds)
def side_letter(s, sd):
    p, tx, ty = at(s); nx, ny = -ty * sd, tx * sd   # sd +1 = left of travel (stages.js), -1 = right
    votes = {}
    for o in (10, 18, 28, 38):
        q = Point(p.x + nx * o, p.y + ny * o)
        for k in ct.query(q):
            if cov[k][0].contains(q): votes[cov[k][1]] = votes.get(cov[k][1], 0) + 1; break
    q = Point(p.x + nx * 30, p.y + ny * 30)
    near = sum(1 for k in bt.query(q.buffer(35)) if blds[k].distance(q) < 35)
    if near >= 2: return 'V'
    if not votes: return 'O'
    v = max(votes, key=votes.get)
    return 'O' if v == 'W' else v
zones = []
for s in range(0, int(L), 50):
    z = [s, min(L, s + 50), side_letter(s + 25, 1), side_letter(s + 25, -1)]
    if zones and zones[-1][2:] == z[2:]: zones[-1][1] = z[1]
    else: zones.append(z)
print('zones (%d):' % len(zones))
print(',\n'.join('      [%d, %s, %r, %r]' % (a, int(b) if b < L - 1 else '1e9', c, e) for a, b, c, e in zones))
# junctions: other road lines that end on / cross the route
J = []
for f in gs.feats(E, gs.LAYERS['roads']):
    for Lr in gs.lines_of(f['geometry']):
        ls = LineString(Lr)
        for end in (Point(Lr[0]), Point(Lr[-1])):
            if R.distance(end) < 4 and ls.length > 25:
                other = Point(Lr[-1]) if end.equals(Point(Lr[0])) else Point(Lr[0])
                if R.distance(other) > 15:  # leaves the route
                    s = R.project(end); p, tx, ty = at(s); sd = 1 if (other.x - p.x) * -ty + (other.y - p.y) * tx > 0 else -1
                    J.append((round(s), sd, f['properties'].get('tyyp_tekst'), f['properties'].get('teekate_tekst'), f['properties'].get('nimetus') or ''))
J.sort(); JJ = []
for j in J:
    if not JJ or j[0] - JJ[-1][0] > 15 or j[1] != JJ[-1][1]: JJ.append(j)
print('junctions (s, side +1 left, type, surface, name):')
for j in JJ: print('  ', j)
# building clusters near the road
cl = []
for s in range(0, int(L), 25):
    p, _, _ = at(s); n = sum(1 for k in bt.query(p.buffer(80)) if blds[k].distance(p) < 80)
    if n >= 3: cl.append((s, n))
print('buildings within 80 m (s, count):', cl)
