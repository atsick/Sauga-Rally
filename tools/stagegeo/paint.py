"""python3 tools/stagegeo/paint.py <work dir> [stage ids...] (step 121): wall colour, storeys and wall kind of the real houses in src/geo/<id>.js.
<work dir>/col_<id>.json = wall colours from Fotoladu's slanted aerial photos (foto_colours.py), <work dir>/etak/<id>.ehr.json = the building
register (WFS etak_tuletis:etak_ehr_hooned). Safe to run again (first colours stay in src/geo/video_paint.json).
  houses [8]   wall colour. A colour from Ats's street videos stays unless at least 5 photos agree on a clearly different one
         [14]  storeys in the building register, only where the building is the same one and its eaves fit them
         [15]  1 = plaster or brick instead of boards: 3+ storeys, flats, big non-farm buildings, private houses of 1955-1992. A JUDGEMENT from
               use and age: the register's wall material is not in the open data"""
import json, os, sys, math, collections
from shapely.geometry import shape, Polygon
from shapely.strtree import STRtree
W = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(HERE + '/../..'); sys.path.insert(0, HERE)
import geopack as gp
VP = HERE + '/video_paint.json'; video = json.load(open(VP)) if os.path.exists(VP) else {}

# Suure-Jaani church as the photos of 28 Apr 2024 show it: white, a nave and a narrower, lower choir east of the tower, both roofed anew in orange-red tiles
CHURCH = (585515.8, 6489121.8), 0xe9e5dc, 0xb0563f

def lab(c):
    f = lambda t: t ** (1 / 3) if t > .008856 else 7.787 * t + 16 / 116
    r, g, b = [(v / 255 / 12.92 if v <= 10 else ((v / 255 + .055) / 1.055) ** 2.4) for v in c]
    X, Y, Z = f((.4124 * r + .3576 * g + .1805 * b) / .9505), f(.2126 * r + .7152 * g + .0722 * b), f((.0193 * r + .1192 * g + .9505 * b) / 1.089)
    return 116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)

for sid in sys.argv[2:] or [f[:-3] for f in sorted(os.listdir(ROOT + '/src/geo')) if f[:-3] in json.load(open(W + '/stages.json'))]:
    fn = f'{ROOT}/src/geo/{sid}.js'; t = open(fn, encoding='utf8').read(); k = t.index('export const '); head = t[:k]; const = t[k + 13:t.index(' =', k)]
    G = json.loads(t[t.index('{', k):t.rindex('}') + 1]); q = G['q']; col = json.load(open(f'{W}/col_{sid}.json')); cnt = collections.Counter()
    def EN(x, z):
        a, b = x / 1000, z / 1000; T = [1, a, b, a * a, a * b, b * b]; return sum(q[2][i] * T[i] for i in range(6)), sum(q[3][i] * T[i] for i in range(6))
    d = json.load(open(f'{W}/etak/{sid}.ehr.json')); d = d['features'] if isinstance(d, dict) else d
    P = [(shape(f['geometry']).buffer(0), f['properties']) for f in d]; T = STRtree([p[0] for p in P])
    if sid not in video: video[sid] = {'%.1f,%.1f' % (h[0], h[1]): h[8] for h in G['houses'] if h[8] >= 0}
    for h in G['houses']:
        if h[9] in ('start', 'urubarn', 'uruskip', 'uru') or h[6] == 'ruin' or h[11:14] in (['x', 10.5, 21.6], ['x', 9.0, 16.5]): continue  # (the last two: Suure-Jaani church, below)
        while len(h) < 14: h.append(None)
        del h[14:]; v = video[sid].get('%.1f,%.1f' % (h[0], h[1]), -1); h[8] = v; p = col.get('%.1f,%.1f' % (h[0], h[1]))
        if p:
            L, A, B = lab(p['c']); f = min(1, 88 / L); c = [max(0, min(255, round(x * f ** 1.3))) for x in p['c']]; new = c[0] << 16 | c[1] << 8 | c[2]
            if v < 0: h[8] = new; cnt['photo colour'] += 1
            else:
                l2 = lab((v >> 16, v >> 8 & 255, v & 255)); dif = math.hypot(.5 * (L - l2[0]), A - l2[1], B - l2[2])
                if dif > 18 and p['a'] >= .65 and p['n'] >= 5: h[8] = new; cnt['video colour changed'] += 1
                else: cnt['video colour kept'] += 1
        # the register's building this house is (part of)
        cs, sn = math.cos(h[2]), math.sin(h[2]); R = Polygon([EN(h[0] + a * cs + b * sn, h[1] - a * sn + b * cs) for a, b in [(h[3] / 2, h[4] / 2), (h[3] / 2, -h[4] / 2), (-h[3] / 2, -h[4] / 2), (-h[3] / 2, h[4] / 2)]])
        best = max(((R.intersection(P[i][0]).area, i) for i in T.query(R)), default=(0, -1))
        nfl = None; plas = 0
        if best[0] > .6 * R.area:
            g, r = P[best[1]]; fl, code, yr = r['max_korruste_arv'], r['kaos_kood_peamine'] or '', r['esmane_kasutus'] or 0; code = code[:3]
            ev = h[12] if h[11] else (h[5] - .5 - 1.4 - .28 * h[4] if h[5] > 0 else 0)
            if fl and best[0] > .6 * g.area and ev and 2.3 <= ev / fl <= 4.5: nfl = fl; cnt['storeys'] += 1
            farm = code == '127'; plas = int((fl or 0) >= 3 or code == '112' and (fl or 0) >= 2 and yr >= 1945 or g.area > 250 and not farm and code != '111' or code == '111' and 1955 <= yr <= 1992)
            if h[6] == 'house' and plas: cnt['plaster'] += 1
        if h[6] != 'house': plas = 0
        if nfl or plas: h += [nfl, plas]
        while h[-1] is None: h.pop()
    (ce, cn), wall, roof = CHURCH; C = [h for h in G['houses'] if math.hypot(EN(h[0], h[1])[0] - ce, EN(h[0], h[1])[1] - cn) < 14 and h[3] > 9 and h[6] == 'house']
    if C and not any(h[11:14] == ['x', 9.0, 16.5] for h in C):
        b = max(C, key=lambda h: h[3] * h[4]); e, n = EN(b[0], b[1]); rot = b[2]; ux, uz = math.cos(rot), -math.sin(rot); e1, n1 = EN(b[0] + ux * 10, b[1] + uz * 10); s = 1 if e1 > e else -1  # (u: along the nave, s towards the east)
        vx, vz = -uz, ux; o = ((ce - e) * (EN(b[0] + vx, b[1] + vz)[0] - e) + (cn - n) * (EN(b[0] + vx, b[1] + vz)[1] - n)); G['houses'] = [h for h in G['houses'] if h not in C]
        for du, w, d, ev, rg in [(-5.4, 23.5, 19.5, 10.5, 21.6), (11.6, 10.5, 14, 9.0, 16.5)]:
            G['houses'].append([round(b[0] + ux * s * du + vx * o, 2), round(b[1] + uz * s * du + vz * o, 2), rot, w, d, rg, 'house', roof, wall, '', round(w * d), 'x', ev, rg, 1, 1]); print('  church:', G['houses'][-1])
    note = '// (step 121) wall colours, storeys: tools/stagegeo/paint.py (slanted aerial photos of Fotoladu; the building register).\n'
    gp.write_js(fn, const, G, head if note in head else head + note); print(sid, len(G['houses']), 'houses', dict(cnt), flush=True)
json.dump(video, open(VP, 'w'), indent=0)
