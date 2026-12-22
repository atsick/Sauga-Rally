#!/usr/bin/env python3
# (step 111) THE CREWS ON THE PODIUM: real human bodies from the MakeHuman base mesh and its morph targets (all CC0:
# github.com/makehumancommunity/makehuman, makehuman/data), packed for src/crew.js -> src/props/crews.js.
# Five people (four men, a woman), one topology: head, neck and hands are the body mesh, the race suit is the mesh's own clothes shell
# ('helper-tights') let out and smoothed; the 163 bones become 25. Face textures are painted here from the shape (lips, brows, stubble).
#   python3 tools/crewmodels.py <makehuman/data> src/props/crews.js [debug dir]
import sys, json, base64, zlib, os
import numpy as np, cv2
D, OUT = sys.argv[1:3]; DBG = sys.argv[3] if len(sys.argv) > 3 else None
V0, UV, F, UF, g = [], [], {}, {}, None
for l in open(D + '/3dobjs/base.obj'):
    p = l.split()
    if not p: continue
    if p[0] == 'v': V0.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt': UV.append([float(x) for x in p[1:3]])
    elif p[0] == 'g': g = p[1]
    elif p[0] == 'f': q = [[int(y) - 1 for y in x.split('/')[:2]] for x in p[1:]]; F.setdefault(g, []).append([a for a, _ in q]); UF.setdefault(g, []).append([b for _, b in q])
V0, UV = np.array(V0), np.array(UV)
def target(n):
    T = np.zeros_like(V0)
    for l in open(D + '/targets/' + n + '.target'):
        if l[0] in '#\n': continue
        p = l.split(); T[int(p[0])] = [float(x) for x in p[1:4]]
    return T
# ---- the bones: 163 -> 25
def bone(b):
    s = b[-1] if b[-2:] in ('.L', '.R') else ''
    n = b[:-2] if s else b
    if n in ('root', 'pelvis', 'spine05'): return 'Hips'
    if n in ('spine04', 'spine03'): return 'Spine'
    if n in ('spine02', 'spine01', 'breast'): return 'Chest'
    if n.startswith('neck'): return 'Neck'
    if n in ('clavicle', 'shoulder01'): return 'Clav' + s
    if n.startswith('upperarm'): return 'UArm' + s
    if n.startswith('lowerarm'): return 'LArm' + s
    if n == 'wrist' or n.startswith('metacarpal'): return 'Hand' + s
    if n.startswith('finger1'): return 'Thumb' + s
    if n.startswith('finger'): return ('Fing' if n.endswith('-1') else 'Tip') + s
    if n.startswith('upperleg'): return 'ULeg' + s
    if n.startswith('lowerleg'): return 'LLeg' + s
    if n == 'foot' or n.startswith('toe'): return 'Foot' + s
    return 'Head'
BN = ['Hips', 'Spine', 'Chest', 'Neck', 'Head'] + [b + s for s in 'LR' for b in ('Clav', 'UArm', 'LArm', 'Hand', 'Fing', 'Tip', 'Thumb', 'ULeg', 'LLeg', 'Foot')]
PAR = {'Hips': None, 'Spine': 'Hips', 'Chest': 'Spine', 'Neck': 'Chest', 'Head': 'Neck'}
for s in 'LR': PAR.update({'Clav' + s: 'Chest', 'UArm' + s: 'Clav' + s, 'LArm' + s: 'UArm' + s, 'Hand' + s: 'LArm' + s, 'Fing' + s: 'Hand' + s, 'Tip' + s: 'Fing' + s, 'Thumb' + s: 'Hand' + s, 'ULeg' + s: 'Hips', 'LLeg' + s: 'ULeg' + s, 'Foot' + s: 'LLeg' + s})
R = json.load(open(D + '/rigs/default.mhskel')); J, RB = R['joints'], R['bones']
HEADJ = {'Hips': 'spine05', 'Spine': 'spine04', 'Chest': 'spine02', 'Neck': 'neck01', 'Head': 'head'}
for s in 'LR': HEADJ.update({'Clav' + s: 'clavicle.' + s, 'UArm' + s: 'upperarm01.' + s, 'LArm' + s: 'lowerarm01.' + s, 'Hand' + s: 'wrist.' + s, 'Fing' + s: 'finger3-1.' + s, 'Tip' + s: 'finger3-2.' + s, 'Thumb' + s: 'finger1-1.' + s, 'ULeg' + s: 'upperleg01.' + s, 'LLeg' + s: 'lowerleg01.' + s, 'Foot' + s: 'foot.' + s})
W = np.zeros((len(V0), len(BN)))
for b, l in json.load(open(D + '/rigs/default_weights.mhw'))['weights'].items():
    for i, w in l: W[i, BN.index(bone(b))] += w
