# Rally step 93 (19 Dec): his downloaded Sketchfab buildings and street things -> src/models/lib/<name>.js for src/libmodel.js.
# Run: python3 -I tools/glblib.py <in.glb> <out.js> <name>        (the CFG below says the size, the cut-offs, the triangle budget)
# What it does, for any GLB (glTF y up): every primitive in world space (node matrices), cut (ground plates of photo scans, a crop box),
# scaled to real metres, simplified to the budget (quadric edge collapse that keeps the uv, pymeshlab), then grouped by texture:
#   - materials whose uv stay in 0-1 -> ONE atlas JPEG (tiles sized by their share of the surface; untextured ones as a flat colour tile)
#   - materials whose uv repeat past 0-1 -> one repeating JPEG each
#   - cut-out / see-through materials keep an alpha map (PNG, cut at half)
# Each group = one piece (welded, 16-bit positions / uv, 8-bit octahedral normals, zlib) standing on y = 0, centred in x / z, the model's
# own facing (+z towards the viewer of its front picture). The credit (title, author, CC BY 4.0) comes from the GLB's own asset extras.
import sys, os, io, json, zlib, base64, struct, math
import numpy as np
from PIL import Image

SRC, OUT, NAME = sys.argv[1:4]
# h = height in metres (top - bottom after the cuts) or s = scale; tris = budget; tex = atlas side; cut = drop near-flat triangles in the
# lowest `cut` metres (ground plates; 0 = none); box = keep only triangles inside [x0, x1, z0, z1] metres around the centre (after scaling);
# rot = turn about y (degrees) so that the front faces +z; drop = material names left out
CFG = {
  'panel9':   dict(h=27.0, tris=11000, tex=1024),
  'panel5':   dict(h=15.4, tris=11000, tex=1024),
  'khrush':   dict(s=1.0, tris=4000, tex=1024),
  'stalinka': dict(h=18.0, tris=16000, tex=1024),
  'busstop':  dict(s=1.0, tris=3600, tex=512),
  'busmodern': dict(s=1.0, tris=1600, tex=512),  # (step 97: 4900 -> 1600, many in town)
  'woodhouse': dict(h=9.0, tris=16000, tex=1024),
  'woodyellow': dict(h=7.2, tris=14000, tex=1024),
  'bridge':   dict(s=0.004, tris=700, tex=512),
  'stonebridge': dict(s=1.0, tris=3000, tex=1024),
  'observatory': dict(h=13.0, tris=26000, tex=1024),
  'kaubahoov': dict(s=1.0, tris=36000, tex=512, drop=['Cobblestone']),  # (Maapind: the square's cobbled plate)
  'church':   dict(h=38.0, tris=32000, tex=2048, cut=2.2),
  'cathedral': dict(h=52.0, tris=42000, tex=2048, cut=0.4),
  'townblock': dict(s=1.0, tris=42000, tex=2048),
  'classic4': dict(s=1.0, tris=42000, tex=2048, cut=0.6),
  'woodtown': dict(s=1.0, tris=60000, tex=2048, cut=2.4),
  'estate':   dict(s=1.0, tris=30000, tex=2048, cut=1.0),
  'store':    dict(h=8.0, tris=13500, tex=1024, cut=0.35),
  'lamp':     dict(h=5.2, tris=700, tex=512),  # (step 97: 2900 -> 700: ~160 along SS6)
  'tlight':   dict(s=1.0, tris=2200, tex=512),
  'tlightarm': dict(s=1.0, tris=6800, tex=512),
  'barn2':    dict(s=1.0, tris=24000, tex=1024, cut=1.0),
}[NAME]

# ---------------- load (glTF y up, world space) ----------------
RAW = open(SRC, 'rb').read(); jl = struct.unpack('<I', RAW[12:16])[0]; J = json.loads(RAW[20:20 + jl])
b0 = 20 + jl; BIN = RAW[b0 + 8:b0 + 8 + struct.unpack('<I', RAW[b0:b0 + 4])[0]]
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def acc(i):
    a = J['accessors'][i]; bv = J['bufferViews'][a['bufferView']]; o = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    n = NC[a['type']]; dt = np.dtype(CT[a['componentType']]); cnt = a['count']; st = bv.get('byteStride')
    if st and st != n * dt.itemsize: arr = np.frombuffer(BIN, np.uint8, cnt * st, o).reshape(cnt, st)[:, :n * dt.itemsize].copy().view(dt).reshape(cnt, n)
    else: arr = np.frombuffer(BIN, dt, cnt * n, o).reshape(cnt, n)
    arr = arr.astype(np.float64)
    if a.get('normalized'): arr = arr / float(np.iinfo(dt).max)
    return arr
