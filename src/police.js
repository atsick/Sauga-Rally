// Police heat (wanted level 0..5), dispatch, and how a chase ends.
//  - heat comes from: a patrol car seeing you speed, hitting traffic hard, ramming or wrecking a police car; it creeps up while a chase runs
//  - the heat level decides how many cars chase you (level 1 = one car ... level 5 = five, and a roadblock ahead)
//  - get out of sight of every chaser for a while and the heat cools off (ESCAPED); stop with a cop next to you and you are BUSTED
// Cars and their driving live in traffic.js / chase.js; this file only decides who chases, and talks to the HUD and the sound.
import * as THREE from 'three';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export const POLICE = {
  speedLimit: 29.5,      // m/s (106 km/h): a patrol car in sight of this gets interested
  sightRange: 130,       // m
  sightTime: 0.8,        // s of speeding in sight before the siren goes on
  crashHeat: 0.45,       // hitting a civilian car hard (closing speed above crashSpeed)
  crashSpeed: 5,         // m/s
  copHitHeat: 1.0,       // ramming a police car
  wreckHeat: 0.6,        // putting a police car out of action
  escalate: 0.02,       // heat per second while the chase is close and you are moving
  loseRange: 170,        // m: farther than this from every chaser = out of sight
  loseTime: 7,           // s out of sight before the heat begins to fall
  approachTime: 30,      // s a newly sent car may take to find you before that counts as losing them
  cool: 0.14,            // heat lost per second after that
  bustRange: 9,          // m
  bustSpeed: 3,          // m/s: you have to be (nearly) stopped
  bustTime: 3,           // s
  dispatchFirst: 2.0,    // s between the first alert and the first car turning up
  dispatchGap: [0, 3.0, 2.6, 2.2, 2.0, 1.8], // s between further cars, by level
  riskRate: [0, 1 / 60, 1 / 40, 1 / 25, 1 / 15, 1 / 8], // stars per second a chase gains while a police car is on you, by heat level
  hideKinds: ['junkyard', 'bunker', 'sawmill', 'camp'], // places that are hideouts
  bankRange: 8,          // m beyond the place's clearing that still counts as inside the hideout
  bankSpeed: 10,         // m/s: slower than this inside a hideout ...
  bankTime: 1.5,         // ... for this long, with no police car in sight, banks the stars at risk
};

