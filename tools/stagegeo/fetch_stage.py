"""python3 tools/stagegeo/fetch_stage.py <dir> etak|dtm|ndsm|villages (rally step 92, 19 Dec 2026): the open map data for a stage, fetched by
the sandbox itself (Ats allowed gsavalik.envir.ee, geoportaal.maaruum.ee, kaart.maaamet.ee), as done by hand in steps 71-72.
  etak      every ETAK layer gen_stage.py / objects.py read, in 2 km tiles (the WFS returns at most 5000 features a call) over the
            GPX's box + 800 m -> <dir>/etak_<layer>.json (one FeatureCollection per layer; load_etak reads them all)
  dtm       the 1 m ground model sheets (1:10 000 sheets) under route.json + 600 m -> <dir>/tif/, then sample_tifs.mjs -> dtm.json
  ndsm      the 1 m height-above-ground sheets (1 km sheets) under route.json + 550 m -> <dir>/tif/, then sample_tifs.mjs -> ndsm.json
  villages  EHAK villages (baasandmed:ehak_asustus) over the box -> <dir>/villages.json (signs.py, the stage's village notes)"""
import json, math, os, re, sys, subprocess, urllib.request
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import route as rt
from shapely.geometry import LineString, box
d, what = sys.argv[1], sys.argv[2]
C = json.load(open(os.path.join(d, 'cfg.json')))
WFS = 'https://gsavalik.envir.ee/geoserver/wfs?service=WFS&version=1.0.0&request=GetFeature&outputFormat=application/json&srsName=EPSG:3301'
GEO = 'https://geoportaal.maaruum.ee/index.php?lang_id=2&plugin_act=otsing&page_id=664'
LAYERS = ['e_501_tee_j', 'e_401_hoone_ka', 'e_405_piire_j', 'e_601_elektriliin_j', 'e_202_seisuveekogu_a', 'e_203_vooluveekogu_j',
          'e_203_vooluveekogu_a', 'e_302_ou_a', 'e_303_haritav_maa_a', 'e_304_lage_a', 'e_305_puittaimestik_a', 'e_306_margala_a',
          'e_301_muu_kolvik_a', 'e_307_turbavali_a', 'e_101_kivi_p', 'e_602_tehnopaigaldis_p', 'e_206_truup_j', 'e_502_roobastee_j',
          'e_505_liikluskorralduslik_rajatis_ka', 'e_402_korgrajatis_p', 'e_403_muu_rajatis_ka', 'e_403_muu_rajatis_p',
          'e_501_tee_a', 'e_305_puittaimestik_j', 'e_305_puittaimestik_p']

def get(u, tries=4):
    for k in range(tries):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'curl/8.5.0'}), timeout=240).read()
        except Exception as e:
            if k == tries - 1: raise
def gpx_box(pad):
    P = rt.clean_gpx(os.path.join(d, C['gpx']), log=lambda *a: None)
    xs = [p[0] for p in P]; ys = [p[1] for p in P]
    return int(min(xs) - pad), int(min(ys) - pad), int(max(xs) + pad), int(max(ys) + pad)
def route_line(): return LineString(json.load(open(os.path.join(d, 'route.json')))['EN'])

if what == 'etak':
    x0, y0, x1, y1 = gpx_box(800); S = 2000
    tiles = [(e, n) for e in range(x0, x1, S) for n in range(y0, y1, S)]
    def one(job):
        layer, (e, n) = job
        D = json.loads(get(WFS + '&bbox=%d,%d,%d,%d&typeName=etak:%s' % (e, n, e + S, n + S, layer)))
        if len(D.get('features', [])) >= 5000: print('  !! 5000 cap hit', layer, e, n)
        return layer, D.get('features', [])
    out = {L: {} for L in LAYERS}
    with ThreadPoolExecutor(6) as ex:
        for layer, fs in ex.map(one, [(L, t) for L in LAYERS for t in tiles]):
            for f in fs: out[layer][f['id']] = f
    for L, fs in out.items():
        json.dump({'type': 'FeatureCollection', 'features': list(fs.values())}, open(os.path.join(d, 'etak_%s.json' % L), 'w'))
        print(L, len(fs))
elif what in ('dtm', 'ndsm'):
    R = route_line(); tif = os.path.join(d, 'tif'); os.makedirs(tif, exist_ok=True)
    area = R.buffer(600 if what == 'dtm' else 550); x0, y0, x1, y1 = area.bounds
    sheets = []
    if what == 'dtm':
        def sheet(E, N): return '%d%d%d%d%d' % ((N - 6300000) // 100000 + 4, (E - 300000) // 100000 + 1, N % 100000 // 10000, E % 100000 // 10000, (N % 10000 // 5000) * 2 + E % 10000 // 5000 + 1)
        for E in range(int(x0) // 5000 * 5000, int(x1) + 1, 5000):
            for N in range(int(y0) // 5000 * 5000, int(y1) + 1, 5000):
                if area.intersects(box(E, N, E + 5000, N + 5000)): sheets.append((sheet(E, N), 'dem_1m_geotiff', '_dtm_1m.tif'))
    else:
        for E in range(int(x0) // 1000 * 1000, int(x1) + 1, 1000):
            for N in range(int(y0) // 1000 * 1000, int(y1) + 1, 1000):
                if area.intersects(box(E, N, E + 1000, N + 1000)): sheets.append(('%03d%03d' % (N // 1000 % 1000, E // 1000 % 1000), 'ndsm_rel_1m_geotiff', '_ndsm_1m.tif'))
    print(what, len(sheets), 'sheets')
    def one(s):
        num, kind, suf = s; fn = os.path.join(tif, num + suf)
        if os.path.exists(fn) and os.path.getsize(fn) > 1000: return fn
        html = get(GEO + '&kaardiruut=%s&andmetyyp=%s' % (num, kind)).decode('utf-8', 'replace')
        m = re.search(r'href="(index\.php\?[^"]*dl=1&amp;f=' + re.escape(num + suf) + r'[^"]*)"', html)
        if not m: print('  no sheet', num); return None
        open(fn, 'wb').write(get('https://geoportaal.maaruum.ee/' + m.group(1).replace('&amp;', '&'))); return fn
    with ThreadPoolExecutor(4) as ex: files = [f for f in ex.map(one, sheets) if f]
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
    subprocess.run(['node', os.path.join(root, 'tools/stagegeo/sample_tifs.mjs'), d, what] + files, check=True, cwd=root)
elif what == 'villages':
    x0, y0, x1, y1 = gpx_box(1500)
    D = json.loads(get(WFS + '&bbox=%d,%d,%d,%d&typeName=baasandmed:ehak_asustus' % (x0, y0, x1, y1)))
    json.dump(D, open(os.path.join(d, 'villages.json'), 'w')); print('villages', len(D['features']), [f['properties'].get('animi') or f['properties'].get('nimetus') for f in D['features']][:30])
