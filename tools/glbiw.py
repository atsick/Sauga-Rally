# Rally step 24 (28 Nov): adapter for Ivan_WSK's 'Mini Cooper Mk1' (Sketchfab, CC BY 4.0) -> the part layout tools/glbcar.py knows.
# This model: ONE body mesh with the paint colour painted into its texture (red, white roof) and no seams in the mesh: the door, bonnet
# and boot-lid shut lines exist only in the normal map, so the body's triangles are SPLIT along those lines (planes measured off the
# normal map drawn over the mesh) and sorted by place; paint = texels that are body red (or the white roof, facing up); chrome bumpers,
# lamps, handles, wing mirrors, plates and badges are in two 'LP' meshes, the interior in two 'INT' meshes, the four wheels in one
# mesh, the windows and lamp lenses in two glass meshes. Dropped: both number plates and their holders, the grille crest, the bonnet
# and boot script badges (the steering-wheel roundel and the plate lettering are also blanked in the texture by glbcar.py `blank`).
# The model's own frame: x RIGHT, y up, z BACK (front at -z), metres. Out: glbcar.py's frame (x forward, y up, z right).
import numpy as np
from PIL import Image
from glbmk2 import idx_islands

def clip(p, n, d, sel):
    """split triangles of part p that cross the plane n.P = d (only those whose centroid passes sel)"""
    P, N, UV, I = p['pos'], p['nrm'], p['uv'], p['idx'].reshape(-1, 3)
    P2, N2, U2, out = [*P], [*N], [*UV], []
    n = np.asarray(n, float)
    def lerp(a, b, t):
        P2.append(P2[a] + (P2[b] - P2[a]) * t); m = N2[a] + (N2[b] - N2[a]) * t; N2.append(m / (np.linalg.norm(m) + 1e-12)); U2.append(U2[a] + (U2[b] - U2[a]) * t); return len(P2) - 1
    for t in I:
        dd = [float(P[v] @ n - d) for v in t]
        if not sel(P[t].mean(0)) or all(x >= 0 for x in dd) or all(x <= 0 for x in dd): out.append(list(t)); continue
        for sg in (1, -1):
            poly = []
            for k in range(3):
                a, b = t[k], t[(k + 1) % 3]; da, db = dd[k] * sg, dd[(k + 1) % 3] * sg
                if da >= 0: poly.append(a)
                if (da >= 0) != (db >= 0): poly.append(lerp(a, b, da / (da - db)))
            for k in range(1, len(poly) - 1): out.append([poly[0], poly[k], poly[k + 1]])
    q = dict(p); q['pos'] = np.array(P2); q['nrm'] = np.array(N2); q['uv'] = np.array(U2); q['idx'] = np.array(out).reshape(-1); return q

