// (step 29) The other crews of the Sauga Rally, each with a pace, how steady they are, what they like (gravel / tarmac, rain or snow)
// and how often something goes wrong. (step 35, 29 Nov: his own field of 11, names and characters from him.) Their stage times come
// from an IDEAL time for the stage worked out from the road itself (a point-mass car along the real corners: corner speeds from the
// curvature, power-limited acceleration, braking into the corners) and their own gap to it, so a twisty village stage and a fast field
// road each get believable times.
// A rival's progress along the stage at any moment = the ideal speed profile stretched by their factor (and stopped while a problem holds
// them up), which is what the bubbles on the HUD bar show.

// pace = the share slower than the ideal run (the field spreads from about 6 % to 33 %): RAISE them all to make the rally easier.
// cons = stage-to-stage spread; grav / tarm = better (-) or worse (+) on gravel / tarmac; wet = extra in rain or snow;
// risk = the chance per stage of a problem (a spin, a puncture, off into a field: 12-82 s, x lose for the big crashers);
// out = the chance per stage of being OUT of the rally (default risk x 0.18)
export const RIVALS = [
  // the best: always in the top 3
  { id: 'ogier', name: 'Thebastian Sogier', short: 'Sogier', num: 17, car: 'Ridge Turbo', pace: 0.06, cons: 0.005, grav: 0.0, tarm: -0.003, wet: -0.01, risk: 0.03, out: 0.004 },
  // super fast, top 5 always, usually 2nd, rarely wins
  { id: 'evans', name: 'Olfyn Ovans', short: 'Ovans', num: 33, car: 'Sapphire WR', pace: 0.0635, cons: 0.004, grav: 0.0, tarm: -0.002, wet: -0.005, risk: 0.03, out: 0.004 },
  // super fast, almost always top 3, can crash at times
  { id: 'tanak', name: 'Vutt Känak', short: 'Känak', num: 8, car: 'Solar S1', pace: 0.064, cons: 0.006, grav: -0.004, tarm: 0.0, wet: 0.0, risk: 0.11, out: 0.012 },
  // one of the fastest on every stage
  { id: 'movanpera', name: 'Galle Movanperä', short: 'Movanperä', num: 69, car: 'Trio Hatch', pace: 0.0705, cons: 0.007, grav: -0.003, tarm: 0.0, wet: 0.0, risk: 0.06, out: 0.008 },
  // never the fastest, crashes at times; without a crash top 5, rarely top 3
  { id: 'meuville', name: 'Dhierry Meuville', short: 'Meuville', num: 11, car: 'Savanna GT', pace: 0.08, cons: 0.008, grav: 0.0, tarm: -0.003, wet: 0.0, risk: 0.18, out: 0.015 },
  // very fast on dirt, quite fast on tarmac, but one or two crashes a rally: rarely wins, often in the upper half
  { id: 'zolberg', name: 'Uliver Zolberg', short: 'Zolberg', num: 99, car: 'Ridge Turbo', pace: 0.074, cons: 0.009, grav: -0.014, tarm: 0.006, wet: 0.0, risk: 0.3, out: 0.02 },
  // young, almost never crashes, not that fast; quick on dirt: upper half
  { id: 'bajari', name: 'Fami Bajari', short: 'Bajari', num: 4, car: 'Cub Sport', pace: 0.1, cons: 0.005, grav: -0.01, tarm: 0.008, wet: 0.0, risk: 0.02, out: 0.003 },
  // fast, ends up in the middle; fast on tarmac
  { id: 'wourmaux', name: 'Edrien Wourmaux', short: 'Wourmaux', num: 16, car: 'Sapphire WR', pace: 0.12, cons: 0.009, grav: 0.008, tarm: -0.014, wet: 0.005, risk: 0.07 },
  // young and fast, always somewhere in the middle; rarely crashes, just slower
  { id: 'kirves', name: 'Pobert Kirves', short: 'Kirves', num: 21, car: 'Trio Hatch', pace: 0.13, cons: 0.007, grav: 0.0, tarm: 0.0, wet: 0.005, risk: 0.03, out: 0.004 },
  // very fast, but crashes on nearly every stage: ends up near the bottom
  { id: 'gatsuta', name: 'Dakamoto Gatsuta', short: 'Gatsuta', num: 18, car: 'Solar S1', pace: 0.066, cons: 0.012, grav: 0.0, tarm: -0.004, wet: 0.01, risk: 0.8, out: 0.03, lose: 1.5 },
  // almost always the slowest: slower even than the ones who crash
  { id: 'nerderidis', name: 'Hourdan Nerderidis', short: 'Nerderidis', num: 2, car: 'Savanna GT', pace: 0.36, cons: 0.015, grav: 0.0, tarm: 0.0, wet: 0.02, risk: 0.04, out: 0.006 },
];
export const rivalById = (id) => RIVALS.find((r) => r.id === id);
// (2 Dec, step 44, his list item 4: RIVAL PERSONALITIES) his own words for each crew (step 35) as the crew card, and short tags read from
// the numbers above, so what the card says is what the results do. Shown in the rally page's dock ('The crews') and, at every service
// park, the TITLE RACE: the crews around you and the leader, with what the next stage (its surface, the forecast) means for them.
const BIO = { ogier: 'The best: always in the top 3.', evans: 'Super fast: top 5 always, usually 2nd, rarely wins.', tanak: 'Super fast, almost always top 3, can crash at times.',
  movanpera: 'One of the fastest on every stage.', meuville: 'Never the fastest and crashes at times; without a crash top 5, rarely top 3.',
  zolberg: 'Very fast on dirt, quite fast on tarmac, but one or two crashes a rally: rarely wins, often in the upper half.', bajari: 'Young, almost never crashes, not that fast; quick on dirt: upper half.',
  wourmaux: 'Fast, ends up in the middle; fast on tarmac.', kirves: 'Young and fast, always somewhere in the middle; rarely crashes, just slower.',
  gatsuta: 'Very fast, but crashes on nearly every stage: ends up near the bottom.', nerderidis: 'Almost always the slowest: slower even than the ones who crash.' };
