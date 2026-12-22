// Synthesised sound: engine, tyres, road noise, wind and crashes. No audio files.
// (29 Nov, step 31) much more of it, all still made here from oscillators and noise:
//   - every car has an engine of its own (ENGINES below): cylinders, burble, rasp, turbo, blow-off, pops and bangs on a lift, gear whine,
//     its own gear change (a sequential clack or an H-pattern clunk), rattles of an old body, a limiter, a misfire when the engine is hurt
//   - the road: stones pinging under the floor on gravel, crunch on snow, hiss and splashes on a wet road, rain on the roof, the landing
//     thump after a jump (and the springs banging on a big one)
//   - the world: the crowd (a murmur that swells as the car comes, whistles, air horns, cowbells, clapping; panned to its side), the start
//     clock's beeps, a cheer at the finish and on the podium, birds by the hour (a cuckoo in the morning, an owl at night), crows, wind in the trees
//   - crashes by what was hit: wood cracking (trees), metal ringing (poles, rails), a heavy thud (houses), crunching metal (cars), glass
//     shattering and plastic clattering when parts break or fall off
export const ENGINES = {
  // cyl: firing per two revs; saw/sq/sub: the voices; q: filter resonance (nasal); burble: unequal firing (boxer, rotary); rasp: intake noise
  // turbo: spool whistle; bov: blow-off on a lift (flutter: a chattering one); pops/bang: crackles and anti-lag bangs on a lift;
  // whine: straight-cut gears; rattle: an old body; drone: cabin boom at cruise (Hz); seq: sequential gearbox; lope: idle unevenness
  ridgeN: { name: 'Nitsubishi', cyl: 4, saw: 0.5, sq: 0.2, sub: 0.45, q: 2.4, burble: 0.05, rasp: 0.35, turbo: 1, bov: 1, flutter: 0, pops: 0.7, bang: 1, whine: 0.35, rattle: 0.15, drone: 0, seq: true, lope: 0.05 },
  cubN: { name: 'Vini', cyl: 4, pitch: 1.12, saw: 0.45, sq: 0.3, sub: 0.3, q: 3.2, burble: 0.1, rasp: 0.9, turbo: 0, bov: 0, pops: 0.45, bang: 0, whine: 1, rattle: 0.8, drone: 0, seq: false, lope: 0.15 },
  sapphireN: { name: 'Dubaru', cyl: 4, saw: 0.45, sq: 0.15, sub: 0.7, q: 1.8, burble: 0.55, rasp: 0.3, turbo: 0.9, bov: 0.8, flutter: 1, pops: 0.9, bang: 0.7, whine: 0.45, rattle: 0.05, drone: 0, seq: true, lope: 0.1 },
  trioN: { name: 'Jancia', cyl: 4, pitch: 1.04, saw: 0.55, sq: 0.25, sub: 0.35, q: 4.2, burble: 0.05, rasp: 0.5, turbo: 0, bov: 0, pops: 0.35, bang: 0, whine: 0.2, rattle: 0.55, drone: 105, seq: false, lope: 0.05 },
  solarN: { name: 'Oudi', cyl: 6, saw: 0.55, sq: 0.22, sub: 0.3, q: 2.8, burble: 0.12, rasp: 0.7, turbo: 0.75, bov: 0.6, flutter: 0.5, pops: 1, bang: 1.2, whine: 0.5, rattle: 0.2, drone: 0, seq: false, lope: 0.08 },
  savannaN: { name: 'Wazda', cyl: 4, rotary: true, saw: 0.3, sq: 0.55, sub: 0.25, q: 2.0, burble: 0.8, rasp: 0.6, turbo: 0, bov: 0, pops: 1.2, bang: 0.3, whine: 0.15, rattle: 0.45, drone: 85, seq: false, lope: 0.45 },
};
const DEFAULT_ENGINE = { cyl: 4, saw: 0.5, sq: 0.18, sub: 0.5, q: 2.2, burble: 0, rasp: 0.3, turbo: 0, bov: 0, pops: 0.2, bang: 0, whine: 0.1, rattle: 0.1, drone: 0, seq: false, lope: 0 };

