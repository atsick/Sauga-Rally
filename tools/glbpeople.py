# Marshals in W.obj (Jakasan, Sketchfab, CC BY 4.0) -> src/props/marshals.js (step 33)
# usage: python3 -I tools/glbpeople.py <marshals_in_w.obj.glb> src/props/marshals.js [debug]
# The GLB is ONE static mesh with 17 people standing about. They are split (connected pieces, then pieces whose footprints touch, one
# pair split by position), named and classed by hand (FIG below: base point -> name, class, facing), moved so the feet stand at
# (0, 0, 0) and the person faces +z, and packed: positions int16 (1/8000 m), normals int8, uv uint16, indices uint16, zlib + base64.
# Pieces with open edges (bibs, straps, tripod legs, the paddle) get a back face too (the game draws one side only).
# The 512 x 512 texture goes in as a JPEG; stagefx.js draws it into the stage sign atlas.
import sys, io, json, struct, zlib, base64, numpy as np
from PIL import Image
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from glbload import load
src, dst = sys.argv[1], sys.argv[2]; DEBUG = len(sys.argv) > 3
parts, j = load(src); p = parts[0]
P, N, UV, I = p['pos'], p['nrm'], p['uv'], p['idx'].reshape(-1, 3)
d = open(src, 'rb').read(); l = struct.unpack('<I', d[12:16])[0]; B = d[20 + l + 8:]; bv = j['bufferViews'][j['images'][0]['bufferView']]
tex = Image.open(io.BytesIO(B[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']])).convert('RGB')
# the people, by where they stand in the model (x, z of the torso) -> name, class (m marshal, p photographer, v video), facing in degrees
# (0 = +z, 90 = +x; read off pictures from eight sides)
FIG = [((-6.0, 0.0), 'videoShoulder', 'v', 0), ((-4.9, 2.3), 'handsBack', 'm', 0), ((-2.85, 1.1), 'camera', 'm', 0), ((-2.55, -1.85), 'armsCrossed', 'm', 0),
       ((-2.55, 0.1), 'paddle', 'm', 0), ((-1.75, 3.7), 'clipboard', 'm', 90), ((-1.95, -3.1), 'radio', 'm', 45), ((-1.8, -4.15), 'pockets', 'm', 90),
       ((-0.95, -5.1), 'videoTripod', 'v', 0), ((0.3, 4.8), 'armsOut', 'm', 180), ((0.35, -0.7), 'kneel', 'p', 0), ((1.55, -2.75), 'lean', 'p', -20),
       ((2.55, 0.2), 'tall', 'p', -60), ((3.1, -0.1), 'crouch', 'p', -45), ((3.6, -1.85), 'standRed', 'p', -20), ((4.45, 0.95), 'standBlack', 'p', 0),
       ((4.25, -0.85), 'vest', 'm', -20)]
# connected pieces (shared positions)
key = np.round(P * 1000).astype(np.int64); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.reshape(-1)
par = np.arange(inv.max() + 1)
def f(a):
    while par[a] != a: par[a] = par[par[a]]; a = par[a]
    return a
for t in I:
    a = f(inv[t[0]]); par[f(inv[t[1]])] = a; par[f(inv[t[2]])] = a
comp = np.array([f(inv[t[0]]) for t in I]); cs = np.unique(comp)
# pieces whose footprints come within 0.12 m are one person (this is clean for every person but one pair, 'tall' and 'crouch', who
# stand close: that group is cut in two by k-means on the piece centres, weighted by triangles)
box = {c: (P[I[comp == c].reshape(-1)].min(0), P[I[comp == c].reshape(-1)].max(0)) for c in cs}
grp = {c: c for c in cs}
def gf(a):
    while grp[a] != a: a = grp[a]
    return a
cl = list(cs)
for x in range(len(cl)):
    for y in range(x + 1, len(cl)):
        A, Bx = box[cl[x]], box[cl[y]]
        if A[0][0] - .12 < Bx[1][0] and Bx[0][0] - .12 < A[1][0] and A[0][2] - .12 < Bx[1][2] and Bx[0][2] - .12 < A[1][2]: grp[gf(cl[y])] = gf(cl[x])
fx = np.array([F[0] for F in FIG]); owner = {}
for g in set(gf(c) for c in cs):
    mem = [c for c in cs if gf(c) == g]; Tg = I[np.isin(comp, mem)]; V = P[Tg.reshape(-1)]
    ctr = np.array([V[:, 0].mean(), V[:, 2].mean()]); d2 = ((fx - ctr) ** 2).sum(1); near = np.argsort(d2)
    if len(Tg) > 560: # two people: k-means into two by the piece centres
        pc = np.array([[P[I[comp == c].reshape(-1)][:, 0].mean(), P[I[comp == c].reshape(-1)][:, 2].mean()] for c in mem]); w = np.array([(comp == c).sum() for c in mem])
        cen2 = fx[near[:2]].copy()
        for _ in range(20):
            lab = ((pc[:, None, :] - cen2[None]) ** 2).sum(2).argmin(1)
            for q in range(2): cen2[q] = (pc[lab == q] * w[lab == q, None]).sum(0) / w[lab == q].sum()
        # the taller part is 'tall'
        hts = [P[I[np.isin(comp, [m for m, l2 in zip(mem, lab) if l2 == q])].reshape(-1)][:, 1].max() for q in range(2)]
        ti = [k for k, F in enumerate(FIG) if F[1] == 'tall'][0]; ci = [k for k, F in enumerate(FIG) if F[1] == 'crouch'][0]
        tq = int(np.argmax(hts))
        for m, l2 in zip(mem, lab): owner[m] = ti if l2 == tq else ci
    else:
        for m in mem: owner[m] = int(near[0])
figT = [I[np.array([owner[c] == k for c in comp])] for k in range(len(FIG))]
# open edges -> two-sided
def edges_open(T):
    E = {}
    for t in T:
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            k = tuple(sorted((inv[a], inv[b]))); E[k] = E.get(k, 0) + 1
    return np.array([any(E[tuple(sorted((inv[a], inv[b])))] == 1 for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0]))) for t in T])