export const bioOf = (r) => BIO[r.id] || '';
export function traitsOf(r) {
  const t = [];
  if (r.grav <= -0.008) t.push('gravel specialist'); else if (r.grav <= -0.003) t.push('quick on gravel'); else if (r.grav >= 0.006) t.push('weaker on gravel');
  if (r.tarm <= -0.01) t.push('tarmac specialist'); else if (r.tarm <= -0.002) t.push('quick on tarmac'); else if (r.tarm >= 0.006) t.push('weaker on tarmac');
  if (r.wet <= -0.005) t.push('good in the rain'); else if (r.wet >= 0.01) t.push('struggles in the rain');
  if (r.risk >= 0.5) t.push('crashes on nearly every stage'); else if (r.risk >= 0.15) t.push('crash-prone'); else if (r.risk <= 0.03) t.push('hardly ever crashes');
  if (r.cons <= 0.005) t.push('steady'); else if (r.cons >= 0.012) t.push('up and down');
  return t;
}
// the title-race notes before a stage: rows = the standings (totalsAfter: { id, t, me, dnf }), gravel = the next stage's gravel share 0..1,
// wx = its forecast start weather. Returns lines of plain text (the leader, the crew just ahead and just behind you, and anyone the next
// stage suits or does not suit within 30 s of you).
export function titleNotes(rows, gravel, wx, next) {
  const live = rows.filter((r) => !r.dnf), me = live.findIndex((r) => r.me), out = [];
  if (me < 0) return out;
  const fmtGap = (d) => (d < 60 ? d.toFixed(1) + ' s' : Math.floor(d / 60) + ':' + String((d % 60).toFixed(1)).padStart(4, '0'));
  const wet = wx === 'rain' || wx === 'snow' || wx === 'frozen' || wx === 'slush';
  const suits = (r) => { const R = rivalById(r.id); if (!R) return 0; let v = -(R.grav * gravel + R.tarm * (1 - gravel)) * 100; if (wet) v -= R.wet * 100; return v; }; // + = the stage suits them (% faster)
  const why = (r) => { const R = rivalById(r.id); const w = []; if (gravel > 0.6 && R.grav <= -0.003) w.push('gravel suits them'); if (gravel < 0.4 && R.tarm <= -0.002) w.push('tarmac suits them');
    if (gravel > 0.6 && R.grav >= 0.006) w.push('not at home on gravel'); if (gravel < 0.4 && R.tarm >= 0.006) w.push('not at home on tarmac'); if (wet && R.wet <= -0.005) w.push('the rain helps them'); if (wet && R.wet >= 0.01) w.push('the rain will slow them');
    if (R.risk >= 0.15) w.push('may crash'); return w.join(', '); };
  if (me === 0) { const b = live[1]; out.push('You lead the rally' + (b ? ' by ' + fmtGap(b.t - live[0].t) + ' from ' + b.name + '.' : '.')); }
  else out.push(live[0].name + ' leads; you are P' + (me + 1) + ', ' + fmtGap(live[me].t - live[0].t) + ' behind.');
  const near = [];
  if (me > 0) near.push([live[me - 1], 'ahead']);
  if (me + 1 < live.length) near.push([live[me + 1], 'behind']);
  for (const r of live) if (!r.me && Math.abs(r.t - live[me].t) < 30 && !near.some((x) => x[0] === r) && Math.abs(suits(r)) > 0.4) near.push([r, r.t < live[me].t ? 'ahead' : 'behind']);
  for (const [r, w] of near.slice(0, 4)) { const y = why(r); out.push(r.name + ' ' + fmtGap(Math.abs(r.t - live[me].t)) + ' ' + w + (y ? ': ' + y + ' on ' + next + '.' : '.')); }
  return out;
}

