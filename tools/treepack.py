# (step 34) tree models -> prototypes, stage 3 of 3: one texture atlas and one packed geometry list -> src/props/trees.js
# python3 -I tools/treepack.py <work dir> <out.js>   (reads <work>/simp/*.json from tools/treesimp.mjs and <work>/tex/*.png from glbtrees.py)
# Every prototype becomes ONE mesh (leaves and wood together, one material): per vertex a tile of the atlas and the model's own uv
# (wood repeats inside its tile: the shader takes fract(uv)), the model's colour, and for the leaf cards a normal bent out from the
# crown (so a crown shades like a round crown, not like flat cards). Height 12 m (foliage.js scales each tree to its own height).
# Packed: positions int16 (1/2000 m), normals int8, uv int16 (1/1024), colour uint8 (square root), tile uint8, indices uint16; zlib + base64.
# The atlas: 2048 x 2048 RGBA WebP; tiles with an 8 px border (leaves: edge colour; wood: wrapped, so the repeat has no seam).
import sys, os, io, json, glob, zlib, base64, numpy as np
from PIL import Image, ImageFilter

W, OUT = sys.argv[1], sys.argv[2]
ORDER = ['spruce', 'pine', 'birch', 'broad', 'big', 'yard', 'shrub', 'dead']
CREDITS = {
    'gravel_rally': ("'Gravel Rally tree pack' by deni_spa", 'CC BY 4.0'),
    '627cecca': ("'Fir Spruce Pine' by Qruad", 'Sketchfab Standard'),
    '11d0231b': ("'Fir Douglas Pine' by Qruad", 'Sketchfab Standard'),
    'dac7a19d': ("'Low-poly pine trees' by Theocritus", 'Sketchfab Standard'),
    '96dd2187': ("'Spruce tree' by Georgeous", 'CC BY 4.0'),
    '0466ba8b': ("'Pine tree' by MD Umair Khan", 'Sketchfab Standard'),
    '3665aa95': ("'Linden tree' by High Quality Work", 'Sketchfab Standard'),
    '849b2d75': ("'Elm tree' by High Quality Work", 'Sketchfab Standard'),
    '1a90a41b': ("'5 dead trees' by klara.kacir", 'Sketchfab Standard'),
}
DROP_TEX = {'849b2d75-tre_img2'}  # (a 12-triangle piece of the elm with its own odd texture)

# left out after looking at them: too thin once their leaf cards were thinned (spruceWide, pineTallblackpine), or not a Nordic tree (willow)
SKIP = {'spruceWide', 'pineTallblackpine', 'broadWillow', 'elmHQ'}  # (elm, step 35: its trunk did not survive the simplification: a crown on a point)
# the leaf colour each class is brought to (sRGB; the models' own colours were greyish and some blue): dark Nordic greens
TARGET = {'spruce': '2c4426', 'pine': '3a5230', 'birch': '557a2c', 'broad': '4c6e2a', 'big': '47672a', 'yard': '507530', 'shrub': '4a6a30'}
# how many leaf cards lod 1 keeps (the Qruad spruces have small cards: they keep more)
# the Qruad spruces' bark texture is pale beige: darker, towards grey-brown spruce bark
BARKMUL = {'spruceOld': np.array([0.55, 0.55, 0.6]), 'spruceTall': np.array([0.55, 0.55, 0.6])}
KEEP1 = {'spruceOld': 0.35, 'spruceTall': 0.35, 'spruceDense': 0.32}
protos = [json.load(open(f)) for f in sorted(glob.glob(os.path.join(W, 'simp', '*.json')))]
protos = [d for d in protos if d['name'] not in SKIP]
protos.sort(key=lambda d: (ORDER.index(d['cls']), d['name']))
for d in protos: d['parts'] = [p for p in d['parts'] if p['tex'] not in DROP_TEX and len(p['idx'])]

# ---- atlas ----
used = {}
for d in protos:
    for p in d['parts']: used.setdefault(p['tex'], p['role'])
