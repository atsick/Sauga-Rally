// Rally weather forecast and tyre choice (15 Nov, Ats: 'check the weather, then choose the tyres for the stage, like a real rally').
// FORECAST: each stage has a start weather (what you see at the start line) and, often, a chance that it turns during the stage
// (cloud -> rain, rain -> drying up, sun -> cloud ...). The chance is shown honestly and the stage is drawn from it, so a forecast
// of 'Rain 30 %' brings rain about three times in ten. Snow never comes or goes during a stage (its shaders are made at load).
// TYRES: four compounds. The grip multiplier (tyre x surface x weather) goes into the physics through WEATHER.gk (tire.js); the right
// tyre on its own ground in the dry is exactly 1 (the handling Ats likes). A wrong tyre is a few to about 20 % less grip: slippier,
// never undrivable. Tread looks: carmesh.js TYRE_LOOK (shader on the tyres) and drawTyre() below (the menu pictures).

export const WX_NAMES = { sun: 'Sunny', cloud: 'Cloudy', rain: 'Rain', snow: 'Snow', frozen: 'Frozen, icy', slush: 'Thaw, slush' };
export const WX_ICON = { sun: '☀', cloud: '☁', rain: '☔', snow: '❄', frozen: '❅', slush: '☂' };
// (28 Nov, step 26) SEASONS for the whole rally (Ats: 'choose winter or summer'). SUMMER: sun, cloud or rain (no snow), studded tyres not
// allowed. WINTER: every stage gets its own winter, as in a real winter rally (Monte Carlo has all three on one day):
//   snow    -12..-3 C, ground frozen, packed snow on the road, often snowing      -> studded tyres
//   frozen   -7..-1 C, ground frozen, snow on the fields, ice / frost on the road   -> studded tyres (gravel tyres slide)
//   slush    +1..+4 C, ground thawing, snow only in patches, wet slush, sleet       -> wet / soft tyres (studs scrape)
// snowG / snowR: how much snow lies on the land / the road (0..1, the scene draws it); snowRoad: how much of the road's grip is snow grip
export const WINTER = {
  snow: { snowG: 1, snowR: 1, snowRoad: 1, over: 0.9, t: [-12, -3], ground: 'frozen', road: 'packed snow and ice' },
  frozen: { snowG: 0.85, snowR: 0.4, snowRoad: 0.55, over: 0.3, t: [-7, -1], ground: 'frozen', road: 'icy, frost and snow in places' },
  slush: { snowG: 0.45, snowR: 0.12, snowRoad: 0.25, over: 0.8, t: [1, 4], ground: 'thawing', road: 'wet slush, snow patches at the sides' },
};
export const isWinter = (kind) => !!WINTER[kind];

// tread: the pattern index used by the tyre shader (carmesh.js) and drawTyre; col: the sidewall band colour (each compound has its own)
export const TYRES = [
  { id: 'gravel', name: 'Gravel hard', short: 'Gravel', tread: 1, col: '#f2c230', desc: 'Block tread. Best on dry gravel, a little loose on tarmac' },
  { id: 'soft', name: 'Wet / mud soft', short: 'Soft', tread: 2, col: '#3d8ee8', desc: 'Deep chunky tread. Best in the rain on any road, soft in the dry' },
  { id: 'slick', name: 'Tarmac slick', short: 'Slick', tread: 0, col: '#e0402e', desc: 'No tread. Much the best on dry tarmac, slides on gravel and in the wet' },
  { id: 'snow', name: 'Studded snow', short: 'Studs', tread: 3, col: '#f0f0f0', desc: 'Narrow blocks with steel studs. The only tyre for snow' },
];
export const tyreById = (id) => TYRES.find((t) => t.id === id) || TYRES[0];

