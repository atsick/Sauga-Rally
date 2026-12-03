// (step 63, 3 Dec, Ats: 'when I crash hard ... the front lights are still hovering there' + 'anything else that breaks weirdly?')
// MORE THINGS THAT BREAK IN A CRASH, kept out of car.js (the physics is not touched): the TAIL LAMPS, the SIDE WINDOWS and the MUDFLAPS.
// car.js breaks the head lamps, the windscreen, the rear window and the panels (its PART_RULES, by the four zone totals); these follow
// the same zone totals (car.dmg, read after stagecare.js has softened the hit) plus WHERE the hit was, so a knock on the left rear
// breaks the left tail lamp, not both. They live in car.parts like the others (states 1 cracked / 2 gone), so the replay, the service
// park, F at the roadside and the Super Rally rebuild all handle them without knowing about them. Rally game only (main.js).
//   tail lamps  lightTL / lightTR  a rear hit (lon < -0.6) on that side or square on: cracked at rear 0.3, gone at 0.55 (as the head lamps)
//   side windows glassSL / glassSR  a hit on that side (lat beyond 0.2): cracked at 0.35, out at 0.6 (the doors open at 0.65)
//   mudflaps    flapFL .. flapRR   torn off when that wheel is badly hit (its damage 0.45+) or a hit of 0.3+ lands within 0.9 m of it
export const BREAK = { tail: [0.3, 0.55], win: [0.35, 0.6], flapWheel: 0.45, flapHit: 0.3, flapNear: 0.9 };
const FLAPS = ['flapFL', 'flapFR', 'flapRL', 'flapRR'];

export function createBreakage(car) {
  const set = (name, st) => {
    const was = car.parts[name] || 0; if (st <= was) return;
    car.parts[name] = st; car.events.push({ type: 'part', name, state: st, lon: 0, lat: 0 }); // (the sound, the flying glass, the replay)
  };
  const stOf = (v, th) => (v >= th[1] ? 2 : v >= th[0] ? 1 : 0);
  // after each physics step (after stagecare's after(n0)): the impacts of this step, from event n0 on
  function after(n0) {
    const ev = car.events, D = car.dmg, n1 = ev.length;
    for (let i = n0; i < n1; i++) {
      const e = ev[i]; if (e.type !== 'impact' || e.free) continue; // (free: past the finish, nothing counts)
      const eff = e.sev * (e.mech === undefined ? 1 : e.mech); if (eff < 0.03) continue;
      if (e.lon < -0.6) { const st = stOf(D.rear, BREAK.tail); if (st) { if (e.lat < 0.35) set('lightTL', st); if (e.lat > -0.35) set('lightTR', st); } }
      if (e.lat < -0.2) { const st = stOf(D.left, BREAK.win); if (st) set('glassSL', st); }
      if (e.lat > 0.2) { const st = stOf(D.right, BREAK.win); if (st) set('glassSR', st); }
      car.wheels.forEach((w, k) => { if (w.dmg >= BREAK.flapWheel || (eff >= BREAK.flapHit && Math.hypot(w.lon - e.lon, w.lat - e.lat) < BREAK.flapNear)) set(FLAPS[k], 2); });
    }
  }
  return { after };
}
