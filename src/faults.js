// (2 Dec, step 49, rally game, his list item 6) MECHANICAL TROUBLE: radiator, gearbox, lights, brakes. RARE and EARNED: nothing can go
// wrong until the car has taken real punishment on this stage (hard crashes, or a lot of driving off the road), the chance grows late in
// the stage and with every further crash, at most two faults a stage, each once. A fault stays until it is fixed: F at the roadside
// (+60 s, fixes everything) or the service park (its own job on the repair list). What each does (car.fault, read by car.js / carmesh.js):
//   radiator - the water is leaking: the engine heats up over about a minute and then loses power (to 85 %, 72 % after more crashes)
//   gearbox  - the top gear is gone and the changes are slow (x2.2)
//   brakes   - a brake line is damaged: 75 % braking, the car pulls to one side under braking
//   lights   - the head lamps are out (only matters in the dark)
// makeFaultRoll is pure (seeded by the caller's random): test/faults.test.mjs.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const FAULTS = {
  minStress: 0.45, // below this much punishment on the stage, nothing goes wrong
  perHundred: 0.005, // the chance per 100 m of stage at one unit of stress over the line, at the very end of the stage
  maxPerStage: 2,
  offKm: 0.6, // stress from 1 km off the road (grass, mud, field)
  crashMin: 0.12, // hits under this severity are ignored (stones, scrapes)
};
export const FAULT_INFO = {
  radiator: { name: 'Radiator', say: 'RADIATOR DAMAGED', sub: 'the engine is getting hot: it will lose power', svc: 240 },
  gearbox: { name: 'Gearbox', say: 'GEARBOX DAMAGED', sub: 'top gear gone, slow gear changes', svc: 420 },
  brakes: { name: 'Brakes', say: 'BRAKE LINE DAMAGED', sub: 'weaker brakes, the car pulls to one side', svc: 180 },
  lights: { name: 'Lights', say: 'HEAD LAMPS OUT', sub: 'a wire is cut: no lights in the dark', svc: 90 },
};
// the chance of a fault in the next 100 m: stress (crashes + off-road), frac = how far through the stage (0..1)
export function faultChance(stress, frac) {
  if (stress < FAULTS.minStress) return 0;
  return clamp(FAULTS.perHundred * (stress - FAULTS.minStress) * (0.25 + 0.75 * frac * frac), 0, 0.2);
}
// which fault: front hits favour the radiator and the lights, side hits the brakes, off-road the gearbox
export function pickFault(have, front, side, off, rnd) {
  const w = { radiator: 0.6 + 2 * front, lights: 0.3 + 1 * front, brakes: 0.5 + 1.5 * side, gearbox: 0.5 + 1.5 * off };
  for (const k of have) delete w[k];
  const keys = Object.keys(w); if (!keys.length) return null;
  let sum = keys.reduce((a, k) => a + w[k], 0), r = rnd() * sum;
  for (const k of keys) { r -= w[k]; if (r <= 0) return k; }
  return keys[keys.length - 1];
}

export function createFaults({ car, hud, rnd = Math.random }) {
  let stress = 0, front = 0, side = 0, off = 0, lastHundred = -1, count = 0, heat = 0, wasRun = false;
  const F = car.fault;
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;right:18px;bottom:270px;z-index:22;display:none;padding:5px 10px;border-radius:7px;background:rgba(40,10,8,.78);color:#ffb19c;font:600 13px Barlow,system-ui,sans-serif;pointer-events:none;text-align:right;line-height:1.35';
  document.body.appendChild(el);
  let shown = '';
  function draw() {
    const t = F.list.map((k) => '⚠ ' + FAULT_INFO[k].name + (k === 'radiator' ? ' ' + Math.round(90 + heat * 40) + ' °C' : '')).join('<br>');
    if (t !== shown) { shown = t; el.innerHTML = t; el.style.display = t ? 'block' : 'none'; }
  }
  function apply(k, sev) {
    if (!F.list.includes(k)) F.list.push(k);
    if (k === 'gearbox') { F.topGear = 4; F.shiftK = 2.2; }
    if (k === 'brakes') { F.brake = 0.75; F.pull = (rnd() < 0.5 ? -1 : 1) * 0.22; }
    if (k === 'lights') F.lights = true;
    if (k === 'radiator') F.radSev = Math.max(F.radSev || 0, sev);
  }
  function fail(k) { apply(k, 0.5); count++; hud.announce(FAULT_INFO[k].say, FAULT_INFO[k].sub, 'bad'); draw(); }
  return {
    // every impact during the run (main.js), with its severity after stagecare's softening; lon > 0.5 = the front
    impact(eff, lon, lat) {
      if (eff < FAULTS.crashMin) return;
      stress += eff; if (lon > 0.5) front += eff; if (Math.abs(lat) > 0.5) side += eff;
      if (F.list.includes('radiator')) F.radSev = Math.min(1, (F.radSev || 0.5) + eff); // (more crashing = worse)
      if (F.list.includes('brakes')) F.brake = Math.max(0.55, F.brake - eff * 0.2);
    },
    // every frame: running = the stage clock is going, prog / len = metres along the stage
    update(dt, running, prog, len) {
      if (running && !wasRun) { stress = front = side = off = 0; lastHundred = Math.floor(prog / 100); count = 0; } // (a new run; faults carried from the service park stay)
      wasRun = running;
      if (running) {
        const offW = car.wheels.filter((w) => w.surf === 3 || w.surf === 4).length;
        if (offW >= 2 && car.speed > 3) { const d = car.speed * dt; off += d; stress += (d / 1000) * FAULTS.offKm; }
        const h = Math.floor(prog / 100);
        if (h > lastHundred) {
          lastHundred = h;
          if (count < FAULTS.maxPerStage && rnd() < faultChance(stress, clamp(prog / len, 0, 1))) { const k = pickFault(F.list, front, side, off / 1000, rnd); if (k) fail(k); }
        }
      }
      // the radiator: the engine heats up while driving hard, the power goes once it is too hot
      if (F.list.includes('radiator')) {
        const load = car.thr * clamp(car.speed / 20, 0.3, 1);
        heat = clamp(heat + dt * ((F.radSev || 0.5) * load * 0.05 - (running ? 0.004 : 0.03)), 0, 1);
        F.power = 1 - clamp((heat - 0.5) / 0.5, 0, 1) * (0.15 + 0.15 * (F.radSev || 0.5));
        if (car.smoke && heat > 0.4) car.smoke.amount = Math.max(car.smoke.amount || 0, 0.25 * heat);
      } else heat = 0;
      F.heat = heat; // (step 69: the HUD's temperature light)
      draw();
    },
    get stress() { return stress; }, get heat() { return heat; },
    // the service park: the faults as part of the car's state (getDamage / setDamage), and fixing one
    get() { return F.list.slice(); },
    set(list) { Object.assign(F, { power: 1, brake: 1, pull: 0, shiftK: 1, topGear: 9, lights: false, list: [], radSev: 0, heat: 0 }); heat = 0; for (const k of list || []) apply(k, 0.5); draw(); },
  };
}
