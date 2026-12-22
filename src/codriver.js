// (step 108, 23 Dec, rally game) THE CO-DRIVER'S VOICE: the pace notes read aloud. Each note of every stage is one clip (codriver_data.js, made
// and listened back to by tools/codriver.py), the gap to the next note ('into', 'and', 'one fifty') another. callPlan is the timing alone
// (test/codriver108.test.mjs drives it over all the stages): a note is called LEAD seconds before the bend plus its own length; notes that
// follow on ('into' / 'and') are called straight after the one before; if the driver is quicker than the words, the gap words go first, then
// crests and surfaces, never a bend that is still ahead.
export const LEAD = 3.4; // seconds between the end of a call and its bend
const minor = (n) => n.kind !== 'corner' && n.kind !== 'jump' && n.kind !== 'water';

// calls: { text: [at, length] }. step(prog, v, now): the clip to start now, or null; busy until the last clip ends
export function callPlan(notes, calls) {
  let i = 0, free = 0, gapFor = -1;
  return {
    reset(prog) { i = 0; while (i < notes.length && notes[i].s < prog + (prog > 200 ? 5 : 0)) i++; free = 0; gapFor = -1; },
    step(prog, v, now) {
      if (now < free) return null;
      while (i < notes.length && notes[i].s < prog + (v < 1 ? 0 : Math.max(4, v * 0.35))) i++; // (already there: no use any more)
      if (gapFor >= 0) { const g = notes[gapFor]; gapFor = -1; const c = calls['~' + g.gap], nx = notes[i];
        if (c && (!nx || (nx.s - prog) / Math.max(8, v) > c[1] + LEAD * 0.7)) { free = now + c[1] + 0.04; return { key: '~' + g.gap, note: g }; } }
      const n = notes[i]; if (!n) return null;
      const c = calls[n.text]; if (!c) { i++; return null; }
      const tt = (n.s - prog) / Math.max(8, v), chained = i > 0 && /^(into|and)$/.test(notes[i - 1].gap);
      if (tt > LEAD + c[1] && !(chained && tt < LEAD + c[1] + 2.5)) return null;
      const nx = notes[i + 1]; // (late, and a bend right behind this small note: go straight to the bend)
      if (minor(n) && nx && nx.kind === 'corner' && (nx.s - prog) / Math.max(8, v) < c[1] + 1.6) { i++; return this.step(prog, v, now); }
      i++; gapFor = n.gap && n.s1 > n.s - 1 ? i - 1 : -1; free = now + c[1] + (n.gap === 'into' || n.gap === 'and' ? 0.03 : 0.1);
      return { key: n.text, note: n };
    },
  };
}

export function createCoDriver(audio, notes, data) {
  let buf = null, loading = false, src = null, gain = null, on = true, vol = 1, was = false, clock = 0;
  try { on = localStorage.getItem('rally_voice') !== '0'; const v = localStorage.getItem('rally_voice_vol'); if (v !== null) vol = Number(v); } catch (e) { /* private mode */ }
  const plan = callPlan(notes, data.CALLS);
  function load() {
    const ctx = audio.ctx; if (!ctx || buf || loading) return; loading = true;
    const s = atob(data.CALLS_MP3), b = new Uint8Array(s.length); for (let k = 0; k < s.length; k++) b[k] = s.charCodeAt(k);
    ctx.decodeAudioData(b.buffer, (d) => { buf = d; }, () => { /* no voice in this browser: the notes stay on the screen */ });
  }
  function stop() { if (src) { try { src.stop(); } catch (e) { /* ended */ } src = null; } }
  function play(key) {
    const ctx = audio.ctx, c = data.CALLS[key]; if (!buf || !ctx || audio.muted) return;
    if (!gain) { gain = ctx.createGain(); gain.connect(audio.out); } gain.gain.value = 1.5 * vol;
    src = ctx.createBufferSource(); src.buffer = buf; src.connect(gain); src.start(0, Math.max(0, c[0] - 0.02), c[1] + 0.06);
  }
  return {
    // every frame; active: the last seconds of the countdown (the first bends are called at the lights) or the run, and nothing covers the stage
    update(dt, prog, v, active) {
      clock += dt;
      if (!on || !active) { if (was) { was = false; if (!active) stop(); } return; }
      load(); if (!was) { was = true; plan.reset(prog); clock = 0; }
      const c = plan.step(prog, v, clock); if (c) play(c.key);
    },
    test() { load(); setTimeout(() => play('left 5 long tightens'), buf ? 0 : 700); },
    get on() { return on; }, setOn(v) { on = v; if (!v) stop(); try { localStorage.setItem('rally_voice', v ? '1' : '0'); } catch (e) { /* private mode */ } },
    get vol() { return vol; }, setVol(v) { vol = v; if (gain) gain.gain.value = 1.5 * v; try { localStorage.setItem('rally_voice_vol', String(v)); } catch (e) { /* private mode */ } },
    get ready() { return !!buf; },
  };
}
