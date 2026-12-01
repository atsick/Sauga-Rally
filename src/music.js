// (28 Nov, step 26) Menu music, second version (Ats: 'more natural music: actual guitar, drums and bass'). Still original and made in code
// (no samples, no borrowed song): the instruments are MODELLED instead of being plain oscillators:
//   guitars  Karplus-Strong plucked strings (a burst of noise in a tuned, damped delay line = a real string's decay and brightness), power
//            chords strummed string by string, palm mutes = more damping; two takes panned left / right; drive -> asymmetric soft clip ->
//            a speaker-cabinet filter (cut lows before the clip, a mid bump, roll-off above 5 kHz)
//   bass     a plucked string an octave down, round and long, a little saturation
//   drums    kick (pitch-dropping sine + beater click), snare (two body tones + noise 'wires'), hi-hats and crash (six detuned square
//            waves = metal, through high-pass filters), toms for the fill; small timing / velocity variation like a drummer
//   mix      a small room reverb (Schroeder: four combs, two all-passes) on drums and guitars, a bus compressor, a soft limiter
// The song: 128 bpm, E minor, 16 bars (30 s), loops seamlessly (the reverb tail is folded back onto the start). Verse: palm-muted
// eighths E - E G D - C - D with open accents; chorus: ringing chords C G D Em, crash, open hats; a tom fill into the loop.
// It is rendered ONCE into a stereo buffer (renderSong, plain JavaScript, about 0.3-1 s) the first time the menus want music, then played
// as a looping buffer (no scheduling while it plays). createMusic(audio) uses the car sounds' AudioContext and master gain (N mutes it).
const BPM = 128, SR_DEFAULT = 32000;
// chord roots in semitones above E2 for each half bar; mode: P verse (palm-muted chugs with an open accent), O chorus (ringing), F fill
const BARS = [
  ['E', 'E', 'P'], ['E', 'G', 'P', 'D'], ['C', 'C', 'P'], ['D', 'D', 'P'],
  ['E', 'E', 'P'], ['E', 'G', 'P', 'D'], ['C', 'C', 'P'], ['D', 'D', 'P'],
  ['C', 'G', 'O'], ['D', 'Em', 'O'], ['C', 'G', 'O'], ['D', 'D', 'O'],
  ['C', 'G', 'O'], ['D', 'Em', 'O'], ['C', 'G', 'O'], ['D', 'D', 'F'],
];
const ROOT = { E: 0, Em: 0, G: 3, A: 5, B: 7, C: 8, D: 10 };
const E2 = 82.407;

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// RBJ biquad, in place
function biquad(x, sr, type, f, q, gainDb) {
  const w = 2 * Math.PI * f / sr, cs = Math.cos(w), sn = Math.sin(w), al = sn / (2 * q), A = Math.pow(10, (gainDb || 0) / 40);
  let b0, b1, b2, a0, a1, a2;
  if (type === 'lp') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
  else if (type === 'hp') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
  else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
  else { b0 = 1 + al * A; b1 = -2 * cs; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * cs; a2 = 1 - al / A; } // peaking
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; }
  return x;
}

