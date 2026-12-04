# Rally step 79 (4 Dec): adapter for TonyWony's 'Audi Quattro S1' (Sketchfab, CC BY 4.0) -> the part layout tools/glbcar.py knows.
# This model: ONE mesh, ONE material, centimetres; the original HB / sponsor livery and the plates are baked into its colour texture,
# so EVERY body panel becomes paint (our own projected livery covers it) and only the dark trim, grille, vents, lamps, wheels and the
# underbody keep the texture. The panels are separate islands of the mesh (doors, bonnet, wings, bumpers, roof...), sorted by their
# island number (tools/glbmk2.py idx_islands, stable for this file) or by place; the wing is many small flat quads, taken by place.
# Dropped: the grille's four-ring badge (four islands). The model has NO cabin (black windows): a simple one is built here (floor,
# walls, door cards, dash, firewall, two bucket seats with harnesses, steering wheel, gear lever, rear deck with a spare wheel).
# The model's own frame: x RIGHT, y up, z BACK (front at -z). Out: glbcar.py's frame (x forward, y up, z right), metres.
import numpy as np
from glbmk2 import idx_islands

SC = 0.01
PAINT = {'body': [8122, 10926, 9504, 8059, 3649, 7646, 13014, 12313, 12950, 12340, 5683, 4248],
         'door': [33207, 32611], 'hood': [33732], 'bumperF': [7977, 12925, 12327, 12332], 'bumperR': [8016]}
GLASS = {7698: 'Windshield', 7651: 'Rear_Glass', 2446: 'Glass_Body_side', 7248: 'Glass_Body_side', 37221: 'Glass_Driver_R', 37305: 'Glass_Driver_L'}
DROP = [39708, 39276, 40140, 38844]  # the four-ring badge
HEAD = [40180, 7549]; AMBER = [3159, 7973]; TAIL = [9531, 10966]
WHEEL_Z = {'F': -1.30, 'R': 1.08}