G = 8
def tsize(key, role):
    w, h = Image.open(os.path.join(W, 'tex', key + '.png')).size
    if role == 'leaf':
        if max(w, h) <= 256: return 256, 256
        if w >= 2 * h: return 512, 256
        if h >= 2 * w: return 256, 512
        return (512, 512) if key == 'gravel_rally_img2' else (256, 256) if key == 'gravel_rally_img24' else (384, 384) # (the pack's pine needles: four pines use them)
    if w == h: return (256, 256) if w >= 1024 else (128, 128)
    return (128, 256) if h > w else (256, 128)
items = sorted(used.items(), key=lambda kv: -tsize(*kv)[1])
AW = AH = 2048
rects, x, y, rowh = {}, 0, 0, 0
for key, role in items:
    tw, th = tsize(key, role); bw, bh = tw + 2 * G, th + 2 * G
    if x + bw > AW: x, y, rowh = 0, y + rowh, 0
    rects[key] = (x + G, y + G, tw, th, role); x += bw; rowh = max(rowh, bh)
assert y + rowh <= AH, ('atlas overflow', y + rowh)
AH = 1 << int(np.ceil(np.log2(y + rowh)))
atlas = np.zeros((AH, AW, 4), np.uint8)
def dilate(a):
    # spread the leaf colour into the see-through texels (so mipmaps and filtering do not pull in black / white)
    rgb = a[..., :3].astype(np.float32); al = (a[..., 3] > 40).astype(np.float32)
    acc, wt = rgb * al[..., None], al.copy()
    out = rgb.copy(); filled = al > 0
    for _ in range(24):
        if filled.all(): break
        im = Image.fromarray(np.uint8(np.clip(acc / np.maximum(wt, 1e-4)[..., None], 0, 255)))
        blur = np.asarray(im.filter(ImageFilter.BoxBlur(2)), np.float32)
        wb = np.asarray(Image.fromarray(np.uint8(wt * 255)).filter(ImageFilter.BoxBlur(2)), np.float32) / 255
        newf = (~filled) & (wb > 0.01)
        out[newf] = blur[newf]; filled |= newf
        acc = out * filled[..., None]; wt = filled.astype(np.float32)
    mean = rgb[al > 0].mean(0) if al.any() else np.array([90, 110, 70])
    out[~filled] = mean
    return np.dstack([np.uint8(np.clip(out, 0, 255)), a[..., 3]])
for key, (rx, ry, tw, th, role) in rects.items():
    im = Image.open(os.path.join(W, 'tex', key + '.png')).convert('RGBA').resize((tw, th), Image.LANCZOS)
    a = np.asarray(im).copy()
    if role == 'leaf': a = dilate(a)
    else: a[..., 3] = 255
    a = np.pad(a, ((G, G), (G, G), (0, 0)), mode='edge' if role == 'leaf' else 'wrap')
    atlas[ry - G:ry + th + G, rx - G:rx + tw + G] = a
img = Image.fromarray(atlas, 'RGBA')
img.save(os.path.join(W, 'atlas.png'))
wb = io.BytesIO(); img.save(wb, 'WEBP', quality=84, method=6, alpha_quality=100); A64 = base64.b64encode(wb.getvalue()).decode()
tiles = list(rects.keys())
TILES = [[round(rects[k][0] / AW, 6), round(rects[k][1] / AH, 6), round(rects[k][2] / AW, 6), round(rects[k][3] / AH, 6), 1 if rects[k][4] == 'leaf' else 0] for k in tiles]

# ---- geometry ----
buf, meta, Q, UQ = bytearray(), [], 2000, 1024
srcs = set()
rng = np.random.default_rng(11)
def thin(p, keep):
    # lod 1: a fifth of the leaf cards (whole cards, at random), each one bigger about its own centre
    T = np.array(p['idx']); P = np.array(p['pos'], np.float64)
    par = np.arange(len(P))
    def f(x):
        while par[x] != x: par[x] = par[par[x]]; x = par[x]
        return x
    for t in T: r = f(t[0]); par[f(t[1])] = r; par[f(t[2])] = r
    lab = np.array([f(t[0]) for t in T]); cs = np.unique(lab)
    kc = set(cs[rng.random(len(cs)) < keep]) # (a part with a card or two may lose them all: the many small parts of the linden and elm)
    m = np.array([l in kc for l in lab]); k = min(1.9, 1 / np.sqrt(keep))
    for c in kc:
        vs = np.unique(T[lab == c]); ctr = P[vs].mean(0); P[vs] = ctr + (P[vs] - ctr) * k
    return dict(p, pos=P.tolist(), idx=T[m].tolist())
