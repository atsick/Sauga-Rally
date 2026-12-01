# (step 34) tree models -> prototypes, stage 1 of 3: extract, split multi-tree files, thin the leaf cards.
#   python3 -I tools/glbtrees.py <uploads dir> <work dir>
# writes <work>/<name>.json (parts: role leaf/bark, texture key, positions, normals, uv, colours, indices; in metres, the trunk base at
# 0,0,0, y up) and <work>/tex/<key>.png. Stage 2: tools/treesimp.mjs (bark simplified with meshoptimizer). Stage 3: tools/treepack.py.
# LEAVES are cards (2-22 triangles each): a share of the cards is dropped at random and the rest are scaled up about their own centre
# (1 / sqrt(keep), at most 1.8x) so the crown keeps its cover.
import sys, os, io, json, struct, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbload import load
UP, OUT = sys.argv[1], sys.argv[2]
PACK = 'gravel_rally_tree_pack_27_trees_3_seasons.glb'
# name, file, class, selector, leaf target triangles, bark target triangles (stage 2), split (several trees in one file: take the n-th)
S = []
def add(name, f, cls, sel=None, leaf=900, bark=250, split=None, barktex=None): S.append(dict(name=name, f=f, cls=cls, sel=sel, leaf=leaf, bark=bark, split=split, barktex=barktex))
Q1, Q2 = '627cecca-tree_3d_model_fir_spruce_pine.glb', '11d0231b-tree_3d_model_fir_douglas_pine.glb'
LP, INT = 'dac7a19d-low-_poly_pine_trees.glb', '0fc84154-spruce_trees.glb'
# spruces (kind 0)
add('spruceTall', Q1, 'spruce', leaf=1000, bark=220)
add('spruceOld', Q2, 'spruce', leaf=1000, bark=220)
for k in range(3): add('spruceLp%d' % k, LP, 'spruce', leaf=850, bark=100, split=('lp', k))
# (the INT spruce group was left out: its branch cards are shared between the trees and do not split)
add('spruceDense', '96dd2187-spruce_tree.glb', 'spruce', leaf=1000, bark=220)
add('spruceWide', '0466ba8b-pine_tree_fbx_4k.glb', 'spruce', leaf=1100, bark=220)
# pines (kind 1): the pack's four
for n in ['Pine', 'Tall black pine', 'Black pine', 'Plantation pine']: add('pine' + n.replace(' ', ''), PACK, 'pine', sel=n + ' (summer)', leaf=800, bark=260)
# broadleaf (kind 2)
# (the Barney2.1 birch was left out: its leaf texture has no transparency)
# two more birches: the pack's locust and beech shapes with the pack's birch bark (white, black marks)
add('birchLocust', PACK, 'birch', sel='Locust (summer)', leaf=1000, bark=300, barktex='gravel_rally_img12')
add('birchBeech', PACK, 'birch', sel='Beech (summer)', leaf=1000, bark=300, barktex='gravel_rally_img12')
for n, cls in [('Birch', 'birch'), ('Poplar', 'broad'), ('Oak', 'big'), ('Plane', 'big'), ('Hornbeam', 'broad'), ('Locust', 'broad'), ('Walnut', 'big'), ('Beech', 'broad'), ('Fruit tree', 'yard'), ('Willow', 'broad')]:
    add(cls + n.replace(' ', ''), PACK, cls, sel=n + ' (summer)', leaf=1000 if n != 'Willow' else 1200, bark=300 if n != 'Willow' else 450)
add('lindenHQ', '3665aa95-tree_3d_model_linden_tree.glb', 'big', leaf=1100, bark=420)
add('elmHQ', '849b2d75-tree_elm.glb', 'big', leaf=1100, bark=450)
# small trees and shrubs (measured trees under ~4.5 m, clearings)
for n in ['Juniper', 'Hazel', 'Thicket', 'Bush', 'Scrub', 'Sapling', 'Broom', 'Bramble']: add('shrub' + n, PACK, 'shrub', sel=n + ' (summer)', leaf=320, bark=70)
# dead snags (rare, in the forest)
for n in ['Dead pine', 'Bare oak', 'Bare locust']: add('dead' + n.replace(' ', ''), PACK, 'dead', sel=n + ' (summer)', bark=520)
for k in range(2): add('deadStick%d' % k, '1a90a41b-5_dead_trees.glb', 'dead', bark=520, split=('mesh', [1, 3][k]))