def box_tris(c, size, basis=None):
    """a box (centre, size along its own axes, optional 3x3 basis rows = its axes) -> (P, N) unwelded, outward faces"""
    c = np.asarray(c, float); h = np.asarray(size, float) / 2; B = np.eye(3) if basis is None else np.asarray(basis, float)
    P, N = [], []
    for ax in range(3):
        for sg in (-1, 1):
            u, v = (ax + 1) % 3, (ax + 2) % 3
            q = [c + B[ax] * sg * h[ax] + B[u] * s1 * h[u] + B[v] * s2 * h[v] for s1, s2 in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            o = [0, 1, 2, 0, 2, 3] if sg > 0 else [0, 2, 1, 0, 3, 2]
            P += [q[i] for i in o]; N += [B[ax] * sg] * 6
    return np.array(P), np.array(N)

def ring_tris(c, R, r, nrm, seg=20, sides=6):
    """a torus (steering wheel rim)"""
    c = np.asarray(c, float); n = np.asarray(nrm, float); n /= np.linalg.norm(n); a = np.cross(n, [0, 1, 0]); a /= np.linalg.norm(a); b = np.cross(n, a)
    def pt(i, k):
        t = 2 * np.pi * i / seg; s = 2 * np.pi * k / sides; d = np.cos(t) * a + np.sin(t) * b
        return c + d * (R + r * np.cos(s)) + n * r * np.sin(s), d * np.cos(s) + n * np.sin(s)
    P, N = [], []
    for i in range(seg):
        for k in range(sides):
            for (ii, kk) in ((i, k), (i + 1, k), (i + 1, k + 1), (i, k), (i + 1, k + 1), (i, k + 1)):
                p, m = pt(ii, kk); P.append(p); N.append(m)
    return np.array(P), np.array(N)

def cyl_tris(c, r, h, axis, seg=16):
    """closed cylinder along a unit axis (spare wheel)"""
    c = np.asarray(c, float); n = np.asarray(axis, float); a = np.cross(n, [1, 0, 0] if abs(n[0]) < .9 else [0, 1, 0]); a /= np.linalg.norm(a); b = np.cross(n, a)
    P, N = [], []
    for i in range(seg):
        d0 = np.cos(2 * np.pi * i / seg) * a + np.sin(2 * np.pi * i / seg) * b; d1 = np.cos(2 * np.pi * (i + 1) / seg) * a + np.sin(2 * np.pi * (i + 1) / seg) * b
        lo, hi = c - n * h / 2, c + n * h / 2
        P += [lo + d0 * r, lo + d1 * r, hi + d1 * r, lo + d0 * r, hi + d1 * r, hi + d0 * r]; N += [d0, d1, d1, d0, d1, d0]
        P += [hi, hi + d0 * r, hi + d1 * r, lo, lo + d1 * r, lo + d0 * r]; N += [n] * 3 + [-n] * 3
    return np.array(P), np.array(N)

def adapt(parts, C, tex):
    out = {}
    def put(name, mat, P, N, U):
        d = out.setdefault(name, {'mat': mat, 'P': [], 'N': [], 'U': []}); d['P'].append(P); d['N'].append(N); d['U'].append(U)
    def put_t(name, mat, p, tris):
        if len(tris): v = tris.reshape(-1); put(name, mat, p['pos'][v] * SC, p['nrm'][v], p['uv'][v])
    of = {}
    for k, ids in PAINT.items():
        for i in ids: of[i] = k
    for p in parts:
        mt = p['mat']; I = p['idx'].reshape(-1, 3); P = p['pos'] * SC; tl = idx_islands(len(P), I); c = P[I].mean(1)
        for r_ in np.unique(tl):
            sel = tl == r_; T = I[sel]; Q = P[np.unique(T)]; a, b = Q.min(0), Q.max(0); cc = c[sel]
            if r_ in DROP: continue
            if r_ in GLASS: put_t(GLASS[r_], 'QGLASS', p, T); continue
            if r_ in of:
                k = of[r_]; put_t({'body': 'Shell_Body_Paint', 'door': 'DoorPart_paint', 'hood': 'Hood_paint', 'bumperF': 'bumper_front_paint', 'bumperR': 'bumper_rear_paint'}[k], 'PAINT', p, T); continue
            if .47 < min(abs(a[0]), abs(b[0])) and max(abs(a[0]), abs(b[0])) < .66 and a[1] > .74 and b[1] < .89 and a[2] > -2.06 and b[2] < -1.2:  # the bonnet's stripe strip
                put_t('Hood_paint', 'PAINT', p, T); continue
            if r_ in HEAD: put_t('Headlights_q', 'QHEAD', p, T); continue
            if r_ in AMBER: put_t('Blinkers_q', mt, p, T); continue
            if r_ in TAIL: put_t('Brakelights_q', 'QRED', p, T); continue
            wz = next((k for k, z in WHEEL_Z.items() if abs(a[2] - z) < .4 and abs(b[2] - z) < .4), None)
            if wz and a[0] * b[0] > 0 and min(abs(a[0]), abs(b[0])) > .6 and b[1] < .66 and a[1] > -.03:
                put_t('WheelStock_' + wz + ('L' if a[0] < 0 else 'R'), mt, p, T); continue
            if min(abs(a[0]), abs(b[0])) > .6 and a[1] > .9 and b[1] < 1.07 and -.65 < a[2] and b[2] < -.44:  # wing mirrors: the bright cap is paint
                bright = r_ in (31119, 31791)
                put_t('MirrorPart_' + ('paint' if bright else 'equip'), 'PAINT' if bright else mt, p, T); continue
            if a[2] < -2.24 and b[1] < .84 and a[1] > .44 and max(abs(a[0]), abs(b[0])) < .52:  # the bumper's six-lamp pod
                lens = len(T) in (96, 14) and b[2] - a[2] < .02
                put_t('bumper_front_' + ('pod' if lens else 'equip'), 'QLENS' if lens else mt, p, T); continue
            if a[2] < -2.15 and b[1] < .9 and max(abs(a[0]), abs(b[0])) < .45:  # grille slats, pod brackets, towing eyes
                put_t('bumper_front_equip', mt, p, T); continue
            if (a[2] > 1.6 and a[1] > .95) or (a[2] > 1.4 and a[1] > .8 and max(abs(a[0]), abs(b[0])) < .56):  # the wing: flat quads (planes, end plates, posts, its base)
                put_t('Spoiler_paint', 'PAINT', p, T); continue
            if len(T) <= 8:  # the rest of the livery's small flat quads (flare lips, sills, rear deck edges): paint when the texel is bright or coloured
                col = tex[np.clip((p['uv'][T].mean(1)[:, 1] % 1 * (tex.shape[0] - 1)).astype(int), 0, tex.shape[0] - 1), np.clip((p['uv'][T].mean(1)[:, 0] % 1 * (tex.shape[1] - 1)).astype(int), 0, tex.shape[1] - 1)].mean(0)
                if col.max() > 170 or np.ptp(col) > 60:
                    put_t('bumper_front_paint' if a[2] < -2.15 else 'bumper_rear_paint' if b[2] > 1.85 and b[1] < .9 else 'Shell_Body_Paint', 'PAINT', p, T); continue
            if min(abs(a[0]), abs(b[0])) > .5 and a[2] > -.8 and b[2] < .48 and a[1] > .26 and b[1] < 1.29:  # handles (paint) and trim on the doors
                hd = r_ in (33222, 32660); put_t('DoorPart_' + ('paint' if hd else 'body'), 'PAINT' if hd else mt, p, T); continue
            if a[2] > 1.6 and b[2] > 1.85 and a[1] < .5 and b[1] < .9: put_t('bumper_rear_equip', mt, p, T); continue
            put_t('Detail_body', mt, p, T)
    # ---- the cabin (none in the model): dark swatches, model frame, metres ----
    def add(name, mat, PN):
        P, N = PN; put(name, mat, P, N, np.zeros((len(P), 2)))
    y0 = .34
    add('Interior_floor', 'QFLOOR', box_tris([0, y0, .35], [1.24, .03, 2.3]))
    for sx in (-1, 1):
        add('Interior_wall', 'QFLOOR', box_tris([sx * .62, .66, 1.0], [.03, .62, 1.1]))  # behind the doors
        add('DoorPart_Interior', 'QCARD', box_tris([sx * .565, .64, -.15], [.03, .56, 1.12]))  # door card
        add('DoorPart_Interior', 'QDASH', box_tris([sx * .545, .74, -.15], [.03, .05, .5]))   # arm rest
        add('Interior_wall', 'QFLOOR', box_tris([sx * .6, .62, -.62], [.06, .55, .35]))       # footwell sides
    add('Interior_fire', 'QFLOOR', box_tris([0, .6, -.86], [1.2, .55, .04]))
    add('Interior_dash', 'QDASH', box_tris([0, .82, -.62], [1.18, .18, .32]))
    add('Interior_dash', 'QDASH', box_tris([0, .9, -.68], [1.18, .06, .2]))
    add('Interior_dash', 'QFLOOR', box_tris([0, .52, -.45], [.22, .32, .5]))  # transmission tunnel / console
    add('Interior_liner', 'QLINER', box_tris([0, 1.255, .1], [1.04, .02, 1.3]))
    # rear deck behind the seats (fuel cell cover) with a spare wheel strapped down
    add('Interior_deck', 'QFLOOR', box_tris([0, .5, 1.05], [1.2, .3, 1.0]))
    add('Interior_deck', 'QFLOOR', box_tris([0, .7, .56], [1.2, .5, .04]))
    add('Interior_spare', 'QTYRE', cyl_tris([0, .72, 1.08], .3, .18, [0, 1, 0]))
    add('Interior_spare', 'QRIM', cyl_tris([0, .73, 1.08], .19, .182, [0, 1, 0]))
    add('Interior_strap', 'QBELT', box_tris([0, .815, 1.08], [.05, .01, .7]))
    # bucket seats (leaning back 12 deg), harness straps; left-hand drive: wheel on the left
    lean = np.radians(12); Bb = np.array([[1, 0, 0], [0, np.cos(lean), np.sin(lean)], [0, -np.sin(lean), np.cos(lean)]])
    for sx in (-1, 1):
        x = sx * .3
        add('Interior_seat', 'QSEAT', box_tris([x, .45, .08], [.44, .12, .46]))
        add('Interior_seat', 'QSEAT', box_tris([x, .82, .36], [.44, .7, .1], Bb))
        for bx in (-1, 1):
            add('Interior_seat', 'QSEAT', box_tris([x + bx * .21, .62, .25], [.05, .45, .26], Bb))  # side bolsters
            add('Interior_strap', 'QBELT', box_tris([x + bx * .08, .86, .29], [.05, .6, .012], Bb))  # shoulder straps
        add('Interior_strap', 'QBELT', box_tris([x, .53, .02], [.4, .05, .012]))
    add('Interior_wheel', 'QDASH', ring_tris([-.3, .88, -.36], .175, .018, [0, .36, 1]))
    add('Interior_wheel', 'QDASH', box_tris([-.3, .86, -.42], [.05, .05, .2]))
    add('Interior_wheel', 'QDASH', box_tris([-.3, .88, -.355], [.33, .03, .02]))
    add('Interior_lever', 'QDASH', box_tris([0, .78, -.24], [.03, .26, .03]))
    res = []
    for name, d in out.items():
        P = np.concatenate(d['P']); N = np.concatenate(d['N']); U = np.concatenate(d['U'])
        res.append({'name': name, 'mat': d['mat'], 'pos': np.c_[-P[:, 2], P[:, 1], P[:, 0]], 'nrm': np.c_[-N[:, 2], N[:, 1], N[:, 0]], 'uv': U, 'idx': np.arange(len(P))})
    return res
