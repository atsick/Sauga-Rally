# Rally step 80 (4 Dec): a downloaded GLB prop or building -> src/models/<name>.js for src/propglb.js (his hay bales, the old wooden barn,
# the brick house with barn; Sketchfab, CC BY 4.0, modified). Run: python3 -I tools/glbprop.py <in.glb> <out.js> <model>   (DEBUG=1: /tmp/prop_<model>.png)
# What it does: every node -> one or more named pieces (each standing on y = 0, centred in x / z, metres, y up, the model's own facing);
# the colour textures of all its materials -> ONE atlas JPEG (tiles), or the one texture as it is when its uv repeat (the hay); the alpha of
# cut-out / see-through materials -> a small grey PNG (alpha map, cut at half); geometry welded, quantised (16-bit positions / uv,
# 8-bit octahedral normals) and zlib-packed, like tools/glbcar.py.
import sys, os, io, json, zlib, base64, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
from glbload import load

SRC, OUT, MODEL = sys.argv[1:4]
DEBUG = bool(os.environ.get('DEBUG'))
CFG = {
  # FrodoUndead's 'Hay Bales': a big round bale (Object_4) and a small square bale (Object_6); one straw texture, repeated (uv past 0-1).
  # Scaled to Estonian field sizes: the round bale 1.65 m across, 1.25 m wide; the square bale 0.49 x 0.35 x 1.03 m
  'hay': dict(repeat=True, tex=512, pieces={'Object_4': ('round', (.8, .8, .52)), 'Object_6': ('square', (.7, .7, .7))},
              credit="Hay Bales by FrodoUndead (Sketchfab), CC BY 4.0, modified", title='Hay Bales', author='FrodoUndead (https://sketchfab.com/FrodoUndead)'),
  # Luthor Gameart's 'Old wooden barn': six materials -> a 2048 x 1024 atlas of 512 tiles (4 x 2); one piece
  'barn': dict(repeat=False, atlas=(2048, 1024, 512), one='barn', scale=1.25,  # (x 1.25: a field barn 4.8 x 8 m, 5.8 m to the ridge)
               credit="Old wooden barn by Luthor Gameart (Sketchfab), CC BY 4.0, modified", title='Old wooden barn', author='Luthor Gameart (https://sketchfab.com/mitin41401)'),
  # Vitalii.Sandula's 'Rural Brick House with Barn and Chicken Coop': three materials -> a 2048 x 1024 atlas (the main one at 1024)
  'brick': dict(repeat=False, atlas=(2048, 1024, 1024), one='brickhouse', scale=2.0,  # (x 2: the model is half size; now 9.3 x 12.8 m, eaves 2.7 m)
                credit="Rural Brick House with Barn and Chicken Coop by Vitalii.Sandula (Sketchfab), CC BY 4.0, modified", title='Rural Brick House with Barn and Chicken Coop',
                author='Vitalii.Sandula (https://sketchfab.com/Vitalii.Sandula)'),
}[MODEL]
parts, J = load(SRC)
RAW = open(SRC, 'rb').read(); _l = struct.unpack('<I', RAW[12:16])[0]; _b0 = 20 + _l; BIN = RAW[_b0 + 8:_b0 + 8 + struct.unpack('<I', RAW[_b0:_b0 + 4])[0]]
def img(i, mode='RGBA'):
    bv = J['bufferViews'][J['images'][i]['bufferView']]; o = bv.get('byteOffset', 0)
    return Image.open(io.BytesIO(BIN[o:o + bv['byteLength']])).convert(mode)