W[W.sum(1) == 0, 0] = 1; W /= W.sum(1, keepdims=True)
I = {n: k for k, n in enumerate(BN)}
def w(*n): return W[:, [I[x] for x in n]].sum(1)
hand = w(*[b + s for s in 'LR' for b in ('Hand', 'Fing', 'Tip', 'Thumb')]); headN = w('Head', 'Neck')
# ---- which faces: the head and neck, the hands (with a little of the wrist under the cuff); the suit from the clothes shell without its hands
body, buv = np.array(F['body']), np.array(UF['body']); tights = np.array(F['helper-tights'])
def adj(faces, n):
    A = [set() for _ in range(n)]
    for f in faces:
        for k in range(4): A[f[k]].add(f[k - 1]); A[f[k - 1]].add(f[k])
    return A
kh = (headN[body].max(1) > .25) ; kw = hand[body].max(1) > .12
y0 = V0[:, 1]; keep = kh | kw
teeth = np.array(F['helper-upper-teeth']); lash = np.array(F['helper-l-eyelashes-1'] + F['helper-r-eyelashes-1'] + F['helper-l-eyelashes-2'] + F['helper-r-eyelashes-2'])
ts = hand[tights].max(1) < .6
# the head's own texture layout: round the head like a label (the face, in front, gets more than half of the width), the seam at the back
HU = np.zeros((len(V0), 2)); th = np.arctan2(V0[:, 0], V0[:, 2] - .35) / np.pi; HU[:, 0] = .5 + .5 * np.sign(th) * np.abs(th) ** .62; HU[:, 1] = np.clip((V0[:, 1] - 5.2) / 3.4, 0, 1)
def head_uv(f): # one quad's uv: over the seam it runs on past 1 (the texture repeats)
    q = HU[f].copy()
    if np.ptp(q[:, 0]) > .5: q[q[:, 0] < .5, 0] += 1
    return q
# ---- five people
def blend(o):
    g, a, fat, mus = o['g'], o['age'], o['fat'], o['mus']; V = V0.copy()
    for ag, wa in (('young', 1 - a), ('old', a)):
        if wa <= 0: continue
        V += wa * target(f'macrodetails/caucasian-{g}-{ag}')
        for m, wm in (('averagemuscle', 1 - mus), ('maxmuscle', mus)):
            for t, wt in (('averageweight', 1 - abs(fat)), ('maxweight' if fat > 0 else 'minweight', abs(fat))):
                if wm * wt > 0: V += wa * wm * wt * target(f'macrodetails/universal-{g}-{ag}-{m}-{t}')
        h = o['h']; V += wa * abs(h) * target(f'macrodetails/height/{g}-{ag}-averagemuscle-averageweight-{"max" if h > 0 else "min"}height')
    for n, k in o['t'].items(): V += k * target(n)
    e = 'expression/units/caucasian/'
    for n, k in {'mouth-corner-puller': .75, 'mouth-part-later': .35, 'mouth-upward-retraction': .25, 'eye-left-opened-up': .3, 'eye-right-opened-up': .3, 'eyebrows-left-up': .15, 'eyebrows-right-up': .15}.items(): V += k * o.get('smile', 1) * target(e + n)
    return V