export function renderSong(sr = SR_DEFAULT) {
  const R = rng(20261128), E8 = 60 / BPM / 2, LOOP = BARS.length * 8 * E8, TAIL = 2.5;
  const n = Math.ceil((LOOP + TAIL) * sr), at = (t) => Math.max(0, Math.round(t * sr));
  const mk = () => new Float32Array(n);
  const gtrL = mk(), gtrR = mk(), bass = mk(), kit = mk(), hats = mk();
  // ---- a plucked string (Karplus-Strong): freq, start, length, T60 (s), brightness 0..1, damping in the loop (palm mute), level
  function pluck(out, t0, freq, len, t60, bright, mute, vel, pickPos) {
    const L = Math.max(2, Math.round(sr / freq - 0.5)), buf = new Float32Array(L), g = Math.pow(0.001, 1 / (t60 * freq));
    let lp = 0; const a = 0.25 + 0.7 * bright;
    for (let i = 0; i < L; i++) { lp += a * ((R() * 2 - 1) - lp); buf[i] = lp; }
    const pp = Math.max(1, Math.round(L * (pickPos || 0.18))); const ex = buf.slice(); for (let i = 0; i < L; i++) buf[i] = ex[i] - ex[(i + L - pp) % L]; // (picked near the bridge)
    const i0 = at(t0), N = Math.min(n - i0, Math.round(len * sr)), rel = Math.min(N, Math.round(0.012 * sr)), damp = mute ? 0.55 : 0.5;
    let k = 0, prev = 0, ml = 0;
    for (let j = 0; j < N; j++) {
      const v = buf[k], nx = buf[(k + 1) % L];
      let y = g * (damp * v + (1 - damp) * nx);
      if (mute) { ml += 0.35 * (y - ml); y = ml; }
      buf[k] = y; k = (k + 1) % L;
      const env = j > N - rel ? (N - j) / rel : 1;
      out[i0 + j] += v * vel * env; prev = v;
    }
    return prev;
  }
  const MF = [205.3, 304.4, 369.6, 522.7, 540, 800];
  const hz = (semi, oct) => E2 * Math.pow(2, (semi + 12 * (oct || 0)) / 12);
  // ---- guitar: a power chord (root, fifth, octave, + the fifth above for open chords), strummed down over a few ms
  function chord(out, t, semi, len, mode, vel, drift) {
    const notes = mode === 'O' ? [0, 7, 12, 19] : [0, 7, 12];
    notes.forEach((iv, s) => pluck(out, t + drift + s * (mode === 'O' ? 0.009 : 0.004), hz(semi + iv), len + (mode === 'O' ? 0.2 : 0.03), mode === 'P' ? 0.22 : 2.6, mode === 'P' ? 0.55 : 0.8, mode === 'P', vel * (s === 0 ? 1 : 0.85), 0.13 + 0.05 * R()));
  }
  // ---- the song
  for (let b = 0; b < BARS.length; b++) {
    const [c1, c2, mode, accent] = BARS[b];
    for (let e = 0; e < 8; e++) {
      const t = (b * 8 + e) * E8, semi = ROOT[e < 4 ? c1 : c2], hum = () => (R() - 0.5) * 0.008;
      // guitars (two takes, one each side)
      for (const [out, d] of [[gtrL, 0], [gtrR, 0.006]]) {
        if (mode === 'P') {
          if (e === 0) chord(out, t, semi, E8 * 1.9, 'O', 0.95, d + hum()); // the open accent on the one, then chugs
          else if (e === 1) continue;
          else if (accent && e >= 6) chord(out, t, ROOT[accent] + (e === 7 ? 0 : 0), E8 * 0.9, 'P', 1.0, d + hum());
          else chord(out, t, semi, E8 * 0.9, 'P', e % 2 ? 0.7 : 0.85, d + hum());
        } else if (mode === 'O') { if (e % 4 === 0) chord(out, t, semi, E8 * 4, 'O', 0.95, d + hum()); else if (e === 3 || e === 7) chord(out, t, semi, E8 * 0.9, 'P', 0.55, d + hum()); }
        else if (e === 0) chord(out, t, semi, E8 * 4, 'O', 1, d); // the fill bar: one chord rings out
      }
      // bass: eighths on the root in the verse, root / octave in the chorus
      const bs = mode === 'O' && e % 4 === 2 ? 12 : 0;
      if (!(mode === 'F' && e >= 4)) pluck(bass, t + hum(), hz(semi + bs, -1), E8 * (mode === 'O' && e % 2 === 0 ? 1.9 : 0.95), mode === 'P' ? 0.5 : 1.4, 0.35, false, e % 2 ? 0.75 : 0.95, 0.22);
      // drums
      const tv = t + hum(), v = 0.85 + 0.15 * R();
      if (mode === 'F' && e >= 4) { // fill: toms down the kit, sixteenths
        for (let s = 0; s < 2; s++) tom(tv + s * E8 / 2, 190 - (e - 4) * 22 - s * 10, 0.8 + 0.1 * s);
        if (e === 7) snare(tv + E8 / 2, 1);
        continue;
      }
      if (e === 0 || e === 4 || (mode === 'P' && e === 5) || (mode === 'O' && e === 3)) kick(tv, e === 0 ? 1 : 0.9);
      if (e === 2 || e === 6) snare(tv, v);
      else if (mode === 'O' && R() < 0.2) snare(tv, 0.18); // a ghost note
      if (mode === 'O') metal(hats, tv, e % 2 ? 0.16 : 0.24, e % 2 ? 0.09 : 0.32); else metal(hats, tv, e % 2 ? 0.13 : 0.2, 0.05);
      if (e === 0 && (b === 0 || b === 8 || b === 12)) metal(hats, tv, 0.42, 1.6, true); // crash
    }
  }
  function kick(t, v) {
    const i0 = at(t), N = Math.min(n - i0, Math.round(0.45 * sr)); let ph = 0;
    for (let j = 0; j < N; j++) { const s = j / sr, f = 48 + 85 * Math.exp(-s * 28); ph += 2 * Math.PI * f / sr; const a = Math.exp(-s * 7.5) * v; kit[i0 + j] += Math.tanh(1.6 * Math.sin(ph) * a) * 0.95 + (j < sr * 0.004 ? (R() * 2 - 1) * 0.35 * v * (1 - j / (sr * 0.004)) : 0); }
  }
  function snare(t, v) {
    const i0 = at(t), N = Math.min(n - i0, Math.round(0.32 * sr)), nz = new Float32Array(N);
    for (let j = 0; j < N; j++) nz[j] = R() * 2 - 1;
    biquad(nz, sr, 'hp', 1400, 0.7); biquad(nz, sr, 'peak', 5200, 1, 4);
    for (let j = 0; j < N; j++) { const s = j / sr; kit[i0 + j] += v * (0.42 * Math.sin(2 * Math.PI * 185 * s) * Math.exp(-s * 26) + 0.22 * Math.sin(2 * Math.PI * 330 * s) * Math.exp(-s * 35) + 0.5 * nz[j] * Math.exp(-s * 14)); }
  }
  function tom(t, f0, v) {
    const i0 = at(t), N = Math.min(n - i0, Math.round(0.4 * sr)); let ph = 0;
    for (let j = 0; j < N; j++) { const s = j / sr; ph += 2 * Math.PI * f0 * (1 + 0.35 * Math.exp(-s * 20)) / sr; kit[i0 + j] += v * 0.7 * Math.sin(ph) * Math.exp(-s * 8) + (j < sr * 0.006 ? (R() * 2 - 1) * 0.12 * v : 0); }
  }
  // hats / crash: six detuned square waves (the old drum machines' metal, MF above) through high-pass filters; dec = decay time
  function metal(out, t, v, dec, crash) {
    const i0 = at(t), N = Math.min(n - i0, Math.round(dec * 4 * sr)), m = new Float32Array(N), k = crash ? 1.7 : 2.0;
    for (let j = 0; j < N; j++) { let s = 0; for (const f of MF) s += ((j * f * k / sr) % 1) < 0.5 ? 1 : -1; m[j] = s / 6 + (crash ? (R() * 2 - 1) * 0.5 : (R() * 2 - 1) * 0.25); }
    biquad(m, sr, 'hp', crash ? 4500 : 7000, 0.7); biquad(m, sr, 'hp', crash ? 4500 : 7000, 0.7);
    for (let j = 0; j < N; j++) out[i0 + j] += m[j] * v * Math.exp(-j / sr / dec * 2.3);
  }
  // ---- guitar amps: cut the lows, drive into an asymmetric soft clip, a cabinet's mids and roll-off
  for (const g of [gtrL, gtrR]) {
    biquad(g, sr, 'hp', 140, 0.7);
    for (let i = 0; i < n; i++) g[i] = Math.tanh(g[i] * 7 + 0.12) - Math.tanh(0.12);
    biquad(g, sr, 'hp', 85, 0.7); biquad(g, sr, 'peak', 1700, 1.1, 4); biquad(g, sr, 'peak', 400, 1.2, -2.5); biquad(g, sr, 'lp', 5200, 0.8); biquad(g, sr, 'lp', 7000, 0.6);
  }
  for (let i = 0; i < n; i++) bass[i] = Math.tanh(bass[i] * 2.2) * 0.8;
  biquad(bass, sr, 'lp', 2600, 0.7); biquad(bass, sr, 'hp', 38, 0.7);
  // ---- room reverb (Schroeder): send = drums + guitars
  const send = mk(); for (let i = 0; i < n; i++) send[i] = 0.22 * kit[i] + 0.12 * (gtrL[i] + gtrR[i]) + 0.1 * hats[i];
  function room(x, spread) {
    const outR = new Float32Array(n);
    for (const d0 of [1116, 1188, 1277, 1356]) {
      const d = Math.round((d0 + spread) * sr / 44100), buf = new Float32Array(d); let k = 0, lp = 0;
      for (let i = 0; i < n; i++) { const y = buf[k]; lp = y * 0.7 + lp * 0.3; buf[k] = x[i] + lp * 0.8; k = (k + 1) % d; outR[i] += y * 0.25; }
    }
    for (const d0 of [556, 441]) {
      const d = Math.round((d0 + spread) * sr / 44100), buf = new Float32Array(d); let k = 0;
      for (let i = 0; i < n; i++) { const b = buf[k], y = -outR[i] + b; buf[k] = outR[i] + b * 0.5; k = (k + 1) % d; outR[i] = y; }
    }
    return outR;
  }
  const revL = room(send, 0), revR = room(send, 23);
  // ---- the mix (pan: guitars wide, hats a little right), the bus compressor, fold the tail onto the start, normalise
  const L = mk(), Rr = mk();
  for (let i = 0; i < n; i++) {
    const dr = kit[i] * 0.68, b = bass[i] * 0.48;
    L[i] = dr + b + gtrL[i] * 0.4 + gtrR[i] * 0.1 + hats[i] * 0.34 + revL[i] * 0.45;
    Rr[i] = dr + b + gtrR[i] * 0.4 + gtrL[i] * 0.1 + hats[i] * 0.44 + revR[i] * 0.45;
  }
  let env = 0; const atk = Math.exp(-1 / (0.005 * sr)), relc = Math.exp(-1 / (0.15 * sr)), thr = 0.35;
  for (let i = 0; i < n; i++) {
    const lv = Math.max(Math.abs(L[i]), Math.abs(Rr[i])); env = lv > env ? atk * env + (1 - atk) * lv : relc * env + (1 - relc) * lv;
    const gr = env > thr ? Math.pow(env / thr, -0.6) : 1; L[i] *= gr; Rr[i] *= gr;
  }
  const ln = Math.round(LOOP * sr), outL = new Float32Array(ln), outR = new Float32Array(ln);
  for (let i = 0; i < n; i++) { outL[i % ln] += L[i]; outR[i % ln] += Rr[i]; }
  let pk = 0; for (let i = 0; i < ln; i++) pk = Math.max(pk, Math.abs(outL[i]), Math.abs(outR[i]));
  const k = 0.9 / (pk || 1);
  for (let i = 0; i < ln; i++) { outL[i] = Math.tanh(outL[i] * k * 1.15) / Math.tanh(1.15); outR[i] = Math.tanh(outR[i] * k * 1.15) / Math.tanh(1.15); }
  return { sr, L: outL, R: outR, seconds: LOOP };
}

