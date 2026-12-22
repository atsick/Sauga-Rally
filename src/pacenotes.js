// (2 Dec, step 41, rally game) PACE NOTES ON SCREEN (no voice), made from the road itself when the stage loads: the corners with their
// grade (6 fast .. 1 very slow, hairpin, square), long / tightens / opens, "don't cut" where the inside of the bend has a ditch, a rock,
// a tree or a post, crests (big crest), the stage's jumps, bridges, a change of surface, and CAUTION where a slow corner comes after a
// long fast stretch. The gaps between notes are called like a co-driver: "into" (under 25 m), "and" (under 45 m), else 50 / 100 / 150 ...
// makePaceNotes is pure (node-testable: test/pacenotes.test.mjs); createPaceHud draws the next notes top centre while driving.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const PACE = {
  inCorner: 1 / 260, // curvature (1/m) above which the road is in a bend
  minTurn: 0.2, // a bend must turn at least this much (rad, ~11 deg) to get a note, or be tighter than R 70
  grades: [[12, 'H'], [20, 1], [32, 2], [50, 3], [75, 4], [115, 5], [1e9, 6]], // radius (m) -> grade
  long: 75, // metres
  crest: 0.32, bigCrest: 0.7, // metres the road rises above the line between 21 m before and after
  caution: 230, // a grade 1-2 / hairpin after this many metres of fast road (grade 5-6 or straight) = CAUTION
};

