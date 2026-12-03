// node tools/stagegeo/dump.mjs <n>: the packed fields of src/geo/sauga<n>.js as plain integers (for test_roundtrip.py)
const n = process.argv[2], m = await import(new URL('../../src/geo/sauga' + n + '.js', import.meta.url)), G = Object.values(m)[0];
const ALPH = (() => { let s = ''; for (let c = 40; c < 127; c++) if (c !== 92) s += String.fromCharCode(c); return s; })();
const IDX = {}; for (let i = 0; i < ALPH.length; i++) IDX[ALPH[i]] = i;
const vals = (str) => { const out = []; for (let i = 0; i < str.length; i++) { if (str[i] === '!') { const j = str.indexOf('!', i + 1); out.push(+str.slice(i + 1, j)); i = j; } else out.push(IDX[str[i]] - 43); } return out; };
const cum = (a) => { for (let i = 1; i < a.length; i++) a[i] += a[i - 1]; return a; };
const rh = cum(vals(G.rh));
const no = G.prof.offs.length, pv = vals(G.prof.v), prof = [];
for (let r = 0; r < pv.length / no; r++) prof.push(pv.slice(r * no, r * no + no).map((v, k) => v + (r ? prof[r - 1][k] : 0)));
const grid = G.grid.rows.map((row) => { const p = row.split(','), d = cum([+p[2], ...vals(p.slice(3).join(','))]); return [+p[0], +p[1], d]; });
const can = G.can.rows.map((row) => { const p = row.split(','); return [+p[0], +p[1], p.slice(2).join(',')]; });
const cover = G.cover.rows.map((row) => { const p = row.split(','), a = []; for (const m of p[2].matchAll(/([a-z])(\d*)/g)) { const c = m[1].charCodeAt(0) - 97, k = m[2] ? +m[2] : 1; for (let i = 0; i < k; i++) a.push(c === 25 ? -1 : c); } return [+p[0], +p[1], a]; });
const trees = G.trees.split(',').map((t) => t.split('.').map((x) => parseInt(x, 36)));
process.stdout.write(JSON.stringify({ G, rh, prof, grid, can, cover, trees }));
