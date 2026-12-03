"""python3 tools/stagegeo/test_route.py: chain() on a made-up road grid (a true route with junctions, side roads and a parallel
road 40 m away; the GPX = every 7th point of the true route, 6 m of wobble, one gpx.studio spur)"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(__file__))
import route
random.seed(5)
lines = []
for y in range(0, 2001, 200): lines.append(({}, [(x, y) for x in range(0, 2001, 10)]))           # east-west roads
for x in range(0, 2001, 250): lines.append(({}, [(x, y) for y in range(0, 2001, 10)]))           # north-south roads
lines.append(({}, [(x, 240) for x in range(500, 1501, 10)]))                                       # a parallel road 40 m off
true = [(x, 200) for x in range(0, 1001, 10)] + [(1000, y) for y in range(210, 1201, 10)] + [(x, 1200) for x in range(1010, 1751, 10)]
gpx = [[p[0] + random.uniform(-6, 6), p[1] + random.uniform(-6, 6), 0, 0, 0] for p in true[::7]] + [[1750, 1200, 0, 0, 0]]
gpx.insert(30, [gpx[29][0], gpx[29][1] + 20, 0, 0, 0]); gpx.insert(31, gpx[29][:])                  # a spur
gpx = [p for i, p in enumerate(gpx) if not (0 < i < len(gpx) - 1 and math.dist(gpx[i - 1][:2], gpx[i + 1][:2]) < 1)]
G = route.build_graph(lines)
path, used = route.chain(gpx, G, log=lambda *a: None)
R = route.report(path, gpx)
err = max(min(math.dist(p, q) for q in true) for p in path)
print('route test: length %.0f m (true %.0f), path off the true route max %.2f m, GPX-path max %.1f mean %.1f' % (R['length'], 2750, err, R['gpx_to_path_max'], R['gpx_to_path_mean']))
assert err < 0.01 and abs(R['length'] - 2750) < 1, 'route test FAILED'
print('ok')