cache = {}
def glb(f):
    if f in cache: return cache[f]
    parts, j = load(os.path.join(UP, f))
    d = open(os.path.join(UP, f), 'rb').read(); l = struct.unpack('<I', d[12:16])[0]; B = d[20 + l + 8:]
    # vertex colours (glbload does not read them): read COLOR_0 per primitive in the same order as parts
    CT = {5126: np.float32, 5121: np.uint8, 5123: np.uint16}
    cols = []
    for i, n in enumerate(j['nodes']):
        if 'mesh' not in n: continue
        for p in j['meshes'][n['mesh']]['primitives']:
            a = p['attributes'].get('COLOR_0')
            if a is None: cols.append(None); continue
            A = j['accessors'][a]; bv = j['bufferViews'][A['bufferView']]; o = bv.get('byteOffset', 0) + A.get('byteOffset', 0)
            nc = 4 if A['type'] == 'VEC4' else 3; dt = CT[A['componentType']]
            c = np.frombuffer(B, dt, A['count'] * nc, o).reshape(-1, nc)[:, :3].astype(np.float64)
            if dt != np.float32: c /= np.iinfo(dt).max
            cols.append(c)
    for p, c in zip(parts, cols): p['col'] = c if c is not None else np.ones((len(p['pos']), 3))
    # node -> parent name (the pack groups a tree's two meshes under a named node)
    par = {}
    for i, n in enumerate(j['nodes']):
        for c in n.get('children', []): par[c] = i
    mi = 0
    for i, n in enumerate(j['nodes']):
        if 'mesh' not in n: continue
        for _ in j['meshes'][n['mesh']]['primitives']:
            parts[mi]['parent'] = j['nodes'][par[i]].get('name', '') if i in par else ''; parts[mi]['mesh_i'] = mi; mi += 1
    cache[f] = (parts, j, B)
    return cache[f]

def texinfo(f, j, B, matname):
    m = [x for x in j['materials'] if x['name'] == matname][0]
    pb = m.get('pbrMetallicRoughness', {}); ti = pb.get('baseColorTexture', {}).get('index')
    fac = pb.get('baseColorFactor', [1, 1, 1, 1])
    if ti is None and 'KHR_materials_pbrSpecularGlossiness' in m.get('extensions', {}):
        e = m['extensions']['KHR_materials_pbrSpecularGlossiness']; ti = e.get('diffuseTexture', {}).get('index'); fac = e.get('diffuseFactor', fac)
    leaf = m.get('alphaMode') in ('MASK', 'BLEND')
    key = None
    if ti is not None:
        src = j['textures'][ti]['source']; key = os.path.splitext(f)[0][:12] + '_img%d' % src
        p = os.path.join(OUT, 'tex', key + '.png')
        if not os.path.exists(p):
            bv = j['bufferViews'][j['images'][src]['bufferView']]; o = bv.get('byteOffset', 0)
            Image.open(io.BytesIO(B[o:o + bv['byteLength']])).convert('RGBA').save(p)
    return key, np.array(fac[:3]), leaf

def comps(T, npos):
    par = np.arange(npos)
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for t in T:
        a = f(t[0]); par[f(t[1])] = a; par[f(t[2])] = a
    return np.array([f(t[0]) for t in T])