def nmat(n):
    if 'matrix' in n: return np.array(n['matrix']).reshape(4, 4).T
    M = np.eye(4)
    if 'scale' in n: M = np.diag(list(n['scale']) + [1]) @ M
    if 'rotation' in n:
        x, y, z, w = n['rotation']
        R = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
        R4 = np.eye(4); R4[:3, :3] = R; M = R4 @ M
    if 'translation' in n: T = np.eye(4); T[:3, 3] = n['translation']; M = T @ M
    return M
W = {}
def walk(i, P):
    M = P @ nmat(J['nodes'][i]); W[i] = M
    for c in J['nodes'][i].get('children', []): walk(c, M)
for r in J['scenes'][J.get('scene', 0)]['nodes']: walk(r, np.eye(4))
mats = J.get('materials', [])
def matinfo(mi):
    if mi is None: return dict(tex=None, col=(0.7, 0.7, 0.7, 1), alpha=False, name='none')
    m = mats[mi]; pb = m.get('pbrMetallicRoughness', {}); sg = m.get('extensions', {}).get('KHR_materials_pbrSpecularGlossiness')
    tex = pb.get('baseColorTexture', {}).get('index'); col = pb.get('baseColorFactor', [1, 1, 1, 1])
    if sg: tex = sg.get('diffuseTexture', {}).get('index', tex); col = sg.get('diffuseFactor', col)
    src = J['textures'][tex].get('source') if tex is not None else None
    if tex is not None and src is None:  # (webp / basis extension sources)
        ex = J['textures'][tex].get('extensions', {}); src = next((v.get('source') for v in ex.values() if 'source' in v), None)
    return dict(tex=src, col=tuple(col), alpha=m.get('alphaMode') in ('MASK', 'BLEND'), name=m.get('name', str(mi)))
def presimp(pw, uv, t, target):  # (a photo scan of millions of triangles: each primitive simplified on its own indexed mesh before anything else)
    import subprocess, tempfile
    fi = tempfile.mktemp(suffix='.bin'); fo = fi + '.out'
    open(fi, 'wb').write(struct.pack('<II', len(pw), t.size) + pw.astype(np.float32).tobytes() + uv.astype(np.float32).tobytes() + t.astype(np.uint32).tobytes())
    r = subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'meshsimp.mjs'), fi, fo, str(int(target))], capture_output=True, text=True, cwd=os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    if r.returncode: raise RuntimeError(r.stderr[-300:])
    ob = open(fo, 'rb').read(); n = struct.unpack('<I', ob[:4])[0]; os.remove(fi); os.remove(fo)
    return np.frombuffer(ob[4:4 + n * 4], np.uint32).reshape(-1, 3).astype(np.int64)