// grip multipliers [on gravel / dirt / grass / mud, on tarmac] per condition. Dry gravel tyre on gravel and slick on dry tarmac = 1.
// Wet blends in with the road wetness (full at 0.45). Snow sits on top of the snow base grip (main.js: WEATHER.wet = 1 in snow).
const GRIP = {
  dry: { gravel: [1.0, 0.92], soft: [0.95, 0.88], slick: [0.86, 1.08], snow: [0.9, 0.86] }, // (step 109: slicks 1.0 -> 1.08 on dry tarmac, so they pay there; the gravel tyre is as it was)
  wet: { gravel: [1.0, 0.92], soft: [1.08, 1.08], slick: [0.84, 0.92], snow: [0.93, 0.88] },
  snow: { gravel: [0.84, 0.82], soft: [0.88, 0.86], slick: [0.78, 0.76], snow: [1.0, 0.98] },
};
// (step 109) how much faster a compound wears off its own ground: [on tarmac, on anything loose] x the wear of tyres.js; wet = the road's wetness
const WEARK = { gravel: [1, 1], soft: [1.7, 1.2], slick: [1, 1.8], snow: [1.9, 1.3] };
export const wearK = (id, surf, wet, snowy) => { const k = (WEARK[id] || WEARK.gravel)[surf === 0 ? 0 : 1]; return (id === 'soft' && wet > 0.2) || (id === 'snow' && snowy > 0) ? 1 : k; };
// (28 Nov) the tyres allowed in a season (summer: no studs)
export const tyresFor = (season) => (season === 'summer' ? TYRES.filter((t) => t.id !== 'snow') : TYRES);
const GK = { Tarmac: 1, Gravel: 1, Dirt: 1, Grass: 1, Mud: 1 };
// the multipliers for this frame (one shared object, no garbage): tyre id, snow on the road (true / 1 = all snow grip; 28 Nov: a share
// 0..1 for the winter's frozen and slushy roads, blending the dry / wet grip into the snow grip), road wetness 0..1
export function tyreGrip(id, snowy, wet) {
  let g, t; const sk = snowy === true ? 1 : Number(snowy) || 0;
  if (sk >= 1) { const s = GRIP.snow[id] || GRIP.snow.gravel; g = s[0]; t = s[1]; } else {
    const d = GRIP.dry[id] || GRIP.dry.gravel, w = GRIP.wet[id] || GRIP.wet.gravel;
    const k = Math.max(0, Math.min(1, wet / 0.45)), kk = k * k * (3 - 2 * k);
    g = d[0] + (w[0] - d[0]) * kk; t = d[1] + (w[1] - d[1]) * kk;
    if (sk > 0) { const s = GRIP.snow[id] || GRIP.snow.gravel; g += (s[0] - g) * sk; t += (s[1] - t) * sk; }
  }
  GK.Tarmac = t; GK.Gravel = g; GK.Dirt = g; GK.Grass = g; GK.Mud = g;
  return GK;
}
// how good a tyre is for a stage: the grip averaged over its surface mix (tarmac share 0..1) for one condition; for the menu bars
export function tyreScore(id, cond, tarmac) { const r = (GRIP[cond] || GRIP.dry)[id]; return r[0] * (1 - tarmac) + r[1] * tarmac; }
// (28 Nov) the grip of a tyre in a stage's actual conditions (a plan), averaged over its surface mix: for the tyre cards' 'for this stage' bar
export function tyreForPlan(id, plan, tarmac) {
  const W = WINTER[plan.start], wet = plan.start === 'rain' ? Math.max(0.3, plan.rainK || 0.8) : plan.start === 'slush' ? 0.8 : 0;
  const G = tyreGrip(id, W ? W.snowRoad : 0, wet); return G.Gravel * (1 - tarmac) + G.Tarmac * tarmac;
}

// ---------- the forecast ----------
// the change that may come during a stage, by start weather: [to, lowest chance, highest chance]; one of them is picked per stage
// (step 38, Ats: 'rain is not super common, about 15-20 % before each stage, usually clear or cloudy') rain-changes are rarer and smaller
const ALT = { sun: [['cloud', 0.1, 0.35], ['rain', 0.05, 0.15]], cloud: [['rain', 0.1, 0.3], ['sun', 0.1, 0.35]], rain: [['cloud', 0.2, 0.5]], snow: [] };
const START = () => { const r = Math.random(); return r < 0.46 ? 'sun' : r < 0.82 ? 'cloud' : r < 0.97 ? 'rain' : 'snow'; };
// plan = { start, rainK, alt, p, altRainK }: start weather + rain strength, the change that may come (alt, chance p, its rain strength)
// force: { start, change } from the URL (?weather=..., ?wchange=rain|cloud|sun|none: the tests use it; a forced change has p = 1)
export function makePlan(force) {
  const f = force || {};
  if (f.season === 'winter' || f.start === 'frozen' || f.start === 'slush') { // a winter stage: one of the three winters, settled (no change)
    const r = Math.random(), kind = WINTER[f.start] ? f.start : r < 0.4 ? 'snow' : r < 0.75 ? 'frozen' : 'slush', W = WINTER[kind];
    const temp = Math.round(W.t[0] + (W.t[1] - W.t[0]) * Math.random());
    return { season: 'winter', start: kind, temp, rainK: kind === 'slush' ? 0.45 + 0.4 * Math.random() : 0, fall: kind === 'snow' ? (Math.random() < 0.7 ? 1 : 0) : 0, alt: null, p: 0, altRainK: 0.6 };
  }
  if (f.season === 'summer' && f.start === 'snow') f.start = null;
  const start = WX_NAMES[f.start] ? f.start : f.season === 'summer' ? (() => { const r = Math.random(); return r < 0.49 ? 'sun' : r < 0.84 ? 'cloud' : 'rain'; })() : START();
  const plan = { start, rainK: f.rainK || 0.45 + 0.55 * Math.random(), alt: null, p: 0, altRainK: 0.5 + 0.5 * Math.random() };
  if (f.season) plan.season = f.season;
  if (f.change === 'none') return plan;
  if (WX_NAMES[f.change] && f.change !== start && f.change !== 'snow' && start !== 'snow') { plan.alt = f.change; plan.p = 1; return plan; }
  const opts = ALT[start];
  if (!opts.length || Math.random() < 0.3) return plan; // settled: no change expected (and none comes)
  const [to, lo, hi] = opts[Math.floor(Math.random() * opts.length)];
  plan.alt = to; plan.p = Math.round((lo + (hi - lo) * Math.random()) * 20) / 20; // (in steps of 5 %)
  return plan;
}
// one run of a stage: does the weather turn, and where (a share of the stage length)
export function drawOutcome(plan) { return plan.alt && Math.random() < plan.p ? { to: plan.alt, at: 0.25 + 0.5 * Math.random() } : null; }
const rainWord = (k) => (k > 0.8 ? 'heavy rain' : k > 0.6 ? 'rain' : 'light rain');
export const wxLabel = (kind, rainK, night) => (kind === 'rain' ? rainWord(rainK).replace(/^./, (c) => c.toUpperCase()) : night && kind === 'sun' ? 'Clear' : WX_NAMES[kind]);
// the forecast in words: [headline, the line about the change]
export function forecastText(plan) {
  const now = wxLabel(plan.start, plan.rainK);
  const W = WINTER[plan.start];
  if (W && plan.temp !== undefined) { // a winter stage: temperature, the ground, the road
    const tt = (plan.temp > 0 ? '+' : plan.temp < 0 ? '−' : '') + Math.abs(plan.temp) + ' °C';
    return [now + ' · ' + tt, `Ground ${W.ground}. Road: ${W.road}${plan.start === 'snow' ? (plan.fall ? ', snowing' : ', no snowfall') : plan.start === 'slush' ? ', sleet' : ''}. No change during the stage.`];
  }
  if (plan.start === 'snow') return [now, 'Snow on the whole stage. It will not clear.'];
  if (!plan.alt) return [now, 'Settled: no change expected during the stage.'];
  const pc = Math.round(plan.p * 100) + ' %';
  const t = plan.alt === 'rain' ? `${pc} chance of ${rainWord(plan.altRainK)} during the stage` : plan.alt === 'cloud' && plan.start === 'rain' ? `${pc} chance the rain stops during the stage (the road dries slowly)` : plan.alt === 'cloud' ? `${pc} chance of cloud later` : `${pc} chance of sun later`;
  return [now, t.charAt(0).toUpperCase() + t.slice(1)];
}