def adapt(parts, C, tex):
    out = {}
    def put(name, mat, p, tris):
        if len(tris) == 0: return
        d = out.setdefault(name, {'mat': mat, 'P': [], 'N': [], 'U': []})
        v = tris.reshape(-1); d['P'].append(p['pos'][v]); d['N'].append(p['nrm'][v]); d['U'].append(p['uv'][v])
    D = C['door']; B = C['bonnet']; T = C['boot']
    zf = lambda y: np.interp(y, *D['front'])  # the door's front edge by height (z, more negative = further forward)
    def in_door(c): return (np.abs(c[:, 0]) > D['lat']) & (c[:, 2] < D['rear']) & (c[:, 2] > zf(c[:, 1])) & (c[:, 1] > D['y'][0]) & (c[:, 1] < D['y'][1])
    xb = lambda z: B['x'][0] + (z - B['z']) * B['x'][1]  # bonnet half width by z (narrows to the front)
    def in_bonnet(c): return (c[:, 2] < B['z']) & (np.abs(c[:, 0]) < xb(c[:, 2])) & (c[:, 1] > np.where(c[:, 2] < B['lip'][0], B['lip'][1], .62))
    def in_boot(c): return (c[:, 2] > T['z']) & (np.abs(c[:, 0]) < T['x']) & (c[:, 1] > T['y'][0]) & (c[:, 1] < T['y'][1])
    def texel(mat, uv):
        A = tex[mat]; h, w = A.shape[:2]; x = np.clip((uv[:, 0] % 1) * (w - 1), 0, w - 1).astype(int); y = np.clip((uv[:, 1] % 1) * (h - 1), 0, h - 1).astype(int); return A[y, x].astype(float)
    def box(a, b, bx):  # island bounds inside (|x| lo, |x| hi, y0, y1, z0, z1)
        return min(abs(a[0]), abs(b[0])) >= bx[0] and max(abs(a[0]), abs(b[0])) <= bx[1] and a[1] >= bx[2] and b[1] <= bx[3] and a[2] >= bx[4] and b[2] <= bx[5]
    for p in parts:
        nm, mt = p['name'], p['mat']
        if nm.startswith('Wheels'):  # one mesh for four wheels: by quadrant (front = -z, left = -x)
            I = p['idx'].reshape(-1, 3); c = p['pos'][I].mean(1)
            for fz, fk in ((True, 'F'), (False, 'R')):
                for lx, lk in ((True, 'L'), (False, 'R')):
                    put('WheelStock_' + fk + lk, mt, p, I[((c[:, 2] < 0) == fz) & ((c[:, 0] < 0) == lx)])
            continue
        if nm.startswith('Body'):
            q = p
            sd = lambda c: abs(c[0]) > D['lat'] - .05
            for n, d, sel in [((0, 0, 1), D['rear'], sd), ((0, 0, 1), D['front'][1][0], lambda c: sd(c) and c[1] < D['front'][0][1] + .02), ((0, 1, 0), D['y'][0], sd), ((0, 1, 0), D['y'][1], sd),
                              ((0, D['a_n'][0], D['a_n'][1]), D['a_n'][2], lambda c: sd(c) and c[1] > D['front'][0][1] - .02),  # the door frame along the A pillar
                              ((0, 0, 1), B['z'], lambda c: c[1] > .6 and abs(c[0]) < .6), ((1, 0, B['x'][1] * -1), B['x'][0] - B['z'] * B['x'][1], lambda c: c[2] < B['z'] + .02 and c[1] > .6),
                              ((-1, 0, B['x'][1] * -1), B['x'][0] - B['z'] * B['x'][1], lambda c: c[2] < B['z'] + .02 and c[1] > .6), ((0, 1, 0), B['lip'][1], lambda c: c[2] < B['lip'][0] and abs(c[0]) < .5),
                              ((1, 0, 0), T['x'], lambda c: c[2] > T['z'] - .05), ((-1, 0, 0), T['x'], lambda c: c[2] > T['z'] - .05), ((0, 1, 0), T['y'][0], lambda c: c[2] > T['z'] - .05 and abs(c[0]) < T['x'] + .05),
                              ((0, 1, 0), T['y'][1], lambda c: c[2] > T['z'] - .05 and abs(c[0]) < T['x'] + .05)]:
                q = clip(q, n, d, sel)
            I = q['idx'].reshape(-1, 3); P = q['pos']; c = P[I].mean(1); uvc = q['uv'][I].mean(1)
            nf = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); nf /= np.linalg.norm(nf, axis=1, keepdims=True) + 1e-12
            nv = q['nrm'][I].mean(1)  # (vertex normals: the face winding of this model is not reliable)
            col = texel(mt, uvc); r, g, b = col[:, 0], col[:, 1], col[:, 2]
            red = (r > 105) & (r > 1.7 * g) & (r > 1.7 * b)
            roof = (np.min(col, 1) > 165) & (np.ptp(col, 1) < 30) & (nv[:, 1] > .4) & (c[:, 1] > C['roof_y'])
            inward = (np.abs(c[:, 0]) > .4) & (nv[:, 0] * np.sign(c[:, 0]) < -.3)
            paint = (red | roof) & ~inward
            where = np.full(len(I), 'body', dtype=object)
            where[in_door(c)] = 'door'; where[in_bonnet(c)] = 'hood'; where[in_boot(c)] = 'trunk'
            lamp = (c[:, 2] < -1.3) & (np.abs(c[:, 0]) > .38) & (c[:, 1] > .54) & (c[:, 1] < .76) & ~paint & (where == 'body')
            for w, pn, on in (('body', 'Shell_Body_Paint', 'Detail_body'), ('door', 'DoorPart_paint', 'DoorPart_body'), ('hood', 'Hood_paint', 'Hood_body'), ('trunk', 'Trunk_door_paint', 'Trunk_door_body')):
                m = where == w
                put(pn, 'PAINT', q, I[m & paint]); put(on, mt, q, I[m & ~paint & ~lamp])
            put('Headlights_body', mt, q, I[lamp & (where == 'body')])
            continue
        I = p['idx'].reshape(-1, 3); P = p['pos']; c = P[I].mean(1); tl = idx_islands(len(P), I); uvc = p['uv'][I].mean(1)
        if nm.startswith('Glass'):
            col = texel(mt, uvc)
            for r_ in np.unique(tl):
                sel = tl == r_; Q = P[np.unique(I[sel])]; a, b = Q.min(0), Q.max(0); cc = col[sel].mean(0); zc = (a[2] + b[2]) / 2
                warm = cc[0] > 80 and cc[0] > 1.6 * cc[2]
                if a[2] < -1.35: name = 'Glass_Body_amber' if warm else 'Headlight_Glass'
                elif b[2] > 1.35: name = ('Taillights_Glass_red' if cc[1] < 40 else 'Glass_Body_amber') if warm else 'Taillights_Glass_clear'
                elif a[0] < 0 < b[0] and b[0] - a[0] > .5 and zc < 0 and a[1] > .85: name = 'Windshield'
                elif a[0] < 0 < b[0] and b[0] - a[0] > .5 and zc > 0: name = 'Rear_Glass'
                elif min(abs(a[0]), abs(b[0])) > .45 and D['front'][1][-1] - .3 < zc < D['rear']: name = 'Glass_Driver_L' if a[0] < 0 else 'Glass_Driver_R'
                else: name = 'Glass_Body_side'
                put(name, mt, p, I[sel])
            continue
        if nm.startswith('INT'):
            m = in_door(c) & (np.abs(c[:, 0]) > D['lat_int'])
            put('DoorPart_Interior', mt, p, I[m]); put('Interior_' + nm[:6], mt, p, I[~m])
            continue
        for r_ in np.unique(tl):  # LP001 / LP002: chrome, lamps, handles, mirrors, plates, badges
            sel = tl == r_; Q = P[np.unique(I[sel])]; a, b = Q.min(0), Q.max(0)
            if any(box(a, b, bx) for bx in C['drop']): continue
            if box(a, b, C['mirror']): name = 'MirrorPart_equip'
            elif box(a, b, (D['lat'], 9, D['y'][0], D['y'][1], D['front'][1][0] - .01, D['rear'] + .01)): name = 'DoorPart_equip'
            elif a[2] < -1.28 and b[1] < .46: name = 'bumper_front_equip'
            elif a[2] > 1.25 and b[1] < .46: name = 'bumper_rear_equip'
            elif box(a, b, C['tail']): name = 'Backlights_equip'
            else: name = 'Detail_equip'
            put(name, mt, p, I[sel])
    res = []
    for name, d in out.items():
        P = np.concatenate(d['P']); N = np.concatenate(d['N']); U = np.concatenate(d['U'])
        res.append({'name': name, 'mat': d['mat'], 'pos': np.c_[-P[:, 2], P[:, 1], P[:, 0]], 'nrm': np.c_[-N[:, 2], N[:, 1], N[:, 0]], 'uv': U, 'idx': np.arange(len(P))})
    return res