TOTAL = sum((J['accessors'][p['indices']]['count'] if 'indices' in p else J['accessors'][p['attributes']['POSITION']]['count']) // 3 for m in J['meshes'] for p in m['primitives'])
P_, N_, U_, M_ = [], [], [], []
for i, n in enumerate(J['nodes']):
    if 'mesh' not in n or i not in W: continue
    M = W[i]
    for p in J['meshes'][n['mesh']]['primitives']:
        if p.get('mode', 4) != 4: continue
        A = p['attributes']; pos = acc(A['POSITION']); uv = acc(A['TEXCOORD_0']) if 'TEXCOORD_0' in A else np.zeros((len(pos), 2))
        idx = acc(p['indices']).astype(np.int64).reshape(-1) if 'indices' in p else np.arange(len(pos))
        pw = (np.c_[pos, np.ones(len(pos))] @ M.T)[:, :3]; t = idx.reshape(-1, 3)
        if np.linalg.det(M[:3, :3]) < 0: t = t[:, ::-1]
        if TOTAL > CFG['tris'] * 6 and len(t) > 2000: t = presimp(pw, uv, t, max(200, CFG['tris'] * 2.0 * len(t) / TOTAL))
        P_.append(pw[t].astype(np.float32)); U_.append(uv[t].astype(np.float32)); M_.append(np.full(len(t), p.get('material', -1)))
P = np.concatenate(P_); U = np.concatenate(U_); MI = np.concatenate(M_)
print('loaded', len(P), 'triangles,', len(set(MI)), 'materials')
info = {m: matinfo(None if m < 0 else int(m)) for m in set(MI.tolist())}
drop = set(CFG.get('drop', []))
keep = np.array([info[m]['name'] not in drop for m in MI]); P, U, MI = P[keep], U[keep], MI[keep]
# ---------------- scale, cut, centre ----------------
lo = P.reshape(-1, 3).min(0); hi = P.reshape(-1, 3).max(0)
def nrm_of(T): n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
if CFG.get('cut'):  # the ground plate: near-flat triangles low down, then whatever hangs below the building's lowest wall
    s0 = CFG['h'] / (hi[1] - lo[1]) if CFG.get('h') else CFG.get('s', 1.0)
    g0 = np.percentile(P[:, :, 1], 2)  # (the ground level: a few stray points of a scan hang far below it)
    ymax = P[:, :, 1].max(1); flat = np.abs(nrm_of(P)[:, 1]) > 0.55
    k = ~((ymax - g0) * s0 < CFG['cut']) | ~flat
    k &= ~((ymax - g0) * s0 < CFG['cut'] * 0.5)
    P, U, MI = P[k], U[k], MI[k]
    lo = P.reshape(-1, 3).min(0); hi = P.reshape(-1, 3).max(0)
s = CFG['h'] / (hi[1] - lo[1]) if CFG.get('h') else CFG.get('s', 1.0)
c = (lo + hi) / 2; P = (P - np.array([c[0], lo[1], c[2]])) * s
if CFG.get('rot'): a = math.radians(CFG['rot']); R = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]]); P = P @ R.T
if CFG.get('box'):
    x0, x1, z0, z1 = CFG['box']; cc = P.mean(1); k = (cc[:, 0] > x0) & (cc[:, 0] < x1) & (cc[:, 2] > z0) & (cc[:, 2] < z1); P, U, MI = P[k], U[k], MI[k]
lo = P.reshape(-1, 3).min(0); hi = P.reshape(-1, 3).max(0); P = P - np.array([(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2])
size = (hi - lo); print('size m', size.round(2), 'triangles', len(P))
# ---------------- simplify (per material, its share of the budget) ----------------
def simplify(T, UV, target):  # meshoptimizer (tools/meshsimp.mjs): welded on position + uv, so uv seams stay
    import subprocess, tempfile
    v = T.reshape(-1, 3); uv = UV.reshape(-1, 2)
    key = np.c_[np.round(v * 2000), np.round(uv * 20000)].astype(np.int64); _, vi, vinv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    vinv = vinv.reshape(-1); V = v[vi].astype(np.float32); UVv = uv[vi].astype(np.float32); I = vinv.astype(np.uint32)
    fi = tempfile.mktemp(suffix='.bin'); fo = fi + '.out'
    open(fi, 'wb').write(struct.pack('<II', len(V), len(I)) + V.tobytes() + UVv.tobytes() + I.tobytes())
    r = subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'meshsimp.mjs'), fi, fo, str(int(target))], capture_output=True, text=True, cwd=os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    if r.returncode: raise RuntimeError(r.stderr[-300:])
    ob = open(fo, 'rb').read(); n = struct.unpack('<I', ob[:4])[0]; I2 = np.frombuffer(ob[4:4 + n * 4], np.uint32).reshape(-1, 3)
    os.remove(fi); os.remove(fo)
    return V[I2].astype(np.float64), UVv[I2].astype(np.float64)
budget = CFG['tris']
if len(P) > budget * 1.05:
    area = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1) / 2
    nP, nU, nM = [], [], []
    ms_ = sorted(set(MI.tolist())); share = {m: max(12, budget * (0.5 * (MI == m).sum() / len(MI) + 0.5 * area[MI == m].sum() / area.sum())) for m in ms_}
    for m in ms_:
        k = MI == m; T, UV = P[k], U[k]
        if k.sum() > share[m] * 1.1 and k.sum() > 40:
            try: T, UV = simplify(T, UV, share[m])
            except Exception as e: print('  (simplify failed for', info[m]['name'], e, ')')
        nP.append(T); nU.append(UV); nM.append(np.full(len(T), m))
    P = np.concatenate(nP); U = np.concatenate(nU); MI = np.concatenate(nM); print('simplified to', len(P))