rng = np.random.default_rng(7)
for s in S:
    parts, j, B = glb(s['f'])
    sel = [p for p in parts if (s['sel'] is None or p['parent'].rsplit('_', 1)[0] == s['sel'])]
    if s['split'] and s['split'][0] == 'mesh': sel = [parts[s['split'][1]]]
    out = []
    for p in sel:
        key, fac, leaf = texinfo(s['f'], j, B, p['mat'])
        col = p['col'] * fac
        if not leaf and s['barktex']: key = s['barktex']; col = np.full_like(col, 0.86)
        out.append(dict(role='leaf' if leaf else 'bark', tex=key, pos=p['pos'].copy(), nrm=p['nrm'].copy() if p['nrm'] is not None else np.zeros_like(p['pos']),
                        uv=p['uv'].copy(), col=col, idx=p['idx'].reshape(-1, 3).copy()))
    # several trees in one file: the trunks are the tall bark pieces; every piece goes to the trunk nearest it (horizontally)
    if s['split'] and s['split'][0] in ('lp', 'int'):
        trunks = []
        for q in out:
            if q['role'] != 'bark': continue
            lab = comps(q['idx'], len(q['pos']))
            for c in np.unique(lab):
                V = q['pos'][q['idx'][lab == c].reshape(-1)]
                if np.ptp(V[:, 1]) > 0.35 * (max(x['pos'][:, 1].max() for x in out) - min(x['pos'][:, 1].min() for x in out)) * 0.5: trunks.append((V[:, 0].mean(), V[:, 2].mean(), np.ptp(V[:, 1])))
        trunks.sort(key=lambda t: -t[2]); trunks = trunks[:6]
        trunks.sort(key=lambda t: t[0])
        tx, tz = trunks[s['split'][1]][:2]
        res = []
        for q in out:
            lab = comps(q['idx'], len(q['pos'])); keep = np.zeros(len(q['idx']), bool)
            for c in np.unique(lab):
                V = q['pos'][q['idx'][lab == c].reshape(-1)]; cx, cz = V[:, 0].mean(), V[:, 2].mean()
                d = [(cx - a) ** 2 + (cz - b) ** 2 for a, b, _ in trunks]
                if int(np.argmin(d)) == [i for i, t in enumerate(trunks) if t[0] == tx][0]: keep[lab == c] = True
            if keep.any(): q['idx'] = q['idx'][keep]; res.append(q)
        out = res
    # base: the trunk foot at 0,0,0
    allV = np.concatenate([q['pos'][np.unique(q['idx'])] for q in out]); y0 = allV[:, 1].min()
    bark = [q for q in out if q['role'] == 'bark']
    BV = np.concatenate([q['pos'][np.unique(q['idx'])] for q in bark]) if bark else allV
    low = BV[BV[:, 1] < y0 + 0.08 * np.ptp(allV[:, 1]) + 0.3]
    cx, cz = (low[:, 0].mean(), low[:, 2].mean()) if len(low) else (BV[:, 0].mean(), BV[:, 2].mean())
    for q in out: q['pos'] = q['pos'] - [cx, y0, cz]
    # thin the leaf cards
    lt = sum(len(q['idx']) for q in out if q['role'] == 'leaf')
    if lt > s['leaf']:
        r = s['leaf'] / lt
        for q in out:
            if q['role'] != 'leaf': continue
            lab = comps(q['idx'], len(q['pos'])); cs = np.unique(lab); keepc = set(cs[rng.random(len(cs)) < r]) or {cs[0]}
            keep = np.array([l in keepc for l in lab])
            T = q['idx'][keep]; used = np.unique(T); P = q['pos'].copy(); k = min(1.8, 1 / np.sqrt(r))
            for c in keepc:
                vs = np.unique(q['idx'][lab == c]); m = P[vs].mean(0); P[vs] = m + (P[vs] - m) * k
            q['pos'] = P; q['idx'] = T
    H = max(q['pos'][np.unique(q['idx']), 1].max() for q in out)
    js = dict(name=s['name'], cls=s['cls'], bark=s['bark'], h=float(H), parts=[dict(role=q['role'], tex=q['tex'], pos=np.round(q['pos'], 4).tolist(), nrm=np.round(q['nrm'], 3).tolist(),
              uv=np.round(q['uv'], 4).tolist(), col=np.round(q['col'], 3).tolist(), idx=q['idx'].tolist()) for q in out])
    json.dump(js, open(os.path.join(OUT, s['name'] + '.json'), 'w'))
    print(f"{s['name']:20s} {s['cls']:7s} h {H:6.2f} " + ' '.join(f"{q['role']}:{len(q['idx'])}({q['tex']})" for q in out))
