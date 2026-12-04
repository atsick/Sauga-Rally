# Rally steps 19-23 (28 Nov): an imported GLB car -> src/models/<id>.js for src/carglb.js (Daniel Zhabotinsky's Sketchfab models, CC BY 4.0,
# modified). Run: python3 -I tools/glbcar.py asti_stradale_89.glb src/models/trioasti.js asti
#              python3 -I tools/glbcar.py thunderbolt_96.glb src/models/ridgethunder.js thunder      (DEBUG=1: pieces + /tmp/atlas_<model>.png)
# What it does: model -> game body frame (x lateral, left -, y up, ground 0, z = -lon, front -z), scaled so the model's own axles land on
# the physics axles (lon 1.1 / -1.5); badges and number plates dropped; the parts split into the game's hinged pieces (bonnet, front
# doors with their window, frame, handle and door card, bumpers, mirrors); the tyre split from the rim; the rally kit (cage, bonnet
# lamp pod, printed mudflaps) added; every texture cropped into ONE 1024x1024 atlas (JPEG); per-vertex material kind + roughness /
# metalness (from the model's own maps); geometry quantised (16-bit positions / uv, 8-bit octahedral normals) and zlib-packed.
import sys, os, json, zlib, base64, io, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from glbload import load
from comps import components

SRC, OUT = sys.argv[1:3]
MODEL = sys.argv[3] if len(sys.argv) > 3 else 'asti'
DEBUG = bool(os.environ.get('DEBUG'))
# per model: where its front doors are (model units: x forward, y up, z right), how they come out of the shell, mirrors, kit colours
CFG = {
  'asti': dict(  # Asti Stradale '89 -> trioN: door skins + mirrors are islands of the body mesh
    door='islands', door_x=(-0.40, 0.80), bpil=-0.345, mirror_x=(0.4, 0.6), mirror_y=0.85, rim_r=0.26,
    card_x=(-0.36, 0.75), cage=[.85, .12, .1], pod=True, rim=(236, 236, 238), flap=('NORD', 'GRAVEL'), flap_bg=(29, 63, 143), spoiler='body',
    credit="Asti Stradale '89 by Daniel Zhabotinsky (Sketchfab), CC BY 4.0, modified", title="Asti Stradale '89 - Low poly model"),
  'thunder': dict(  # Thunderbolt '96 -> ridgeN: the doors are part of the shell, cut along their seams (rear x -0.27, front a curve)
    door='seam', door_x=(-0.30, 0.86), bpil=-0.29, seam_rear=-0.27, seam_front=([0.2, 0.3, 0.6, 0.9], [0.81, 0.817, 0.85, 0.80]), seam_y=(0.24, 0.885),
    mirror_x=(0.5, 0.78), mirror_y=0.8, rim_r=0.26,
    card_x=(-0.30, 0.81), cage=[.78, .79, .82], pod=False, rim=(236, 236, 238), flap=('RAUDNA',), flap_bg=(179, 22, 26), spoiler='trunk',
    credit="Thunderbolt '96 by Daniel Zhabotinsky (Sketchfab), CC BY 4.0, modified", title="Thunderbolt '96 - Low Poly Model"),
  'cheetah': dict(  # Cheetah '84 -> solarN: mid-engine wedge; doors cut along the seams (the rear seam leans back), the model's 'Trunk' is the
    # FRONT lid (-> hood) and its 'Hood' the rear engine cover (-> trunk); bigger rear wheels; no wing of its own (the Solar's two-level wing added)
    door='seam', door_x=(-0.47, 0.75), bpil=-0.42, seam_rear=([0.2, 0.27, 0.8, 0.9], [-0.385, -0.393, -0.45, -0.46]),
    seam_front=([0.2, 0.6, 0.85, 0.95], [0.717, 0.717, 0.677, 0.67]), seam_y=(0.25, 0.9), seam_top=([-0.5, 0.75], [0.795, 0.86]),
    mirror_x=(0.4, 0.6), mirror_y=0.75, rim_r=0.26, card_x=(-0.40, 0.68), lids={'Trunk': 'hood', 'Hood': 'trunk'},
    y_ref='front', rear_wheel=True, interior_tile=(336, 768, 512, 256, 0, 0, .93, .52),
    cage=[.95, .7, .05], pod=False, rim=(196, 199, 204), rim_rm=(.22, .85), flap=('NORD',), flap_bg=(242, 194, 48), spoiler='trunk',
    wing=dict(h=.3, span=1.66, chord=.34, two=.13, plate=(242, 194, 48)),
    credit="Cheetah '84 by Daniel Zhabotinsky (Sketchfab), CC BY 4.0, modified", title="Cheetah '84 - Low poly Model"),
  'sanremo': dict(  # Sanremo '70 -> savannaN: 70s two-door GT coupé; NO seams in the shell (the door outline is only a shadow decal), so the
    # shell's triangles are SPLIT along the door's front and rear edges first (seam_clip); mirrors are chrome pieces of the trim mesh;
    # see-through chrome trim decals (UCB_GenMaskTrim) cut out by their alpha (trim mask); no calipers, no rear bumper part, no boot lid
    door='seam', seam_clip=[(0, -0.56), (0, 0.53)], door_x=(-0.58, 0.57), bpil=-0.555, seam_rear=-0.56, seam_front=([0.0, 2.0], [0.53, 0.53]), seam_y=(0.2, 0.86), belt_max=0.88,
    mirror_x=(0.48, 0.66), mirror_y=0.78, mirror_in_bottom=True, side_z=0.45, rim_r=0.25, card_x=(-0.55, 0.5),
    interior_tile=(336, 768, 512, 256, 0, 0, .96, .5), cage=[.2, .55, .3], pod=False, rim=(236, 236, 238), flap=('SAFARI',), flap_bg=(31, 122, 58), spoiler='body',
    bullbar=True, snorkel=True,
    credit="Sanremo '70 by Daniel Zhabotinsky (Sketchfab), CC BY 4.0, modified", title="Sanremo '70 - Low poly model"),
  'toyama': dict(  # Generic Toyama XR Sedan (mk2design) -> sapphireN: another author's layout, turned into this one by tools/glbmk2.py
    layout='mk2', door='parts', door_x=(-0.30, 0.82), bpil=-0.29, rim_r=0.27, belt_max=0.99, card_x=(9, 9), paint_mat='Body_Paint',
    mk2=dict(paint_mat='Body_Paint', tex_mat='Textures', chrome_mat='Body_Chrome', black_mat='Perfect_Black',
             glass_mats={'Body_Glass': 'clear', 'Body_Glass_Red': 'Taillights_Glass_red', 'Body_Glass_Orange': 'Glass_Body_amber'},
             door_lat=0.5, door_lat_trim=0.55, door_rear=-0.30, door_y=(0.28, 1.42), door_front=([0.0, 0.97, 1.36, 1.45], [0.82, 0.82, 0.30, 0.20]),
             mirror=(0.74, 0.9, 0.40, 0.66), front_lamp=(0.80, 0.55, 0.82, 1.76, 2.10), rear_lamp=(0.82, 0.66, 0.97, -2.16, -1.82),
             bumper_f=(0.88, 0.0, 0.68, 1.50, 2.30), bumper_r=(0.88, 0.0, 0.725, -2.30, -1.40), hood=(0.85, 0.66, 0.72), trunk=(-1.45, 0.66, 0.68),
             hood_scoop=(0.36, 0.85, 1.05, 1.10, 1.60), plate=(0.27, 0.42, 0.60, -2.30, -2.10), badge=(0.06, 0.5, 0.75, 2.0, 2.2), cabin_lat=0.62),
    tiles={'Textures': (0, 0, 512, 512, 0, 0, 1, 1), 'Tire': (0, 0, 512, 512, 0, 0, 1, 1)},
    swatches={'plastic': (12, 12, 13), 'glass': (34, 38, 44), 'clearlens': (150, 158, 168), 'lensred': (176, 14, 12), 'lensamber': (240, 112, 16)},
    mat_sw={'Body_Plastic': 'plastic', 'Perfect_Black': 'black', 'Body_Chrome': 'chrome', 'Body_Alloy': 'rimwhite', 'Body_Glass': 'glass', 'Body_Glass_Red': 'lensred', 'Body_Glass_Orange': 'lensamber'},
    mat_rm={'Body_Plastic': (.55, .1), 'Perfect_Black': (.7, 0), 'Body_Chrome': (.12, 1), 'Body_Alloy': (.3, .85), 'Body_Glass': (.05, 0), 'Body_Glass_Red': (.15, 0), 'Body_Glass_Orange': (.15, 0)},
    cage=[.9, .68, .14], pod=False, rim=(201, 160, 62), rim_rm=(.28, .9), flap=('NORD',), flap_bg=(27, 61, 153), spoiler='trunk',
    credit="Generic Toyama XR Sedan by mk2design (Sketchfab), CC BY 4.0, modified", title="Generic Toyama XR Sedan",
    author_line="mk2design (https://sketchfab.com/mk2design)"),
  'mini': dict(  # Mini Cooper Mk1 (Ivan_WSK) -> cubN: paint in the texture, no seams in the mesh: cut and sorted by tools/glbiw.py
    layout='iw', door='parts', door_x=(-0.31, 0.62), bpil=-0.31, rim_r=0.2, belt_max=0.89, card_x=(9, 9), paint_mat='PAINT', mirror_parent='body',
    iw=dict(door=dict(lat=0.45, lat_int=0.45, rear=0.31, front=([0.0, 0.88, 1.22], [-0.62, -0.62, -0.36]), y=(0.27, 1.225), a_n=(0.607, -0.794, 1.027)),
            bonnet=dict(z=-0.80, x=(0.45, 0.12), lip=(-1.35, 0.64)), boot=dict(z=1.30, x=0.49, y=(0.40, 0.84)), roof_y=1.15,
            mirror=(0.5, 0.7, 0.8, 1.0, -1.22, -1.08), tail=(0.5, 0.65, 0.44, 0.66, 1.36, 1.47),
            drop=[(0, .27, .15, .31, -1.52, -1.48), (0, .29, .495, .63, 1.48, 1.56), (0, .29, .44, .63, 1.49, 1.535), (0, .05, .6, .71, -1.47, -1.40), (0, .13, .64, .69, -1.47, -1.40), (0, .07, .78, .86, 1.40, 1.48)]),
    tiles={'Mini_body_mtl': (0, 0, 512, 512, 0, 0, 1, 1), 'Mini_equip_mtl': (512, 0, 512, 512, 0, 0, 1, 1), 'Mini_WheelsGlass_mtl': (0, 512, 512, 512, 0, 0, 1, 1)},
    blank={'Mini_equip_mtl': [(.925, .925, .975, .975, (34, 34, 36)), (.265, .95, .32, 1.0, (160, 176, 190)), (.915, .22, 1.0, .49, (184, 184, 184)), (.6, .72, .7, .99, (184, 184, 184))]},
    cage=[.92, .92, .9], pod=False, rim=(198, 201, 206), rim_rm=(.25, .85), flap=('SAUGA',), flap_bg=(20, 20, 20), spoiler='body',
    spots=dict(n=4, r=.075, xs=(-.39, -.13, .13, .39)),
    credit="Mini Cooper Mk1 by Ivan_WSK (Sketchfab), CC BY 4.0, modified", title="Mini Cooper Mk1",
    author_line="Ivan_WSK (https://sketchfab.com/ivan-wsk)"),
  'quattro': dict(  # Audi Quattro S1 (TonyWony) -> solarN (step 79): one mesh, the original livery baked in its texture: every panel is
    # paint, sorted by tools/glbq.py, which also builds the cabin the model lacks; its own wing and six-lamp bumper pod are kept
    layout='q', door='parts', door_x=(-0.48, 0.79), bpil=-0.47, rim_r=0.24, rim_tex=True, roof_cap=1.43, belt_max=0.93, card_x=(9, 9), paint_mat='PAINT',
    tiles={'Audi': (0, 0, 1024, 512, 0, 0, 1, 1)},
    swatches={'glass': (30, 33, 38), 'hlens': (176, 182, 190), 'lensred': (176, 14, 12), 'floor': (38, 38, 40), 'dash': (20, 20, 22), 'card': (54, 52, 50), 'liner': (98, 96, 92),
              'seat': (32, 34, 42), 'belt': (176, 26, 30), 'tyre': (22, 22, 22), 'spr': (150, 152, 156)},
    mat_sw={'QGLASS': 'glass', 'QLENS': 'lens', 'QHEAD': 'hlens', 'QRED': 'lensred', 'QFLOOR': 'floor', 'QDASH': 'dash', 'QCARD': 'card', 'QLINER': 'liner', 'QSEAT': 'seat',
            'QBELT': 'belt', 'QTYRE': 'tyre', 'QRIM': 'spr'},
    mat_rm={'QGLASS': (.05, 0), 'QLENS': (.1, 0), 'QHEAD': (.06, .3), 'QRED': (.15, 0), 'QFLOOR': (.85, 0), 'QDASH': (.6, 0), 'QCARD': (.75, 0), 'QLINER': (.9, 0), 'QSEAT': (.85, 0),
            'QBELT': (.7, 0), 'QTYRE': (.9, 0), 'QRIM': (.4, .6)},
    cage=[.95, .7, .05], pod=False, rim=(196, 199, 204), rim_rm=(.22, .85), flap=('NORD',), flap_bg=(242, 194, 48), spoiler='body',
    credit="Audi Quattro S1 by TonyWony (Sketchfab), CC BY 4.0, modified", title="Audi Quattro S1",
    author_line="TonyWony (https://sketchfab.com/TonyWony)"),
}[MODEL]
parts, J = load(SRC)
if CFG.get('layout') == 'q':  # (Quattro) one mesh, livery in the texture: sorted (and a cabin built) by tools/glbq.py
    from glbq import adapt as adapt_q
    _rb = open(SRC, 'rb').read(); _l0 = struct.unpack('<I', _rb[12:16])[0]; _bb = _rb[20 + _l0 + 8:]
    _bv = J['bufferViews'][J['images'][J['textures'][J['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]['bufferView']]
    parts = adapt_q(parts, CFG, np.asarray(Image.open(io.BytesIO(_bb[_bv.get('byteOffset', 0):_bv.get('byteOffset', 0) + _bv['byteLength']])).convert('RGB')).astype(float))
if CFG.get('layout') == 'mk2':  # (Toyama) another author's layout: sorted into this script's part names first
    from glbmk2 import adapt
    parts = adapt(parts, CFG['mk2'])
if CFG.get('layout') == 'iw':  # (Mini) paint in the texture, no seams: cut and sorted first; it reads the colour textures
    from glbiw import adapt as adapt_iw
    _rb = open(SRC, 'rb').read(); _l0 = struct.unpack('<I', _rb[12:16])[0]; _bb = _rb[20 + _l0 + 8:]
    def _img(m):
        bv = J['bufferViews'][J['images'][J['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]['bufferView']]; o = bv.get('byteOffset', 0)
        return np.asarray(Image.open(io.BytesIO(_bb[o:o + bv['byteLength']])).convert('RGB'))
    parts = adapt_iw(parts, CFG['iw'], {m['name']: _img(m) for m in J['materials']})
RAW = open(SRC, 'rb').read(); _l = struct.unpack('<I', RAW[12:16])[0]; _b0 = 20 + _l; BIN = RAW[_b0 + 8:_b0 + 8 + struct.unpack('<I', RAW[_b0:_b0 + 4])[0]]
def img(i):
    bv = J['bufferViews'][J['images'][i]['bufferView']]; o = bv.get('byteOffset', 0)
    return Image.open(io.BytesIO(BIN[o:o + bv['byteLength']])).convert('RGB')
TEXOF = {}
for m in J['materials']:
    pbr = m.get('pbrMetallicRoughness', {})
    src = lambda k: J['textures'][pbr[k]['index']]['source'] if k in pbr else None
    TEXOF[m['name']] = (src('baseColorTexture'), src('metallicRoughnessTexture'), pbr.get('metallicFactor', 1.0), pbr.get('roughnessFactor', 1.0))

# ---------------- frame: the model's axles onto the physics axles ----------------
WH = {p['name'].split('WheelStock_')[1][:2]: p for p in parts if 'WheelStock' in p['name']}
C = {k: (p['pos'].min(0) + p['pos'].max(0)) / 2 for k, p in WH.items()}
mxF, mxR = (C['FL'][0] + C['FR'][0]) / 2, (C['RL'][0] + C['RR'][0]) / 2
S = 2.6 / (mxF - mxR); mzC = np.mean([c[2] for c in C.values()]); myC = np.mean([c[1] for c in C.values()])
if CFG.get('y_ref') == 'front': myC = (C['FL'][1] + C['FR'][1]) / 2  # (different wheel sizes front / rear: the front axle on the physics axle height)
WY = 0.31  # wheel centre height in body space (ground 0); the game's own bodies use AXY .3
def tog(P): return np.c_[S * (P[:, 2] - mzC), S * (P[:, 1] - myC) + WY, -(S * (P[:, 0] - mxR) - 1.5)]
def tognrm(N): return np.c_[N[:, 2], N[:, 1], -N[:, 0]]
R_MODEL = np.mean([(p['pos'][:, 1].max() - p['pos'][:, 1].min()) / 2 for k, p in WH.items() if not CFG.get('rear_wheel') or k[0] == 'F'])
SW = 0.311 / R_MODEL  # the wheel is scaled to the physics tyre radius
print('scale', round(S, 4), 'wheel scale', round(SW, 4), 'model wheelbase', round(mxF - mxR, 3), 'tyre r', round(R_MODEL, 4))

# ---------------- atlas (1024 x 1024, sRGB JPEG) ----------------
AT = 1024
ATL = Image.new('RGB', (AT, AT), (40, 40, 42))
TILE = {  # material -> (x, y, w, h, u0, v0, u1, v1) crop of its colour texture
    'UCB_BOTTOM': (0, 0, 512, 512, 0, 0, 1, 1),
    'UCB_Lights_and_Glass': (512, 0, 512, 512, 0, 0, 1, 1),
    'UCB_Interiors_2': (0, 512, 336, 512, .655, 0, 1, .52),
    'RB1c_Tire_1k': (336, 512, 256, 256, 0, 0, 1, 1),
}
TILE['UCB_Lights_and_Glass_Transperent'] = TILE['UCB_Lights_and_Glass']
TILE['UCB_BOTTOM_LT'] = TILE['UCB_BOTTOM']
if CFG.get('interior_tile'): TILE['UCB_Interiors_2'] = CFG['interior_tile']
TILE.update(CFG.get('tiles', {}))
TRIM_TILE = (848, 768, 176, 176, 0, 0, 1, 1)
if 'UCB_GenMaskTrim' in TEXOF: TILE['UCB_GenMaskTrim'] = TRIM_TILE  # see-through trim decals: colour over black here, the alpha in MASK
TILE = {k: v for k, v in TILE.items() if k in TEXOF}
done = set()
for mname, (x, y, w, h, u0, v0, u1, v1) in TILE.items():
    ci = TEXOF[mname][0]
    if ci in done: continue
    done.add(ci); im = img(ci); W0, H0 = im.size
    for (b0, b1, b2, b3, bc) in CFG.get('blank', {}).get(mname, []): ImageDraw.Draw(im).rectangle((int(b0 * W0), int(b1 * H0), int(b2 * W0), int(b3 * H0)), fill=bc)  # (Mini) badges / plate lettering painted out
    ATL.paste(im.crop((int(u0 * W0), int(v0 * H0), int(u1 * W0), int(v1 * H0))).resize((w, h), Image.LANCZOS), (x, y))
MASK = None
if 'UCB_GenMaskTrim' in TEXOF:
    bv = J['bufferViews'][J['images'][TEXOF['UCB_GenMaskTrim'][0]]['bufferView']]; o = bv.get('byteOffset', 0)
    tim = Image.open(io.BytesIO(BIN[o:o + bv['byteLength']])).convert('RGBA').resize(TRIM_TILE[2:4], Image.LANCZOS)
    blk = Image.new('RGBA', tim.size, (0, 0, 0, 255)); blk.alpha_composite(tim); ATL.paste(blk.convert('RGB'), TRIM_TILE[:2])
    MASK = tim.getchannel('A')  # stored as a small PNG next to the atlas; the body shader drops trim pixels under half alpha
# swatches (solid colours for the generated rally parts), 16 px each in a column at x 848
def lin2s(c): c = np.clip(np.array(c, float), 0, 1); return tuple(int(round(255 * v)) for v in np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055))
SW_COL = {'rimwhite': CFG['rim'], 'cage': lin2s(CFG['cage']), 'black': (14, 14, 16), 'chrome': (226, 228, 232), 'lens': (255, 250, 236), 'flapback': (16, 16, 18), **CFG.get('swatches', {})}
SWUV = {}
for k, (name, col) in enumerate(SW_COL.items()):
    x0, y0 = 848, 512 + k * 16; ATL.paste(Image.new('RGB', (16, 16), col), (x0, y0)); SWUV[name] = ((x0 + 8) / AT, (y0 + 8) / AT)
# printed mudflap (the Trio's: NORDGRAVEL on blue) at 592, 512, 256 x 256
FLAP = (592, 512, 256, 256)
fl = Image.new('RGB', FLAP[2:], CFG['flap_bg']); dr = ImageDraw.Draw(fl)
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 34)
except Exception: font = ImageFont.load_default()
for k, t in enumerate(CFG['flap']):
    bb = dr.textbbox((0, 0), t, font=font); dr.text(((256 - (bb[2] - bb[0])) / 2, (100 if len(CFG['flap']) == 1 else 70) + k * 64), t, fill=(255, 255, 255), font=font)
dr.rectangle((0, 0, 255, 14), fill=(242, 242, 236)); dr.rectangle((0, 241, 255, 255), fill=(242, 242, 236))
ATL.paste(fl, FLAP[:2])
MRIMG = {}
def rm_at(mname, uv):
    t = TEXOF.get(mname)
    if mname in CFG.get('mat_rm', {}): return np.tile(CFG['mat_rm'][mname], (len(uv), 1))
    if mname.startswith('UCB_Lights'): return np.tile([.06, 0.], (len(uv), 1))
    if not t or t[1] is None: return np.tile([.5, 0.], (len(uv), 1))
    if t[1] not in MRIMG: MRIMG[t[1]] = np.asarray(img(t[1]), float) / 255
    A = MRIMG[t[1]]; H0, W0 = A.shape[:2]
    px = np.clip((uv[:, 0] % 1) * W0, 0, W0 - 1).astype(int); py = np.clip((uv[:, 1] % 1) * H0, 0, H0 - 1).astype(int)
    return np.c_[np.clip(A[py, px, 1] * t[3], .04, 1), np.clip(A[py, px, 2] * t[2], 0, 1)]
def atlas_uv(mname, uv):
    x, y, w, h, u0, v0, u1, v1 = TILE[mname]
    u = np.clip((uv[:, 0] - u0) / (u1 - u0), 0, 1); v = np.clip((uv[:, 1] - v0) / (v1 - v0), 0, 1)
    return np.c_[(x + .5 + u * (w - 1)) / AT, (y + .5 + v * (h - 1)) / AT]

# ---------------- splitting triangles along a plane (doors with no seam in the mesh) ----------------
def clip_part(p, axis, val, sel_fn):
    P, N, UV, I = p['pos'], p['nrm'], p['uv'], p['idx'].reshape(-1, 3)
    P2, N2, U2, out = [*P], [*N], [*UV], []
    def lerp(a, b, t):
        P2.append(P2[a] + (P2[b] - P2[a]) * t); n = N2[a] + (N2[b] - N2[a]) * t; N2.append(n / (np.linalg.norm(n) + 1e-12)); U2.append(U2[a] + (U2[b] - U2[a]) * t); return len(P2) - 1
    for t in I:
        d = [P[v][axis] - val for v in t]
        if not sel_fn(P[t].mean(0)) or all(x >= 0 for x in d) or all(x <= 0 for x in d): out.append(list(t)); continue
        for sgn in (1, -1):  # Sutherland-Hodgman: the part on each side, as a fan
            poly = []
            for k in range(3):
                a, b = t[k], t[(k + 1) % 3]; da, db = d[k] * sgn, d[(k + 1) % 3] * sgn
                if da >= 0: poly.append(a)
                if (da >= 0) != (db >= 0): poly.append(lerp(a, b, da / (da - db)))
            for k in range(1, len(poly) - 1): out.append([poly[0], poly[k], poly[k + 1]])
    q = dict(p); q['pos'] = np.array(P2); q['nrm'] = np.array(N2); q['uv'] = np.array(U2); q['idx'] = np.array(out).reshape(-1); return q

# ---------------- pieces ----------------
# kinds (aK): 0 paint (livery), 1 atlas exterior, 2 interior, 3 head lamp, 4 tail / brake lamp, 5 amber, 6 reverse, 7 pod lens
# glass (aK): 10 side, 11 windscreen, 12 rear window, 13 rear lamp lens
PIECES = {}
def add(piece, P, N, UV, K, RM):
    d = PIECES.setdefault(piece, {'P': [], 'N': [], 'U': [], 'K': [], 'R': []})
    d['P'].append(P); d['N'].append(N); d['U'].append(UV); d['K'].append(np.broadcast_to(np.array(K, float).reshape(-1, 1)[:, 0] if np.ndim(K) else np.full(len(P), K), (len(P),)).astype(float)); d['R'].append(RM)
def emit(piece, p, tris, K, glass=False):
    """triangles (index rows) of source part p into piece, unwelded (welded at the end)"""
    if len(tris) == 0: return
    v = tris.reshape(-1); P = tog(p['pos'][v]); N = tognrm(p['nrm'][v]); m = p['mat']
    UV = atlas_uv(m, p['uv'][v]) if m in TILE else np.tile(SWUV[CFG['mat_sw'][m]], (len(v), 1)) if m in CFG.get('mat_sw', {}) else np.zeros((len(v), 2))
    RM = rm_at(m, p['uv'][v]) if K != 0 else np.tile([.3, 0.], (len(v), 1))
    add(piece, P, N, UV, K, RM)

DOOR_X = CFG['door_x']  # model x range of the front doors (Asti: B pillar at -0.345, the door's front edge at 0.71)
BPIL = CFG['bpil']
door_side = lambda z: 'doorL' if z < 0 else 'doorR'   # model z < 0 = the driver's (left) side = game x < 0
LAMP = {'Headlights': 3, 'Brakelights': 4, 'Backlights': 4, 'Blinkers': 5, 'Reverse': 6}
GLASS = {'Windshield': 11, 'Trunkdoor_glass': 12, 'Rear_Glass': 12, 'Glass_Rear': 12, 'Taillights_Glass': 13, 'Headlight_Glass': 14, 'Secondary_Glass': 14, 'Glass_Body': 10, 'Glass_UCB': 10}  # (order matters: 'Glass_UCB' last)
for p in parts:
    nm = p['name']
    if CFG.get('seam_clip') and any(k in nm for k in ('_Body_', 'Bottom', '_Trim_')):  # (Sanremo) split side triangles along the door edges first
        for ax, val in CFG['seam_clip']: p = clip_part(p, ax, val, lambda cc: abs(cc[2]) > 0.45)
    I = p['idx'].reshape(-1, 3); P = p['pos']; c = P[I].mean(1)
    if 'Numberplate' in nm or 'Badges' in nm: continue           # no plates, no badges
    if 'WheelStock' in nm or 'CaliperStock' in nm: continue        # wheels: below
    if any(k in nm for k in ('Glass_Driver', 'Glass_Passenger')):
        emit(door_side(c[:, 2].mean()) + '_glass', p, I, 10); continue
    g = next((v for k, v in GLASS.items() if k in nm), None)
    if g is not None: emit('body_glass', p, I, g); continue
    paint = p['mat'] == CFG['paint_mat'] if 'paint_mat' in CFG else TEXOF[p['mat']][0] is None  # the body paint: the one material with no colour texture
    l = next((v for k, v in LAMP.items() if k in nm), None)
    if l is not None and not paint: emit('body', p, I, l); continue  # (Cheetah's 'Headlights_Panels' are paint: the lamp covers)
    K = 0 if paint else 2 if 'Interior' in nm or 'Steering' in nm else 8 if p['mat'] == 'UCB_GenMaskTrim' else 1
    if nm.startswith('DoorPart_'):  # (Toyama) parts already sorted onto the front doors / mirrors by tools/glbmk2.py
        for sd in (-1, 1): emit('doorL' if sd < 0 else 'doorR', p, I[np.sign(c[:, 2]) == sd], K)
        continue
    if nm.startswith('MirrorPart_'):
        for sd in (-1, 1): emit('mirrorL' if sd < 0 else 'mirrorR', p, I[np.sign(c[:, 2]) == sd], K)
        continue
    lid = next((v for k, v in CFG.get('lids', {'Hood': 'hood', 'Trunk_door': 'trunk'}).items() if k in nm), None)
    if lid: emit(lid, p, I, K); continue                            # bonnet, and a real boot lid (Thunderbolt) / engine cover (Cheetah)
    if 'bumper_front' in nm.lower(): emit('bumperF', p, I, 7 if nm.endswith('_pod') else K); continue  # (Quattro: its own lamp pod's lenses)
    if 'bumper_rear' in nm.lower(): emit('bumperR', p, I, K); continue
    if 'Spoiler' in nm: emit('trunk' if CFG['spoiler'] == 'trunk' else 'body', p, I, K); continue
    if '_Body_' in nm and paint and CFG['door'] == 'parts': emit('body', p, I, 0); continue  # (Toyama: doors already apart)
    if '_Body_' in nm and paint:  # the shell: its separate islands are the front door skins and the mirrors
        I = p['idx'].reshape(-1, 3); P = p['pos']; c = P[I].mean(1)
        lab, tl = components(P, I); dest = np.array(['body'] * len(I), dtype=object)
        for r in np.unique(tl):
            sel = tl == r; Q = P[np.unique(I[sel])]; mn, mx = Q.min(0), Q.max(0)
            if mn[0] > CFG['mirror_x'][0] and mx[0] < CFG['mirror_x'][1] and mn[1] > CFG['mirror_y'] and (mn[2] > 0.6 or mx[2] < -0.6): dest[sel] = 'mirrorL' if mx[2] < 0 else 'mirrorR'
            elif mn[0] > DOOR_X[0] and mx[0] < DOOR_X[1] and mx[1] < 0.95 and (mn[2] > 0.5 or mx[2] < -0.5): dest[sel] = door_side(mn[2] + mx[2])  # door skin (Asti) / handle
            elif CFG.get('seam_clip') and mx[0] > 0 and mn[0] < BPIL and mn[1] > 0.7 and (mn[2] > 0.5 or mx[2] < -0.5): dest[sel & (c[:, 0] > BPIL)] = door_side(mn[2] + mx[2])  # painted window frame
        if CFG['door'] == 'seam':  # the front door panels cut out of the shell along their seams
            y = c[:, 1]; xf = np.interp(y, *CFG['seam_front'])
            xr = np.interp(y, *CFG['seam_rear']) if isinstance(CFG['seam_rear'], tuple) else CFG['seam_rear']
            yt = np.interp(c[:, 0], *CFG['seam_top']) if 'seam_top' in CFG else CFG['seam_y'][1]
            cut = (dest == 'body') & (np.abs(c[:, 2]) > 0.55) & (c[:, 0] > xr) & (c[:, 0] < xf) & (y > CFG['seam_y'][0]) & (y < yt)
            dest[cut & (c[:, 2] < 0)] = 'doorL'; dest[cut & (c[:, 2] > 0)] = 'doorR'
        for d in set(dest): emit(d, p, I[dest == d], 0)
        continue
    if 'Trim' in nm and p['mat'] == 'UCB_GenMaskTrim' and 'Hood' not in nm:  # (Sanremo) trim decals: the ones on a front door ride with it
        dest = np.array(['body'] * len(I), dtype=object); inD = (c[:, 0] > DOOR_X[0]) & (c[:, 0] < DOOR_X[1]) & (np.abs(c[:, 2]) > 0.55) & (c[:, 1] < 0.9)
        dest[inD & (c[:, 2] < 0)] = 'doorL'; dest[inD & (c[:, 2] > 0)] = 'doorR'
        for d in set(dest): emit(d, p, I[dest == d], 8)
        continue
    if 'Bottom' in nm:  # black trim: the front doors' window frames and handles ride with the doors
        lab, tl = components(P, I); dest = np.array(['body'] * len(I), dtype=object)
        for r in np.unique(tl):
            sel = tl == r; Q = P[np.unique(I[sel])]; mn, mx = Q.min(0), Q.max(0)
            sz = CFG.get('side_z', 0.5); side = mn[2] > sz or mx[2] < -sz
            if not side or mx[1] < 0.5: continue
            if CFG.get('mirror_in_bottom') and mn[0] > CFG['mirror_x'][0] and mx[0] < CFG['mirror_x'][1] and mn[1] > CFG['mirror_y'] and (mn[2] > 0.6 or mx[2] < -0.6): dest[sel] = 'mirrorL' if mx[2] < 0 else 'mirrorR'; continue
            if mn[0] > DOOR_X[0] and mx[0] < DOOR_X[1]: dest[sel] = door_side(mn[2] + mx[2])
            elif mx[0] > 0 and mn[0] < BPIL and mn[1] > 0.7: dest[sel & (c[:, 0] > BPIL)] = door_side(mn[2] + mx[2])  # frame strip across the B pillar
        for d in set(dest): emit(d, p, I[dest == d], 1)
        continue
    if 'Interior' in nm:  # the door cards
        sel = (np.abs(c[:, 2]) > 0.6) & (c[:, 0] > CFG['card_x'][0]) & (c[:, 0] < CFG['card_x'][1]) & (c[:, 1] < 0.93)
        emit('body', p, I[~sel], 2)
        for sd in (-1, 1): emit('doorL' if sd < 0 else 'doorR', p, I[sel & (np.sign(c[:, 2]) == sd)], 2)
        continue
    emit('body', p, I, K)  # suspension, spoiler, steering wheel

# ---------------- wheel (one shared, right-hand: outer face +x), tyre split from the rim; calipers per wheel ----------------
pw = WH['FR']; I = pw['idx'].reshape(-1, 3); cw = tog(C['FR'][None])[0]
Lp = (tog(pw['pos']) - cw) / S * SW  # back to model units, then to the tyre radius
r = np.hypot(Lp[:, 1], Lp[:, 2]); rt = r[I].max(1)
RIM_R = CFG['rim_r']  # (Asti: rim triangles reach r <= .245, the tyre's sidewall and tread r >= .28)
if DEBUG: print('wheel r histogram', np.histogram(rt, bins=16, range=(0, .32)))
tyre = rt > RIM_R
if CFG.get('rim_tex'):  # (Quattro) the rim's lip sits inside the tyre's radius: split by the texture (white rim, dark rubber) instead
    _A = np.asarray(img(TEXOF[pw['mat']][0]), float); _uv = pw['uv'][I].mean(1)
    tyre = _A[np.clip((_uv[:, 1] % 1 * _A.shape[0]).astype(int), 0, _A.shape[0] - 1), np.clip((_uv[:, 0] % 1 * _A.shape[1]).astype(int), 0, _A.shape[1] - 1)].max(1) < 150
for name, sel, K in (('tyre', tyre, 1), ('rim', ~tyre, 1)):
    v = I[sel].reshape(-1)
    if name == 'rim': add(name, Lp[v], tognrm(pw['nrm'][v]), np.tile(SWUV['rimwhite'], (len(v), 1)), K, np.tile(CFG.get('rim_rm', [.32, .25]), (len(v), 1)))  # painted rims
    else: add(name, Lp[v], tognrm(pw['nrm'][v]), atlas_uv(pw['mat'], pw['uv'][v]), K, rm_at(pw['mat'], pw['uv'][v]))
REAR_DY = 0.
if CFG.get('rear_wheel'):  # bigger rear wheels: their own geometry at their own size, the centre raised so the tyre still meets the ground
    pr = WH['RR']; Ir = pr['idx'].reshape(-1, 3); cr = tog(C['RR'][None])[0]
    Lr = (tog(pr['pos']) - cr) / S * SW; rr_ = np.hypot(Lr[:, 1], Lr[:, 2]); R_R = (pr['pos'][:, 1].max() - pr['pos'][:, 1].min()) / 2 * SW
    REAR_DY = float(R_R - 0.311); tyr = rr_[Ir].max(1) > RIM_R * R_R / 0.311
    for name, sel in (('tyreR', tyr), ('rimR', ~tyr)):
        v = Ir[sel].reshape(-1)
        if name == 'rimR': add(name, Lr[v], tognrm(pr['nrm'][v]), np.tile(SWUV['rimwhite'], (len(v), 1)), 1, np.tile(CFG.get('rim_rm', [.32, .25]), (len(v), 1)))
        else: add(name, Lr[v], tognrm(pr['nrm'][v]), atlas_uv(pr['mat'], pr['uv'][v]), 1, rm_at(pr['mat'], pr['uv'][v]))
    print('rear wheel radius', round(R_R, 4), 'raised', round(REAR_DY, 4))
for k, p in WH.items():
    cp = next((q for q in parts if 'CaliperStock_' + k in q['name']), None)
    if cp is None: continue  # (Sanremo: no calipers)
    v = cp['idx'].reshape(-1)
    add('cal' + k, tog(cp['pos'][v]) - tog(C[k][None])[0], tognrm(cp['nrm'][v]), atlas_uv(cp['mat'], cp['uv'][v]), 1, rm_at(cp['mat'], cp['uv'][v]))
WHEEL_X = {k: float(tog(C[k][None])[0][0]) for k in C}  # lateral position of each model wheel centre

# ---------------- body measures (for the hinges, the kit and the livery) ----------------
def cat(piece, key='P'): return np.concatenate(PIECES[piece][key])
BP = cat('body'); allP = np.concatenate([cat(k) for k in ('body', 'hood', 'bumperF', 'bumperR', 'doorL', 'doorR', 'trunk') if k in PIECES])
LON_MIN, LON_MAX = float(-allP[:, 2].max()), float(-allP[:, 2].min())
Y_MAX = float(allP[:, 1].max()); X_MAX = float(np.abs(allP[:, 0]).max())
G = cat('body_glass'); GK = np.concatenate(PIECES['body_glass']['K'])
WS = G[GK == 11]; RW = G[GK == 12]
ws_lo, ws_hi = -WS[:, 2].max(), -WS[:, 2].min()   # windscreen: lon of its top (rear) and bottom (front) edges
roof_y = float(BP[(np.abs(BP[:, 0]) < .3) & (-BP[:, 2] < ws_lo - .3) & (-BP[:, 2] > ws_lo - 1.2) & (BP[:, 1] < CFG.get('roof_cap', 9))][:, 1].max())  # (Quattro: not the aerial)
print('lon', round(LON_MIN, 3), round(LON_MAX, 3), 'height', round(Y_MAX, 3), 'half width', round(X_MAX, 3), 'windscreen lon', round(ws_lo, 3), round(ws_hi, 3), 'roof', round(roof_y, 3))

def holder_of(piece):
    Q = cat(piece); lon = -Q[:, 2]
    if piece.startswith('door'):
        sx = -1 if piece == 'doorL' else 1; front = Q[lon > lon.max() - .06]
        return [float(sx * np.abs(front[:, 0]).max()), 0.6, float(-lon.max())]
    if piece == 'hood': rear = Q[lon < lon.min() + .05]; return [0., float(rear[:, 1].max()), float(-lon.min())]
    if piece == 'trunk': front = Q[lon > lon.max() - .05]; return [0., float(front[:, 1].max()), float(-lon.max())]  # hinged along its front edge
    if piece == 'bumperF': return [0., float(Q[:, 1].max() - .05), float(-lon.min())]
    if piece == 'bumperR': return [0., float(Q[:, 1].max() - .05), float(-lon.max())]
    if piece.startswith('mirror'): inner = Q[np.abs(Q[:, 0]) < np.abs(Q[:, 0]).min() + .03]; return [float(inner[:, 0].mean()), float(inner[:, 1].mean()), float(inner[:, 2].mean())]
    return [0., 0., 0.]

# ---------------- rally kit: roll cage, bonnet lamp pod, printed mudflaps ----------------
def tube(path, rad, sides=8):
    path = np.asarray(path, float); Ps, Ns = [], []
    for i in range(len(path)):
        t = path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]; t /= np.linalg.norm(t)
        a = np.cross(t, [0, 1, 0] if abs(t[1]) < .9 else [1, 0, 0]); a /= np.linalg.norm(a); b = np.cross(t, a)
        ring = [np.cos(2 * np.pi * k / sides) * a + np.sin(2 * np.pi * k / sides) * b for k in range(sides)]
        Ps.append([path[i] + rad * n for n in ring]); Ns.append(ring)
    T, TN = [], []
    for i in range(len(path) - 1):
        for k in range(sides):
            k1 = (k + 1) % sides
            for (ii, kk) in ((i, k), (i + 1, k), (i + 1, k1), (i, k), (i + 1, k1), (i, k1)): T.append(Ps[ii][kk]); TN.append(Ns[ii][kk])
    return np.array(T), np.array(TN)
def disc(c, rad, nrm, sides=18):
    c = np.asarray(c, float); n = np.asarray(nrm, float); a = np.cross(n, [0, 1, 0]); a /= np.linalg.norm(a); b = np.cross(n, a); T = []
    for k in range(sides):
        p0 = c + rad * (np.cos(2 * np.pi * k / sides) * a + np.sin(2 * np.pi * k / sides) * b); p1 = c + rad * (np.cos(2 * np.pi * (k + 1) / sides) * a + np.sin(2 * np.pi * (k + 1) / sides) * b)
        T += [c, p1, p0]
    return np.array(T), np.tile(n, (len(T), 1))
def box(c, size):
    c = np.asarray(c, float); h = np.asarray(size, float) / 2; T, TN = [], []
    for ax in range(3):
        for sg in (-1, 1):
            n = np.zeros(3); n[ax] = sg; u = np.zeros(3); u[(ax + 1) % 3] = 1; v = np.zeros(3); v[(ax + 2) % 3] = 1
            q = [c + n * h + s1 * u * h + s2 * v * h for s1, s2 in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            tri = [q[0], q[1], q[2], q[0], q[2], q[3]] if sg > 0 else [q[0], q[2], q[1], q[0], q[3], q[2]]
            T += tri; TN += [n] * 6
    return np.array(T), np.array(TN)
def kit(piece, T, TN, sw, K=1, rm=(.4, .2)):
    uv = np.tile(SWUV[sw], (len(T), 1)); add(piece, T, TN, uv, K, np.tile(rm, (len(T), 1)))
# cage: main hoop at the B pillar, A-pillar bars under the windscreen edge, roof bars, a diagonal, door bars
def side_x(lon, y):  # inner side of the shell at (lon, y): the body's half width there, minus a margin
    Q = BP[(np.abs(-BP[:, 2] - lon) < .08) & (np.abs(BP[:, 1] - y) < .06)]
    return float(np.abs(Q[:, 0]).max()) if len(Q) else .7
uH = ws_lo - .9   # main hoop, just behind the front seats (lon)
uH = min(uH, (BPIL - mxR) * S - 1.5 + .05)
yT = roof_y - .075; yF = .36; rr = .022
xi = lambda u, y: side_x(u, y) - .1
hoop = [[-xi(uH, .6), yF, -uH], [-xi(uH, yT - .1), yT - .06, -uH], [-xi(uH, yT - .1) + .1, yT, -uH], [xi(uH, yT - .1) - .1, yT, -uH], [xi(uH, yT - .1), yT - .06, -uH], [xi(uH, .6), yF, -uH]]
kit('body', *tube(hoop, rr), 'cage', rm=(.35, .3))
for sx in (-1, 1):
    a = [sx * (xi(ws_hi - .05, .75) - .02), .74, -(ws_hi - .05)]; b = [sx * (xi(ws_lo + .05, yT - .1) - .02), yT - .02, -(ws_lo + .05)]
    kit('body', *tube([a, b], rr), 'cage', rm=(.35, .3))
    kit('body', *tube([b, [sx * (xi(uH, yT - .1) - .02), yT - .02, -uH]], rr), 'cage', rm=(.35, .3))
    kit('body', *tube([[sx * xi(uH, .5), yF + .05, -uH], [sx * (xi(ws_hi, .6) - .04), .52, -(ws_hi - .12)]], rr), 'cage', rm=(.35, .3))
    kit('body', *tube([[sx * xi(uH, .8), .8, -uH], [sx * (xi(ws_hi, .6) - .04), .4, -(ws_hi - .12)]], rr), 'cage', rm=(.35, .3))
    kit('body', *tube([[sx * (xi(uH, yT - .1) - .02), yT - .05, -uH], [sx * (side_x(-1.25, .8) - .14), .78, -(-1.25)]], rr), 'cage', rm=(.35, .3))
kit('body', *tube([[-xi(uH, yT - .1) + .1, yT, -uH], [xi(uH, .9) - .05, .9, -uH]], rr * .9), 'cage', rm=(.35, .3))
# bonnet lamp pod (four big round lamps), rides with the bonnet
if CFG['pod']:
    HQ = cat('hood'); uP = LON_MAX - .34
    top = HQ[(np.abs(-HQ[:, 2] - uP) < .06) & (np.abs(HQ[:, 0]) < .3)]; yP = float(top[:, 1].max()) + .07
    kit('hood', *box([0, yP, -uP], [1.12, .16, .1]), 'black', rm=(.5, 0))
    for x in (-.405, -.135, .135, .405):
        kit('hood', *tube([[x, yP, -(uP + .04)], [x, yP, -(uP + .072)]], .1, 16), 'chrome', rm=(.12, 1))
        kit('hood', *disc([x, yP, -(uP + .072)], .088, [0, 0, -1]), 'lens', K=7, rm=(.08, 0))
# printed mudflaps behind each wheel (two-sided quads, the print in the atlas)
fu = lambda s, t: ((FLAP[0] + .5 + s * (FLAP[2] - 1)) / AT, (FLAP[1] + .5 + t * (FLAP[3] - 1)) / AT)
for lon_ax in (1.1, -1.5):
    for sx in (-1, 1):
        z = -(lon_ax - .4); xo = sx * .9; xi2 = sx * .62
        q = [[xo, .06, z], [xi2, .06, z], [xi2, .40, z], [xo, .40, z]]; uvq = [fu(0, 1), fu(1, 1), fu(1, 0), fu(0, 0)]
        for face in (0, 1):
            order = [0, 1, 2, 0, 2, 3] if face == 0 else [0, 2, 1, 0, 3, 2]
            n = [0, 0, 1 if face == 0 else -1]; T = np.array([q[i] for i in order]); U = np.array([uvq[i] for i in order])
            add('body', T, np.tile(n, (6, 1)), U, 1, np.tile([.75, 0], (6, 1)))

# the Savanna's bull bar (on the front bumper) and snorkel (up the right-hand screen pillar), black tubes
if CFG.get('bullbar'):
    BF = cat('bumperF'); zf = BF[:, 2].min(); yb = float(BF[:, 1].min()) + .04
    z = lambda o: zf - o
    pts = [[-.5, yb, z(-.05)], [-.57, yb + .08, z(.14)], [-.59, yb + .3, z(.19)], [-.56, yb + .5, z(.15)], [-.3, yb + .56, z(.17)], [.3, yb + .56, z(.17)], [.56, yb + .5, z(.15)], [.59, yb + .3, z(.19)], [.57, yb + .08, z(.14)], [.5, yb, z(-.05)]]
    kit('bumperF', *tube(pts, .022), 'black', rm=(.45, .2))
    kit('bumperF', *tube([[-.59, yb + .24, z(.19)], [.59, yb + .24, z(.19)]], .019), 'black', rm=(.45, .2))
    for sx in (-1, 1): kit('bumperF', *tube([[sx * .4, yb + .56, z(.17)], [sx * .4, yb + .42, z(-.03)]], .018), 'black', rm=(.45, .2))
if CFG.get('snorkel'):
    WSg = cat('body_glass')[np.concatenate(PIECES['body_glass']['K']) == 11]; wl = -WSg[:, 2]
    lo = WSg[wl > wl.max() - .06]; hi = WSg[wl < wl.min() + .06]; xr0 = float(lo[:, 0].max()) + .06; xr1 = float(hi[:, 0].max()) + .02
    a0 = [xr0 + .05, float(lo[:, 1].min()) - .26, float(lo[:, 2].mean()) - .5]; a = [xr0 + .04, float(lo[:, 1].min()) - .12, float(lo[:, 2].mean()) - .25]; b = [xr0, float(lo[:, 1].min()), float(lo[:, 2].mean())]
    c2 = [xr1, float(hi[:, 1].max()) + .04, float(hi[:, 2].mean())]; d2 = [xr1 - .02, c2[1] + .1, c2[2] - .14]
    kit('body', *tube([a0, a, b, c2, d2], .036, 10), 'black', rm=(.6, 0))

# (Cub) a bar of driving lamps in front of the grille, on the front bumper (chrome bar, chrome pots, glowing lenses)
if CFG.get('spots'):
    Sp = CFG['spots']; BF = cat('bumperF'); zf = float(BF[:, 2].min()); yS = float(BF[:, 1].max()) + Sp['r'] + .03; zS = zf - .03
    kit('bumperF', *tube([[-(max(Sp['xs']) + .1), yS - Sp['r'] - .01, zS + .03], [max(Sp['xs']) + .1, yS - Sp['r'] - .01, zS + .03]], .014), 'chrome', rm=(.12, 1))
    for x in Sp['xs']:
        kit('bumperF', *tube([[x, yS, zS + .06], [x, yS, zS]], Sp['r'], 16), 'chrome', rm=(.12, 1))
        kit('bumperF', *disc([x, yS, zS], Sp['r'] * .86, [0, 0, -1]), 'lens', K=7, rm=(.08, 0))
        kit('bumperF', *tube([[x, yS - Sp['r'] - .01, zS + .03], [x, yS - Sp['r'] + .01, zS + .03]], .012), 'chrome', rm=(.12, 1))

# the Solar's two-level wing (black planes, coloured end plates, black posts) on the engine cover
if CFG.get('wing'):
    Wg = CFG['wing']; SWUV['plate'] = SWUV['flapback']
    x0, y0 = 848, 512 + len(SW_COL) * 16; ATL.paste(Image.new('RGB', (16, 16), Wg['plate']), (x0, y0)); SWUV['plate'] = ((x0 + 8) / AT, (y0 + 8) / AT)
    TQ = cat('trunk'); tl = -TQ[:, 2]; uW = tl.min() + .22; yTop = float(TQ[np.abs(tl - uW) < .1][:, 1].max()); yW = yTop + Wg['h']; sp = Wg['span'] / 2
    kit('trunk', *box([0, yW, -uW], [Wg['span'], .035, Wg['chord']]), 'black', rm=(.35, .1))
    kit('trunk', *box([0, yW + Wg['two'], -(uW - .04)], [Wg['span'] * .94, .03, Wg['chord'] * .55]), 'black', rm=(.35, .1))
    for sx in (-1, 1):
        kit('trunk', *box([sx * (sp + .008), yW + Wg['two'] / 2, -uW], [.014, Wg['two'] + .16, Wg['chord'] + .08]), 'plate', rm=(.3, .1))
        kit('trunk', *box([sx * sp * .55, (yTop + yW) / 2, -(uW + .03)], [.03, yW - yTop + .02, .09]), 'black', rm=(.4, .1))

# ---------------- weld, quantise, pack ----------------
QLO, QHI = (-2.6, 2.6) if MODEL != 'quattro' else (-2.8, 2.8)  # (Quattro: the long tail and wing reach 2.69 m behind; outside the range they wrapped round)
def octenc(n):
    n = n / (np.abs(n).sum(1, keepdims=True) + 1e-12); x, y = n[:, 0].copy(), n[:, 1].copy(); neg = n[:, 2] < 0
    x2 = (1 - np.abs(y)) * np.sign(x + 1e-12); y2 = (1 - np.abs(x)) * np.sign(y + 1e-12); x[neg], y[neg] = x2[neg], y2[neg]
    return np.clip(np.round(np.c_[x, y] * 127), -127, 127).astype(np.int8)
blob = bytearray(); header = {'pieces': []}
def put(a):
    global blob
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob += a.tobytes(); return o
ORDER = ['body', 'body_glass', 'hood', 'trunk', 'doorL', 'doorL_glass', 'doorR', 'doorR_glass', 'mirrorL', 'mirrorR', 'bumperF', 'bumperR', 'tyre', 'rim', 'tyreR', 'rimR', 'calFL', 'calFR', 'calRL', 'calRR']
tris_total = 0
for name in ORDER:
    if name not in PIECES: continue
    d = PIECES[name]; P = np.concatenate(d['P']); N = np.concatenate(d['N']); U = np.concatenate(d['U']); K = np.concatenate(d['K']); RM = np.concatenate(d['R'])
    qp = np.round((P - QLO) / (QHI - QLO) * 65535).astype(np.uint16); qn = octenc(N); qu = np.round(np.clip(U, 0, 1) * 65535).astype(np.uint16)
    qk = K.astype(np.uint8); qr = np.round(np.clip(RM, 0, 1) * 255).astype(np.uint8)
    rec = np.concatenate([qp.view(np.uint8).reshape(len(P), -1), qn.view(np.uint8), qu.view(np.uint8).reshape(len(P), -1), qk[:, None], qr], 1)
    uniq, inv = np.unique(rec, axis=0, return_inverse=True); inv = inv.reshape(-1)
    first = np.zeros(len(uniq), int); first[inv[::-1]] = np.arange(len(inv))[::-1]  # keep the first-seen order (better packing)
    order = np.argsort(first); remap = np.empty_like(order); remap[order] = np.arange(len(order))
    idx = remap[inv].astype(np.uint16 if len(uniq) < 65536 else np.uint32); sel = first[order]
    e = {'name': name, 'nv': int(len(sel)), 'ni': int(len(idx)),
         'pos': put(qp[sel]), 'nrm': put(qn[sel]), 'uv': put(qu[sel]), 'k': put(qk[sel]), 'rm': put(qr[sel]), 'idx': put(idx)}
    if name in ('hood', 'trunk', 'doorL', 'doorR', 'bumperF', 'bumperR', 'mirrorL', 'mirrorR'): e['holder'] = [round(v, 4) for v in holder_of(name)]
    if name.startswith('mirror'): e['parent'] = 'body' if CFG.get('mirror_parent') == 'body' else 'door' + name[-1]
    header['pieces'].append(e); tris_total += len(idx) // 3
    if DEBUG: print(name, 'verts', len(sel), 'tris', len(idx) // 3)
header.update({'q': [QLO, QHI], 'lon': [round(LON_MIN, 4), round(LON_MAX, 4)], 'ymax': round(Y_MAX, 4), 'xmax': round(X_MAX, 4),
               'ws': [round(float(ws_lo), 4), round(float(ws_hi), 4)], 'roof': round(roof_y, 4), 'wheelX': {k: round(v, 4) for k, v in WHEEL_X.items()},
               'door': [round(float(-cat('doorR')[:, 2].max()), 4), round(float(-cat('doorR')[:, 2].min()), 4)], 'belt': round(float((lambda Q: Q[Q[:, 1] < (S * (CFG['belt_max'] - myC) + WY if 'belt_max' in CFG else 9)][:, 1].max())(cat('doorR')[np.concatenate(PIECES['doorR']['K']) == 0])), 4), 'rearDY': round(REAR_DY, 4), 'tris': int(tris_total), 'credit': CFG['credit']})
packed = zlib.compress(bytes(blob), 9)
jb = io.BytesIO(); ATL.save(jb, 'JPEG', quality=86, optimize=True, progressive=False)
mask_png = None
if MASK is not None: mb = io.BytesIO(); MASK.save(mb, 'PNG', optimize=True); mask_png = mb.getvalue(); header['trimTile'] = [TRIM_TILE[0] / AT, TRIM_TILE[1] / AT, TRIM_TILE[2] / AT, TRIM_TILE[3] / AT]
if DEBUG: ATL.save('/tmp/atlas_' + MODEL + '.png')
js = ('// GENERATED by tools/glbcar.py from the Sketchfab GLB (do not edit by hand).\n'
      '// ' + CFG['title'] + ', by ' + CFG.get('author_line', 'Daniel Zhabotinsky (https://sketchfab.com/DanielZhabotinsky)') + ', CC BY 4.0\n'
      '// (https://creativecommons.org/licenses/by/4.0/). MODIFIED: badges and number plates removed, own livery, parts split, rally kit added,\n'
      '// textures cropped into one 1024 atlas, geometry quantised.\n'
      'export const H = ' + json.dumps(header, separators=(',', ':')) + ';\n'
      "export const G = '" + base64.b64encode(packed).decode() + "';\n"
      "export const T = 'data:image/jpeg;base64," + base64.b64encode(jb.getvalue()).decode() + "';\n"
      + ("export const MASK = 'data:image/png;base64," + base64.b64encode(mask_png).decode() + "';\n" if MASK is not None else ''))
open(OUT, 'w').write(js)
print('triangles', tris_total, 'raw', len(blob), 'zlib', len(packed), 'jpeg', len(jb.getvalue()), 'js', len(js))