def sym(n, k): return {n % s: k for s in 'lr'}
PEOPLE = [
    dict(g='male', age=.12, fat=-.15, mus=.35, h=.0, face='a', t={'head/head-rectangular': .6, 'chin/chin-prominent-incr': .5, 'nose/nose-hump-incr': .5, 'nose/nose-scale-vert-incr': .35, **sym('cheek/%s-cheek-bones-incr', .5)}),
    dict(g='male', age=.3, fat=.18, mus=.3, h=.05, face='b', t={'head/head-round': .7, 'nose/nose-width2-incr': .4, 'nose/nose-point-up': .4, 'chin/chin-width-incr': .4, 'neck/neck-scale-horiz-incr': .3}),
    dict(g='male', age=.02, fat=-.3, mus=.2, h=.12, face='a', t={'head/head-oval': .8, 'nose/nose-scale-depth-incr': .4, 'chin/chin-height-incr': .4, 'forehead/forehead-scale-vert-incr': .3, 'head/head-scale-horiz-decr': .4}),
    dict(g='male', age=.45, fat=.05, mus=.4, h=.02, face='b', t={'head/head-square': .7, 'nose/nose-curve-convex': .6, 'chin/chin-cleft-incr': .5, **sym('cheek/%s-cheek-volume-decr', .5)}),
    dict(g='female', age=.1, fat=-.1, mus=.25, h=.0, face='f', t={'head/head-oval': .5, 'nose/nose-volume-decr': .3, **sym('cheek/%s-cheek-bones-incr', .3)}),
]
P = [blend(o) for o in PEOPLE]
Atights = adj(tights, len(V0))
def normals(V, faces):
    N = np.zeros_like(V); a, b, c, d = (V[faces[:, k]] for k in range(4)); n = np.cross(c - a, d - b)
    for k in range(4): np.add.at(N, faces[:, k], n)
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-9)
tv = np.unique(tights)
def suit(V): # let out like a two-layer race suit: smoothed over the body, looser at the waist and the legs, boots at the feet
    S = V.copy(); foot = w('FootL', 'FootR'); arm = w('LArmL', 'LArmR', 'HandL', 'HandR'); leg = w('LLegL', 'LLegR', 'ULegL', 'ULegR')
    for it in range(14):
        M = S.copy()
        for i in tv:
            q = Atights[i]
            if q: M[i] = np.mean([S[j] for j in q], 0)
        k = np.where(foot > .5, .25, .55)[:, None]; S = S + (M - S) * k
        S += normals(S, tights) * (.016 * (1 - foot) + .004 * foot)[:, None] # (the smoothing shrinks it: pushed back out)
    N = normals(S, tights); out = .10 + .05 * leg + .02 * w('Hips', 'Spine') - .03 * arm + .03 * foot
    folds = .022 * np.sin(S[:, 1] * 7.5 + 2.2 * np.sin(S[:, 0] * 2.1 + S[:, 2])) * (leg * .8 + w('UArmL', 'UArmR') * .7 + w('Spine') * .6) # (soft creases across the limbs)
    return S + N * (out + folds)[:, None]
parts = [('head', body[kh], buv[kh]), ('hands', body[kw & ~kh], buv[kw & ~kh]), ('lash', lash, None), ('teeth', teeth, None), ('suit', tights[ts], None)]
order, remap, idx, grp = [], {}, [], []
for name, fs, uv in parts:
    a = len(idx)
    for k, f in enumerate(fs):
        q = []
        for j in range(4):
            key = (name == 'suit', int(f[j]), int(head_uv(f)[j, 0] > 1) if name == 'head' else 0)
            if key not in remap: remap[key] = len(order); order.append((name, int(f[j]), key[2]))
            q.append(remap[key])
        idx += [q[0], q[1], q[2], q[0], q[2], q[3]]
    grp.append([name, a, len(idx) - a])