export function createAudio() {
  let ctx = null, master = null, bus = null, crowdBus = null, started = false, muted = false, quietOn = false;
  let eng = {}, tyre = {}, road = {}, wind = {}, sir = {}, turbo = {}, whine = {}, wet = {}, rainR = {}, amb = {}, crowd = {}, drone = {};
  let noiseBuf = null, E = DEFAULT_ENGINE, redline = 7000, cheerUntil = 0;
  // what the last frames were (to hear changes: a lift, a gear, a landing)
  const prev = { thr: 0, rpm: 0, gear: 1, air: false, airT: 0, vyMin: 0, t: 0, boost: 0, state: '' };
  const due = { stone: 0, rattle: 0, splash: 0, bird: 2, crow: 20, cuckoo: 8, owl: 10, whistle: 3, horn: 5, bell: 4, clap: 2, limit: 0, misfire: 0, knock: 0 };
  const rnd = (a, b) => a + Math.random() * (b - a);

  function noiseSource() {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf; s.loop = true;
    s.start(0, Math.random() * 1.5);
    return s;
  }
  const panTo = (node, pan, dest) => { if (ctx.createStereoPanner && pan) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); node.connect(p).connect(dest); } else node.connect(dest); };
  // a short burst of filtered noise (clicks, cracks, pings, splashes); env: attack then exponential decay
  function burst(o) {
    const t = (o.at || ctx.currentTime), dur = o.dur || 0.05;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f || 1000, t); f.Q.value = o.q || 1;
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.gain || 0.1), t + (o.att || 0.003)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g); panTo(g, o.pan, o.dest || master);
    src.start(t, Math.random() * 1.8); src.stop(t + dur + 0.05);
  }
  // a tone with a pitch glide (beeps, whistles, birds, horns, rings)
  function tone(o) {
    const t = (o.at || ctx.currentTime), dur = o.dur || 0.1;
    const osc = ctx.createOscillator(); osc.type = o.wave || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.path) for (const [dt, fr] of o.path) osc.frequency.linearRampToValueAtTime(fr, t + dt * dur);
    else if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.gain || 0.1), t + (o.att || 0.005));
    if (o.hold) g.gain.setValueAtTime(o.gain || 0.1, t + dur * o.hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let out = g;
    if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; g.connect(f); out = f; }
    osc.connect(g); panTo(out, o.pan, o.dest || master);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  function start() {
    if (started) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    started = true;
    master = ctx.createGain();
    master.gain.value = 0.55;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
    // (20 Nov) the car's own sounds (engine, tyres, road, wind) go through one bus that fades out in the menus and over the results
    bus = ctx.createGain(); bus.gain.value = quietOn ? 0 : 1; bus.connect(master);
    crowdBus = ctx.createGain(); crowdBus.gain.value = 1; crowdBus.connect(master); // (the crowd also cheers on the podium, behind the menus)

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // engine: three voices, an amplitude wobble for unequal firing (burble), a resonant low-pass
    eng.o1 = ctx.createOscillator(); eng.o1.type = 'sawtooth';
    eng.o2 = ctx.createOscillator(); eng.o2.type = 'square';
    eng.o3 = ctx.createOscillator(); eng.o3.type = 'triangle';
    eng.g1 = ctx.createGain(); eng.g2 = ctx.createGain(); eng.g3 = ctx.createGain();
    eng.lp = ctx.createBiquadFilter(); eng.lp.type = 'lowpass'; eng.lp.Q.value = 2.2;
    eng.am = ctx.createGain(); eng.am.gain.value = 1;
    eng.lfo = ctx.createOscillator(); eng.lfo.type = 'sine'; eng.lfoG = ctx.createGain(); eng.lfoG.gain.value = 0;
    eng.lfo.connect(eng.lfoG).connect(eng.am.gain);
    eng.out = ctx.createGain(); eng.out.gain.value = 0;
    eng.o1.connect(eng.g1).connect(eng.lp); eng.o2.connect(eng.g2).connect(eng.lp); eng.o3.connect(eng.g3).connect(eng.lp);
    eng.g1.gain.value = 0.5; eng.g2.gain.value = 0.18; eng.g3.gain.value = 0.5;
    eng.lp.connect(eng.am).connect(eng.out).connect(bus);
    eng.o1.start(); eng.o2.start(); eng.o3.start(); eng.lfo.start();
    eng.nz = noiseSource(); eng.nbp = ctx.createBiquadFilter(); eng.nbp.type = 'bandpass'; eng.nbp.frequency.value = 900; eng.nbp.Q.value = 0.7;
    eng.ng = ctx.createGain(); eng.ng.gain.value = 0;
    eng.nz.connect(eng.nbp).connect(eng.ng).connect(bus);
    // cabin drone at cruise (some old cars boom at one engine speed)
    drone.o = ctx.createOscillator(); drone.o.type = 'sine'; drone.g = ctx.createGain(); drone.g.gain.value = 0;
    drone.o.connect(drone.g).connect(bus); drone.o.start();

    // turbo: a whistle and a rush of air that rise with the boost
    turbo.o = ctx.createOscillator(); turbo.o.type = 'sine'; turbo.o.frequency.value = 3000;
    turbo.g = ctx.createGain(); turbo.g.gain.value = 0; turbo.o.connect(turbo.g).connect(bus); turbo.o.start();
    turbo.nz = noiseSource(); turbo.bp = ctx.createBiquadFilter(); turbo.bp.type = 'bandpass'; turbo.bp.Q.value = 3; turbo.bp.frequency.value = 3500;
    turbo.ng = ctx.createGain(); turbo.ng.gain.value = 0; turbo.nz.connect(turbo.bp).connect(turbo.ng).connect(bus);
    // straight-cut gear whine
    whine.o = ctx.createOscillator(); whine.o.type = 'triangle'; whine.g = ctx.createGain(); whine.g.gain.value = 0;
    whine.o.connect(whine.g).connect(bus); whine.o.start();

    // tyre squeal / scrub
    tyre.src = noiseSource();
    tyre.bp = ctx.createBiquadFilter(); tyre.bp.type = 'bandpass'; tyre.bp.frequency.value = 1700; tyre.bp.Q.value = 6;
    tyre.g = ctx.createGain(); tyre.g.gain.value = 0;
    tyre.src.connect(tyre.bp).connect(tyre.g).connect(bus);
    tyre.src2 = noiseSource();
    tyre.lp = ctx.createBiquadFilter(); tyre.lp.type = 'lowpass'; tyre.lp.frequency.value = 900;
    tyre.g2 = ctx.createGain(); tyre.g2.gain.value = 0;
    tyre.src2.connect(tyre.lp).connect(tyre.g2).connect(bus);

    // road rumble
    road.src = noiseSource();
    road.lp = ctx.createBiquadFilter(); road.lp.type = 'lowpass'; road.lp.frequency.value = 500;
    road.g = ctx.createGain(); road.g.gain.value = 0;
    road.src.connect(road.lp).connect(road.g).connect(bus);
    // gravel spray against the floor, and snow crunch: a gritty band of noise
    road.gr = noiseSource(); road.gbp = ctx.createBiquadFilter(); road.gbp.type = 'bandpass'; road.gbp.frequency.value = 2600; road.gbp.Q.value = 0.9;
    road.gg = ctx.createGain(); road.gg.gain.value = 0; road.gr.connect(road.gbp).connect(road.gg).connect(bus);
    // wet road hiss
    wet.src = noiseSource(); wet.hp = ctx.createBiquadFilter(); wet.hp.type = 'highpass'; wet.hp.frequency.value = 3200;
    wet.g = ctx.createGain(); wet.g.gain.value = 0; wet.src.connect(wet.hp).connect(wet.g).connect(bus);
    // rain on the roof
    rainR.src = noiseSource(); rainR.bp = ctx.createBiquadFilter(); rainR.bp.type = 'bandpass'; rainR.bp.frequency.value = 5200; rainR.bp.Q.value = 0.5;
    rainR.g = ctx.createGain(); rainR.g.gain.value = 0; rainR.src.connect(rainR.bp).connect(rainR.g).connect(bus);

    // wind
    wind.src = noiseSource();
    wind.bp = ctx.createBiquadFilter(); wind.bp.type = 'bandpass'; wind.bp.frequency.value = 600; wind.bp.Q.value = 0.5;
    wind.g = ctx.createGain(); wind.g.gain.value = 0;
    wind.src.connect(wind.bp).connect(wind.g).connect(bus);
    // the wind in the trees: slow gusts, heard most when the car is slow
    amb.src = noiseSource(); amb.bp = ctx.createBiquadFilter(); amb.bp.type = 'bandpass'; amb.bp.frequency.value = 380; amb.bp.Q.value = 0.6;
    amb.g = ctx.createGain(); amb.g.gain.value = 0; amb.src.connect(amb.bp).connect(amb.g).connect(bus);
    amb.gust = 0;

    // the crowd murmur: two bands of noise with a slow wobble, panned to the side it stands on
    crowd.pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    crowd.g = ctx.createGain(); crowd.g.gain.value = 0;
    if (crowd.pan) crowd.g.connect(crowd.pan).connect(crowdBus); else crowd.g.connect(crowdBus);
    for (const [f, q] of [[520, 1.2], [1250, 1.6], [2300, 2.2]]) {
      const s = noiseSource(), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
      const w = ctx.createGain(); w.gain.value = 0.6; const l = ctx.createOscillator(); l.frequency.value = rnd(0.4, 1.6); const lg = ctx.createGain(); lg.gain.value = 0.35;
      l.connect(lg).connect(w.gain); l.start(); s.connect(bp).connect(w).connect(crowd.g);
    }

    // police siren: a two-tone horn, silent until asked
    sir.o = ctx.createOscillator(); sir.o.type = 'square'; sir.o.frequency.value = 720;
    sir.bp = ctx.createBiquadFilter(); sir.bp.type = 'bandpass'; sir.bp.frequency.value = 1100; sir.bp.Q.value = 0.8;
    sir.lp = ctx.createBiquadFilter(); sir.lp.type = 'lowpass'; sir.lp.frequency.value = 2400;
    sir.g = ctx.createGain(); sir.g.gain.value = 0;
    sir.o.connect(sir.bp).connect(sir.lp).connect(sir.g).connect(master);
    sir.o.start();
    applyEngine();
  }

  function applyEngine() {
    if (!started) return;
    eng.g1.gain.value = E.saw; eng.g2.gain.value = E.sq; eng.g3.gain.value = E.sub; eng.lp.Q.value = E.q;
    eng.o1.type = E.rotary ? 'square' : 'sawtooth'; // (a rotary buzzes)
  }
  // which car: its engine profile (by body id) and its redline
  function setCar(id, rl) { E = ENGINES[id] || DEFAULT_ENGINE; if (rl) redline = rl; applyEngine(); }

  // vol 0..1 = how close the nearest siren is
  function siren(vol) {
    if (!started) return;
    const t = ctx.currentTime;
    sir.g.gain.setTargetAtTime(muted ? 0 : Math.min(0.2, vol * 0.2), t, 0.08);
    if (vol > 0.01) {
      sir.o.frequency.setTargetAtTime(t % 1.0 < 0.5 ? 960 : 720, t, 0.012);
      sir.lp.frequency.setTargetAtTime(700 + 3500 * vol, t, 0.1);
    }
  }

  // ---------- one-shot sounds of the car ----------
  function pops(n, big) { // crackles from the exhaust on a lift; big = anti-lag bangs
    const t = ctx.currentTime;
    for (let i = 0; i < n; i++) {
      const at = t + rnd(0.02, 0.7) * (0.4 + i / n);
      burst({ at, type: 'lowpass', f: rnd(1400, 3400), q: 0.8, dur: rnd(0.02, 0.05), gain: rnd(0.08, 0.22), dest: bus });
    }
    for (let i = 0; i < big; i++) {
      const at = t + rnd(0.05, 0.5);
      burst({ at, type: 'lowpass', f: 900, f2: 200, q: 1, dur: 0.12, gain: 0.45, dest: bus });
      tone({ at, f: 90, f2: 40, dur: 0.14, gain: 0.35, dest: bus });
    }
  }
  function blowOff(k) {
    const t = ctx.currentTime;
    if (E.flutter) for (let i = 0; i < 6; i++) burst({ at: t + i * 0.045, f: 2400 - i * 180, q: 2, dur: 0.05, gain: 0.12 * k, dest: bus }); // a chattering flutter
    else burst({ f: 4200, f2: 1200, q: 1.4, dur: 0.38, att: 0.01, gain: 0.2 * k, dest: bus }); // pssh
  }
  function shift(up) {
    const t = ctx.currentTime;
    if (E.seq) { // a sequential: a sharp clack and, going up flat out, a crack from the exhaust
      burst({ f: 1800, q: 4, dur: 0.03, gain: 0.22, dest: bus });
      tone({ f: 220, f2: 120, dur: 0.06, gain: 0.12, dest: bus });
      if (up && prev.thr > 0.7) burst({ at: t + 0.04, type: 'lowpass', f: 1600, dur: 0.06, gain: 0.3, dest: bus });
    } else { // an H-pattern: a softer double clunk through the floor
      burst({ f: 700, q: 2, dur: 0.05, gain: 0.12, dest: bus });
      burst({ at: t + 0.09, f: 520, q: 2, dur: 0.06, gain: 0.1, dest: bus });
    }
  }
  function land(k) { // a jump landing: k 0..1
    tone({ f: 85, f2: 32, dur: 0.3, gain: 0.25 + 0.6 * k, dest: bus });
    burst({ type: 'lowpass', f: 600, dur: 0.25, gain: 0.15 + 0.4 * k, dest: bus });
    if (k > 0.4) { // the springs hit their stops
      const t = ctx.currentTime;
      burst({ at: t + 0.02, f: 950, q: 6, dur: 0.18, gain: 0.25 * k, dest: bus });
      tone({ at: t + 0.02, f: 1430, dur: 0.25, gain: 0.05 * k, dest: bus });
    }
  }

  function update(s) {
    if (!started) return;
    const t = ctx.currentTime, dt = Math.min(0.1, Math.max(0, t - prev.t)); prev.t = t;
    const pitch = E.pitch || 1;
    const f = Math.max(20, (s.rpm / 60) * (E.cyl / 2) * pitch);
    const rn = s.rpm / redline;
    // engine
    let lope = 0; if (E.lope && s.rpm < 1600 && Math.random() < 0.3) lope = (Math.random() - 0.5) * E.lope * 0.25;
    eng.o1.frequency.setTargetAtTime(f * (1 + lope), t, 0.03);
    eng.o2.frequency.setTargetAtTime(f * 2.01, t, 0.03);
    eng.o3.frequency.setTargetAtTime(f * 0.5, t, 0.03);
    eng.lfo.frequency.setTargetAtTime(f * 0.25, t, 0.05); eng.lfoG.gain.setTargetAtTime(E.burble * (0.55 - 0.35 * Math.min(1, rn)), t, 0.1);
    eng.lp.frequency.setTargetAtTime(350 + s.rpm * 0.35 + s.thr * 1400, t, 0.05);
    // the limiter: the engine stutters at the redline
    let lim = 1;
    if (rn > 0.985 && s.thr > 0.5) { due.limit -= dt; if (due.limit <= 0) { due.limit = 0.07; lim = 0.25; if (Math.random() < 0.3 * E.pops) burst({ type: 'lowpass', f: 2200, dur: 0.03, gain: 0.15, dest: bus }); } }
    // a hurt engine misfires and knocks
    const eh = s.eh === undefined ? 1 : s.eh;
    if (eh < 0.8) { due.misfire -= dt * (1 - eh) * 4; if (due.misfire <= 0) { due.misfire = rnd(0.3, 1.2); lim = 0.35; burst({ type: 'lowpass', f: 700, dur: 0.06, gain: 0.18, dest: bus }); }
      due.knock -= dt; if (due.knock <= 0 && s.rpm > 1500) { due.knock = 60 / s.rpm * 2 * rnd(3, 8); burst({ f: 3200, q: 5, dur: 0.015, gain: 0.05 * (1 - eh), dest: bus }); } }
    eng.out.gain.setTargetAtTime(muted ? 0 : (0.14 + 0.3 * s.thr + 0.1 * rn) * lim, t, lim < 1 ? 0.005 : 0.05);
    eng.ng.gain.setTargetAtTime(muted ? 0 : (0.02 + 0.12 * s.thr * rn) * (0.4 + E.rasp), t, 0.08);
    eng.nbp.frequency.setTargetAtTime(500 + s.rpm * 0.3 * (0.7 + 0.6 * E.rasp), t, 0.1);
    drone.o.frequency.setTargetAtTime(E.drone || 100, t, 0.2);
    drone.g.gain.setTargetAtTime(muted || !E.drone ? 0 : 0.09 * Math.exp(-(((f * 0.5 - E.drone) / 14) ** 2)) * (0.3 + s.thr), t, 0.15);
    // turbo boost: builds with throttle at revs, falls on a lift
    const bt = E.turbo ? Math.min(1, s.thr * Math.max(0, (rn - 0.3) / 0.5)) : 0;
    const boost = prev.boost + (bt - prev.boost) * Math.min(1, dt * (bt > prev.boost ? 2.2 : 7));
    turbo.o.frequency.setTargetAtTime(2400 + 5200 * boost, t, 0.05);
    turbo.g.gain.setTargetAtTime(muted ? 0 : 0.022 * E.turbo * boost * boost, t, 0.05);
    turbo.bp.frequency.setTargetAtTime(1800 + 3000 * boost, t, 0.08);
    turbo.ng.gain.setTargetAtTime(muted ? 0 : 0.05 * E.turbo * boost, t, 0.06);
    // a lift: blow-off and pops
    if (!muted && prev.thr > 0.6 && s.thr < 0.15) {
      if (E.bov && prev.boost > 0.45) blowOff(prev.boost * E.bov);
      if (s.rpm > 0.55 * redline && E.pops) pops(Math.round(E.pops * rnd(3, 7)), E.bang && Math.random() < 0.6 ? Math.round(E.bang * rnd(1, 2.5)) : 0);
    }
    prev.boost = boost;
    // gears
    if (s.gear !== undefined && s.gear !== prev.gear) { if (!muted && prev.gear !== undefined && s.speed > 1) shift(s.gear > prev.gear); prev.gear = s.gear; }
    whine.o.frequency.setTargetAtTime(Math.max(40, f * 3.9), t, 0.05);
    whine.g.gain.setTargetAtTime(muted ? 0 : 0.03 * E.whine * Math.min(1, s.speed / 20) * (0.35 + 0.65 * s.thr), t, 0.08);
    prev.thr = s.thr; prev.rpm = s.rpm;

    // tyres
    const sq = s.skid * (s.skidSurf === 0 ? 1 : 0.25);
    tyre.g.gain.setTargetAtTime(muted ? 0 : Math.min(0.22, sq * 0.2) * (s.snow ? 0.3 : 1), t, 0.04);
    tyre.bp.frequency.setTargetAtTime(1500 + 900 * Math.min(1, s.speed / 40), t, 0.1);
    tyre.g2.gain.setTargetAtTime(muted ? 0 : (s.skidSurf === 0 ? 0 : 1) * Math.min(0.3, s.skid * 0.28), t, 0.05);
    // the road
    road.g.gain.setTargetAtTime(muted ? 0 : Math.min(0.35, (s.speed / 40) * (0.05 + s.rough * 9)), t, 0.1);
    road.lp.frequency.setTargetAtTime(250 + s.speed * 18 + s.rough * 6000, t, 0.1);
    const loose = s.loose || 0; // share of wheels on gravel / dirt
    road.gg.gain.setTargetAtTime(muted ? 0 : Math.min(0.12, (s.speed / 35) * 0.08 * (loose + (s.snow ? 0.8 : 0)) * (1 + s.skid)), t, 0.08);
    road.gbp.frequency.setTargetAtTime(s.snow ? 1100 : 2600, t, 0.2);
    if (!muted && loose > 0.2 && s.speed > 4 && !s.air) { // stones pinging under the floor
      due.stone -= dt * s.speed * 0.35 * loose * (1 + 2 * s.skid);
      while (due.stone <= 0) { due.stone += rnd(0.3, 1.6); burst({ at: t + rnd(0, 0.05), f: rnd(2500, 6500), q: rnd(6, 14), dur: rnd(0.012, 0.04), gain: rnd(0.04, 0.16), pan: rnd(-0.6, 0.6), dest: bus }); }
    }
    const wetK = s.wet || 0;
    wet.g.gain.setTargetAtTime(muted ? 0 : Math.min(0.12, wetK * (s.speed / 30) * 0.1), t, 0.1);
    if (!muted && wetK > 0.3 && s.speed > 6) { due.splash -= dt * wetK * s.speed * 0.05; if (due.splash <= 0) { due.splash = rnd(0.5, 3); burst({ type: 'lowpass', f: 1800, f2: 500, dur: 0.35, att: 0.02, gain: 0.08 + 0.06 * Math.min(1, s.speed / 30), pan: rnd(-0.5, 0.5), dest: bus }); } }
    rainR.g.gain.setTargetAtTime(muted ? 0 : 0.06 * (s.rain || 0), t, 0.3);
    // an old body rattles over bumps (more when it is broken)
    const rt = (E.rattle + 1.5 * (s.dmg || 0)) * s.rough * 30 * Math.min(1, s.speed / 15);
    if (!muted && rt > 0.05) { due.rattle -= dt * rt * 6; if (due.rattle <= 0) { due.rattle = rnd(0.2, 1); const n = Math.round(rnd(1, 4)), t0 = t + rnd(0, 0.05); for (let i = 0; i < n; i++) burst({ at: t0 + i * rnd(0.02, 0.05), f: rnd(900, 2600), q: 4, dur: 0.02, gain: 0.05 * Math.min(1.5, rt), dest: bus }); } }
    // jumps: how far the car fell, and the landing
    if (s.air) { prev.airT += dt; prev.vyMin = Math.min(prev.vyMin, s.vy || 0); }
    else if (prev.air) { if (!muted && prev.airT > 0.12) land(Math.min(1, Math.max(0.15, -prev.vyMin / 7))); prev.airT = 0; prev.vyMin = 0; }
    prev.air = !!s.air;
    // the wind around the car, and the world's own wind
    wind.g.gain.setTargetAtTime(muted ? 0 : Math.min(0.28, (s.speed / 60) ** 2 * 0.3), t, 0.1);
    wind.bp.frequency.setTargetAtTime(400 + s.speed * 12, t, 0.1);
    amb.gust += (Math.random() - 0.5) * dt * 0.8; amb.gust = Math.max(0, Math.min(1, amb.gust));
    amb.g.gain.setTargetAtTime(muted ? 0 : (0.012 + 0.035 * (s.windK || 0.5) * amb.gust) * Math.max(0.25, 1 - s.speed / 30), t, 0.4);
    amb.bp.frequency.setTargetAtTime(300 + 260 * amb.gust, t, 0.5);
    world(s, dt);
  }

  // ---------- the world around: crowd and wildlife ----------
  function world(s, dt) {
    const t = ctx.currentTime;
    const c = Math.min(1, s.crowd || 0), pan = s.crowdPan || 0;
    if (crowd.pan) crowd.pan.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, pan)), t, 0.1);
    const swell = c * (0.5 + 0.5 * Math.min(1, s.speed / 25)); // they shout when the car comes past fast
    if (t > cheerUntil) crowd.g.gain.setTargetAtTime(muted ? 0 : Math.min(0.3, 0.05 * c + 0.22 * swell * swell), t, 0.12);
    if (!muted && c > 0.12) {
      const r = c * c;
      due.whistle -= dt * r * 1.6;
      if (due.whistle <= 0) { due.whistle = rnd(0.6, 3); const f0 = rnd(2200, 3000), p = pan + rnd(-0.3, 0.3);
        if (Math.random() < 0.5) tone({ f: f0, path: [[0.3, f0 * 1.2], [0.6, f0 * 1.15], [1, f0 * 0.85]], dur: rnd(0.35, 0.7), gain: 0.05 * c, pan: p, dest: crowdBus }); // a long whistle
        else { tone({ f: f0 * 0.8, f2: f0 * 1.3, dur: 0.18, gain: 0.05 * c, pan: p, dest: crowdBus }); tone({ at: t + 0.28, f: f0 * 1.25, f2: f0 * 0.7, dur: 0.35, gain: 0.05 * c, pan: p, dest: crowdBus }); } } // a wolf whistle
      due.horn -= dt * r * 0.8;
      if (due.horn <= 0) { due.horn = rnd(1.5, 6); const p = pan + rnd(-0.3, 0.3), n = Math.random() < 0.4 ? 3 : 1, f0 = rnd(300, 420), d0 = rnd(0.5, 1.1);
        for (let i = 0; i < n; i++) { const at = t + i * (n > 1 ? 0.32 : 0); tone({ at, f: f0, wave: 'sawtooth', dur: n > 1 ? 0.26 : d0, hold: 0.8, gain: 0.05 * c, lp: 2200, pan: p, dest: crowdBus }); tone({ at, f: f0 * 1.26, wave: 'sawtooth', dur: n > 1 ? 0.26 : d0, hold: 0.8, gain: 0.04 * c, lp: 2200, pan: p, dest: crowdBus }); } }
      due.bell -= dt * r * 0.7;
      if (due.bell <= 0) { due.bell = rnd(1, 5); const p = pan + rnd(-0.3, 0.3), n = Math.round(rnd(4, 10)); // a cowbell shaken
        for (let i = 0; i < n; i++) { const at = t + i * rnd(0.11, 0.16); tone({ at, f: 545, wave: 'square', dur: 0.12, gain: 0.025 * c, lp: 3000, pan: p, dest: crowdBus }); tone({ at, f: 812, wave: 'square', dur: 0.1, gain: 0.02 * c, lp: 3000, pan: p, dest: crowdBus }); } }
      due.clap -= dt * swell * 3;
      if (due.clap <= 0) { due.clap = rnd(0.5, 1.5); applause(c * 0.7, pan, rnd(1, 2.5)); }
    }
    // birds by the hour: busy in the morning, quiet at noon, an owl at night; heard over a slow car
    const h = s.hour === undefined ? 14 : s.hour, quietK = Math.max(0, 1 - s.speed / 25) * (1 - Math.min(1, (s.rain || 0) * 1.5)) * (1 - c);
    if (muted || quietK < 0.05) return;
    const night = h < 4.5 || h > 21.5, morning = h > 4.5 && h < 10, evening = h > 17 && h < 21.5;
    if (!night) {
      due.bird -= dt * quietK * (morning ? 0.9 : evening ? 0.6 : 0.3) * (s.snow ? 0.3 : 1);
      if (due.bird <= 0) { due.bird = rnd(0.8, 4); bird(quietK); }
      due.crow -= dt * quietK * 0.05;
      if (due.crow <= 0) { due.crow = rnd(10, 40); crow(quietK); }
      if (morning && !s.snow) { due.cuckoo -= dt * quietK * 0.08; if (due.cuckoo <= 0) { due.cuckoo = rnd(20, 60); cuckoo(quietK); } }
    } else { due.owl -= dt * quietK * 0.06; if (due.owl <= 0) { due.owl = rnd(15, 45); owl(quietK); } }
  }
  function applause(k, pan, len) {
    const t = ctx.currentTime, n = Math.round(len * 26);
    for (let i = 0; i < n; i++) burst({ at: t + Math.random() * len, f: rnd(1000, 2400), q: 1.2, dur: rnd(0.015, 0.03), gain: rnd(0.02, 0.06) * k * (1 - 0.5 * (i / n)), pan: pan + rnd(-0.4, 0.4), dest: crowdBus });
  }
  function bird(k) {
    const t = ctx.currentTime, p = rnd(-0.9, 0.9), g = 0.022 * k, kind = Math.floor(Math.random() * 4);
    if (kind === 0) { // a chaffinch-like run: falling notes then a flourish
      const n = Math.round(rnd(6, 11)); for (let i = 0; i < n; i++) tone({ at: t + i * 0.075, f: 5200 - i * 180, f2: 4400 - i * 160, dur: 0.06, gain: g, pan: p });
      tone({ at: t + n * 0.075 + 0.02, f: 3000, path: [[0.5, 4600], [1, 2600]], dur: 0.22, gain: g, pan: p });
    } else if (kind === 1) { // a great tit: tee-chu tee-chu
      for (let i = 0; i < Math.round(rnd(3, 5)); i++) { tone({ at: t + i * 0.32, f: 5600, f2: 5400, dur: 0.1, gain: g, pan: p }); tone({ at: t + i * 0.32 + 0.13, f: 3900, f2: 3700, dur: 0.12, gain: g, pan: p }); }
    } else if (kind === 2) { // a robin-like warble
      for (let i = 0; i < 6; i++) tone({ at: t + i * 0.11, f: rnd(3000, 6500), f2: rnd(2500, 7000), dur: rnd(0.06, 0.12), gain: g * 0.8, pan: p });
    } else { // a yellowhammer: chips and a long note
      for (let i = 0; i < 6; i++) tone({ at: t + i * 0.09, f: 6200, f2: 5600, dur: 0.05, gain: g * 0.8, pan: p });
      tone({ at: t + 0.6, f: 4500, f2: 4100, dur: 0.45, gain: g, pan: p });
    }
  }
  function crow(k) { const t = ctx.currentTime, p = rnd(-0.9, 0.9); for (let i = 0; i < Math.round(rnd(2, 4)); i++) { const at = t + i * rnd(0.4, 0.6); burst({ at, f: 1100, f2: 800, q: 4, dur: 0.3, att: 0.02, gain: 0.05 * k, pan: p }); tone({ at, f: 520, f2: 430, wave: 'sawtooth', dur: 0.28, gain: 0.012 * k, lp: 1500, pan: p }); } }
  function cuckoo(k) { const t = ctx.currentTime, p = rnd(-0.9, 0.9); for (let i = 0; i < Math.round(rnd(3, 6)); i++) { const at = t + i * 0.85; tone({ at, f: 690, dur: 0.18, hold: 0.6, gain: 0.03 * k, pan: p }); tone({ at: at + 0.24, f: 570, dur: 0.3, hold: 0.6, gain: 0.03 * k, pan: p }); } }
  function owl(k) { const t = ctx.currentTime, p = rnd(-0.9, 0.9); tone({ f: 410, f2: 380, dur: 0.6, att: 0.06, gain: 0.03 * k, pan: p }); tone({ at: t + 1.1, f: 400, path: [[0.3, 420], [1, 370]], dur: 1.3, att: 0.08, gain: 0.03 * k, pan: p }); }

  // ---------- events ----------
  // kind: 1 tree, 2 pole / rail / fence, 3 house or wall, 4 a car, else the ground
  function impact(speed, kind) {
    if (!started || muted) return;
    const t = ctx.currentTime, k = Math.min(1, speed / 18);
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600 + 3000 * k;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.9 * k + 0.1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    src.connect(lp).connect(g).connect(master);
    src.start(t, Math.random()); src.stop(t + 0.6);
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(35, t + 0.3);
    const og = ctx.createGain(); og.gain.setValueAtTime(0.9 * k, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(og).connect(master); o.start(t); o.stop(t + 0.4);
    if (kind === 1) { // wood cracks, the tree shakes its needles
      burst({ f: 1900, q: 3, dur: 0.09, gain: 0.35 * k }); burst({ at: t + 0.05, f: 1200, q: 2.5, dur: 0.12, gain: 0.25 * k });
      if (k > 0.5) for (let i = 0; i < 4; i++) burst({ at: t + 0.1 + i * rnd(0.05, 0.12), f: rnd(700, 1600), q: 3, dur: 0.05, gain: 0.15 * k });
      burst({ at: t + 0.05, type: 'highpass', f: 3500, dur: 0.9, att: 0.08, gain: 0.08 * (0.3 + k) });
    } else if (kind === 2) { // metal rings
      const f0 = rnd(380, 620);
      for (const [m, gg] of [[1, 0.12], [2.76, 0.07], [5.4, 0.04], [8.9, 0.02]]) tone({ f: f0 * m, dur: rnd(0.6, 1.3) * (0.6 + k), gain: gg * (0.3 + k), att: 0.002 });
      burst({ f: 3000, q: 1.5, dur: 0.25, gain: 0.15 * k });
    } else if (kind === 3) { // a heavy thud and things crumbling
      tone({ f: 60, f2: 28, dur: 0.5, gain: 0.7 * k });
      for (let i = 0; i < 6; i++) burst({ at: t + 0.05 + Math.random() * 0.6, type: 'lowpass', f: rnd(400, 1500), dur: rnd(0.05, 0.12), gain: rnd(0.05, 0.15) * k });
    } else if (kind === 4) { // two cars: crunching metal
      for (let i = 0; i < 5; i++) burst({ at: t + i * rnd(0.02, 0.06), f: rnd(700, 1600), q: 1.4, dur: rnd(0.06, 0.15), gain: rnd(0.15, 0.3) * k });
      tone({ f: rnd(300, 450), dur: 0.5, gain: 0.05 * k });
    } else if (k > 0.2) { // the floor on the ground: a scrape
      burst({ f: 1400, f2: 800, q: 0.8, dur: 0.4 * k + 0.1, att: 0.02, gain: 0.18 * k });
    }
  }
  // a part breaks (state 1) or comes off (state 2): glass shatters, plastic clatters, a door bangs
  function part(name, state) {
    if (!started || muted) return;
    const t = ctx.currentTime;
    if (/^glass|^light/.test(name)) {
      const big = /^glass/.test(name), n = big ? 26 : 12;
      burst({ type: 'highpass', f: 4000, dur: 0.12, gain: big ? 0.3 : 0.18 });
      for (let i = 0; i < n; i++) tone({ at: t + 0.02 + Math.random() * (big ? 0.7 : 0.4) * Math.random(), f: rnd(3500, 9500), dur: rnd(0.03, 0.12), gain: rnd(0.01, 0.05) });
    } else if (/^flap/.test(name)) { // (step 63) a mudflap torn off: a rubbery slap and a flap along the road
      burst({ f: rnd(250, 400), q: 1.2, dur: 0.07, gain: 0.16 }); burst({ at: t + 0.12, f: rnd(300, 500), q: 2, dur: 0.05, gain: 0.07 });
    } else if (/^bumper|^mirror/.test(name)) {
      const n = state === 2 ? 6 : 2, small = /^mirror/.test(name);
      let at = t; for (let i = 0; i < n; i++) { burst({ at, f: small ? rnd(2000, 3000) : rnd(800, 1400), q: 2.5, dur: 0.05, gain: (small ? 0.1 : 0.2) * (1 - i / n) }); at += 0.14 * Math.pow(0.7, i); } // bouncing along the road
    } else { // doors, bonnet, boot: a sheet of metal
      burst({ f: 600, q: 1.5, dur: 0.2, gain: 0.25 });
      tone({ f: rnd(180, 260), dur: 0.5, gain: 0.06 });
      if (state === 2) for (let i = 0; i < 3; i++) burst({ at: t + 0.25 + i * 0.18, f: 700, q: 2, dur: 0.08, gain: 0.12 / (i + 1) });
    }
  }
  // the start clock: a short beep each second, a long high one for go
  function beep(go) {
    if (!started || muted) return;
    tone({ f: go ? 1760 : 880, dur: go ? 0.7 : 0.16, hold: 0.85, gain: 0.12, att: 0.004 });
  }
  // a cheer (k 0..1): the crowd roars and claps (the finish, the podium)
  function cheer(k, len) {
    if (!started || muted) return;
    const t = ctx.currentTime;
    cheerUntil = t + (len || 2.5) + 2; crowd.g.gain.cancelScheduledValues(t); crowd.g.gain.setTargetAtTime(0.3 * k, t, 0.1); crowd.g.gain.setTargetAtTime(0.06 * k, t + (len || 2.5), 0.8);
    applause(k, 0, len || 3);
    for (let i = 0; i < 3; i++) tone({ at: t + rnd(0.2, 1.5), f: rnd(2400, 3000), path: [[0.4, 3300], [1, 2500]], dur: 0.5, gain: 0.05 * k, pan: rnd(-0.6, 0.6), dest: crowdBus });
    tone({ at: t + 0.4, f: 360, wave: 'sawtooth', dur: 1, hold: 0.8, gain: 0.05 * k, lp: 2200, dest: crowdBus });
  }
  // (step 111) the champagne: the cork and the hiss of the spray
  function cork() {
    if (!started || muted) return; const t = ctx.currentTime;
    for (const [at, f] of [[0, 520], [0.16, 610], [0.42, 470]]) { burst({ at: t + at, f, q: 3, dur: 0.06, gain: 0.3, dest: crowdBus }); tone({ at: t + at, f: f * 1.6, path: [[1, f * 0.6]], dur: 0.05, gain: 0.12, dest: crowdBus }); }
    burst({ at: t + 0.1, type: 'highpass', f: 3500, dur: 3.5, gain: 0.07, dest: crowdBus });
  }
  function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.55; }
  // quiet(true): the car sounds fade out (menus, pause, map, results), quiet(false) fades them back in. Called every frame; acts on a change.
  function quiet(q) {
    q = !!q; if (q === quietOn) return; quietOn = q;
    if (started) bus.gain.setTargetAtTime(q ? 0 : 1, ctx.currentTime, q ? 0.25 : 0.12);
  }
  // (step 51) driving into the water splash: a whoosh and a slap, louder with speed
  function splash(k) { if (!ctx || muted) return; const t = ctx.currentTime, g = Math.min(1, k); burst({ type: 'lowpass', f: 2400, f2: 300, dur: 0.7, gain: 0.35 * g, at: t }); burst({ type: 'bandpass', f: 900, q: 0.7, dur: 0.25, gain: 0.25 * g, at: t + 0.04 }); burst({ type: 'highpass', f: 4000, dur: 0.5, gain: 0.12 * g, at: t + 0.1 }); }
  return { splash, start, update, impact, part, beep, cheer, cork, setCar, siren, setMuted, quiet, get muted() { return muted; }, get ctx() { return ctx; }, get out() { return master; } };
}
