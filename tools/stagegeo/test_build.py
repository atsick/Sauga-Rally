"""python3 tools/stagegeo/test_build.py: the whole gen_stage.py chain on MADE-UP data along the real SS5 GPX (roads = the GPX itself
with side roads, buildings, a pond and a lake, a fence, a power line, land cover, a sloping LiDAR ground, tree tops), then the
written file is decoded by the game's own stagegeo.js (check_build.mjs) and checked."""
import json, math, os, subprocess, sys, tempfile
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
import route as rt
root = os.path.abspath(os.path.join(here, '..', '..'))
d = tempfile.mkdtemp(prefix='ss5synth_'); gpxf = os.path.join(root, 'stages', 'ss5', 'ss5.gpx')
import shutil; shutil.copy(gpxf, os.path.join(d, 'ss5.gpx'))
json.dump({'id': 'synth5', 'const': 'GEO_SYNTH5', 'gpx': 'ss5.gpx', 'title': 'test'}, open(os.path.join(d, 'cfg.json'), 'w'))
g = rt.clean_gpx(os.path.join(d, 'ss5.gpx'), log=lambda *a: None)
road = [(p[0], p[1]) for p in g]
from shapely.geometry import LineString, mapping, Point
L = LineString(road)
def F(geom, **pr): return {'type': 'Feature', 'id': 'f%d' % F.n, 'geometry': mapping(geom), 'properties': pr} if not F.__setattr__('n', F.n + 1) else None
F.n = 0
def FC(*fs): return {'type': 'FeatureCollection', 'features': list(fs)}
mid = L.interpolate(4000); a = L.interpolate(3990); b = L.interpolate(4010)
tx, ty = (b.x - a.x) / 20, (b.y - a.y) / 20; nx, ny = ty, -tx  # right of travel
side = LineString([(mid.x, mid.y), (mid.x + nx * 200, mid.y + ny * 200)])
house = Point(mid.x + nx * 30 + tx * 40, mid.y + ny * 30 + ty * 40).buffer(6, cap_style=3)
lshape = Point(mid.x - nx * 40, mid.y - ny * 40).buffer(8, cap_style=3).union(Point(mid.x - nx * 40 + tx * 14, mid.y - ny * 40 + ty * 14).buffer(4, cap_style=3))
pond = Point(mid.x + nx * 80, mid.y + ny * 80).buffer(8); lake = Point(mid.x - nx * 150, mid.y - ny * 150).buffer(40)
fence = LineString([(mid.x + nx * 12, mid.y + ny * 12), (mid.x + nx * 12 + tx * 60, mid.y + ny * 12 + ty * 60)])
power = LineString([(mid.x - nx * 100 - tx * 400, mid.y - ny * 100 - ty * 400), (mid.x - nx * 100 + tx * 400, mid.y - ny * 100 + ty * 400)])
field = L.buffer(250).difference(L.buffer(5))
E = {'etak:e_501_tee_j': FC(F(L, tyyp_tekst='Kohalik tee', teekate_tekst='Kruuskate', nimetus='Test tee'), F(side, tyyp_tekst='Muu tee', teekate_tekst='Pinnas', nimetus='Kõrvaltee')),
     'etak:e_401_hoone_ka': FC(F(house, tyyp_tekst='Elu- või ühiskondlik hoone', korgus_m=7.5), F(lshape, tyyp_tekst='Abihoone', korgus_m=4)),
     'etak:e_202_seisuveekogu_a': FC(F(pond, nimetus='Tiik'), F(lake, nimetus='Testjärv')),
     'etak:e_405_piire_j': FC(F(fence, tyyp_tekst='Kiviaed')), 'etak:e_601_elektriliin_j': FC(F(power, tyyp_tekst='Madalpinge')),
     'etak:e_303_haritav_maa_a': FC(F(field, tyyp_tekst='Põld'))}
json.dump(E, open(os.path.join(d, 'etak.json'), 'w'))
env = dict(os.environ, GEO_OUT=os.path.join(d, 'synth5.js'))
subprocess.check_call([sys.executable, os.path.join(here, 'gen_stage.py'), 'route', d], env=env)
RT = json.load(open(os.path.join(d, 'route.json'))); R = LineString(RT['EN'])
tops = [[mid.x + nx * 20 + tx * k, mid.y + ny * 20 + ty * k] for k in range(-100, 101, 10)]
# the made-up LiDAR (a plane + a ditch) and tree tops are sampled by chrome_kit.js itself (test_kit.mjs), as the page will do
subprocess.check_call(['node', os.path.join(here, 'test_kit.mjs'), d, json.dumps({'E': mid.x, 'N': mid.y, 'trees': tops})])
H = lambda e, n: 50 + (e - 580000) / 100
subprocess.check_call([sys.executable, os.path.join(here, 'gen_stage.py'), 'build', d], env=env)
info = {'E': mid.x, 'N': mid.y, 'tx': tx, 'ty': ty, 'house': [house.centroid.x, house.centroid.y], 'H0': H(mid.x, mid.y), 'Hd': H(mid.x + ty * 6.5, mid.y - tx * 6.5) - 1.0, 'pts': os.path.join(d, 'pts.txt')}
r = subprocess.run(['node', os.path.join(here, 'check_build.mjs'), os.path.join(d, 'synth5.js'), json.dumps(info)])
sys.exit(r.returncode)