MAT = {m['name']: m for m in J['materials']}
def base_src(mname): return J['textures'][MAT[mname]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']

# ---------------- textures ----------------
TILE = {}; ALPHA = None
if CFG['repeat']:
    m0 = parts[0]['mat']; TEXIM = img(base_src(m0), 'RGB').resize((CFG['tex'], CFG['tex']), Image.LANCZOS)
else:
    AW, AH, T = CFG['atlas']; TEXIM = Image.new('RGB', (AW, AH), (90, 90, 90)); AL = Image.new('L', (AW, AH), 255); cut = False
    mats = []
    for p in parts:
        if p['mat'] not in mats: mats.append(p['mat'])
    mats.sort(key=lambda m: -sum(len(p['idx']) for p in parts if p['mat'] == m))  # the biggest material first (it gets the first, maybe bigger, tile)
    x = y = 0
    for k, m in enumerate(mats):
        t = T; im = img(base_src(m))
        if x + t > AW: x = 0; y += t
        if y + t > AH: t = AH - y if AH - y >= 128 else t  # (should not happen with the sizes above)
        TEXIM.paste(im.convert('RGB').resize((t, t), Image.LANCZOS), (x, y))
        if MAT[m].get('alphaMode') in ('MASK', 'BLEND'): AL.paste(im.getchannel('A').resize((t, t), Image.LANCZOS), (x, y)); cut = True
        TILE[m] = (x, y, t); x += t
        if T == 1024 and k == 0: T = 512  # (brick: the main material 1024, the others 512 beside it)
    ALPHA = AL.resize((AW // 4, AH // 4), Image.LANCZOS) if cut else None
    print('tiles', TILE)

def tile_uv(m, uv):
    if CFG['repeat']: return uv
    x, y, t = TILE[m]; AW, AH, _ = CFG['atlas']; u = np.clip(uv[:, 0], 0, 1); v = np.clip(uv[:, 1], 0, 1)
    return np.c_[(x + .5 + u * (t - 1)) / AW, (y + .5 + v * (t - 1)) / AH]

# ---------------- pieces ----------------
PIECES = {}
for p in parts:
    if 'pieces' in CFG:
        if p['name'] not in CFG['pieces']: continue
        name, sc = CFG['pieces'][p['name']]
    else: name, sc = CFG['one'], (CFG['scale'],) * 3
    v = p['idx']; P = p['pos'][v] * np.array(sc); N = p['nrm'][v] / np.array(sc); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
    d = PIECES.setdefault(name, {'P': [], 'N': [], 'U': []}); d['P'].append(P); d['N'].append(N); d['U'].append(tile_uv(p['mat'], p['uv'][v]))
def octenc(n):
    n = n / (np.abs(n).sum(1, keepdims=True) + 1e-12); x, y = n[:, 0].copy(), n[:, 1].copy(); neg = n[:, 2] < 0
    x2 = (1 - np.abs(y)) * np.sign(x + 1e-12); y2 = (1 - np.abs(x)) * np.sign(y + 1e-12); x[neg], y[neg] = x2[neg], y2[neg]
    return np.clip(np.round(np.c_[x, y] * 127), -127, 127).astype(np.int8)
blob = bytearray(); header = {'pieces': [], 'credit': CFG['credit']}
def put(a):
    global blob
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob += a.tobytes(); return o
for name, d in PIECES.items():
    P = np.concatenate(d['P']); N = np.concatenate(d['N']); U = np.concatenate(d['U'])
    lo, hi = P.min(0), P.max(0); c = (lo + hi) / 2; P = P - np.array([c[0], lo[1], c[2]]); size = hi - lo
    qlo = -size / 2 * np.array([1, 0, 1]); qhi = qlo + size; qhi = np.where(qhi - qlo < 1e-6, qlo + 1e-3, qhi)
    qp = np.round((P - qlo) / (qhi - qlo) * 65535).clip(0, 65535).astype(np.uint16); qn = octenc(N)
    ulo, uhi = U.min(0), U.max(0); uhi = np.where(uhi - ulo < 1e-6, ulo + 1e-3, uhi); qu = np.round((U - ulo) / (uhi - ulo) * 65535).astype(np.uint16)
    rec = np.concatenate([qp.view(np.uint8).reshape(len(P), -1), qn.view(np.uint8), qu.view(np.uint8).reshape(len(P), -1)], 1)
    uniq, inv = np.unique(rec, axis=0, return_inverse=True); inv = inv.reshape(-1)
    first = np.zeros(len(uniq), int); first[inv[::-1]] = np.arange(len(inv))[::-1]
    order = np.argsort(first); remap = np.empty_like(order); remap[order] = np.arange(len(order)); sel = first[order]
    idx = remap[inv].astype(np.uint16 if len(uniq) < 65536 else np.uint32)
    header['pieces'].append({'name': name, 'nv': int(len(sel)), 'ni': int(len(idx)), 'i32': bool(len(uniq) >= 65536), 'q': [[round(float(v), 5) for v in qlo], [round(float(v), 5) for v in qhi]],
                             'uq': [[round(float(v), 5) for v in ulo], [round(float(v), 5) for v in uhi]], 'size': [round(float(v), 3) for v in size],
                             'pos': put(qp[sel]), 'nrm': put(qn[sel]), 'uv': put(qu[sel]), 'idx': put(idx)})
    print(name, 'size', size.round(2), 'verts', len(sel), 'tris', len(idx) // 3)
packed = zlib.compress(bytes(blob), 9)
jb = io.BytesIO(); TEXIM.save(jb, 'JPEG', quality=84, optimize=True)
ab = None
if ALPHA is not None: b2 = io.BytesIO(); ALPHA.save(b2, 'PNG', optimize=True); ab = b2.getvalue()
if DEBUG: TEXIM.save('/tmp/prop_' + MODEL + '.png')
js = ('// GENERATED by tools/glbprop.py from the Sketchfab GLB (do not edit by hand).\n'
      '// ' + CFG['title'] + ', by ' + CFG['author'] + ', CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).\n'
      '// MODIFIED: rescaled, textures packed into one atlas, normal maps left out, geometry quantised.\n'
      'export const H = ' + json.dumps(header, separators=(',', ':')) + ';\n'
      "export const G = '" + base64.b64encode(packed).decode() + "';\n"
      "export const T = 'data:image/jpeg;base64," + base64.b64encode(jb.getvalue()).decode() + "';\n"
      + ("export const A = 'data:image/png;base64," + base64.b64encode(ab).decode() + "';\n" if ab else "export const A = null;\n"))
open(OUT, 'w').write(js)
print('raw', len(blob), 'zlib', len(packed), 'jpeg', len(jb.getvalue()), 'alpha', len(ab) if ab else 0, 'js', len(js))
if DEBUG:  # four orthographic views coloured from the atlas (front, side, top, three-quarter-ish back)
    from PIL import ImageDraw
    TA = np.asarray(TEXIM); S = 700; can = Image.new('RGB', (S * 2, S * 2), (150, 170, 190))
    allP = np.concatenate([np.concatenate(d['P']) for d in PIECES.values()]); lo, hi = allP.min(0), allP.max(0); c = (lo + hi) / 2; ext = (hi - lo).max() * 1.05
    for vi, (ha, va, da, ds) in enumerate([(0, 1, 2, 1), (2, 1, 0, 1), (0, 2, 1, 1), (0, 1, 2, -1)]):
        im = Image.new('RGB', (S, S), (150, 170, 190)); dr = ImageDraw.Draw(im); tris = []
        for d in PIECES.values():
            P = np.concatenate(d['P']).reshape(-1, 3, 3); U = np.concatenate(d['U']).reshape(-1, 3, 2)
            for t in range(len(P)):
                q = P[t]; u, v = U[t].mean(0); col = TA[int(np.clip(v % 1 if CFG['repeat'] else v, 0, .999) * TA.shape[0]), int(np.clip(u % 1 if CFG['repeat'] else u, 0, .999) * TA.shape[1])]
                n = np.cross(q[1] - q[0], q[2] - q[0]); n /= np.linalg.norm(n) + 1e-9; sh = .6 + .4 * abs(n[1])
                tris.append((q[:, da].mean() * ds, [((x[ha] - c[ha]) / ext * S * (1 if ds > 0 else -1) + S / 2, S / 2 - (x[va] - c[va]) / ext * S) for x in q], tuple(int(k * sh) for k in col)))
        tris.sort(key=lambda t: t[0])
        for _, pts, col in tris: dr.polygon(pts, fill=col)
        can.paste(im, ((vi % 2) * S, (vi // 2) * S))
    can.save('/tmp/propview_' + MODEL + '.png')
