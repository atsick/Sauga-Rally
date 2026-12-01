# Rally step 23 (28 Nov): adapter for mk2design's 'Generic Toyama XR Sedan' (Sketchfab, CC BY 4.0) -> the part layout tools/glbcar.py
# knows from Daniel Zhabotinsky's models. This model is built differently: the whole body is ONE paint mesh whose panels (bonnet, boot
# lid, wing, bumpers, door skins) are separate UV islands of it; all windows are one glass mesh; window seals, trim, lamps and the grille
# are shared 'Details' meshes; materials are plain colours (no textures) except one 4K atlas ('Textures': lamps, grille, underbody,
# tyre, calipers). Here every triangle is sorted by island and place into named parts (DoorPart_*, MirrorPart_*, Hood_*, Trunk_door_*,
# bumper_front_*, bumper_rear_*, Headlights_*, Backlights_*, Windshield, Rear_Glass, Glass_Driver_*, ...), then turned into
# glbcar.py's model frame (x forward, y up, z right). The model's own frame: x = LEFT, y up, z forward, metres.
import numpy as np

def idx_islands(n, I):
    par = np.arange(n)
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for t in I:
        a = f(t[0]); par[f(t[1])] = a; par[f(t[2])] = a
    lab = np.array([f(i) for i in range(n)]); return lab[I[:, 0]]