nv = len(order); vi = np.array([o[1] for o in order]); isS = np.array([o[0] == 'suit' for o in order])
print('vertices', nv, 'triangles', len(idx) // 3, grp)
# ---- the head's part of the UV map, and the painted faces
hsel = np.array([o[0] == 'head' for o in order]); uvn = np.array([HU[o[1]] + [o[2], 0] for o in order]) * [.5, 1]; TS = 768 # (u is packed halved)
masks = {n: np.linalg.norm(target(t), axis=1) for n, t in dict(up='mouth/mouth-upperlip-volume-incr', lo='mouth/mouth-lowerlip-volume-incr').items()}
for k in masks: masks[k] /= masks[k].max()
def paint(V, kind, seed):
    rs = np.random.default_rng(seed); pos = np.zeros((TS, TS, 3), np.float32); att = np.zeros((TS, TS, 3), np.float32); cov = np.zeros((TS, TS), np.uint8); dep = np.full((TS, TS), -1.0, np.float32); rad = np.hypot(V0[:, 0], V0[:, 2] - .35); N = normals(V, body)
    for f in body[kh]: # each quad's 3D position into the texture
        q = head_uv(f); px = np.stack([q[:, 0] * TS, (1 - q[:, 1]) * TS], 1).astype(np.float32); x0, y0_ = np.floor(px.min(0)).astype(int) - 1; x1, y1 = np.ceil(px.max(0)).astype(int) + 2
        x0, y0_ = max(0, x0), max(0, y0_); x1, y1 = min(TS, x1), min(TS, y1)
        if x1 <= x0 or y1 <= y0_: continue
        for t in ((0, 1, 2), (0, 2, 3)):
            A = np.array([[px[k][0], px[k][1], 1] for k in t]).T
            if abs(np.linalg.det(A)) < 1e-6: continue
            X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0_, y1) + .5); L = np.linalg.solve(A, np.stack([X.ravel(), Y.ravel(), np.ones(X.size)])); ok = (L > -.08).all(0).reshape(X.shape)
            Q = (L.T @ V[[f[k] for k in t]]).reshape(*X.shape, 3); dd = (L.T @ rad[[f[k] for k in t]]).reshape(X.shape); ok &= dd > dep[y0_:y1, x0:x1]; dep[y0_:y1, x0:x1][ok] = dd[ok]; M = (L.T @ np.stack([masks['up'][[f[k] for k in t]], masks['lo'][[f[k] for k in t]], N[[f[k] for k in t]][:, 2]], 1)).reshape(*X.shape, 3)
            pos[y0_:y1, x0:x1][ok] = Q[ok]; att[y0_:y1, x0:x1][ok] = M[ok]; cov[y0_:y1, x0:x1][ok] = 255
    miss = (cov == 0).astype(np.uint8)
    _, lab = cv2.distanceTransformWithLabels(miss, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ys, xs = np.where(miss == 0); lut = np.zeros((lab.max() + 1, 2), int); lut[lab[ys, xs]] = np.stack([ys, xs], 1); src = lut[lab]; pos = pos[src[..., 0], src[..., 1]]; att = att[src[..., 0], src[..., 1]]
    eL, eR = (V[np.unique(F['helper-%s-eye' % s])].mean(0) for s in 'lr'); ex, ey, ez = abs(eL[0]), (eL[1] + eR[1]) / 2, (eL[2] + eR[2]) / 2
    x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]; ax = np.abs(x); ss = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))
    def noise(s): return cv2.GaussianBlur(rs.standard_normal((TS, TS)).astype(np.float32), (0, 0), s) * s * 3.5
    n1, n3, n12 = noise(1), noise(3), noise(14)
    fem = kind == 'f'; base = np.array([226, 178, 152] if fem else [212, 160, 133], np.float32); C = np.ones((TS, TS, 3), np.float32) * base
    def mix(c, k): nonlocal C; k = np.clip(k, 0, 1)[..., None]; C = C * (1 - k) + np.array(c, np.float32) * k
    C *= (1 + .018 * n1 + .02 * n3 + .022 * n12)[..., None]
    front = ss(.1, .7, z - ez + .55); mx = V[np.argmax(masks['lo'])]; my = mx[1] # (the mouth's height)
    mix([214, 124, 108], .30 * np.exp(-((ax - .52) / .26) ** 2 - ((y - (ey - .62)) / .26) ** 2) * front) # cheeks
    mix([206, 118, 104], .26 * np.exp(-(x / .2) ** 2 - ((y - (ey - .58)) / .2) ** 2) * front) # the nose's tip
    mix([150, 98, 84], .34 * np.exp(-((ax - ex) / .27) ** 2 - ((y - ey) / .15) ** 2) * front) # round the eyes
    mix([188, 128, 110], .3 * np.exp(-((ax - ex) / .3) ** 2 - ((y - ey + .22) / .08) ** 2) * front)
    lip = np.maximum(ss(.28, .62, att[..., 0]), ss(.28, .6, att[..., 1])); mix([188, 92, 88] if fem else [178, 104, 94], .8 * lip); mix([96, 44, 42], .8 * ss(.75, .95, np.minimum(att[..., 0], att[..., 1])))
    hair = np.array([70, 48, 32] if kind == 'a' else [52, 40, 34] if kind == 'b' else [120, 84, 50], np.float32)
    # brows: an arc over each eye, drawn as strands
    t = (ax - (ex - .2)) / .5; by = ey + .24 + .10 * np.sin(np.clip(t, 0, 1) * 2.4) - .05 * np.clip(t, 0, 1); th = (.045 if fem else .062) * (1.15 - .75 * np.clip(t, 0, 1))
    brow = ss(-.05, .1, t) * (1 - ss(.85, 1.02, t)) * np.exp(-((y - by) / th) ** 2) * front; mix(hair * .8, brow * (1.0 + .35 * n1))
    if not fem: # stubble or a short beard: jaw, chin and upper lip, never the lips
        jaw = ss(ey - .72, ey - 1.0, y) * (1 - ss(-.55, -.15, (ez - .75) - z)) * (1 - lip) * (1 - ss(6.05, 6.35, 6.6 - (y - ey) * 0 - 6.2 + 0 * y)); jaw *= 1 - np.exp(-((ax - .30) / .12) ** 2 - ((y - my - .02) / .1) ** 2) * .5; low = ss(ey - 2.05, ey - 1.75, y)
        mus = np.exp(-((y - (my + .26)) / .085) ** 2) * (1 - ss(.3, .46, ax)) * front * (1 - lip); b = np.maximum(jaw * low, mus)
        mix([128, 104, 94] if kind == 'a' else hair, (.36 if kind == 'a' else .74) * b * (1 + .32 * n1))
    # the hair on the scalp (under and round the cap)
    hl = ey + .78 - .5 * ss(.35, .78, ax) ; sc = np.where(z > ez - .62, ss(-.05, .05, y - hl), np.where(z > ez - 1.12, ss(-.06, .04, y - (ey - .05 - .35 * ss(ez - .62, ez - 1.1, z))), ss(-.05, .07, y - (ey - .75))))
    ear = np.exp(-((y - ey + .12) / .32) ** 2 - ((z - (ez - 1.13)) / .22) ** 2) * ss(.70, .80, ax); mix(hair, sc * (1 - ear * 1.6) * (.95 + .10 * n1)); 
    global DEP; DEP = dep
    return np.clip(C, 0, 255).astype(np.uint8)