def emit(d, parts, k, yc, dy=0.0):
    P, N, U, C, T, I = [], [], [], [], [], []
    base, lt, bt = 0, 0, 0
    for p in parts:
        pos = np.array(p['pos'], np.float64) * k - [0, dy, 0]; nrm = np.array(p['nrm'], np.float64); uv = np.array(p['uv'], np.float64); col = np.clip(np.array(p['col'], np.float64), 0, 1)
        ln = np.linalg.norm(nrm, axis=1, keepdims=True); nrm = np.where(ln > 1e-6, nrm / np.maximum(ln, 1e-6), [0, 1, 0])
        if p['role'] == 'leaf':
            col = np.clip(col * d['cfix'], 0, 1)
            r = np.stack([pos[:, 0], (pos[:, 1] - yc) * 0.6, pos[:, 2]], 1); rl = np.linalg.norm(r, axis=1, keepdims=True)
            r = np.where(rl > 0.05, r / np.maximum(rl, 1e-6), [0, 1, 0])
            sgn = np.sign((nrm * r).sum(1, keepdims=True)); sgn[sgn == 0] = 1
            n2 = 0.35 * nrm * sgn + 0.65 * r + [0, 0.15, 0]; nrm = n2 / np.linalg.norm(n2, axis=1, keepdims=True)
            uv = np.clip(uv, 0.002, 0.998); lt += len(p['idx'])
        else:
            bt += len(p['idx'])
            if d['name'] in BARKMUL: col = np.clip(col * BARKMUL[d['name']], 0, 1)
        assert np.abs(uv).max() < 31.9 and np.abs(pos).max() < 16.3, (d['name'], np.abs(uv).max(), np.abs(pos).max())
        P.append(pos); N.append(nrm); U.append(uv); C.append(col); T.append(np.full(len(pos), tiles.index(p['tex'])))
        I.append(np.array(p['idx']).reshape(-1, 3) + base); base += len(pos)
    P, N, U, C, T, I = map(np.concatenate, (P, N, U, C, T, I))
    assert len(P) < 65536
    o = len(buf)
    buf.extend(np.round(P * Q).astype('<i2').tobytes())
    buf.extend(np.round(N * 127).astype('i1').tobytes())
    buf.extend(np.round(U * UQ).astype('<i2').tobytes())
    buf.extend(np.round(np.sqrt(C) * 255).astype('u1').tobytes())
    buf.extend(T.astype('u1').tobytes())
    if len(buf) % 2: buf.extend(b'\0')
    buf.extend(I.reshape(-1).astype('<u2').tobytes())
    if len(buf) % 4: buf.extend(b'\0' * (4 - len(buf) % 4))
    return dict(nv=int(len(P)), ni=int(I.size), o=o, leaf=int(lt), bark=int(bt)), P
def lin(c): return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
texmean = {}
for d in protos:
    # the mean leaf albedo (texture x vertex colour, linear) -> a per-channel factor to the class colour
    acc, wt = [], []
    for p in d['parts']:
        if p['role'] != 'leaf': continue
        if p['tex'] not in texmean:
            a = np.asarray(Image.open(os.path.join(W, 'tex', p['tex'] + '.png')).convert('RGBA'), np.float32) / 255
            texmean[p['tex']] = lin(a[..., :3][a[..., 3] > 0.5]).mean(0)
        acc.append(texmean[p['tex']] * np.array(p['col']).mean(0)); wt.append(len(p['idx']))
    d['cfix'] = np.ones(3)
    if acc and d['cls'] in TARGET:
        e = np.average(acc, axis=0, weights=wt); t = lin(np.array([int(TARGET[d['cls']][i:i + 2], 16) / 255 for i in (0, 2, 4)]))
        if d['name'] == 'shrubJuniper': t = lin(np.array([0x3a, 0x52, 0x40]) / 255)
        d['cfix'] = t / np.maximum(e, 1e-3)
