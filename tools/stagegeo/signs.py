"""python3 tools/stagegeo/signs.py <dir>: the road signs of a stage from open data (step 73) -> a `signs` list for stages.js
([s, side, kind, text], s along the ETAK line like the other notes, side +1 left / -1 right of travel):
  'village'   the blue name sign where the road enters a village (EHAK asustusüksus boundary; the first village, where the stage starts, none)
  'asula'     571 'Asula' (white, the name; the 50 km/h zone) where it enters a dense settlement (EHAK tiheasustus), 'asulaEnd' 572 where it leaves
  'bus'       541a 'Bussipeatus' + the stop's name at every bus stop within 35 m of the road (Transpordiamet's stops, huvipunkt:bussipeatus);
              a stop on the left serves the other direction: its sign faces away (the driver sees its back)
Needs <dir>/villages.json (ehak_asustus), ../../common/tiheasustus.json and ../../common/bussipeatus.json (WFS, EPSG:3301)."""
import json, os, sys
from shapely.geometry import shape, LineString, Point
d = sys.argv[1]; R = LineString(json.load(open(os.path.join(d, 'route.json')))['EN'])
com = os.path.join(d, '..', '..', 'common')
out = []
def crossings(feats, name_key):
    ev = []
    for f in feats:
        g = shape(f['geometry']).buffer(0); I = R.intersection(g)
        for p in getattr(I, 'geoms', [I]):
            if p.is_empty or p.length < 25: continue
            a, b = sorted((R.project(p.interpolate(0)), R.project(p.interpolate(p.length))))
            ev.append((a, b, f['properties'].get(name_key) or ''))
    return sorted(ev)
for a, b, nm in crossings(json.load(open(os.path.join(d, 'villages.json')))['features'], 'nimi'):
    if a > 30: out.append([round(a + 8), -1, 'village', nm.replace(' küla', '').replace(' linn', '')])
for a, b, nm in crossings(json.load(open(os.path.join(com, 'tiheasustus.json')))['features'], 'nimi'):
    nm = nm.replace(' linn', '').replace(' alevik', '').replace(' küla', '')
    if a > 30: out.append([round(a + 4), -1, 'asula', nm])
    if b < R.length - 30: out.append([round(b - 4), -1, 'asulaEnd', nm])
for f in json.load(open(os.path.join(com, 'bussipeatus.json')))['features']:
    P = f['properties']; p = Point(P['x'], P['y'])
    if R.distance(p) > 35: continue
    s = R.project(p); a = R.interpolate(max(0, s - 3)); b = R.interpolate(min(R.length, s + 3))
    side = 1 if ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) > 0 else -1
    out.append([round(s), side, 'bus', P['nimi']])
# a village sign and an asula sign at the same spot: the asula sign wins
out = sorted(out)
out = [x for x in out if not (x[2] == 'village' and any(y[2] == 'asula' and abs(y[0] - x[0]) < 60 for y in out))]
print(json.dumps(out, ensure_ascii=False))
