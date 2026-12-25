"""(step 120) the real roof of every building of a stage, from the LOD2 3D building models (Maa- ja Ruumiamet, the way the Chase project
does its towns) and, where a building has no model, from the 1 m laser heights (nDSM).
shapes(rects, lod_dir, nd, dtm) -> per rectangle (E, N, angle, w, d) a tuple (source, kind, eave m, ridge m, rmse) above the ground, kind:
  'x' gable with the ridge along w, 'y' gable with the ridge along d, 'h' hip (ridge along w), 'f' flat, None = no data"""
import glob, math
import numpy as np
from shapely import contains_xy
from shapely.geometry import Polygon

def load_models(lod_dir, box):
    """roof triangles (nz > 0.05) of all models inside box (E0, N0, E1, N1): arrays of 3 x (E, N, H)"""
    out = []
    for obj in sorted(glob.glob(lod_dir + '/*.obj')):
        off = [float(l.split()[3]) for l in open(obj[:-4] + '.fwt', encoding='utf8').read().splitlines() if l.strip()]
        V, F = [], []
        for line in open(obj, encoding='utf8'):
            if line.startswith('v '): V.append(line.split()[1:4])
            elif line.startswith('f '):
                f = [int(x.split('/')[0]) - 1 for x in line.split()[1:]]; F += [(f[0], f[k], f[k + 1]) for k in range(1, len(f) - 1)]
        V = np.array(V, float) + off[:3]; F = np.array(F); T = V[F]; c = T.mean(1)
        T = T[(c[:, 0] > box[0]) & (c[:, 0] < box[2]) & (c[:, 1] > box[1]) & (c[:, 1] < box[3])]
        if not len(T): continue
        n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); l = np.linalg.norm(n, axis=1); T, n, l = T[l > 1e-4], n[l > 1e-4], l[l > 1e-4]
        out.append(T[np.abs(n[:, 2] / l) > 0.05])
    return np.concatenate(out) if out else np.zeros((0, 3, 3))

class Models:
    def __init__(s, T):
        s.T = T; s.h = {}
        for k, t in enumerate(T):
            for a in range(int(t[:, 0].min() // 20), int(t[:, 0].max() // 20) + 1):
                for b in range(int(t[:, 1].min() // 20), int(t[:, 1].max() // 20) + 1): s.h.setdefault((a, b), []).append(k)
    def top(s, X, Y):
        """highest surface over each point (nan = none); the ground plates of the models lie under the roofs, so the top one is the roof"""
        z = np.full(X.shape, np.nan); ks = set()
        for a in range(int(X.min() // 20), int(X.max() // 20) + 1):
            for b in range(int(Y.min() // 20), int(Y.max() // 20) + 1): ks.update(s.h.get((a, b), ()))
        for k in ks:
            (x1, y1, z1), (x2, y2, z2), (x3, y3, z3) = s.T[k]; det = (y2 - y3) * (x1 - x3) + (x3 - x2) * (y1 - y3)
            if abs(det) < 1e-6: continue
            a = ((y2 - y3) * (X - x3) + (x3 - x2) * (Y - y3)) / det; b = ((y3 - y1) * (X - x3) + (x1 - x3) * (Y - y3)) / det; c = 1 - a - b
            m = (a >= -1e-3) & (b >= -1e-3) & (c >= -1e-3)
            if m.any(): z[m] = np.fmax(z[m], a[m] * z1 + b[m] * z2 + c[m] * z3)
        return z

def fit(u, v, z, w, d):
    """u along w, v along d (centre 0), z heights: least squares for each roof kind, eave / ridge clipped to sane values"""
    best = None
    fu, fv = 1 - np.abs(u) / (w / 2), 1 - np.abs(v) / (d / 2); m = min(w, d) / 2
    shapes = {'f': None, 'x': fv, 'y': fu, 'h': np.minimum(np.minimum((w / 2 - np.abs(u)) / m, (d / 2 - np.abs(v)) / m), 1)}
    keep = np.abs(z - np.median(z)) < max(2.5, 3 * np.std(z))
    for k, f in shapes.items():
        if f is None: e, r, p = float(np.mean(z[keep])), 0.0, np.full(z.shape, np.mean(z[keep]))
        else:
            A = np.c_[np.ones(keep.sum()), f[keep]]; (e, r), *_ = np.linalg.lstsq(A, z[keep], rcond=None); p = e + r * f
            if r < 0.4: continue
        q = float(np.sqrt(np.mean((p[keep] - z[keep]) ** 2))); cost = q + (0 if k == 'f' else 0.06 if k == 'x' else 0.1)
        if best is None or cost < best[0]: best = (cost, k, float(e), float(e + r), q)
    return best[1:]

def shapes(rects, models, nd, dtm):
    out = []
    for E, N, ang, w, d in rects:
        c, s = math.cos(ang), math.sin(ang); st = 0.5
        u, v = np.meshgrid(np.arange(-w / 2 + st / 2, w / 2, st), np.arange(-d / 2 + st / 2, d / 2, st)); u, v = u.ravel(), v.ravel()
        X, Y = E + c * u - s * v, N + s * u + c * v
        zm = models.top(X, Y); ok = ~np.isnan(zm); g = dtm.at(X, Y); g = float(np.nanmedian(g[0])) if g is not None and (~np.isnan(g[0])).any() else np.nan
        if ok.mean() > 0.6 and ok.sum() > 8 and g == g:
            k, e, r, q = fit(u[ok], v[ok], zm[ok] - g, w, d)
            if 1.2 < r < 90: out.append(('lod2', k, e, r, q)); continue
        i = (np.abs(u) < w / 2 - 0.6) & (np.abs(v) < d / 2 - 0.6)
        zz = nd.at(X[i], Y[i]) if i.sum() > 8 else None; zz = zz[0] if zz is not None else np.array([np.nan]); ok = zz > 1.2
        if ok.sum() > 8 and ok.mean() > 0.6:
            k, e, r, q = fit(u[i][ok], v[i][ok], zz[ok], w, d); out.append(('laser', k, e, r, q)); continue
        out.append((None, None, None, None, None))
    return out