export function makePaceNotes(world, s0 = 0, s1 = Infinity) {
  const R = world.road, M = R.rx.length, DS = world.DS, hw = world.halfW || 2.7;
  const i0 = Math.max(4, Math.ceil(s0 / DS)), i1 = Math.min(M - 5, Math.floor(Math.min(s1, (M - 1) * DS) / DS));
  // curvature smoothed over about 20 m (+ = right turn: x east, z south)
  const k = new Float32Array(M);
  for (let i = 3; i < M - 3; i++) { let a = 0; for (let j = -3; j <= 3; j++) a += R.curv[i + j]; k[i] = a / 7; }
  // the bends: runs of the same sign above the threshold, gaps under 15 m inside one bend closed
  const runs = [];
  let cur = null;
  for (let i = i0; i <= i1; i++) {
    const sg = k[i] > PACE.inCorner ? 1 : k[i] < -PACE.inCorner ? -1 : 0;
    if (sg && cur && cur.sg === sg && i - cur.b <= Math.round(15 / DS)) cur.b = i;
    else if (sg) { cur = { sg, a: i, b: i }; runs.push(cur); }
  }
  const notes = [];
  for (const r of runs) {
    let turn = 0, kmax = 0, apex = r.a;
    for (let i = r.a; i <= r.b; i++) { turn += k[i] * DS; if (Math.abs(k[i]) > kmax) { kmax = Math.abs(k[i]); apex = i; } }
    turn = Math.abs(turn);
    const rad = 1 / Math.max(kmax, 1e-6), len = (r.b - r.a + 1) * DS;
    if (turn < PACE.minTurn && rad > 70) continue;
    let grade = PACE.grades.find((g) => rad < g[0])[1];
    if (turn > 2.6 && rad < 22) grade = 'H';
    const square = grade !== 'H' && turn > 1.25 && turn < 1.95 && len < 28 && rad < 32;
    const mods = [];
    const third = Math.max(1, Math.floor((r.b - r.a + 1) / 3));
    let kin = 0, kout = 0; for (let i = 0; i < third; i++) { kin += Math.abs(k[r.a + i]); kout += Math.abs(k[r.b - i]); }
    if (grade !== 'H' && len > PACE.long) mods.push('long');
    if (len > 24 && kout > kin * 1.45) mods.push('tightens'); else if (len > 24 && kin > kout * 1.45) mods.push('opens');
    // don't cut: something on the inside of the apex (a ditch, or anything solid within 2.5 m of the road edge)
    const side = r.sg > 0 ? 1 : -1; // inside of a right turn is the right side
    const nx = side > 0 ? -R.tz[apex] : R.tz[apex], nz = side > 0 ? R.tx[apex] : -R.tx[apex]; // (-tz, tx) = right of travel
    let cut = world.ditchAt ? world.ditchAt(apex, 0, side > 0 ? -1 : 1) > 0.5 : false; // (ditchAt side: +1 left / -1 right)
    if (!cut && world.collideCircle) for (const di of [-2, 0, 2]) { const q = clamp(apex + di, 0, M - 1); for (const d of [hw + 0.9, hw + 2.2, hw + 3.4]) { const x = R.rx[q] + nx * d, z = R.rz[q] + nz * d; if (world.collideCircle(x, z, 0.5)) { cut = true; break; } } if (cut) break; }
    if (cut && (grade === 'H' || grade <= 4)) mods.push("don't cut");
    notes.push({ s: r.a * DS, s1: r.b * DS, apex: apex * DS, kind: 'corner', dir: r.sg > 0 ? 'R' : 'L', grade: square ? 'sq' : grade, mods, rad: Math.round(rad), turn: +(turn * 57.3).toFixed(0) });
  }
  // crests and jumps
  const ry = R.ry, jumps = world.jumps || [];
  for (let i = Math.max(i0, 8); i <= Math.min(i1, M - 9); i++) {
    const c = ry[i] - (ry[i - 7] + ry[i + 7]) / 2;
    if (c > PACE.crest && c >= ry[i - 1] - (ry[i - 8] + ry[i + 6]) / 2 && c >= ry[i + 1] - (ry[i - 6] + ry[i + 8]) / 2) {
      const s = i * DS;
      if (jumps.some((j) => Math.abs(j.s - s) < 40)) continue;
      if (notes.some((n) => n.kind === 'crest' && Math.abs(n.s - s) < 45)) continue;
      notes.push({ s: s - 6, s1: s + 6, kind: 'crest', big: c > PACE.bigCrest });
    }
  }
  for (const j of jumps) if (j.s > s0 && j.s < s1) notes.push({ s: j.s - 15, s1: j.s + 6, kind: 'jump' });
  for (const b of world.bridges || []) if (b.s0 > s0 && b.s0 < s1) notes.push({ s: b.s0 - 4, s1: b.s1, kind: 'bridge' });
  if (world.roadSurfAt) { let last = world.roadSurfAt(i0 * DS); for (let s = i0 * DS + 6; s < i1 * DS; s += 6) { const v = world.roadSurfAt(s); if ((v === 0) !== (last === 0)) notes.push({ s, s1: s + 4, kind: 'surface', to: v === 0 ? 'tarmac' : 'gravel' }); last = v; } }
  notes.sort((a, b) => a.s - b.s);
  // a crest just before a bend (under 35 m) is called with it: 'over crest'
  for (let n = 0; n < notes.length; n++) { const a = notes[n]; if (a.kind !== 'crest') continue; const b = notes.slice(n + 1).find((x) => x.kind === 'corner'); if (b && b.s - a.s1 < 35) { b.pre = a.big ? 'over big crest' : 'over crest'; a.merged = true; } }
  const out = notes.filter((n) => !n.merged);
  // CAUTION: a slow bend after a long fast stretch
  let fastFrom = i0 * DS;
  for (const n of out) {
    if (n.kind !== 'corner') continue;
    const slow = n.grade === 'H' || n.grade === 'sq' || n.grade <= 2;
    if (slow && n.s - fastFrom > PACE.caution) n.caution = true;
    if (slow || n.grade <= 3) fastFrom = n.s1;
  }
  // the gap to the next note, as a co-driver calls it
  for (let n = 0; n < out.length; n++) {
    const nx = out[n + 1]; if (!nx) { out[n].gap = ''; continue; }
    const g = nx.s - out[n].s1;
    out[n].gap = g < 25 ? 'into' : g < 45 ? 'and' : g > 320 ? '' : String(Math.round(g / 50) * 50);
  }
  for (const n of out) n.text = noteText(n);
  return out;
}
// (step 51) extra notes from the stage furniture (the water splash): put in order, the gaps and the words again
export function addNotes(notes, extra) {
  if (!notes) return notes;
  notes.push(...extra); notes.sort((a, b) => a.s - b.s);
  for (let n = 0; n < notes.length; n++) { const nx = notes[n + 1]; if (!nx) { notes[n].gap = ''; continue; } const g = nx.s - notes[n].s1; notes[n].gap = g < 25 ? 'into' : g < 45 ? 'and' : g > 320 ? '' : String(Math.round(g / 50) * 50); }
  for (const n of notes) n.text = noteText(n);
  return notes;
}
export function noteText(n) {
  if (n.kind === 'corner') {
    const g = n.grade === 'H' ? 'hairpin ' + (n.dir === 'L' ? 'left' : 'right') : n.grade === 'sq' ? 'square ' + (n.dir === 'L' ? 'left' : 'right') : (n.dir === 'L' ? 'left ' : 'right ') + n.grade;
    return [n.caution ? 'caution' : '', n.pre || '', g].concat(n.mods).filter(Boolean).join(' ');
  }
  if (n.kind === 'crest') return (n.caution ? 'caution ' : '') + (n.hidden ? 'hidden crest' : n.big ? 'big crest' : 'crest');
  if (n.kind === 'jump') return 'jump';
  if (n.kind === 'bridge') return 'bridge';
  if (n.kind === 'water') return 'water splash';
  if (n.kind === 'surface') return 'onto ' + n.to;
  return n.kind;
}