H = {'figs': [], 'q': 8000}
buf = bytearray(); tris = 0
for k, (F, T) in enumerate(zip(FIG, figT)):
    _, name, cls, face = F
    vs = np.unique(T.reshape(-1)); V = P[vs]
    torso = V[(V[:, 1] > 0.7) & (V[:, 1] < 1.35)]
    bx, bz = (torso[:, 0].mean(), torso[:, 2].mean()) if len(torso) else (V[:, 0].mean(), V[:, 2].mean())
    by = V[:, 1].min()
    a = -np.radians(face); c, s = np.cos(a), np.sin(a) # turn so the person faces +z
    def tr(X): return np.stack([X[:, 0] * c + X[:, 2] * s, X[:, 1], -X[:, 0] * s + X[:, 2] * c], 1)
    op = edges_open(T)
    # winding: front = counter-clockwise with the vertex normals
    g = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); agree = (g * N[T].mean(1)).sum(1) > 0
    T2 = np.concatenate([T, T[op][:, ::-1]]); back = np.r_[np.zeros(len(T), bool), np.ones(op.sum(), bool)]
    vmap = {}; pos = []; nrm = []; uv = []; idx = []
    for t, bk in zip(T2, back):
        for vi in t:
            kk = (vi, bk)
            if kk not in vmap: vmap[kk] = len(pos); pos.append(P[vi]); nrm.append(-N[vi] if bk else N[vi]); uv.append(UV[vi])
            idx.append(vmap[kk])
    pos = tr(np.array(pos) - [bx, by, bz]); nrm = tr(np.array(nrm)); uv = np.clip(np.array(uv), 0.5 / 512, 1 - 0.5 / 512)
    h = {'name': name, 'cls': cls, 'nv': len(pos), 'ni': len(idx), 'h': round(float(pos[:, 1].max()), 3), 'o': len(buf)}
    buf += np.round(pos * H['q']).astype('<i2').tobytes(); buf += np.round(nrm * 127).astype('i1').tobytes()
    buf += np.round(uv * 65535).astype('<u2').tobytes(); buf += np.array(idx, '<u2').tobytes()
    H['figs'].append(h); tris += len(idx) // 3
    if DEBUG: print(k, name, cls, 'tris', len(T), '+back', int(op.sum()), 'winding ok', round(agree.mean(), 2), 'h', h['h'], 'span', np.round(np.ptp(pos[:, [0, 2]], 0), 2))
G = base64.b64encode(zlib.compress(bytes(buf), 9)).decode()
jb = io.BytesIO(); tex.save(jb, 'JPEG', quality=84, optimize=True, subsampling=0); T64 = base64.b64encode(jb.getvalue()).decode()
H['tris'] = tris
with open(dst, 'w') as o:
    o.write("// GENERATED by tools/glbpeople.py from the Sketchfab GLB (do not edit by hand).\n")
    o.write("// 'Marshals in W.obj' by Jakasan (https://sketchfab.com/jakasan), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).\n")
    o.write("// MODIFIED: the 17 people split into separate figures, turned to face +z, open pieces made two-sided, geometry quantised,\n// texture re-saved as JPEG.\n")
    o.write('export const H = ' + json.dumps(H, separators=(',', ':')) + ';\n')
    o.write("export const G = '" + G + "';\n")
    o.write("export const T = 'data:image/jpeg;base64," + T64 + "';\n")
    o.write("export const CREDIT = \"Marshals in W.obj by Jakasan (Sketchfab), CC BY 4.0, modified\";\n")
print('figures', len(FIG), 'tris', tris, 'bytes raw', len(buf), 'geometry b64', len(G), 'texture b64', len(T64))