export function createMusic(audio) {
  const VOL = 0.42;
  let ctx = null, out = null, buffer = null, src = null, want = false, stopTimer = 0, rendering = false;
  function setup() { ctx = audio.ctx; if (!ctx) return false; out = ctx.createGain(); out.gain.value = 0; out.connect(audio.out); return true; }
  function build() { // the song is made once, the first time it is wanted (a moment after, so the menu draws first)
    if (buffer || rendering) return; rendering = true;
    setTimeout(() => {
      const S = renderSong(SR_DEFAULT); buffer = ctx.createBuffer(2, S.L.length, S.sr); buffer.copyToChannel(S.L, 0); buffer.copyToChannel(S.R, 1);
      rendering = false; if (want) startSrc();
    }, 60);
  }
  function startSrc() { if (src || !buffer) return; src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true; src.connect(out); src.start(); }
  // set(on) every frame: fades the loop in or out; the buffer stops two seconds after it has faded out
  function set(on) {
    on = !!on;
    if (on === want) return;
    if (on && !ctx && !setup()) return;
    want = on;
    if (!ctx) return;
    const now = ctx.currentTime;
    out.gain.cancelScheduledValues(now);
    out.gain.setTargetAtTime(on ? VOL : 0, now, on ? 0.6 : 0.35);
    clearTimeout(stopTimer);
    if (on) { if (buffer) startSrc(); else build(); }
    else stopTimer = setTimeout(() => { if (!want && src) { try { src.stop(); } catch (e) { /* stopped */ } src.disconnect(); src = null; } }, 2000);
  }
  return { set, get playing() { return want; } };
}