export function createPolice(o) {
  const { world, car, traffic, hud, audio } = o;
  const P = Object.assign({}, POLICE, o.cfg);
  let heat = 0, enabled = true, state = 'play', lostT = 0, bustT = 0, dispatchT = 0, crashT = 0, clock = 0, settleT = 0, blockers = [], blockDone = false;
  let shownHeat = -1, lastTxt = '', sirenVol = 0, contact = false, approachT = 0;
  const level = () => Math.ceil(heat - 0.001);
  const dist = (T) => Math.hypot(T.A.px - car.px, T.A.pz - car.pz);

  function addHeat(x) {
    if (state !== 'play' || !enabled) return;
    if (heat <= 0) dispatchT = Math.max(dispatchT, P.dispatchFirst);
    heat = clamp(heat + x, 0, 5);
    lostT = 0;
  }
  function alert(T) { // a cop that has seen enough: lights on, after the player
    if (T.disabled || (T.mode === 'chase' && !T.retire)) return;
    T.mode = 'chase'; T.siren = true; T.retire = false; T.block = false; T.dirHold = 0; T.seen = 0;
  }
  traffic.hooks.level = level;
  traffic.hooks.onCrash = (a, b, closing) => {
    if (!enabled || state !== 'play') return;
    if (!a.player && !b.player) return;
    const other = a.player ? b : a;
    if (other.cop) {
      other.hitByPlayer = clock;
      if (closing > 2.5) { addHeat(P.copHitHeat); alert(other); }
    } else if (closing > P.crashSpeed && clock - crashT > 2) { crashT = clock; addHeat(P.crashHeat); }
  };

  // which way along the loop the player is travelling (+1 / -1), for sending cars up behind him
  function travelDir() {
    const r = traffic.playerRoad();
    if (r && r.rok) { const p = traffic.roadAt(traffic.playerS()); const v = car.vx * p.tx + car.vz * p.tz; if (Math.abs(v) > 2) return v > 0 ? 1 : -1; }
    return Math.random() < 0.5 ? 1 : -1;
  }
  function dispatch() {
    const T = traffic.spawnCop({ mode: 'chase', dir: travelDir(), v: 22 });
    return T;
  }
  function makeRoadblock() {
    const dir = travelDir(), s = traffic.playerS() + dir * (360 + 3 * car.speed);
    const out = [];
    for (const side of [-1, 1]) {
      const T = traffic.spawnCop({ mode: 'path', s, dir: 1, v: 0 });
      if (!T) continue;
      const p = traffic.roadAt(s), A = T.A, along = Math.atan2(-p.tx, -p.tz);
      A.px = p.x + p.nx * side * 1.9; A.pz = p.z + p.nz * side * 1.9; A.yaw = along + side * 0.9; A.yawRate = 0; A.vx = A.vz = 0;
      T.mode = 'free'; T.siren = true; T.block = true; T.v = 0; out.push(T);
    }
    return out;
  }
  // ---- stars: bank or push.
  // A chase is worth stars: the usual 1, 2, 3, 5, 10 for the highest heat level it reached, plus a trickle for every second a police car
  // is on you (faster at higher heat). Getting away does NOT bank them: they are 'at risk' until you drive into a hideout (junkyard,
  // bunker, sawmill, the camps) and no police car can see you there. Busted = everything not banked is gone. Saved in the browser.
  const STARS = [0, 1, 2, 3, 5, 10];
  const score = { total: 0, risk: 0, best: 0, escapes: 0, banks: 0 };
  let peak = 0, paid = 0, timeVal = 0, bankT = 0, hideNow = null, seenNow = false, bankMsg = 0, shownKey = '';
  const hideouts = (world.pois || []).filter((p) => P.hideKinds.includes(p.kind));
  for (const p of hideouts) p.hide = true;
  try { if (typeof localStorage !== 'undefined') Object.assign(score, JSON.parse(localStorage.getItem('rally_stars_v1') || '{}')); } catch (e) { /* private mode */ }
  score.risk = Math.max(0, Math.floor(score.risk || 0)); score.banks = score.banks || 0;
  const saveScore = () => { try { if (typeof localStorage !== 'undefined') localStorage.setItem('rally_stars_v1', JSON.stringify(score)); } catch (e) { /* private mode */ } };
  const plural = (n) => n + (n === 1 ? ' star' : ' stars');
  const chaseVal = () => Math.max(0, (STARS[peak] || 0) - paid) + Math.floor(timeVal); // what the chase in progress is worth so far
  const atRisk = () => score.risk + (state === 'play' ? chaseVal() : 0);
  function nearestHideout() {
    let best = null, bd = 1e9;
    for (const p of hideouts) { const d = Math.hypot(p.x - car.px, p.z - car.pz); if (d < bd) { bd = d; best = p; } }
    return best ? { p: best, d: bd } : null;
  }
  // can a police car see the player? chasers within the 'out of sight' range, patrols within their own sight range
  function watched() {
    for (const T of traffic.cops) {
      if (!T.active || T.disabled || T.retire) continue;
      const d = dist(T);
      if (T.mode === 'chase' ? d < P.loseRange : T.mode === 'path' && !T.block ? d < P.sightRange : T.block && d < P.sightRange) return true;
    }
    return false;
  }
  const showScore = () => {
    const n = nearestHideout(), r = atRisk(), key = score.total + '|' + r + '|' + (n ? Math.round(n.d / 10) : 0) + '|' + (hideNow ? 1 : 0) + (seenNow ? 1 : 0) + '|' + score.banks;
    if (key === shownKey) return; shownKey = key;
    if (hud.setStars) hud.setStars(score, r, { hideout: n ? n.p : null, dist: n ? n.d : 0, inside: !!hideNow, seen: seenNow });
  };
  function bank() {
    const won = atRisk();
    if (won <= 0) return;
    score.total += won; score.risk = 0; score.banks++; score.best = Math.max(score.best, score.total);
    paid = STARS[peak] || 0; timeVal = 0; // (a chase still going on starts counting again from here)
    saveScore(); showScore();
    hud.announce('BANKED', '+' + plural(won) + '  ★ ' + score.total + ' safe at ' + hideNow.name, 'good');
  }
  function updateBank(dt, chasing) {
    if (chasing && lostT <= 0) timeVal += P.riskRate[level()] * dt; // only while a police car is on you: hiding far away earns nothing
    const n = nearestHideout();
    hideNow = n && n.d < n.p.r + P.bankRange ? n.p : null;
    seenNow = !!hideNow && watched();
    if (hideNow && atRisk() > 0 && !seenNow && car.speed < P.bankSpeed) { bankT += dt; if (bankT >= P.bankTime) { bank(); bankT = 0; } }
    else bankT = 0;
    showScore();
  }
  function escaped() {
    for (const T of traffic.cops) if (T.mode === 'chase') { T.retire = true; T.siren = false; }
    for (const T of blockers) T.block = false;
    blockers = []; blockDone = false;
    const won = chaseVal();
    score.risk += won; score.escapes++; peak = 0; paid = 0; timeVal = 0;
    saveScore(); showScore();
    hud.announce('ESCAPED', score.risk ? (won ? '+' + plural(won) + '  ·  ' : '') + score.risk + ' at risk: bank them at a hideout' : 'The police lost you', 'good');
  }
  function clearAll() {
    for (const T of traffic.cops) traffic.hide(T);
    blockers = []; blockDone = false;
  }
  function busted() {
    const lost = atRisk(); // (worked out before the state changes: the chase in progress counts)
    state = 'busted'; settleT = 2.4;
    score.risk = 0; peak = 0; paid = 0; timeVal = 0; saveScore(); showScore();
    hud.announce('BUSTED', lost ? 'You lose ' + plural(lost) + ' that were not banked' : 'The police have you', 'bad');
    hud.fade(true);
  }

  function update(dt, ctx) {
    if (!enabled) return;
    clock += dt; crashT = Math.min(crashT, clock);
    const cops = traffic.cops;
    if (state === 'busted') {
      settleT -= dt;
      if (settleT <= 0) { clearAll(); heat = 0; bustT = 0; lostT = 0; contact = false; approachT = 0; state = 'play'; if (o.onBusted) o.onBusted(); hud.fade(false); traffic.patrolsWanted = 0; patrolHold = 40; }
      pushUi(cops, [], 0); return;
    }
    const chasers = cops.filter((T) => T.mode === 'chase' && !T.retire);
    const lvl = level();
    if (chasers.length && lvl > peak) peak = lvl;
    let near0 = Infinity;
    for (const T of chasers) near0 = Math.min(near0, dist(T));
    updateBank(dt, near0 < P.loseRange);

    // 1. patrol cars watch the road
    for (const T of cops) {
      if (T.retire && heat > 0) alert(T);       // new trouble: the ones driving away turn back
      if (T.mode !== 'path' || T.block) continue;
      if (heat > 0) { alert(T); continue; }    // anybody on the radio: every patrol joins in
      const d = dist(T);
      if (d < P.sightRange && car.speed > P.speedLimit) T.seen = (T.seen || 0) + dt; else T.seen = Math.max(0, (T.seen || 0) - dt);
      if (T.seen > P.sightTime) { alert(T); addHeat(0.8); }
    }

    // 2. send cars while the heat wants more of them
    traffic.patrolsWanted = heat > 0 || patrolHold > 0 ? 0 : traffic.cfg.patrols;
    patrolHold = Math.max(0, patrolHold - dt);
    dispatchT -= dt;
    const want = Math.min(lvl, traffic.cfg.cops ? traffic.cfg.cops.length : 0);
    if (heat > 0 && chasers.length < want && dispatchT <= 0 && lostT < P.loseTime) { if (dispatch()) dispatchT = P.dispatchGap[lvl] || 2; else dispatchT = 1; }

    // 3. escalation, and losing them
    let nearest = Infinity;
    for (const T of chasers) nearest = Math.min(nearest, dist(T));
    if (heat > 0) {
      // a car that has only just been sent is still on its way: the heat starts to cool only once somebody has been close (or the chase has dragged on)
      if (!chasers.length) { if (lostT < P.loseTime) { lostT = 0; contact = false; approachT = 0; } else lostT += dt; } // no cars left because they all fell too far behind: keep cooling
      else if (nearest < P.loseRange) { lostT = 0; contact = true; if (nearest < 90 && car.speed > 12) heat = Math.min(5, heat + P.escalate * dt); }
      else if (contact || (approachT += dt) > P.approachTime) lostT += dt;
      if (lostT > P.loseTime) heat = Math.max(0, heat - P.cool * dt);
      if (heat <= 0) { heat = 0; contact = false; approachT = 0; escaped(); }
    }

    // 4. a roadblock at the top level
    if (lvl >= 5 && !blockDone && chasers.length >= 3 && (traffic.playerRoad().rok)) { blockers = makeRoadblock(); blockDone = true; }
    for (const T of blockers.slice()) {
      if (!T.active || !T.block) { blockers.splice(blockers.indexOf(T), 1); continue; }
      const d = dist(T);
      if (d < 45) { T.mode = 'chase'; T.block = false; T.siren = true; blockers.splice(blockers.indexOf(T), 1); } // run past it and it comes after you
    }
    if (lvl < 5) for (const T of blockers) T.block = false;

    // 5. cars knocked out, stuck, or far behind
    for (const T of cops) {
      if (T.mode === 'chase') {
        const A = T.A;
        if (A.dmg.front > 0.88 || A.dmg.front + A.dmg.rear + A.dmg.left + A.dmg.right > 2.3) {
          T.mode = 'free'; T.disabled = true;
          if (clock - (T.hitByPlayer || -99) < 10) addHeat(P.wreckHeat);
        } else if (T.stuckN >= 4 && dist(T) > 100) traffic.hide(T);
        else if (dist(T) > 800) { traffic.hide(T); lostT = Math.max(lostT, P.loseTime); contact = true; } // dropped far behind: as good as lost
      }
      if (T.retire) { // gone once it is far away and out of view
        const d = dist(T);
        let seen = true;
        if (ctx && ctx.camera) { const dx = T.A.px - ctx.camera.position.x, dz = T.A.pz - ctx.camera.position.z, l = Math.hypot(dx, dz) || 1; const f = ctx.camera.getWorldDirection(tmpDir); seen = (dx * f.x + dz * f.z) / l > 0.4; }
        if (d > 600 || (d > 260 && !seen)) traffic.hide(T);
      }
    }

    // 6. busted: stopped with a police car right beside you
    let close = 0;
    for (const T of chasers) if (dist(T) < P.bustRange) close++;
    if (heat > 0 && close && car.speed < P.bustSpeed) bustT += dt; else bustT = Math.max(0, bustT - dt * 2);
    if (bustT >= P.bustTime) { busted(); return; }

    pushUi(cops, chasers, nearest);
  }
  let patrolHold = 0;
  const tmpDir = new THREE.Vector3();

  // heat bar, mission text, map blips, siren sound
  function pushUi(cops, chasers, nearest) {
    if (Math.abs(heat - shownHeat) > 0.004) { hud.setHeat(heat); shownHeat = heat; }
    let l1 = null, l2 = '';
    if (heat > 0) {
      l1 = 'Evade the police.';
      if (state === 'busted') l2 = 'Busted';
      else if (bustT > 0.3) l2 = 'Surrounded - get moving!';
      else if (!chasers.length) l2 = 'Police are on their way';
      else if (lostT > 0.5 && lostT < P.loseTime) l2 = `Out of sight - keep it up (${Math.ceil(P.loseTime - lostT)} s)`;
      else if (lostT >= P.loseTime) l2 = 'They lost you - cooling down';
      else l2 = chasers.length === 1 ? 'A police car is after you' : `${chasers.length} police cars are after you`;
    }
    const txt = l1 ? l1 + '|' + l2 : '';
    if (txt !== lastTxt) { lastTxt = txt; hud.setMission(l1, l2); }
    const blips = [];
    for (const T of cops) if (T.active && T.siren && (T.mode === 'chase' || T.block)) blips.push({ x: T.A.px, z: T.A.pz });
    hud.setBlips(blips);
    let vol = 0;
    for (const T of chasers) vol = Math.max(vol, Math.pow(clamp(1 - dist(T) / 280, 0, 1), 1.4));
    sirenVol += (vol - sirenVol) * 0.2;
    if (audio && audio.siren) audio.siren(sirenVol);
  }

  return {
    get score() { return score; }, get peak() { return peak; }, get atRisk() { return atRisk(); }, get chaseVal() { return chaseVal(); }, hideouts, nearestHideout, watched,
    update,
    get heat() { return heat; },
    get level() { return level(); },
    get state() { return state; },
    get enabled() { return enabled; },
    setHeat(v) { if (!enabled) return; const was = heat; heat = clamp(v, 0, 5); lostT = 0; if (was <= 0 && heat > 0) dispatchT = 0.5; },
    addHeat,
    setEnabled(b) { enabled = !!b; if (!enabled) this.reset(); },
    reset() { clearAll(); heat = 0; state = 'play'; bustT = 0; lostT = 0; contact = false; approachT = 0; dispatchT = 0; shownHeat = -1; lastTxt = ''; hud.fade(false); hud.setHeat(0); hud.setMission(null); hud.setBlips([]); if (audio && audio.siren) audio.siren(0); traffic.patrolsWanted = enabled ? traffic.cfg.patrols : 0; },
    P,
  };
}
