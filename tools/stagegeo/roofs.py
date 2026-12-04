"""python3 tools/stagegeo/roofs.py <dir>: each building within 300 m of the route -> its roof colour from the orthophoto WMS
(a 32 x 32 px picture of its middle, the mean colour of the inner half) -> <dir>/roofs.json {feature id: 0xRRGGBB}. Needs kaart.maaamet.ee."""
import io, json, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gen_stage as gs
from shapely.geometry import LineString, shape
from PIL import Image
d = sys.argv[1]; E = gs.load_etak(d); R = LineString(json.load(open(os.path.join(d, 'route.json')))['EN'])
jobs = []
for f in gs.feats(E, gs.LAYERS['buildings']):
    g = shape(f['geometry']).buffer(0)
    if g.is_empty or R.distance(g) > gs.R_HOUSES: continue
    p = g.representative_point(); h = max(3.0, min(12.0, (g.area ** 0.5) / 2.5))
    jobs.append((str(f['id']), p.x, p.y, h))
def one(j):
    fid, x, y, h = j
    u = ('https://kaart.maaamet.ee/wms/fotokaart?service=WMS&version=1.1.1&request=GetMap&layers=EESTIFOTO&styles=&srs=EPSG:3301'
         '&format=image/png&width=32&height=32&bbox=%.1f,%.1f,%.1f,%.1f' % (x - h, y - h, x + h, y + h))
    for _ in range(3):
        try:
            im = Image.open(io.BytesIO(urllib.request.urlopen(u, timeout=30).read())).convert('RGB').crop((8, 8, 24, 24))
            px = list(im.getdata()); n = len(px)
            r, g_, b = (round(sum(c[k] for c in px) / n) for k in range(3))
            return fid, (r << 16) | (g_ << 8) | b
        except Exception: pass
    return fid, -1
with ThreadPoolExecutor(8) as ex: out = dict(ex.map(one, jobs))
json.dump(out, open(os.path.join(d, 'roofs.json'), 'w'))
print('roofs: %d buildings, %d failed' % (len(out), sum(1 for v in out.values() if v < 0)))