# ---------------- textures ----------------
def image(src):
    bv = J['bufferViews'][J['images'][src]['bufferView']]; o = bv.get('byteOffset', 0)
    return Image.open(io.BytesIO(BIN[o:o + bv['byteLength']])).convert('RGBA')
def tinted(mi, side):
    I = info[mi]; col = np.array(I['col'][:3])
    if I['tex'] is None: im = Image.new('RGBA', (8, 8), tuple(int(255 * math.pow(min(1, v), 1 / 2.2)) for v in col) + (255,))
    else:
        im = image(I['tex'])
        if np.any(np.abs(col - 1) > 0.02): a = np.asarray(im).astype(np.float32); a[..., :3] *= col ** (1 / 2.2); im = Image.fromarray(a.clip(0, 255).astype(np.uint8))
    return im.resize((side, side), Image.LANCZOS)
groups = []  # each: dict(mats=[...], repeat, alpha, image, alphaimg, tile map)
atl = []; rep = []
for m in sorted(set(MI.tolist())):
    uv = U[MI == m]; inrange = uv.min() > -0.03 and uv.max() < 1.03
    (atl if (inrange or info[m]['tex'] is None) else rep).append(m)
area = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1) / 2
TILE = {}; ATL = ALP = None
if atl:
    A = CFG['tex']; ATL = Image.new('RGB', (A, A), (128, 128, 128)); ALP = Image.new('L', (A, A), 255); cut = False
    order = sorted(atl, key=lambda m: -area[MI == m].sum()); tot = sum(area[MI == m].sum() for m in atl) + 1e-9
    # shelf packing: each tile a power of two by its surface share (flat colours 16 px), the biggest first
    x = y = sh = 0
    for m in order:
        t = 16 if info[m]['tex'] is None else max(64, min(A, 2 ** int(math.log2(max(64, A * math.sqrt(area[MI == m].sum() / tot))))))
        while True:
            if x + t > A: x = 0; y += sh; sh = 0
            if y + t <= A: break
            t //= 2
            if t < 16: t = 16; break
        im = tinted(m, t); ATL.paste(im.convert('RGB'), (x, y))
        if info[m]['alpha']: ALP.paste(im.getchannel('A'), (x, y)); cut = True
        TILE[m] = (x, y, t); x += t; sh = max(sh, t)
    if not cut: ALP = None
    groups.append(dict(mats=atl, repeat=False, img=ATL, alpha=ALP))
for m in rep:
    im = tinted(m, min(CFG['tex'], 1024)); groups.append(dict(mats=[m], repeat=True, img=im.convert('RGB'), alpha=im.getchannel('A') if info[m]['alpha'] else None))
def uv_of(m, uv):
    if m not in TILE: return uv
    x, y, t = TILE[m]; A = CFG['tex']; u = np.clip(uv[..., 0], 0, 1); v = np.clip(uv[..., 1], 0, 1)
    return np.stack([(x + .5 + u * (t - 1)) / A, (y + .5 + v * (t - 1)) / A], -1)
# ---------------- pack ----------------
def octenc(n):
    n = n / (np.abs(n).sum(1, keepdims=True) + 1e-12); x, y = n[:, 0].copy(), n[:, 1].copy(); neg = n[:, 2] < 0
    x2 = (1 - np.abs(y)) * np.sign(x + 1e-12); y2 = (1 - np.abs(x)) * np.sign(y + 1e-12); x[neg], y[neg] = x2[neg], y2[neg]
    return np.clip(np.round(np.c_[x, y] * 127), -127, 127).astype(np.int8)