for d in protos:
    d['parts1'] = [p for p in d['parts1'] if p['tex'] not in DROP_TEX and len(p['idx'])]
    H = max(np.array(p['pos'])[:, 1].max() for p in d['parts']); k = 12.0 / H
    leafV = [np.array(p['pos']) * k for p in d['parts'] if p['role'] == 'leaf']
    yc = (min(v[:, 1].min() for v in leafV) + max(v[:, 1].max() for v in leafV)) / 2 if leafV else 6
    # (step 35) the wood stands on the ground: a tree whose trunk starts above 0 (the linden) is lowered onto it; a lod 1 whose
    # simplified wood lost the foot of the trunk (Plantation pine: 2 m) takes the lod 0 wood instead (a crown floating in the air)
    wmin = lambda parts: min((np.array(p['pos'])[np.unique(np.array(p['idx']).reshape(-1))][:, 1].min() * k for p in parts if p['role'] == 'bark'), default=0.0)
    dy = wmin(d['parts']) if d['cls'] != 'shrub' else 0.0
    if wmin(d['parts1']) > wmin(d['parts']) + 0.25 or d['name'] == 'lindenHQ': d['parts1'] = [p for p in d['parts1'] if p['role'] == 'leaf'] + [p for p in d['parts'] if p['role'] == 'bark']; print('  lod 1 takes the lod 0 wood:', d['name'])
    g0, P = emit(d, d['parts'], k, yc, dy)
    g1, _ = emit(d, [q for q in (thin(p, KEEP1.get(d['name'], 0.22)) if p['role'] == 'leaf' else p for p in d['parts1']) if len(q['idx'])], k, yc, dy)
    for p in d['parts']:
        srcs.add('gravel_rally' if p['tex'].startswith('gravel_rally') else p['tex'].split('-')[0])
    meta.append(dict(name=d['name'], cls=d['cls'], g=[g0, g1], hw=round(float(np.abs(P[:, [0, 2]]).max()) + 0.15, 3),
                     y0=round(float(P[:, 1].min()) - 0.05, 3), y1=round(float(P[:, 1].max()) + 0.15, 3)))
G64 = base64.b64encode(zlib.compress(bytes(buf), 9)).decode()
cred = []
for s, (t, l) in CREDITS.items():
    if any(x.startswith(s) for x in used): cred.append(f"{t} (Sketchfab), {l}{', modified' if l.startswith('CC') else ''}")
with open(OUT, 'w') as o:
    o.write("// GENERATED by tools/treepack.py (tools/glbtrees.py -> tools/treesimp.mjs -> tools/treepack.py) from the Sketchfab tree models.\n")
    o.write("// MODIFIED: trees split out of their packs, branches simplified, leaf cards thinned, retextured into one atlas, geometry quantised.\n")
    for c in cred: o.write('// ' + c + '\n')
    o.write('export const H = ' + json.dumps(dict(q=Q, uq=UQ, protos=meta, tiles=TILES)) + ';\n')
    o.write("export const G = '" + G64 + "';\n")
    o.write("export const T = 'data:image/webp;base64," + A64 + "';\n")
    o.write('export const CREDIT = ' + json.dumps('Trees: ' + '; '.join(cred) + '.') + ';\n')
print('protos', len(meta), 'atlas', AW, 'x', AH, 'tiles', len(tiles), 'webp b64', len(A64), 'geometry raw', len(buf), 'b64', len(G64))
for m in meta: print(f"  {m['name']:20s} {m['cls']:6s} " + '  '.join(f"lod{i} {g['ni'] // 3:5d} (leaf {g['leaf']}, wood {g['bark']})" for i, g in enumerate(m['g'])) + f" hw {m['hw']}")
