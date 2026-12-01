import { readFileSync } from 'node:fs';
const [a, b] = process.argv.slice(2).map((f) => JSON.parse(readFileSync(f)));
let mx = 0, sum = 0, n = 0, mxAt = 0, sd = 0;
a.grid.forEach((c, i) => { for (let k = 0; k < 3; k++) { const d = Math.abs(c[k] - b.grid[i][k]); sum += d; n++; if (d > mx) { mx = d; mxAt = i; } } sd += b.grid[i][3] - c[3]; });
const avg = (g) => g.reduce((s, c) => [s[0] + c[0], s[1] + c[1], s[2] + c[2]], [0, 0, 0]).map((v) => (v / g.length).toFixed(1));
console.log('mean abs diff', (sum / n).toFixed(2), 'max', mx.toFixed(1), 'at cell', mxAt, '(row ' + Math.floor(mxAt / 12) + ', 0 = bottom)', '| frame mean A', avg(a.grid).join(','), 'B', avg(b.grid).join(','), '| contrast change', (sd / a.grid.length).toFixed(2), '| cam', a.cam.join(','), 'vs', b.cam.join(','));
