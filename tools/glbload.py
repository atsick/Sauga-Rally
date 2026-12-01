# GLB -> per-node arrays in GAME body coordinates (x lateral, left -, y up, ground 0 at the tyre bottom, z = -lon, front -z)
import json, struct, numpy as np
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def load(path):
    d = open(path, 'rb').read(); l = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + l])
    b0 = 20 + l; bl = struct.unpack('<I', d[b0:b0 + 4])[0]; B = d[b0 + 8:b0 + 8 + bl]
    def acc(i):
        a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]; o = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        n = NC[a['type']]; dt = CT[a['componentType']]; cnt = a['count']; st = bv.get('byteStride')
        if st and st != n * np.dtype(dt).itemsize:
            raw = np.frombuffer(B, np.uint8, cnt * st, o).reshape(cnt, st)[:, :n * np.dtype(dt).itemsize].copy()
            return raw.view(dt).reshape(cnt, n)
        return np.frombuffer(B, dt, cnt * n, o).reshape(cnt, n).astype(np.float64 if dt == np.float32 else np.int64)
    # world matrices
    W = {}
    def mat(n):
        if 'matrix' in n: return np.array(n['matrix']).reshape(4, 4).T
        M = np.eye(4)
        if 'scale' in n: M = np.diag(list(n['scale']) + [1]) @ M
        if 'rotation' in n:
            x, y, z, w = n['rotation']
            R = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
            R4 = np.eye(4); R4[:3, :3] = R; M = R4 @ M
        if 'translation' in n: T = np.eye(4); T[:3, 3] = n['translation']; M = T @ M
        return M
    def walk(i, P):
        n = j['nodes'][i]; M = P @ mat(n); W[i] = M
        for c in n.get('children', []): walk(c, M)
    for r in j['scenes'][j.get('scene', 0)]['nodes']: walk(r, np.eye(4))
    out = []
    for i, n in enumerate(j['nodes']):
        if 'mesh' not in n: continue
        for p in j['meshes'][n['mesh']]['primitives']:
            A = p['attributes']; pos = acc(A['POSITION']); nrm = acc(A['NORMAL']) if 'NORMAL' in A else None
            uv = acc(A['TEXCOORD_0']) if 'TEXCOORD_0' in A else np.zeros((len(pos), 2))
            idx = acc(p['indices']).reshape(-1) if 'indices' in p else np.arange(len(pos))
            M = W[i]; P4 = np.c_[pos, np.ones(len(pos))] @ M.T; pw = P4[:, :3]
            nw = nrm @ np.linalg.inv(M[:3, :3]) if nrm is not None else None
            if nw is not None: nw /= np.linalg.norm(nw, axis=1, keepdims=True) + 1e-12
            out.append(dict(name=n['name'], mat=j['materials'][p['material']]['name'], pos=pw, nrm=nw, uv=uv[:, :2].astype(np.float64), idx=idx.astype(np.int64)))
    return out, j