// the HUD: the next notes top centre, the first one big. lead = how far ahead (m) notes appear: more at speed.
export function createPaceHud() {
  const el = document.createElement('div');
  el.id = 'paceNotes';
  el.style.cssText = 'position:fixed;left:max(calc(50vw - 230px), 450px);top:18px;z-index:30;display:none;gap:8px;align-items:center;pointer-events:none;font:700 17px Barlow,system-ui,sans-serif;color:#fff;text-shadow:0 1px 3px #000';
  document.body.appendChild(el);
  let last = '';
  const col = (n) => (n.kind !== 'corner' ? '#9fd3ff' : n.grade === 'H' || n.grade === 'sq' || n.grade <= 2 ? '#ff6a55' : n.grade <= 4 ? '#f2c14e' : '#ffffff');
  const arrow = (n) => {
    if (n.kind !== 'corner') return n.kind === 'jump' ? '⤴' : n.kind === 'crest' ? '∩' : n.kind === 'bridge' ? '═' : '◇';
    const g = n.grade === 'H' ? 'H' : n.grade === 'sq' ? '⌐' : n.grade;
    return n.dir === 'L' ? '◀' + g : g + '▶';
  };
  const chip = (n, big) => `<div style="display:flex;align-items:center;gap:7px;padding:${big ? '7px 13px' : '5px 10px'};border-radius:9px;background:rgba(10,14,20,${big ? 0.78 : 0.6});border:2px solid ${n.caution ? '#ff4d3d' : 'transparent'};font-size:${big ? 21 : 15}px;opacity:${big ? 1 : 0.85}">
    <span style="color:${col(n)};font-size:${big ? 26 : 18}px;min-width:${big ? 46 : 32}px;text-align:center">${arrow(n)}</span><span>${n.text}</span>${n.gap ? `<span style="opacity:.7;font-weight:600">· ${n.gap}</span>` : ''}</div>`;
  function update(notes, prog, speed, on) {
    if (!on || !notes) { if (el.style.display !== 'none') { el.style.display = 'none'; last = ''; } return; }
    const lead = clamp(55 + speed * 3.6, 70, 230);
    const show = [];
    for (const n of notes) {
      if (n.s1 < prog - 2) continue;
      if (n.s - prog > lead && !(show.length && show[show.length - 1].gap === 'into')) break;
      show.push(n); if (show.length >= 3) break;
    }
    const key = show.map((n) => n.s).join(',');
    if (key === last) return; last = key;
    el.innerHTML = show.map((n, i) => chip(n, i === 0)).join('');
    el.style.display = show.length ? 'flex' : 'none';
  }
  return { update, el };
}