faces = {k: paint(P[i], k, 5 + i) for k, i in (('a', 0), ('b', 1), ('f', 4))}
tex = {}
for k, c in faces.items():
    ok, j = cv2.imencode('.jpg', c[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 82]); tex[k] = 'data:image/jpeg;base64,' + base64.b64encode(j).decode(); print('face', k, len(j) // 1024, 'KB')
    if DBG: cv2.imwrite(f'{DBG}/face_{k}.png', c[..., ::-1])
# the inside of the mouth, the nostrils and the eye sockets lie under the skin in the same layout: marked, src/crew.js draws them dark
rad = np.hypot(V0[:, 0], V0[:, 2] - .35); inner = np.zeros(nv, 'u1')
for k in np.where(hsel)[0]:
    i = vi[k]; u, vv = HU[i]; a, b = min(TS - 1, int(u * TS)), min(TS - 1, int((1 - vv) * TS))
    if V0[i, 2] > .7 and DEP[b, a] - rad[i] > .1: inner[k] = 1
print('inner', inner.sum())
# ---- pack: positions of each person (0.2 mm steps, feet on 0, metres), shared weights / uv / index
Q = 5000; pos, jnt, eye = [], [], []
for V in P:
    S = suit(V); X = np.where(isS[:, None], S[vi], V[vi]) * .1; fl = X[isS][:, 1].min(); X[:, 1] -= fl
    pos.append(np.round(X * Q).astype('<i2')); jnt.append([(V[J[RB[HEADJ[b]]['head']]].mean(0) * .1 - [0, fl, 0]).round(4).tolist() for b in BN] + [(V[J[RB['finger3-3.' + s]['tail']]].mean(0) * .1 - [0, fl, 0]).round(4).tolist() for s in 'LR'] + [(V[J[RB[f + '-1.' + s]['head']]].mean(0) * .1 - [0, fl, 0]).round(4).tolist() for s in 'LR' for f in ('finger2', 'finger5')])
    e = [np.unique(F['helper-%s-eye' % s]) for s in 'lr']; eye.append([[(V[q].mean(0) * .1 - [0, fl, 0]).round(4).tolist(), round(float(np.ptp(V[q][:, 0]) * .05), 4)] for q in e])
    hv = X[hsel]; print('height', round(float(X[:, 1].max()), 3))
Wv = W[vi]; top = np.argsort(-Wv, 1)[:, :4]; tw = np.take_along_axis(Wv, top, 1); tw = np.round(tw / tw.sum(1, keepdims=True) * 255).astype(int); tw[:, 0] += 255 - tw.sum(1)
def shuffle(a): b = a.tobytes(); n = a.itemsize; return b''.join(b[k::n] for k in range(n)) # (bytes of a kind together: packs better)
dp = [np.diff(p, axis=0, prepend=np.zeros((1, 3), '<i2')).astype('<i2').T.copy() for p in [pos[0]]] + [(p - pos[0]).astype('<i2').T.copy() for p in pos[1:]]
blob = b''.join(shuffle(x) for x in dp) + top.astype('u1').T.tobytes() + tw.astype('u1').T.tobytes() + inner.tobytes() + shuffle(np.round(np.clip(uvn, 0, 1) * 65535).astype('<u2').T.copy()) + shuffle(np.diff(np.array(idx, '<i4'), prepend=0).astype('<i2'))
z = zlib.compress(blob, 9); H = dict(nv=nv, ni=len(idx), q=Q, people=len(P), bones=BN, parent=[BN.index(PAR[b]) if PAR[b] else -1 for b in BN], joints=jnt, eyes=eye, groups=grp, face=[o['face'] for o in PEOPLE], fem=[int(o['g'] == 'female') for o in PEOPLE])
open(OUT, 'w').write('// made by tools/crewmodels.py from the MakeHuman base mesh and targets (CC0): five people for the podium (src/crew.js)\nexport const H = ' + json.dumps(H, separators=(',', ':')) + ";\nexport const G = '" + base64.b64encode(z).decode() + "';\nexport const FACES = " + json.dumps(tex) + ';\n')
print('packed', len(z) // 1024, 'KB, file', os.path.getsize(OUT) // 1024, 'KB')