def adapt(parts, C):
    out = {}
    def put(name, p, tris):
        if len(tris) == 0: return
        d = out.setdefault(name, {'name': name, 'mat': p['mat'], 'P': [], 'N': [], 'U': []})
        v = tris.reshape(-1); d['P'].append(p['pos'][v]); d['N'].append(p['nrm'][v]); d['U'].append(p['uv'][v])
    fy = C['door_front']  # front edge of the front door by height (fwd), the A pillar above the belt
    def in_door(c):  # triangle centroids (model frame) inside the front-door zone, either side
        lat, y, fw = c[:, 0], c[:, 1], c[:, 2]
        return (np.abs(lat) > C['door_lat']) & (fw > C['door_rear']) & (fw < np.interp(y, *fy)) & (y > C['door_y'][0]) & (y < C['door_y'][1])
    def in_box(a, b, B):  # island bounds a..b inside box B = (lat |max|, y0, y1, fw0, fw1)
        return np.abs(a[0]) <= B[0] and np.abs(b[0]) <= B[0] and a[1] >= B[1] and b[1] <= B[2] and a[2] >= B[3] and b[2] <= B[4]
    MIR = C['mirror']; FL = C['front_lamp']; RL = C['rear_lamp']; BF = C['bumper_f']; BR = C['bumper_r']; HS = C['hood_scoop']; PL = C['plate']
    def mirror_isl(a, b): return min(abs(a[0]), abs(b[0])) > MIR[0] and a[1] > MIR[1] and a[2] > MIR[2] and b[2] < MIR[3]
    for p in parts:
        nm, I = p['name'], p['idx'].reshape(-1, 3); P = p['pos']; c = P[I].mean(1); tl = idx_islands(len(P), I); mt = p['mat']
        if nm.startswith('Wheel_') or nm.startswith('Caliper_') or nm.startswith('Shadow'): continue  # (wheels below; the baked ground shadow dropped)
        if nm.startswith('Details_Body_Paint'): put('MirrorPart_paint', p, I); continue  # the mirrors (body colour)
        dest = np.full(len(I), '', dtype=object)
        for r in np.unique(tl):
            sel = tl == r; Q = P[np.unique(I[sel])]; a, b = Q.min(0), Q.max(0); n = int(sel.sum())
            if mt == C['paint_mat']:
                if b[2] < BR[4] and b[1] < BR[2]: dest[sel] = 'bumper_rear_paint'
                elif a[2] > BF[3] and b[1] < BF[2]: dest[sel] = 'bumper_front_paint'
                elif a[2] > C['hood'][0] and a[1] > C['hood'][1] and max(abs(a[0]), abs(b[0])) < C['hood'][2] and b[1] > .85: dest[sel] = 'Hood_paint'
                elif b[2] < C['trunk'][0] and a[1] > C['trunk'][1] and max(abs(a[0]), abs(b[0])) < C['trunk'][2]: dest[sel] = 'Spoiler_paint' if a[1] > 1.0 else 'Trunk_door_paint'
                elif min(abs(a[0]), abs(b[0])) > C['door_lat'] and np.sign(a[0]) == np.sign(b[0]) and a[2] > C['door_rear'] - .01 and b[2] < fy[1][0] + .01 and b[1] < 1.0: dest[sel] = 'DoorPart_paint'
                elif n < 300 and a[2] < C['door_rear'] and b[2] > .2: dest[sel] = np.where(in_door(c[sel]), 'DoorPart_paint', 'Shell_Body_Paint')  # frames shared by both doors
                else: dest[sel] = 'Shell_Body_Paint'
                continue
            if mt in C['glass_mats']:
                cls = C['glass_mats'][mt]
                if cls != 'clear': dest[sel] = cls; continue
                if a[0] < 0 < b[0] and a[2] > .1 and a[1] > .9: dest[sel] = 'Windshield'
                elif a[0] < 0 < b[0] and b[2] < -.9 and a[1] > 1.0: dest[sel] = 'Rear_Glass'
                elif a[2] > FL[3]: dest[sel] = 'Headlight_Glass'
                elif b[2] < RL[4]: dest[sel] = 'Taillights_Glass_clear'
                elif (a[2] + b[2]) / 2 > C['door_rear']: dest[sel] = 'Glass_Driver_L' if a[0] > 0 else 'Glass_Driver_R'
                else: dest[sel] = 'Glass_Body_side'
                continue
            tag = mt.replace('Body_', '').lower()
            if in_box(a, b, PL): dest[sel] = 'DROP'                       # number plate (and its backing)
            elif mt == C['chrome_mat'] and in_box(a, b, C['badge']): dest[sel] = 'DROP'  # the grille emblem
            elif mirror_isl(a, b): dest[sel] = 'MirrorPart_' + tag
            elif in_box(a, b, FL) and mt == C['tex_mat']: dest[sel] = 'Headlights_' + tag
            elif in_box(a, b, RL) and mt == C['tex_mat']: dest[sel] = 'Backlights_' + tag
            elif in_box(a, b, HS): dest[sel] = 'Hood_' + tag
            elif in_box(a, b, BF) and mt != C['black_mat']: dest[sel] = 'bumper_front_' + tag
            elif in_box(a, b, BR) and mt != C['black_mat']: dest[sel] = 'bumper_rear_' + tag
            elif mt == C['black_mat'] and b[1] > .8 and max(abs(a[0]), abs(b[0])) < C['cabin_lat']: dest[sel] = 'Interior_cabin'  # seats, dash
            else: dest[sel] = np.where(in_door(c[sel]) & (np.abs(c[sel][:, 0]) > C['door_lat_trim']), 'DoorPart_' + tag, 'Detail_' + tag)
        for d in sorted(set(dest)):  # (sorted: the same output on every run)
            if d != 'DROP': put(d, p, I[dest == d])
    # wheels: alloy + centre cap + nuts + tyre as one part per wheel ('WheelStock_FL' ...); the brake disc goes with the caliper
    for k in ('FL', 'FR', 'RL', 'RR'):
        for q in parts:
            if not q['name'].startswith('Wheel_' + k): continue
            I = q['idx'].reshape(-1, 3)
            put(('CaliperStock_' if 'Textures' in q['name'] else 'WheelStock_') + k, dict(q, mat=C['tex_mat']), I)
        cp = next(q for q in parts if q['name'].startswith('Caliper_' + k)); put('CaliperStock_' + k, cp, cp['idx'].reshape(-1, 3))
    res = []
    for name, d in out.items():
        P = np.concatenate(d['P']); N = np.concatenate(d['N']); U = np.concatenate(d['U'])
        res.append({'name': name, 'mat': d['mat'], 'pos': np.c_[P[:, 2], P[:, 1], -P[:, 0]], 'nrm': np.c_[N[:, 2], N[:, 1], -N[:, 0]], 'uv': U, 'idx': np.arange(len(P))})
    return res