// ---------- the tread pictures for the menu (the same patterns as the shader in carmesh.js) ----------
// h(u, a): 1 on a block, 0 in a groove; 2 on a stud. u along the tread, a across it, both in metres (tread about 0.14 m wide)
const fr = (x) => x - Math.floor(x);
export function treadAt(tread, u, a) {
  if (tread === 0) return 1;
  if (Math.abs(a) > 0.07) return 1;
  if (tread === 1) { const c = Math.floor((a + 0.07) / 0.0467), fu = fr(u / 0.0326 + c * 0.5), fa = fr((a + 0.07) / 0.0467); return fu < 0.64 && fa > 0.1 && fa < 0.9 ? 1 : 0; }
  if (tread === 2) { const uu = u + Math.abs(a) * 0.9, fu = fr(uu / 0.0698 + (a < 0 ? 0.5 : 0)), b = Math.abs(a); return fu > 0.04 && fu < 0.48 && b > 0.012 && b < 0.068 ? 1 : 0; }
  const c = Math.floor((a + 0.07) / 0.035), fu = fr(u / 0.0244 + c * 0.5), fa = fr((a + 0.07) / 0.035);
  const su = (fr(u / 0.0488 + c * 0.37) - 0.5) * 0.0488, sa = (fa - 0.5) * 0.035;
  if (Math.hypot(su, sa) < 0.0034) return 2;
  return fu < 0.72 && fa > 0.08 && fa < 0.92 ? 1 : 0;
}
const cache = {};
// a small picture of the tyre: the tread as seen from the front with the coloured sidewall bands on both sides (data URL, made once)
export function drawTyre(id) {
  if (cache[id]) return cache[id];
  const T = tyreById(id), W = 96, H = 72, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), img = g.createImageData(W, H), col = [parseInt(T.col.slice(1, 3), 16), parseInt(T.col.slice(3, 5), 16), parseInt(T.col.slice(5, 7), 16)];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = (x - W / 2) / W * 0.2, u = y / H * 0.15, edge = Math.abs(a) > 0.072, side = Math.abs(a) > 0.082 && Math.abs(a) < 0.092;
    let v; const shade = 0.75 + 0.25 * Math.cos(a / 0.1 * 1.4); // (the tread is round: darker towards the shoulders)
    if (side) v = col.map((c) => c * 0.9);
    else if (edge) { const k = 30 * shade; v = [k, k, k + 2]; } else {
      const h = treadAt(T.tread, u, a), k = (h === 2 ? 150 : h ? (T.tread === 0 ? 46 : 40) : 12) * shade;
      v = [k, k, k * 1.04];
    }
    const o = (y * W + x) * 4; img.data[o] = v[0]; img.data[o + 1] = v[1]; img.data[o + 2] = v[2]; img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  if (T.tread === 0) { const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0.3, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,.12)'); gr.addColorStop(0.7, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  return (cache[id] = cv.toDataURL());
}
