"""The stage route from a GPX and the ETAK road lines (rebuilt 3 Dec 2026, rally step 64; the step-15 'gen1' did the same).

clean_gpx(path)          -> GPX points in L-EST97 (E, N, ele, lat, lon): doubled points, out-and-back spurs dropped (gpx.studio
                            leaves a spur where a point was dragged off a junction and back)
build_graph(lines)       -> road graph from ETAK centre lines [(props, [(E, N), ...])]; ends closer than SNAP m are joined
chain(gpx, graph)        -> the road centre line that follows the GPX: Dijkstra over the graph, each piece's cost = its length x
                            (1 + (distance to the GPX / 4 m)^2), so the path keeps to the drawn route and never cuts across
report(path, gpx)        -> how far the GPX is from the path and the path from the GPX (max / mean)
"""
import math, heapq, re
from shapely.geometry import LineString, Point
from shapely.strtree import STRtree

SNAP = 1.0

def clean_gpx(path, log=print):
    from pyproj import Transformer
    T = Transformer.from_crs(4326, 3301, always_xy=True)
    txt = open(path, encoding='utf-8').read()
    pts = []
    for la, lo, rest in re.findall(r'<trkpt lat="([-\d.]+)" lon="([-\d.]+)"\s*>(.*?)</trkpt>', txt, re.S):
        m = re.search(r'<ele>([-\d.]+)</ele>', rest); e = float(m.group(1)) if m else 0.0
        E, N = T.transform(float(lo), float(la)); pts.append([E, N, e, float(la), float(lo)])
    P = pts[:]
    while True:
        k = next((i for i in range(1, len(P)) if math.dist(P[i][:2], P[i - 1][:2]) < 0.5), None)
        if k is not None: del P[k]; continue
        k = next((i for i in range(1, len(P) - 1) if math.dist(P[i - 1][:2], P[i + 1][:2]) < 1.0), None)
        if k is not None:
            log('  spur dropped at %.6f, %.6f (%.1f m out and back)' % (P[k][3], P[k][4], math.dist(P[k][:2], P[k - 1][:2])))
            del P[k:k + 2]; continue
        break
    log('GPX: %d raw points -> %d' % (len(pts), len(P)))
    return P

def build_graph(lines):
    nodes, coords, adj = {}, [], {}
    def nid(p):
        key = (round(p[0] / SNAP), round(p[1] / SNAP))
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                k = (key[0] + dx, key[1] + dy)
                if k in nodes and math.dist(coords[nodes[k]], p) <= SNAP: return nodes[k]
        nodes[key] = len(coords); coords.append(tuple(p)); adj[nodes[key]] = []; return nodes[key]
    for li, (props, pts) in enumerate(lines):
        ids = [nid(p) for p in pts]
        for a, b in zip(ids, ids[1:]):
            if a != b: adj[a].append((b, li)); adj[b].append((a, li))
    return {'coords': coords, 'adj': adj, 'lines': lines}

def chain(gpx, G, scale=4.0, log=print):
    C, adj = G['coords'], G['adj']
    gl = LineString([p[:2] for p in gpx])
    def nearest(p):
        return min(range(len(C)), key=lambda i: math.dist(C[i], p))
    s, t = nearest(gpx[0][:2]), nearest(gpx[-1][:2])
    dist, prev, done = {s: 0.0}, {}, set()
    pq = [(0.0, s)]
    while pq:
        d, u = heapq.heappop(pq)
        if u in done: continue
        done.add(u)
        if u == t: break
        for v, li in adj[u]:
            L = math.dist(C[u], C[v]); mid = ((C[u][0] + C[v][0]) / 2, (C[u][1] + C[v][1]) / 2)
            dev = max(gl.distance(Point(C[u])), gl.distance(Point(mid)), gl.distance(Point(C[v])))
            nd = d + L * (1 + (dev / scale) ** 2)
            if nd < dist.get(v, 1e18): dist[v] = nd; prev[v] = (u, li); heapq.heappush(pq, (nd, v))
    if t not in prev and s != t: raise RuntimeError('no road path between the GPX ends')
    path, used, u = [C[t]], [], t
    while u != s: u, li = prev[u]; path.append(C[u]); used.append(li)
    path.reverse(); used.reverse()
    # the GPX ends off the road lines (a yard, a drive): add them straight on
    if math.dist(path[0], gpx[0][:2]) > 10: path.insert(0, tuple(gpx[0][:2])); log('  start %.1f m off the road lines: joined straight' % math.dist(path[1], gpx[0][:2]))
    if math.dist(path[-1], gpx[-1][:2]) > 10: path.append(tuple(gpx[-1][:2])); log('  end %.1f m off the road lines: joined straight' % math.dist(path[-2], gpx[-1][:2]))
    return path, used

def report(path, gpx):
    pl, gl = LineString(path), LineString([p[:2] for p in gpx])
    g = [pl.distance(Point(p[:2])) for p in gpx]
    dense = [pl.interpolate(d) for d in range(0, int(pl.length), 5)]
    r = [gl.distance(q) for q in dense]
    return {'length': pl.length, 'gpx_to_path_max': max(g), 'gpx_to_path_mean': sum(g) / len(g), 'path_to_gpx_max': max(r), 'path_to_gpx_mean': sum(r) / len(r)}