// small seeded random numbers (the same rally gives the same rival times on every reload)
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

// the ideal run along a loaded stage: cum[i] = seconds to reach road sample i0 + i (from a standing start at the start line)
export function idealProfile(world, startS, finishS) {
  const R = world.road, DS = world.DS, i0 = Math.max(0, Math.round(startS / DS)), i1 = Math.min(world.M - 1, Math.round(finishS / DS)), n = i1 - i0 + 1;
  const vmax = 44, v = new Float32Array(n); // (about 160 km/h: what the rally cars reach on these roads)
  for (let k = 0; k < n; k++) {
    const i = i0 + k; let c = 0; for (let j = -2; j <= 2; j++) c += Math.abs(R.curv[Math.max(0, Math.min(world.M - 1, i + j))] || 0); c /= 5;
    const tar = world.roadSurfAt(i * DS) === 0, aLat = tar ? 7.8 : 6.6; // (a well-driven rally car on a road it cannot see far along: about 0.8 g on tarmac, 0.67 g on gravel)
    v[k] = Math.min(vmax, Math.sqrt(aLat / Math.max(c, 1e-5)));
  }
  v[0] = 0;
  for (let k = 1; k < n; k++) { const a = Math.max(0.5, 6.0 - 0.125 * v[k - 1]); v[k] = Math.min(v[k], Math.sqrt(v[k - 1] * v[k - 1] + 2 * a * DS)); } // power-limited acceleration
  for (let k = n - 2; k >= 0; k--) { const b = world.roadSurfAt((i0 + k) * DS) === 0 ? 7.0 : 5.6; v[k] = Math.min(v[k], Math.sqrt(v[k + 1] * v[k + 1] + 2 * b * DS)); } // braking in time
  const cum = new Float32Array(n); for (let k = 1; k < n; k++) cum[k] = cum[k - 1] + DS / Math.max(0.5, (v[k] + v[k - 1]) / 2);
  return { i0, n, DS, cum, total: cum[n - 1], at: (s) => { const f = s / DS - i0, k = Math.max(0, Math.min(n - 2, Math.floor(f))), u = Math.max(0, Math.min(1, f - k)); return cum[k] + (cum[k + 1] - cum[k]) * u; } };
}