blob = bytearray()
def put(a):
    global blob
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob += a.tobytes(); return o
ex = J.get('asset', {}).get('extras', {}); title = ex.get('title', NAME); author = ex.get('author', '?')
H = {'name': NAME, 'size': [round(float(v), 3) for v in size], 'groups': [], 'credit': '%s by %s (Sketchfab), CC BY 4.0, modified' % (title, author.split(' (')[0])}
TEX = []; ALPHA = []; tot_tris = 0
for gi, g in enumerate(groups):
    k = np.isin(MI, g['mats']); T = P[k]; UV = np.concatenate([uv_of(m, U[(MI == m)]) for m in g['mats']]) if not g['repeat'] else U[k]
    if not g['repeat']: T = np.concatenate([P[MI == m] for m in g['mats']])
    if not len(T): continue
    Nf = nrm_of(T); V = T.reshape(-1, 3); UVv = UV.reshape(-1, 2)
    # smooth normals within ~40 degrees (faceted where the face normals differ more: walls stay crisp)
    key = np.round(V * 500).astype(np.int64); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.reshape(-1)
    acc_n = np.zeros((inv.max() + 1, 3)); np.add.at(acc_n, inv, np.repeat(Nf, 3, 0)); vn = acc_n[inv]; vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-12
    fn = np.repeat(Nf, 3, 0); Nv = np.where(((vn * fn).sum(1) > 0.77)[:, None], vn, fn)
    qlo = V.min(0); qhi = V.max(0); qhi = np.where(qhi - qlo < 1e-4, qlo + 1e-3, qhi)
    qp = np.round((V - qlo) / (qhi - qlo) * 65535).clip(0, 65535).astype(np.uint16); qn = octenc(Nv)
    ulo, uhi = UVv.min(0), UVv.max(0); uhi = np.where(uhi - ulo < 1e-6, ulo + 1e-3, uhi); qu = np.round((UVv - ulo) / (uhi - ulo) * 65535).astype(np.uint16)
    rec = np.concatenate([qp.view(np.uint8).reshape(len(V), -1), qn.view(np.uint8), qu.view(np.uint8).reshape(len(V), -1)], 1)
    uniq, inv2 = np.unique(rec, axis=0, return_inverse=True); inv2 = inv2.reshape(-1)
    first = np.zeros(len(uniq), int); first[inv2[::-1]] = np.arange(len(inv2))[::-1]
    order = np.argsort(first); remap = np.empty_like(order); remap[order] = np.arange(len(order)); sel = first[order]
    idx = remap[inv2].astype(np.uint16 if len(uniq) < 65536 else np.uint32)
    jb = io.BytesIO(); g['img'].save(jb, 'JPEG', quality=82, optimize=True); TEX.append(jb.getvalue())
    ab = None
    if g['alpha'] is not None: b2 = io.BytesIO(); g['alpha'].resize((max(16, g['alpha'].width // 2),) * 2, Image.LANCZOS).save(b2, 'PNG', optimize=True); ab = b2.getvalue()
    ALPHA.append(ab)
    H['groups'].append({'nv': int(len(sel)), 'ni': int(len(idx)), 'i32': bool(len(uniq) >= 65536), 'q': [[round(float(v), 4) for v in qlo], [round(float(v), 4) for v in qhi]],
                        'uq': [[round(float(v), 5) for v in ulo], [round(float(v), 5) for v in uhi]], 'repeat': g['repeat'], 'alpha': ab is not None,
                        'pos': put(qp[sel]), 'nrm': put(qn[sel]), 'uv': put(qu[sel]), 'idx': put(idx)})
    tot_tris += len(idx) // 3
packed = zlib.compress(bytes(blob), 9)
js = ('// GENERATED by tools/glblib.py from the Sketchfab GLB (do not edit by hand).\n'
      '// ' + title + ', by ' + author + ', CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).\n'
      '// MODIFIED: cut, rescaled, simplified, textures packed, normal maps left out, geometry quantised.\n'
      'export const H = ' + json.dumps(H, separators=(',', ':')) + ';\n'
      "export const G = '" + base64.b64encode(packed).decode() + "';\n"
      'export const T = [' + ','.join("'data:image/jpeg;base64," + base64.b64encode(t).decode() + "'" for t in TEX) + '];\n'
      'export const A = [' + ','.join(("'data:image/png;base64," + base64.b64encode(a).decode() + "'") if a else 'null' for a in ALPHA) + '];\n')
open(OUT, 'w').write(js)
print('%s: %d groups, %d triangles, size %s m, js %.0f KB' % (NAME, len(H['groups']), tot_tris, H['size'], len(js) / 1024))
