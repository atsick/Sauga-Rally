"""Packing for src/geo/<id>.js (the inverse of stagegeo.js geoDecode). Rebuilt 3 Dec 2026 (rally step 64) after the
original stage tools (geo4/gen3.py, kept only in an old chat archive) were lost; checked byte for byte against SS1-SS4
by test_roundtrip.py.

Formats (see stagegeo.js):
  packed ints   one character per value v in [-43, 42]: ALPH[v + 43]; anything else as '!v!'
  rh            road height every metre of the national grid, cm, first value absolute then differences
  prof          cross-sections every `step` m: (h - centre height) / 0.05 per offset, each column as differences row to row
  grid rows     'j,i0,v0,<packed differences>'  (heights in dm on a cs-metre grid of the national grid)
  can rows      'j,i0,<chars>'  one char per 16 m cell: ALPH index = round(cover*4) * 17 + round(canopy height / 1.5)
  cover rows    'j,i0,<run-length letters>'  'a'.. = COVER code, 'z' = none; a letter followed by its count when > 1
  trees         'x.z.h' in base 36 of decimetres, comma separated
"""
import json, math

ALPH = ''.join(chr(c) for c in range(40, 127) if c != 92)  # 86 characters, no backslash
IDX = {c: i for i, c in enumerate(ALPH)}

def pack_ints(vals):
    out = []
    for v in vals:
        v = int(v)
        out.append(ALPH[v + 43] if -43 <= v <= 42 else '!%d!' % v)
    return ''.join(out)

def unpack_ints(s):
    out, i = [], 0
    while i < len(s):
        if s[i] == '!':
            j = s.index('!', i + 1); out.append(int(s[i + 1:j])); i = j + 1
        else:
            out.append(IDX[s[i]] - 43); i += 1
    return out

def deltas(vals):
    return [vals[0]] + [vals[i] - vals[i - 1] for i in range(1, len(vals))]

def pack_rh(h_m):
    """heights in metres, one per metre of road (national grid) -> rh string"""
    cm = [round(h * 100) for h in h_m]
    return pack_ints(deltas(cm))

def pack_rh_int(cm):
    return pack_ints(deltas(cm))

def pack_prof_int(rows):
    """rows: list of lists of ints (units of 5 cm relative to the centre height) -> prof.v"""
    out = []
    for r, row in enumerate(rows):
        out.append(row if r == 0 else [row[k] - rows[r - 1][k] for k in range(len(row))])
    return pack_ints([v for row in out for v in row])

def pack_prof(step, offs, rows_m, centre_m):
    """rows_m[r][k] = ground height (m) at offs[k] of cross-section r; centre_m[r] = road height (m) there"""
    ints = [[round((h - centre_m[r]) / 0.05) for h in row] for r, row in enumerate(rows_m)]
    return {'step': step, 'offs': offs, 'v': pack_prof_int(ints)}

def pack_grid_row(j, i0, dm):
    """dm: ints (decimetres) from column i0 on"""
    return '%d,%d,%d,%s' % (j, i0, dm[0], pack_ints([dm[k] - dm[k - 1] for k in range(1, len(dm))]))

def pack_grid(E0, N0, cs, cells):
    """cells: {(j, i): height m} on the grid E = E0 + i*cs, N = N0 + j*cs (only where there is data). Runs of
    consecutive columns become rows; a row with a gap is split (the decoder keeps one run per j, so keep the longest)."""
    by = {}
    for (j, i), h in cells.items(): by.setdefault(j, {})[i] = round(h * 10)
    rows = []
    for j in sorted(by):
        cols = sorted(by[j]); runs, cur = [], [cols[0]]
        for c in cols[1:]:
            if c == cur[-1] + 1: cur.append(c)
            else: runs.append(cur); cur = [c]
        runs.append(cur)
        run = max(runs, key=len)  # (one run per row: the decoder keys rows by j)
        rows.append(pack_grid_row(j, run[0], [by[j][c] for c in run]))
    return {'E0': E0, 'N0': N0, 'cs': cs, 'rows': rows}

def can_char(cover, height):
    c4 = max(0, min(4, round(cover * 4))); hh = max(0, min(16, round(height / 1.5)))
    return ALPH[c4 * 17 + hh]

def pack_can_row(j, i0, chars):
    return '%d,%d,%s' % (j, i0, chars)

def pack_cover_row(j, i0, codes):
    """codes: ints (COVER code, -1 = none)"""
    out, k = [], 0
    while k < len(codes):
        c = codes[k]; n = 1
        while k + n < len(codes) and codes[k + n] == c: n += 1
        out.append(('z' if c < 0 else chr(97 + c)) + (str(n) if n > 1 else ''))
        k += n
    return '%d,%d,%s' % (j, i0, ''.join(out))

def b36(n):
    n = int(n)
    if n == 0: return '0'
    neg, n, s = n < 0, abs(n), ''
    while n: s = '0123456789abcdefghijklmnopqrstuvwxyz'[n % 36] + s; n //= 36
    return ('-' if neg else '') + s

def pack_trees(trees):
    """trees: [(x, z, h)] game metres -> string"""
    return ','.join('%s.%s.%s' % (b36(round(x * 10)), b36(round(z * 10)), b36(round(h * 10))) for x, z, h in trees)

def pack_trees_int(trees):
    return ','.join('%s.%s.%s' % (b36(a), b36(b), b36(c)) for a, b, c in trees)

# ---------- the frame: game x (east) / z (south) from the first route point, as stageRoad builds it ----------
R_EARTH = 6371000.0
def game_xz(lat, lon, lat0, lon0):
    kx = R_EARTH * math.pi / 180 * math.cos(lat0 * math.pi / 180); kz = R_EARTH * math.pi / 180
    return ((lon - lon0) * kx, -(lat - lat0) * kz)

def fit_q(samples, c):
    """samples: [(E, N, x, z)]; c = (EC, NC). Returns q = [xcoef, zcoef, Ecoef, Ncoef] (6 terms each), least squares."""
    import numpy as np
    EC, NC = c
    A = []; B = []
    for E, N, x, z in samples:
        e, n = (E - EC) / 1000, (N - NC) / 1000; A.append([1, e, n, e * e, e * n, n * n])
    A = np.array(A)
    qx = np.linalg.lstsq(A, np.array([s[2] for s in samples]), rcond=None)[0]
    qz = np.linalg.lstsq(A, np.array([s[3] for s in samples]), rcond=None)[0]
    A2 = np.array([[1, x / 1000, z / 1000, (x / 1000) ** 2, x * z / 1e6, (z / 1000) ** 2] for _, _, x, z in samples])
    qE = np.linalg.lstsq(A2, np.array([s[0] for s in samples]), rcond=None)[0]
    qN = np.linalg.lstsq(A2, np.array([s[1] for s in samples]), rcond=None)[0]
    r = lambda a: [round(float(v), 9) for v in a]
    return [r(qx), r(qz), r(qE), r(qN)]

def write_js(path, const, G, header):
    with open(path, 'w', encoding='utf-8') as f:
        f.write(header.rstrip() + '\n')
        f.write('export const %s = %s;\n' % (const, json.dumps(G, ensure_ascii=False, separators=(',', ':'))))