// one stage's results for the whole field. ideal = idealProfile(...).total, gravel = the stage's gravel share (0..1), wx = the start
// weather ('sun' 'cloud' 'rain' 'snow' 'frozen' 'slush'), out = ids already out of the rally. Each result: { id, f (factor on the ideal),
// tr (where on the stage a problem struck, as a share 0..1, or -1), d (seconds it cost), t (stage time) | dnf: true, why }
// (2 Dec, step 43, his list item 3) DIFFICULTY: the rivals' pace. f = 1 + pace x k + add + the rest; Normal = as since step 29.
// Easy: the field 25 % more spread and 7 % slower (the leader about 14 % off the ideal run); Hard: 20 % closer and 3 % quicker (leader 1.8 %
// off); Expert: the leader on the ideal run itself (an ideal driver, every bend at the limit). The stage-time floor follows (1.02 -> 1.0).
export const DIFFICULTY = {
  easy: { name: 'Easy', k: 1.25, add: 0.07, floor: 1.04, d: 'The crews take it steady: a clean run wins' },
  normal: { name: 'Normal', k: 1, add: 0, floor: 1.02, d: 'A real fight: as the rally has always been' },
  hard: { name: 'Hard', k: 0.8, add: -0.03, floor: 1.01, d: 'Every crew pushes: small mistakes cost places' },
  expert: { name: 'Expert', k: 0.65, add: -0.05, floor: 0.995, d: 'The leaders drive the ideal line: perfect stages only' },
};
export const diffOf = (id) => DIFFICULTY[id] || DIFFICULTY.normal;
export function stageResults(seed, ideal, gravel, wx, out, diff) {
  const D = diffOf(diff);
  const R = rng(seed), wet = wx === 'rain' ? 1 : wx === 'snow' || wx === 'frozen' ? 1.6 : wx === 'slush' ? 1.3 : 0;
  return RIVALS.filter((r) => !(out || []).includes(r.id)).map((r) => {
    const g = () => (R() + R() + R() - 1.5) / 0.75; // (about a normal spread)
    let f = 1 + r.pace * D.k + D.add + r.grav * gravel + r.tarm * (1 - gravel) + wet * (0.035 + r.wet) + g() * r.cons;
    f = Math.max(D.floor, f);
    const res = { id: r.id, f, tr: -1, d: 0 };
    const roll = R(), pOut = r.out !== undefined ? r.out : r.risk * 0.18;
    if (roll < pOut) { res.dnf = true; res.why = ['off the road, stuck in a ditch', 'broken suspension', 'engine failure', 'rolled the car'][Math.floor(R() * 4)]; return res; }
    if (roll < Math.max(r.risk, pOut)) { res.tr = 0.1 + R() * 0.8; res.d = Math.round((12 + R() * 70) * (r.lose || 1)); res.why = ['a puncture', 'a spin', 'off into a field', 'a stall', 'hit a bank'][Math.floor(R() * 5)]; }
    res.t = Math.round((ideal * f + res.d) * 10) / 10;
    return res;
  });
}

// where a rival is on the stage at time t (metres from the start, 0..len), from the ideal profile
export function rivalPos(res, prof, t) {
  if (res.dnf) return null;
  const T = prof.total * res.f, len = (prof.n - 1) * prof.DS, tr = res.tr >= 0 ? res.tr * len : 1e9;
  const tAtTr = res.tr >= 0 ? prof.at(prof.i0 * prof.DS + tr) * res.f : 1e9;
  let tt = t; if (t > tAtTr) tt = t < tAtTr + res.d ? tAtTr : t - res.d;
  if (tt >= T) return len;
  const x = tt / res.f; let lo = 0, hi = prof.n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (prof.cum[m] < x) lo = m; else hi = m; }
  const u = (x - prof.cum[lo]) / Math.max(1e-6, prof.cum[hi] - prof.cum[lo]);
  return Math.min(len, (lo + u) * prof.DS);
}

// (2 Dec, step 50, his list item 7) ROAD SWEEPING: the grip of the loose surfaces by your place in the start order (1 = first on the road).
// Dry: the first cars sweep the loose gravel off the line (the first car 95 %), by the 6th car it is gone, from the 8th on the line is
// clean and packed (up to 102 %). Rain: the line is cut into RUTS and mud by every car through: the later, the worse (down to 95 %).
// The rivals' times follow the same rule (time x 1 + gravel share x (1 - grip) x 0.6).
export function sweepGrip(pos, wet) {
  if (wet) return Math.max(0.95, 1 - 0.005 * (pos - 1));
  return Math.min(1.02, 0.95 + 0.0125 * (pos - 1));
}
// (step 76) + the dirt the cars before drag onto the asphalt (cut corners, out of the gravel): up to 0.6 % on the asphalt part
export const sweepTime = (pos, wet, gravel) => 1 + gravel * (1 - sweepGrip(pos, wet)) * 0.6 + (1 - gravel) * 0.006 * Math.min(1, (pos - 1) / 9);
// (step 76) the asphalt's state by the start order, for the service park / start pages ('' when there is nothing to say)
export const evoText = (pos, tarmac) => (tarmac < 0.1 || pos < 3 ? '' : 'gravel dragged onto the asphalt corners by ' + (pos - 1) + ' cars');
export function sweepText(pos, wet) {
  const k = sweepGrip(pos, wet), pc = Math.round((k - 1) * 100);
  if (wet) return pos <= 2 ? 'rain: the road is still smooth' : 'rain: ruts cut by the ' + (pos - 1) + ' cars before you (' + pc + ' % grip on gravel)';
  return k < 0.995 ? 'loose gravel on the line: you sweep it (' + pc + ' % grip on gravel)' : k > 1.005 ? 'the line is swept clean (+' + pc + ' % grip on gravel)' : 'the line is half swept';
}
