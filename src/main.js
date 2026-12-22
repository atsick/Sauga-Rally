// Game loop, input, chase camera, HUD, effects, tuning panel.
import * as THREE from 'three';
import { createWorld, SURF_NAMES, SURF } from './world.js';
import { createCar, DEFAULTS, HANDLING_CLASSIC } from './car.js';
import { SURF_PARAMS, WEATHER, SURF_C_OLD } from './tire.js';
import { createScene, QUALITY, setSnowShaders } from './scene.js';
import { stepWith, CHARS } from './carchar.js';
import { createCarMesh, BODY_NAMES as ALL_BODIES, TYRE_LOOK } from './carmesh.js';
import { createGlbCarMesh, isGlbCar, glbCredit, glbSuit, ghostGeometry } from './carglb.js';
import { createGhost } from './ghost.js';
import { createCoDriver } from './codriver.js';
import * as CODRIVER_DATA from './codriver_data.js';
const CODRIVER = __RALLY__ ? CODRIVER_DATA : null; // (left out of the open-world build)
import { makePlan, wearK, tyreGrip, tyreById, wxLabel, WINTER } from './weather.js';
import { createHud } from './hud.js';
import { createFx } from './fx.js';
import { createAudio } from './audio.js';
import { createPost } from './post.js';
import { createMenu } from './menu.js';
import { createTraffic } from './traffic.js';
import { createPolice } from './police.js';
import { FLAGS } from './flags.js';
import { createBench } from './bench.js';
import { createMirror } from './mirror.js';
import { STAGES } from './stages.js';
import { rallyIdOf, rallyStages } from './rallies.js'; // (step 91) two rallies: a rally's legs count within its own stages
import { createStageFx } from './stagefx.js';
import { createRally } from './rally.js';
import { createGarage, GARAGE_LAYER } from './garage.js';
import { createMusic } from './music.js';
import { createRadio } from './radio.js';
import { createFaults } from './faults.js';
import { createReplay } from './replay.js';
import { createBreakables } from './breakables.js';
import { createQuarry, buildGate } from './quarry.js';
import { createQuarryGames } from './quarrygames.js';
import { makePaceNotes, createPaceHud, addNotes } from './pacenotes.js';
import { createStageCare } from './stagecare.js';
import { createBreakage } from './breakage.js';
import { createTyres, TYRE, WHEEL_NAMES, WHEEL_SHORT } from './tyres.js';
import { roadEvo, evoLevels, bandAt } from './roadevo.js';
// The same source builds two games (build.mjs): the open-world one, and the rally one (__RALLY__ true): a timed stage on a real route,
// no traffic, no police, no rear-view mirror.
const RALLY = typeof __RALLY__ !== 'undefined' ? __RALLY__ : false;
// the rally game offers its own six rally cars (15 Nov; fewer cars built = quicker loading, less memory)
const BODY_NAMES = RALLY ? ['ridgeN', 'cubN', 'sapphireN', 'trioN', 'solarN', 'savannaN'] : ALL_BODIES; // (28 Nov, step 25: the old procedural rally cars are out of the rally game, only the model cars) // trioN / ridgeN / solarN / savannaN / sapphireN / cubN = the Trio / Ridge / Solar / Savanna / Sapphire / Cub from imported 3D models (steps 19-24, carglb.js)

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

// ---------- setup ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: !FLAGS.post, powerPreference: 'high-performance' });
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.9;
const stageIndex = Math.max(0, Math.min(STAGES.length - 1, Number(params.get('stage')) || 0));
const world = RALLY ? createWorld(11, { stage: STAGES[stageIndex] }) : createWorld(Number(params.get('seed')) || 11);
// WEATHER (16 Nov, Ats: 'truly random: mostly sunny or cloudy, at times rain, very rarely snow'): picked afresh at every page load, so every stage
// of a rally gets its own. About 38 % sunny, 36 % cloudy, 22 % rain (a random strength, drizzle to downpour), 4 % snow. ?weather=sun|cloud|rain|snow
// forces one (the tests do), ?rain=N (the old switch) still forces rain. The open-world game keeps its always-dry look.
const WEATHER_NAMES = { sun: 'Sunny', cloud: 'Cloudy', rain: 'Rain', snow: 'Snow' };
// (15 Nov) every stage now has a FORECAST PLAN (weather.js makePlan): the start weather (as before: 38 / 36 / 22 / 4 %) and the change that
// may come during the stage. In a rally the plan of the next stage is made at the service park (so it can be shown before the tyres are
// chosen) and travels to the next page load inside the rally event; otherwise it is made here. ?wchange=rain|cloud|sun|none forces the change.
const wxPlan = (() => {
  if (!RALLY) return { start: 'sun', rainK: 0.8, alt: null, p: 0 };
  const f = { start: params.get('weather'), change: params.get('wchange') };
  if (params.get('rain')) { f.start = 'rain'; f.rainK = Number(params.get('rain')) || 1; }
  // (a rally in progress wins over the URL switches: the URL keeps them from stage to stage, the forecast shown at the service park must hold)
  // (28 Nov) also before SS1: the plan made for the season chosen on the rally page
  try { const ev = JSON.parse(sessionStorage.getItem('rally_event_v1') || 'null'); const li = rallyStages(STAGES, rallyIdOf(STAGES[stageIndex])).indexOf(STAGES[stageIndex]); if (ev && ev.wx && ev.wxFor === li && ev.next === li && (ev.rally || 'uru') === rallyIdOf(STAGES[stageIndex]) && ev.legs && (ev.legs.length || ev.season)) return ev.wx; } catch (e) { /* no session storage */ }
  try { const rr = JSON.parse(sessionStorage.getItem('rally_race') || 'null'); if (rr && rr.stage === STAGES[stageIndex].id && !f.start) return makePlan({ start: rr.w, rainK: rr.rk || undefined, change: 'none' }); } catch (e) { /* no session storage */ } // (step 117: a shared time is raced in its own weather)
  return makePlan(f);
})();
const weatherKind = wxPlan.start, WINTER_NOW = WINTER[weatherKind]; // (28 Nov) a winter stage: snow / frozen / slush
const snowRoad = WINTER_NOW ? WINTER_NOW.snowRoad : 0; // how much of the road's grip is snow grip
setSnowShaders(!!WINTER_NOW);
world.breakables = createBreakables(); // (step 57: the posts and the tape the car knocks over; filled while the scene and the stage are built)
const sc = createScene(world, renderer);
sc.setWeather(weatherKind, wxPlan.rainK, WINTER_NOW ? { snowG: WINTER_NOW.snowG, snowR: WINTER_NOW.snowR, over: WINTER_NOW.over, fall: weatherKind === 'snow' ? (wxPlan.fall === undefined ? 1 : wxPlan.fall) : 0 } : undefined);
// the weather of the stage as it is now (it may turn during a run: rally.js calls wxSet), and the road wetness the tyres feel: it follows the
// rain up at once but dries slowly once the rain stops
let wxNow = weatherKind, roadWet = sc.wet;
if (RALLY) sc.setSlowDry(true); // (step 76: what you see dries with what the tyres feel: the drying line shows)
function wxSet(kind, rainK, now) {
  wxNow = kind;
  if (sc.snowy) return;
  sc.setWet(kind === 'rain' ? Math.max(0.3, Math.min(1, rainK || 0.8)) : 0, now);
  sc.setOver(kind === 'cloud' || kind === 'rain' ? 0.6 : 0, now);
  if (now) roadWet = sc.wetTarget;
}
// the tyres on the car (rally game): grip through WEATHER.gk, look through TYRE_LOOK (the shader on the tyres)
let tyreId = 'gravel'; try { tyreId = tyreById(localStorage.getItem('rally_tyre') || 'gravel').id; } catch (e) { /* private mode */ }
function setTyre(id) { const T = tyreById(id); tyreId = T.id; TYRE_LOOK.uTread.value = T.tread; TYRE_LOOK.uBand.value.set(T.col); try { localStorage.setItem('rally_tyre', T.id); } catch (e) { /* private mode */ } }
setTyre(tyreId);
const { scene, camera } = sc;
// (step 62) the car drives on the world it is in: the stage, or the old quarry (quarry.js) while inside it; the stage's tunnel gate is
// solid while it is closed
let inQuarry = false, quarry = null, gate = null, qGames = null; // (step 82: qGames = the quarry's bowl laps, drift score, hill climb)
const carWorld = Object.create(world);
carWorld.heightAt = (x, z) => (inQuarry ? quarry.heightAt(x, z) : world.heightAt(x, z));
carWorld.surfaceAt = (x, z) => (inQuarry ? quarry.surfaceAt(x, z) : world.surfaceAt(x, z));
carWorld.collideCircle = (x, z, r, y) => (inQuarry ? quarry.collideCircle(x, z, r, y) : (gate && gate.blocks(x, z, r)) || world.collideCircle(x, z, r, y));
const car = createCar(carWorld);
const P = car.P;
// (2 Dec, step 52b, Ats, with the step-38 game attached: 'the turning is excellent and exactly as I wanted it to be: make sure the newest
// version has the same turning') HANDLING: 'classic' = the car up to step 38, to the last number (the rally standard again, and always the
// open world's); 'planted' = the step 39-47 car: the rear brake valve, the roll damper on the body only, 50 % front drive with the active
// centre diff, the even anti-roll bars, ABS on with cornering ABS, the slide catch and the softer loose-surface tyre curve. The car setup
// page switches (Handling). car.js keeps the planted values as its DEFAULTS (its tests); every one of them is a switch, so 'classic' is exact.
// (3 Dec, step 54) ATS'S SETUP, from his screenshots of the Car setup in the step-38 file he drives 'so much better': the setup he had
// saved in that browser (all the sliders, ABS on, the grip per surface) was the difference all along. It is now the rally game's standard
// (Reset to defaults gives it too); the open world keeps the plain car. The values that differ from the car.js DEFAULTS:
const ATS_SETUP = {
  grip: 1.35, steerAssist: 0.7, steerMaxAngle: 0.55, steerMinAngle: 0.2, steerSpeedRef: 27, steerRate: 2.2,
  steerRateHigh: 1, yawDamp: 1.4, hsGrip: 0.32,
  engineScale: 1.08, awdFront: 0.4, diffLock: 55, brakeTorque: 4800, brakeBias: 0.62,
  lfree: 0.34, kF: 34500, kR: 34500, arbF: 18500, arbR: 26000, rollDamp: 1600, rideF: -0.01, rideR: -0.01, cBump: 2400, cReb: 3600,
  damageScale: 1, abs: true,
};
const ATS_MU = [1.6, 0.86, 0.79, 0.76, 0.85]; // Tarmac, Gravel, Dirt, Grass, Mud (car.js / tire.js: 1.15, 0.8, 0.72, 0.58, 0.4)
const HANDLING = {
  classic: { ...HANDLING_CLASSIC, ...ATS_SETUP, C: SURF_C_OLD }, // (the step-38 car with his setup; ABS on = the step-38 ABS: absCorner 0)
  planted: { brakeValve: DEFAULTS.brakeValve, rollDampBody: DEFAULTS.rollDampBody, awdFront: DEFAULTS.awdFront, awdFrontFast: DEFAULTS.awdFrontFast, arbF: DEFAULTS.arbF, arbR: DEFAULTS.arbR, abs: DEFAULTS.abs, absCorner: DEFAULTS.absCorner, slideDamp: DEFAULTS.slideDamp, C: SURF_PARAMS.map((sp) => sp.C) },
};
const OPEN_WORLD_CAR = { ...HANDLING_CLASSIC, C: SURF_C_OLD };
const TUNED = ['arbF', 'arbR', 'awdFront']; // (setup sliders: a value of the player's own is kept when the handling is switched)
let handling = 'classic';
if (RALLY) try { if (localStorage.getItem('rally_handling') === 'planted') handling = 'planted'; } catch (e) { /* private mode */ }
function applyHandling(m, from) {
  const H = RALLY ? HANDLING[m] : OPEN_WORLD_CAR, F = from ? HANDLING[from] : null; // (step 57 fix: his setup is the rally's only; the open world keeps the plain step-38 car)
  for (const k in H) if (k !== 'C' && !(F && TUNED.includes(k) && P[k] !== F[k])) P[k] = H[k];
  SURF_PARAMS.forEach((sp, i) => { sp.C = H.C[i]; });
}
if (RALLY) { Object.assign(P, ATS_SETUP); SURF_PARAMS.forEach((sp, i) => { sp.mu = ATS_MU[i]; }); } // (step 54: his setup under either handling)
// (19 Dec, step 90, Ats: 'rollovers ... it has to be something significant and huge') rally only: 2.5 x the energy it takes to tip over the
// wheels, from 45 km/h up (car.js rollMinV), or a body spinning at 2.2 rad/s in the air. Measured by tools/roll90.mjs: hard cornering on
// tarmac or gravel never; off the road at 60-140 km/h into the ditch, sideways off at 75+, sideways into a low boulder at 60: it goes over.
if (RALLY) { P.rollOver = 2.5; P.rollAirW = 2.2; }
applyHandling(handling);
let carChar = true; try { carChar = localStorage.getItem('rally_carchar') !== '0'; } catch (e) { /* private mode */ } // (step 116)
let carMesh = null, bodyName = RALLY ? BODY_NAMES[0] : 'rally';
const bodyMeshes = {}; // each body is built once and then only shown or hidden (swapping cars would otherwise build, and leak, a mesh every time)
const showMesh = (m, v) => { m.root.visible = v; for (const w of m.wheels) w.group.visible = v; };
function buildBody(name) {
  if (!bodyMeshes[name]) { const m = __RALLY__ && isGlbCar(name) ? createGlbCarMesh({ body: name, rallyKit: RALLY }) : createCarMesh({ body: name, rallyKit: RALLY, plate: RALLY ? 'random' : undefined }); if (FLAGS.carlod) { const sm = (n) => { if (n.isMesh) { if (!n.geometry.boundingSphere) n.geometry.computeBoundingSphere(); if (n.geometry.boundingSphere.radius < 0.1) n.castShadow = false; } }; m.root.traverse(sm); for (const w of m.wheels) w.group.traverse(sm); } scene.add(m.root); for (const w of m.wheels) scene.add(w.group); if (RALLY) { m.root.traverse((o) => o.layers.enable(GARAGE_LAYER)); for (const w of m.wheels) w.group.traverse((o) => o.layers.enable(GARAGE_LAYER)); } showMesh(m, false); bodyMeshes[name] = m; }
  return bodyMeshes[name];
}
var audioReady = false; // (the first car is set before the sound exists)
// (step 65) THE GROUND AS DRAWN under a tyre (the model cars stand their wheels on it, carglb.js): scene.js groundAt, i.e. without the
// +-3.5 cm noise car.js adds to the gravel for its feel, and on the drawn road / strip / terrain. In the quarry: its own ground.
function drawnGround(x, z) {
  return inQuarry ? quarry.heightAt(x, z) : sc.groundAt(x, z);
}
function setBody(name, noSave) {
  if (!BODY_NAMES.includes(name)) name = RALLY ? BODY_NAMES[0] : 'rally';
  if (carMesh) { showMesh(carMesh, false); if (carMesh.setLivery) carMesh.setLivery(false); }
  bodyName = name;
  carMesh = buildBody(name);
  if (carMesh.setLivery) carMesh.setLivery(true); // (step 77: the driven car's livery at 2048)
  if (RALLY && carMesh.setGround) carMesh.setGround(drawnGround);
  if (audioReady) audio.setCar(name, car.P.redline); // (29 Nov) each car sounds like itself
  showMesh(carMesh, true);
  if (!noSave) try { localStorage.setItem('rally_body', name); } catch (e) { /* private mode */ }
}
{
  let b = params.get('car');
  if (!b) { try { b = localStorage.getItem('rally_body'); } catch (e) { b = null; } }
  setBody(b || (RALLY ? BODY_NAMES[0] : 'muscle'));
}
const fx = createFx(scene);
const post = createPost(renderer, scene, camera);
addEventListener('resize', () => post.resize());
// rear-view mirror (X, or Esc menu > Camera): on unless switched off; remembered in the browser
const mirror = createMirror({ renderer, scene, sc, car });
{ let v = null; try { v = localStorage.getItem('rally_mirror'); } catch (e) { v = null; } mirror.setEnabled(RALLY ? false : FLAGS.mirror === null ? v !== '0' : FLAGS.mirror); }
function setMirror(v) { mirror.setEnabled(v); try { localStorage.setItem('rally_mirror', v ? '1' : '0'); } catch (e) { /* private mode */ } }
let manualQ = false; // a quality the player picked is never auto-lowered
function applyQuality(name, manual, noSave) {
  if (manual) manualQ = true;
  if (!noSave) try { const o = JSON.parse(localStorage.getItem('rally_tune_v1') || '{}'); o.quality = name; localStorage.setItem('rally_tune_v1', JSON.stringify(o)); } catch (e) { /* private mode */ }
  sc.setQuality(name);
  post.setQuality(name, QUALITY[name].pixelRatio);
  mirror.setQuality(name);
  sc.prime(camera.position.x, camera.position.z);
}
const audio = createAudio();
audio.setCar(bodyName, car.P.redline); audioReady = true;
// (20 Nov) garage-punk loop in the rally menus; 'rally_music' = '0' turns it off (Settings > Sound)
const music = RALLY ? createMusic(audio) : null;
let musicOn = true; try { musicOn = localStorage.getItem('rally_music') !== '0'; } catch (e) { /* private mode */ }
function setMusic(v) { musicOn = v; try { localStorage.setItem('rally_music', v ? '1' : '0'); } catch (e) { /* private mode */ } }
// (step 41) pace notes on screen, made from this stage's road (pacenotes.js); 'rally_pace' = '0' turns them off (Esc > Settings > Camera)
const paceNotes = RALLY && world.stage ? makePaceNotes(world, world.stage.startS || 0, world.stage.finishS) : null;
const paceHud = paceNotes ? createPaceHud() : null;
let paceOn = true; try { paceOn = localStorage.getItem('rally_pace') !== '0'; } catch (e) { /* private mode */ }
function setPace(v) { paceOn = v; try { localStorage.setItem('rally_pace', v ? '1' : '0'); } catch (e) { /* private mode */ } }
// (step 40) the radio: five online stations (radio.js) or the garage loop; in the menus at full volume, on the stage as he sets it
const radio = RALLY ? createRadio() : null;
let radioStage = 'quiet', radioVol = 0.8;
try { radioStage = localStorage.getItem('rally_radio_stage') || 'quiet'; radioVol = Number(localStorage.getItem('rally_radio_vol') || 0.8); } catch (e) { /* private mode */ }
function setRadioStage(v) { radioStage = v; try { localStorage.setItem('rally_radio_stage', v); } catch (e) { /* private mode */ } }
function setRadioVol(v) { radioVol = v; try { localStorage.setItem('rally_radio_vol', String(v)); } catch (e) { /* private mode */ } }
const radioToast = document.createElement('div');
radioToast.style.cssText = 'position:fixed;left:50%;bottom:34px;transform:translateX(-50%);z-index:60;padding:7px 16px;border-radius:8px;background:rgba(10,14,20,.82);color:#fff;font:600 15px Barlow,system-ui,sans-serif;pointer-events:none;opacity:0;transition:opacity .3s';
document.body.appendChild(radioToast);
let toastT = 0;
const RADIO_STATE = { connecting: 'tuning in…', playing: '', click: 'click or press a key to start the sound', failed: 'no signal: the garage loop instead', off: '' };
function radioSay() { if (!radio) return; const st = RADIO_STATE[radio.state] || ''; radioToast.textContent = '\u266A ' + radio.label() + (st ? ' · ' + st : '') + '   (P: next station)'; radioToast.style.opacity = '1'; clearTimeout(toastT); toastT = setTimeout(() => (radioToast.style.opacity = '0'), 3500); }
if (radio) radio.onChange(() => { if (toastT) radioSay(); try { menu.refresh(); } catch (e) { /* the menu is made later */ } });
addEventListener('pointerdown', () => audio.start()); // (browsers only allow sound after a click or a key; the menus are mostly clicked)
// traffic on the loop road (?traffic=0 turns it off, ?traffic=N sets how many cars)
const trafficN = params.get('traffic') === null ? undefined : Number(params.get('traffic'));
const traffic = RALLY || trafficN === 0 ? null : createTraffic({ world, scene, car, fx, bodyNames: BODY_NAMES, makeMesh: (name, opts) => createCarMesh(Object.assign({ body: name }, opts)), spawnDebris, cfg: trafficN ? { count: trafficN } : undefined });

// ---------- tuning panel ----------
const DEF = JSON.parse(JSON.stringify({ P: { ...P, surf: undefined }, mu: SURF_PARAMS.map((s) => s.mu) }));
const SLIDERS = [
  ['Handling', null],
  ['Grip, all surfaces', 'grip', 0.6, 1.6, 0.01],
  ['Steering assist (counter-steer)', 'steerAssist', 0, 1, 0.01],
  ['Steering lock, low speed (rad)', 'steerMaxAngle', 0.3, 0.8, 0.01],
  ['Steering lock, high speed (rad)', 'steerMinAngle', 0.03, 0.4, 0.01],
  ['Speed where lock shrinks (m/s)', 'steerSpeedRef', 8, 50, 1],
  ['Steering key speed', 'steerRate', 1, 8, 0.1],
  ['High speed (fades in above about 80 km/h)', null],
  ['Steering key speed at high speed (x)', 'steerRateHigh', 0.3, 1.2, 0.01],
  ['Yaw stability (anti-spin)', 'yawDamp', 0, 4, 0.05],
  ['Extra grip at high speed', 'hsGrip', 0, 0.6, 0.01],
  ['Drivetrain and brakes', null],
  ['Engine power', 'engineScale', 0.5, 2, 0.01],
  ['AWD front torque share', 'awdFront', 0, 1, 0.01],
  ['Diff lock (Nm per rad/s)', 'diffLock', 0, 300, 5],
  ['Brake strength (Nm)', 'brakeTorque', 2000, 7000, 100],
  ['Brake bias to front', 'brakeBias', 0.4, 0.8, 0.01],
  ['Suspension', null],
  ['Ride height: spring length (m)', 'lfree', 0.28, 0.42, 0.005],
  ['Front spring (N/m)', 'kF', 15000, 60000, 500],
  ['Rear spring (N/m)', 'kR', 15000, 60000, 500],
  ['Front anti-roll', 'arbF', 0, 60000, 500],
  ['Rear anti-roll', 'arbR', 0, 60000, 500],
  ['Roll damper (per axle)', 'rollDamp', 0, 5000, 100],
  ['Ride height front (m, +/-)', 'rideF', -0.05, 0.06, 0.005],
  ['Ride height rear (m, +/-)', 'rideR', -0.05, 0.06, 0.005],
  ['Damper, compression', 'cBump', 800, 6000, 100],
  ['Damper, rebound', 'cReb', 800, 8000, 100],
  ['Damage', null],
  ['Damage amount', 'damageScale', 0, 3, 0.05],
];
const panel = $('tune');
const ui = { rows: [], saved: {} };
try { ui.saved = JSON.parse(localStorage.getItem('rally_tune_v1') || '{}'); } catch (e) { ui.saved = {}; }
// (3 Dec, step 53, Ats: the step-37/38 files 'stay on the road, amazing', the GitHub version 'awful', and step 52b 'did not change anything',
// though the car code is now the step-38 one to the digit (test/handling38.test.mjs) and the whole game drives the same line on the same
// keys (test/ab38.mjs). What is left is what the browser keeps: the car setup saved by the game (sliders, tyre grip per surface, ABS, drive),
// kept apart for each address (the GitHub link has its own, the downloaded files share another), so the GitHub link brought back whatever was
// set there while the car was sliding. ONCE, in the rally game: a car setup saved before this version is put aside (rally_tune_before53)
// and the car starts from the standard setup; the picture quality, the time of day and the police choice stay.
// (step 54: once more for a setup saved by step 53, whose standard was the plain car: the standard is his setup now)
if (RALLY && ui.saved && ui.saved.P && (ui.saved.rev || 0) < 54) {
  try { localStorage.setItem((ui.saved.rev || 0) < 53 ? 'rally_tune_before53' : 'rally_tune_before54', JSON.stringify(ui.saved)); } catch (e) { /* private mode */ }
  const o = ui.saved; ui.saved = { rev: 54, quality: o.quality, hour: o.hour, hourSet: o.hourSet, police: o.police };
  try { localStorage.setItem('rally_tune_v1', JSON.stringify(ui.saved)); } catch (e) { /* private mode */ }
}
let hourSet = false;
function save() {
  const o = { rev: 54, P: {}, mu: SURF_PARAMS.map((s) => s.mu), drive: P.drive, abs: P.abs, hour: sc.state.hour, hourSet, quality: sc.quality, police: police ? police.enabled : true };
  for (const s of SLIDERS) if (s[1]) o.P[s[1]] = P[s[1]];
  try { localStorage.setItem('rally_tune_v1', JSON.stringify(o)); } catch (e) { /* private mode */ }
  return o;
}
function addHeader(text) { const h = document.createElement('h4'); h.textContent = text; panel.appendChild(h); }
function addSlider(label, get, set, min, max, step, fmtFn) {
  const row = document.createElement('label');
  const name = document.createElement('span'); name.textContent = label;
  const val = document.createElement('b');
  const inp = document.createElement('input'); inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step;
  const fmt = fmtFn || ((v) => (step < 0.1 ? v.toFixed(2) : step < 1 ? v.toFixed(1) : String(Math.round(v))));
  inp.value = get(); val.textContent = fmt(Number(inp.value));
  inp.addEventListener('input', () => { set(Number(inp.value)); val.textContent = fmt(Number(inp.value)); save(); });
  inp.addEventListener('keydown', (e) => { if (e.code !== 'Escape') e.stopPropagation(); }); // (Esc still closes the menu with a slider in hand)
  row.append(name, val, inp);
  panel.appendChild(row);
  ui.rows.push({ inp, val, get, fmt });
}
function addSelect(label, options, get, set) {
  const row = document.createElement('label');
  const name = document.createElement('span'); name.textContent = label;
  const sel = document.createElement('select');
  for (const o of options) { const op = document.createElement('option'); op.value = o; op.textContent = o; sel.appendChild(op); }
  sel.value = get();
  sel.addEventListener('change', () => { set(sel.value); save(); sel.blur(); });
  row.append(name, sel);
  panel.appendChild(row);
  ui.rows.push({ sel, get });
}
function addCheck(label, get, set) {
  const row = document.createElement('label');
  const name = document.createElement('span'); name.textContent = label;
  const c = document.createElement('input'); c.type = 'checkbox'; c.checked = get();
  c.addEventListener('change', () => { set(c.checked); save(); c.blur(); });
  row.append(name, c);
  panel.appendChild(row);
  ui.rows.push({ chk: c, get });
}
// one-click starting points for the High speed section; Original is the handling as it always was
const HS_PRESETS = {
  Original: { steerMinAngle: DEF.P.steerMinAngle, steerRateHigh: DEF.P.steerRateHigh, yawDamp: DEF.P.yawDamp, hsGrip: DEF.P.hsGrip },
  Light: { steerMinAngle: 0.15, steerRateHigh: 0.85, yawDamp: 1.0, hsGrip: 0.1 },
  Calm: { steerMinAngle: 0.12, steerRateHigh: 0.7, yawDamp: 1.5, hsGrip: 0.2 },
};
function addPresetRow() {
  const b = document.createElement('div'); b.className = 'btns';
  for (const [name, vals] of Object.entries(HS_PRESETS)) {
    const btn = document.createElement('button'); btn.textContent = name;
    btn.onclick = () => { const top = panel.scrollTop; Object.assign(P, vals); save(); buildPanel(); panel.scrollTop = top; };
    b.appendChild(btn);
  }
  panel.appendChild(b);
}
function applySaved() {
  const s = ui.saved;
  if (!s || !s.P) return;
  // (28 Nov, step 27) anti-roll bars still at an old standard value take the new standard ones; (step 40) so does the old 40 % front drive;
  // (step 46) and the step-27 bars 33000 / 23500 (rally game only: the open world keeps them)
  // (step 52b) in the rally a standard value of either handling (classic / planted) takes the standard of the one now chosen
  const OLD = RALLY ? { arbF: [9000, 33000, 28000], arbR: [5000, 23500, 30000], awdFront: [0.4, 0.5] } : { arbF: [9000], arbR: [5000], awdFront: [0.4] };
  for (const k in s.P) if (k in P && !(k in OLD && OLD[k].includes(s.P[k]))) P[k] = s.P[k];
  if (s.mu) s.mu.forEach((m, i) => { if (SURF_PARAMS[i]) SURF_PARAMS[i].mu = m; });
  if (s.drive) P.drive = s.drive;
  // (step 45: a setup saved before it had ABS off as the old standard: it takes the new one, ABS on; step 52b: in the classic handling a setup
  // saved in steps 45-51 had ABS on as the planted standard: it takes the classic one, off; a choice saved since, or up to step 38, stays)
  const rev = s.rev || 0;
  if (typeof s.abs === 'boolean' && (!RALLY || (handling === 'planted' ? rev >= 45 : rev < 45 || rev >= 52))) P.abs = s.abs;
}
applySaved();
// (step 104) the setup a run is driven with: 'boost' = more grip or power, or less damage, than the standard car (such a run is no record),
// 'own' = other values changed, 'std' = the standard car
function setupKind() {
  if (['grip', 'hsGrip', 'engineScale'].some((k) => P[k] > DEF.P[k] + 1e-6) || P.damageScale < DEF.P.damageScale - 1e-6 || SURF_PARAMS.some((sp, i) => sp.mu > DEF.mu[i] + 1e-6)) return 'boost';
  return SLIDERS.some((q) => q[1] && Math.abs(P[q[1]] - DEF.P[q[1]]) > 1e-6) || SURF_PARAMS.some((sp, i) => Math.abs(sp.mu - DEF.mu[i]) > 1e-6) || P.drive !== DEF.P.drive || P.abs !== DEF.P.abs ? 'own' : 'std';
}
function setHandling(m) {
  if (!RALLY || !HANDLING[m] || m === handling) return;
  applyHandling(m, handling); handling = m;
  for (const k in HANDLING[m]) if (k !== 'C') DEF.P[k] = HANDLING[m][k]; // (Reset in the setup: this handling's standard)
  try { localStorage.setItem('rally_handling', m); } catch (e) { /* private mode */ }
  save(); if (typeof buildPanel === 'function') buildPanel();
}
// (28 Nov, step 26, Ats: 'the handling editor is too detailed for a regular user') SIMPLE car setup: a few controls in plain words over the
// same values the full list sets (so both always agree), and starting points for the surface; 'Advanced' shows the full list as before
let tuneMode = 'simple'; try { tuneMode = localStorage.getItem('rally_tune_mode') === 'advanced' ? 'advanced' : 'simple'; } catch (e) { /* private mode */ }
const SIMPLE_PRESETS = {
  Standard: {},
  Gravel: { lfree: 0.37, kF: 26000, kR: 23500, cBump: 2100, cReb: 3200, steerRate: 2.8, brakeBias: 0.6 },
  Tarmac: { lfree: 0.31, kF: 38000, kR: 34000, cBump: 2900, cReb: 4300, steerRate: 3.3, brakeBias: 0.64 },
  Snow: { lfree: 0.38, kF: 24000, kR: 21500, cBump: 2000, cReb: 3000, steerRate: 2.3, yawDamp: 1.0, brakeBias: 0.58 },
};
function addTitleRow() {
  const t = document.createElement('div'); t.className = 'ttl'; t.innerHTML = 'Car setup <small>(T to hide)</small>'; panel.appendChild(t);
  const b = document.createElement('div'); b.className = 'btns';
  for (const m of ['simple', 'advanced']) {
    const x = document.createElement('button'); x.textContent = m === 'simple' ? 'Simple' : 'Advanced';
    if (m === tuneMode) x.style.cssText = 'background:#f2c14e;color:#111;font-weight:bold';
    x.onclick = () => { tuneMode = m; try { localStorage.setItem('rally_tune_mode', m); } catch (e) { /* private mode */ } buildPanel(); };
    b.appendChild(x);
  }
  b.style.margin = '6px 0 10px'; panel.appendChild(b);
}
function buildSimple() {
  addHeader('Starting points');
  const b = document.createElement('div'); b.className = 'btns';
  for (const [name, vals] of Object.entries(SIMPLE_PRESETS)) {
    const x = document.createElement('button'); x.textContent = name;
    x.onclick = () => { for (const k of ['lfree', 'rideF', 'rideR', 'kF', 'kR', 'cBump', 'cReb', 'steerRate', 'brakeBias', 'yawDamp']) P[k] = DEF.P[k]; Object.assign(P, vals); save(); buildPanel(); };
    b.appendChild(x);
  }
  b.style.margin = '4px 0 8px'; panel.appendChild(b);
  const pct = (v, d) => (v === d ? 'standard' : (v > d ? '+' : '') + Math.round((v / d - 1) * 100) + ' %');
  addHeader('Car');
  if (RALLY) addCheck('Each car drives its own way (off: all like the Nitsubishi)', () => carChar, (v) => { carChar = v; try { localStorage.setItem('rally_carchar', v ? '1' : '0'); } catch (e) { /* private mode */ } if (rally) rally.refresh(); });
  addSlider('Ride height, all round', () => P.lfree, (v) => (P.lfree = v), 0.28, 0.42, 0.005, (v) => { const cm = Math.round((v - DEF.P.lfree) * 100); return cm === 0 ? 'standard' : (cm > 0 ? '+' : '') + cm + ' cm'; });
  const cmF = (v) => { const cm = Math.round(v * 100); return cm === 0 ? 'standard' : (cm > 0 ? '+' : '') + cm + ' cm'; };
  addSlider('Ride height front', () => P.rideF, (v) => (P.rideF = v), -0.05, 0.06, 0.005, cmF);
  addSlider('Ride height rear', () => P.rideR, (v) => (P.rideR = v), -0.05, 0.06, 0.005, cmF);
  addSlider('Front suspension: soft - stiff', () => P.kF, (v) => { P.kF = v; }, 15000, 60000, 500, (v) => pct(v, DEF.P.kF));
  addSlider('Rear suspension: soft - stiff', () => P.kR, (v) => { P.kR = v; }, 15000, 60000, 500, (v) => pct(v, DEF.P.kR));
  addSlider('Steering: calm - quick', () => P.steerRate, (v) => (P.steerRate = v), 1.5, 5, 0.1, (v) => pct(v, DEF.P.steerRate));
  addSlider('Tyre grip: hard - easy', () => P.grip, (v) => (P.grip = v), 1, 1.6, 0.01, (v) => (Math.abs(v - DEF.P.grip) < 0.006 ? 'standard' : pct(v, DEF.P.grip) + (v > DEF.P.grip ? ' (boosted)' : ' (harder)'))); // (step 46: more grip on every surface; the rivals' times do not change)
  addSlider('Stability at speed (anti-spin)', () => P.yawDamp, (v) => (P.yawDamp = v), 0, 3, 0.05, (v) => (v < 0.05 ? 'off' : v < 1 ? 'light' : v < 2 ? 'medium' : 'strong'));
  addSlider('Engine power', () => P.engineScale, (v) => (P.engineScale = v), 0.6, 1.4, 0.01, (v) => pct(v, DEF.P.engineScale));
  addSlider('Brakes: strength', () => P.brakeTorque, (v) => (P.brakeTorque = v), 2500, 6500, 100, (v) => pct(v, DEF.P.brakeTorque));
  addSlider('Brakes: rear - front', () => P.brakeBias, (v) => (P.brakeBias = v), 0.45, 0.75, 0.01, (v) => Math.round(v * 100) + ' % front');
  addSelect('Drive', ['AWD', 'FWD', 'RWD'], () => P.drive, (v) => (P.drive = v));
  addCheck('ABS', () => P.abs, (v) => (P.abs = v));
  const r = document.createElement('div'); r.className = 'btns';
  const reset = document.createElement('button'); reset.textContent = 'Back to standard';
  reset.onclick = () => { for (const k in DEF.P) if (DEF.P[k] !== undefined) P[k] = JSON.parse(JSON.stringify(DEF.P[k])); DEF.mu.forEach((m, i) => (SURF_PARAMS[i].mu = m)); save(); buildPanel(); };
  r.appendChild(reset); panel.appendChild(r);
  const n = document.createElement('div'); n.style.cssText = 'opacity:.65;font-size:12px;margin-top:6px'; n.textContent = 'Advanced: every value (grip, steering lock, springs, dampers, anti-roll bars, differential ...).'; panel.appendChild(n);
}
function buildPanel() {
  panel.innerHTML = '';
  ui.rows.length = 0;
  addTitleRow();
  if (tuneMode === 'simple') { buildSimple(); return; }
  addSelect('Drivetrain', ['FWD', 'RWD', 'AWD'], () => P.drive, (v) => (P.drive = v));
  addCheck('ABS', () => P.abs, (v) => (P.abs = v));
  for (const s of SLIDERS) {
    if (!s[1]) { addHeader(s[0]); if (s[0].startsWith('High speed')) addPresetRow(); }
    else addSlider(s[0], () => P[s[1]], (v) => (P[s[1]] = v), s[2], s[3], s[4]);
  }
  addHeader('Grip per surface');
  SURF_PARAMS.forEach((sp) => addSlider(sp.name + ' grip', () => sp.mu, (v) => (sp.mu = v), 0.2, 1.6, 0.01));
  addHeader('World');
  addSlider('Time of day (hour)', () => sc.state.hour, (v) => { hourSet = true; sc.setTimeOfDay(v); }, 0, 24, 0.25);
  addSelect('Graphics quality', ['low', 'medium', 'high'], () => sc.quality, (v) => applyQuality(v));
  if (police) addCheck('Police patrols and chases', () => police.enabled, (v) => police.setEnabled(v));
  const b = document.createElement('div'); b.className = 'btns';
  const copy = document.createElement('button'); copy.textContent = 'Copy my settings';
  copy.onclick = () => {
    const txt = JSON.stringify(save(), null, 1);
    (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => (copy.textContent = 'Copied!'), () => { window.prompt('Copy these settings:', txt); });
    setTimeout(() => (copy.textContent = 'Copy my settings'), 1500);
  };
  const reset = document.createElement('button'); reset.textContent = 'Reset to defaults';
  reset.onclick = () => {
    for (const k in DEF.P) if (DEF.P[k] !== undefined) P[k] = JSON.parse(JSON.stringify(DEF.P[k]));
    DEF.mu.forEach((m, i) => (SURF_PARAMS[i].mu = m));
    try { localStorage.removeItem('rally_tune_v1'); } catch (e) { /* ignore */ }
    buildPanel();
  };
  b.append(copy, reset);
  panel.appendChild(b);
}

// ---------- input ----------
const input = { up: false, down: false, left: false, right: false, hand: false };
const KEYMAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'hand' };
let paused = false, camMode = 0, helpShown = true;
let menuPaused = false, photo = false, lookBack = false, orbitKey = 0;
addEventListener('keydown', (e) => {
  audio.start();
  if (replay && replay.playing) { replay.key(e.code); e.preventDefault(); return; } // (step 52: the replay's own keys)
  if (e.code === 'Escape') { if (rally && rally.closePreview()) { e.preventDefault(); return; } if (hudUI.mapOpen) hudUI.openMap(false); else if (photo) photo = false; else menu.toggle(); e.preventDefault(); return; }
  if (menu.isOpen) { if (!(e.target && e.target.tagName === 'INPUT') && menu.key(e.code)) e.preventDefault(); return; }
  if (e.code === 'KeyM' && !e.repeat) { if (!hudUI.mapOpen && rally && rally.mapKey()) return; hudUI.openMap(!hudUI.mapOpen); return; } // (rally menus: M shows the map of the stage on the page)
  if (hudUI.mapOpen) return;
  if (rally && !e.repeat && rally.key(e.code)) { e.preventDefault(); return; }
  const stageBusy = rally && (rally.state === 'run' || rally.state === 'count' || rally.state === 'free'); // (no car changes in the middle of a run; F repairs at any time)
  if (KEYMAP[e.code]) { input[KEYMAP[e.code]] = true; e.preventDefault(); }
  if (e.code === 'KeyB') lookBack = true;
  if (e.code === 'KeyQ') orbitKey = 1; else if (e.code === 'KeyZ') orbitKey = -1;
  if (e.repeat) return;
  if (e.code === 'KeyR') backOnRoad();
  else if (e.code === 'KeyF') roadsideRepair();
  else if (e.code === 'KeyJ') changeWheel(); // (step 37: change a damaged wheel, standing still, with a spare)
  else if (e.code === 'KeyC') camMode = (camMode + 1) % 3;
  else if (e.code === 'KeyE' && !RALLY) { if (!sc.snowy) sc.setWet(sc.wetTarget > 0.5 ? 0 : 1); } // (rally: the weather comes from the stage's forecast)
  else if (e.code === 'KeyO') { photo = !photo; }
  else if (e.code === 'KeyG') swapCar();
  else if (e.code === 'KeyV' && !stageBusy) { setBody(BODY_NAMES[(BODY_NAMES.indexOf(bodyName) + 1) % BODY_NAMES.length]); carMesh.reset(); carMesh.sync(car); if (rally) rally.refresh(); }
  else if (e.code === 'KeyT') { if (rally && rally.state === 'ready') rally.setup(); else if (rally && (rally.state === 'run' || rally.state === 'count')) hudUI.announce('LOCKED', 'The car setup stays as it is until the finish', 'bad'); else panel.classList.toggle('open'); } // (rally menus: the setup panel docks on the right)
  else if (e.code === 'KeyH') { if (!RALLY) $('help').classList.toggle('hide'); else menu.open('Controls'); } // (rally: the keys are in the menu)
  else if (e.code === 'KeyN') audio.setMuted(!audio.muted);
  else if (e.code === 'KeyP' && radio) { radio.next(e.shiftKey ? -1 : 1); radioSay(); } // (step 40: the next radio station)
  else if (e.code === 'KeyP' && !RALLY) { paused = !paused; $('paused').classList.toggle('hide', !paused); } // (rally game: no P; Esc pauses and opens the menu, where the car and its setup are)
  else if (e.code === 'KeyK') fx.clearSkids();
  else if (e.code === 'KeyX' && !RALLY) { setMirror(!mirror.enabled); swapSay('Rear-view mirror ' + (mirror.enabled ? 'on' : 'off'), 1.4); }
  else if (/^Bracket/.test(e.code) && rally && (rally.state === 'run' || rally.state === 'count')) { /* (step 104: the light stays as the stage has it) */ }
  else if (e.code === 'BracketLeft') { hourSet = true; sc.setTimeOfDay((sc.state.hour + 23) % 24); }
  else if (e.code === 'BracketRight') { hourSet = true; sc.setTimeOfDay((sc.state.hour + 1) % 24); }
  else if (/^Digit[1-4]$/.test(e.code)) { applyQuality(['low', 'medium', 'high', 'ultra'][Number(e.code.slice(5)) - 1], true); }
  if (!RALLY && helpShown && !['KeyH'].includes(e.code)) { helpShown = false; setTimeout(() => $('help').classList.add('hide'), 4000); }
});
addEventListener('keyup', (e) => { if (e.code === 'KeyB') lookBack = false; if ((e.code === 'KeyQ' && orbitKey > 0) || (e.code === 'KeyZ' && orbitKey < 0)) orbitKey = 0; });
// mouse: drag to orbit the camera around the car, wheel to zoom
{
  const cv = $('view'); let dragging = null;
  cv.addEventListener('pointerdown', (e) => { dragging = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => { if (!dragging) return; cam.orbitYaw -= (e.clientX - dragging[0]) * 0.006; cam.orbitPitch = clamp(cam.orbitPitch + (e.clientY - dragging[1]) * 0.004, -0.15, 1.2); dragging = [e.clientX, e.clientY]; cam.lastTouch = performance.now(); });
  cv.addEventListener('pointerup', () => { dragging = null; cam.lastTouch = performance.now(); });
  cv.addEventListener('wheel', (e) => { e.preventDefault(); cam.zoom = clamp(cam.zoom * Math.exp(e.deltaY * 0.001), 0.45, 3); }, { passive: false });
}
addEventListener('keyup', (e) => { if (KEYMAP[e.code]) { input[KEYMAP[e.code]] = false; e.preventDefault(); } });
addEventListener('blur', () => { for (const k in input) input[k] = false; });
window.__input = input; // used by automated tests

function recover() {
  if (inQuarry) { const sp = quarry.spawn; car.reset(sp.x, sp.z, sp.yaw); fx.clearSkids(); return; } // (step 62: R in the quarry: back at the tunnel)
  const tr = world.nearestTrack(car.px, car.pz, 120), rr = world.nearestRoad(car.px, car.pz);
  if (tr && (!rr || tr.d < rr.d)) {
    const T = world.tracks[tr.ti], k = Math.min(tr.k, T.n - 2);
    car.reset(T.x[k], T.z[k], Math.atan2(-(T.x[k + 1] - T.x[k]), -(T.z[k + 1] - T.z[k])));
    fx.clearSkids(); return;
  }
  let r = rr;
  if (!r) { let bd = 1e18, bi = 0; const R0 = world.road; for (let i = 0; i < world.M; i += 2) { const d = (R0.rx[i] - car.px) ** 2 + (R0.rz[i] - car.pz) ** 2; if (d < bd) { bd = d; bi = i; } } r = { idx: bi }; }
  const i = r ? r.idx : 0, rd = world.road;
  const yaw = Math.atan2(-rd.tx[i], -rd.tz[i]);
  car.reset(rd.rx[i], rd.rz[i], yaw);
  fx.clearSkids();
}

// ---------- debris ----------
// (step 63, rally game) a broken part turns about its own middle (it used to turn about its hinge, so a bonnet swung through the road),
// lands on its lowest corner (not its hinge point 12 cm up: parts sank into the road or hung over it), and settles flat on its
// broadest side when it has slowed down, instead of stopping at whatever angle it had. The open world keeps the old pieces.
const debris = [], dBox = new THREE.Box3(), dV = new THREE.Vector3(), dQ = new THREE.Quaternion(), dQ2 = new THREE.Quaternion(), dUp = new THREE.Vector3(0, 1, 0), dDown = new THREE.Vector3(0, -1, 0);
function spawnDebris(mesh, vx, vy, vz) {
  mesh.traverse((n) => { if (n.userData.mirrorOnly) n.visible = false; else n.layers.mask = 1; }); // (a part that came off a far traffic car may have been switched off for distance; its mirror stand-in stays behind)
  let obj = mesh, corners = null, thin = null;
  if (RALLY) {
    const p0 = mesh.position.clone(), q0 = mesh.quaternion.clone(); mesh.position.set(0, 0, 0); mesh.quaternion.identity(); mesh.updateMatrixWorld(true);
    dBox.setFromObject(mesh); mesh.position.copy(p0); mesh.quaternion.copy(q0);
    if (!dBox.isEmpty()) {
      const c = dBox.getCenter(new THREE.Vector3()), h = dBox.getSize(new THREE.Vector3()).multiplyScalar(0.5);
      obj = new THREE.Group(); obj.position.copy(c).applyQuaternion(q0).add(p0); obj.quaternion.copy(q0);
      mesh.position.copy(c).negate(); mesh.quaternion.identity(); obj.add(mesh);
      corners = []; for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) corners.push(new THREE.Vector3(sx * h.x, sy * h.y, sz * h.z));
      thin = h.x <= h.y && h.x <= h.z ? new THREE.Vector3(1, 0, 0) : h.y <= h.z ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
    }
  }
  scene.add(obj);
  debris.push({ mesh: obj, v: new THREE.Vector3(vx, vy, vz), w: new THREE.Vector3((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8), age: 0, corners, thin });
  if (debris.length > 30) { const d = debris.shift(); scene.remove(d.mesh); }
}
function updateDebris(dt) {
  for (let i = debris.length - 1; i >= 0; i--) {
    const d = debris[i];
    d.age += dt;
    d.v.y -= 9.8 * dt;
    d.mesh.position.addScaledVector(d.v, dt);
    if (d.corners) {
      let lo = 1e9; for (const c of d.corners) { dV.copy(c).applyQuaternion(d.mesh.quaternion); if (dV.y < lo) lo = dV.y; }
      const gy = carWorld.heightAt(d.mesh.position.x, d.mesh.position.z), pen = gy - (d.mesh.position.y + lo);
      if (pen > 0) {
        d.mesh.position.y += pen;
        if (d.v.y < -1) d.v.y *= -0.3; else d.v.y = 0;
        d.v.x *= 0.7; d.v.z *= 0.7; d.w.multiplyScalar(0.6);
        if (Math.hypot(d.v.x, d.v.z) < 2.5 && Math.abs(d.v.y) < 1.5) { // slowed down on the ground: tip over onto its broad side
          dV.copy(d.thin).applyQuaternion(d.mesh.quaternion); dQ.setFromUnitVectors(dV, dV.y >= 0 ? dUp : dDown);
          dQ2.identity().slerp(dQ, Math.min(1, dt * 5)); d.mesh.quaternion.premultiply(dQ2); d.w.multiplyScalar(0.5);
        }
      }
    } else {
      const gy = carWorld.heightAt(d.mesh.position.x, d.mesh.position.z) + 0.12;
      if (d.mesh.position.y < gy) {
        d.mesh.position.y = gy;
        if (d.v.y < -1) d.v.y *= -0.3; else d.v.y = 0;
        d.v.x *= 0.7; d.v.z *= 0.7; d.w.multiplyScalar(0.6);
      }
    }
    d.mesh.rotation.x += d.w.x * dt; d.mesh.rotation.y += d.w.y * dt; d.mesh.rotation.z += d.w.z * dt;
    if (d.age > 120) { scene.remove(d.mesh); debris.splice(i, 1); }
  }
}

// ---------- chase camera ----------
const cam = { yaw: car.yaw, shake: 0, fov: 62, init: false, orbitYaw: 0, orbitPitch: 0, zoom: 1, lastTouch: -1e9, back: 0 };
const lookAt = new THREE.Vector3();
const glide = new THREE.Vector3(), glideL = new THREE.Vector3(); // after a car swap the camera slides from the old car to the new one
function updateCamera(dt) {
  const sp = car.speed, fwd = car.u;
  let target = car.yaw;
  if (sp > 3 && fwd > -2) {
    const velYaw = Math.atan2(-car.vx, -car.vz);
    target = car.yaw + angDiff(velYaw, car.yaw) * 0.5 * smooth(sp / 14);
  }
  if (!cam.init) { cam.yaw = target; cam.init = true; }
  cam.yaw += angDiff(target, cam.yaw) * (1 - Math.exp(-dt * 4.5));
  // orbiting: mouse drag, Q / Z keys, photo mode; springs back to the chase view when left alone
  if (orbitKey) { cam.orbitYaw += orbitKey * dt * 1.8; cam.lastTouch = performance.now(); }
  const showcase = !!(rally && rally.showcase);
  if (photo || showcase) { cam.orbitYaw += dt * (photo ? 0.25 : 0.09); cam.lastTouch = performance.now(); }
  if (rally && rally.state === 'count') cam.lastTouch = 0; // (the countdown: the camera swings back behind the car at once)
  if (performance.now() - cam.lastTouch > 2200) { cam.orbitYaw *= Math.exp(-dt * 2.2); cam.orbitPitch *= Math.exp(-dt * 2.2); }
  cam.back += ((lookBack ? 1 : 0) - cam.back) * (1 - Math.exp(-dt * 14));
  const oy = cam.orbitYaw + Math.PI * cam.back;
  const orb = clamp(Math.abs(angDiff(oy, 0)) / 0.6 + cam.orbitPitch * 1.5, 0, 1);
  const vy = cam.yaw + oy;
  const fx_ = -Math.sin(vy), fz_ = -Math.cos(vy);
  const dist = [6.4, 8.6, 4.6][camMode] * cam.zoom * (photo ? 1.15 : showcase ? 1.3 : 1), height = [2.1, 2.8, 1.6][camMode] * Math.sqrt(cam.zoom);
  const pull = (dist + clamp(sp * 0.03, 0, 1.2) * (1 - orb)) * Math.cos(cam.orbitPitch);
  let cx = car.px - fx_ * pull, cz = car.pz - fz_ * pull;
  let cy = car.y + height - 0.4 + Math.sin(cam.orbitPitch) * dist;
  const gy = carWorld.heightAt(cx, cz) + 0.9;
  if (cy < gy) cy = gy;
  cam.shake *= Math.exp(-dt * 6);
  const rough = car.wheels.reduce((a, w) => a + SURF_PARAMS[w.surf].rough, 0) / 4;
  const sh = cam.shake + rough * 0.6 * clamp(sp / 30, 0, 1);
  camera.position.set(cx + (Math.random() - 0.5) * sh, cy + (Math.random() - 0.5) * sh, cz + (Math.random() - 0.5) * sh);
  const ahead = 5 * (1 - orb);
  lookAt.set(car.px + fx_ * ahead, car.y + 0.9 - 0.3 * orb, car.pz + fz_ * ahead);
  camera.lookAt(lookAt);
  if (glide.lengthSq() > 1e-3) { camera.position.add(glide); lookAt.add(glideL); camera.lookAt(lookAt); const k = Math.exp(-dt * 4.5); glide.multiplyScalar(k); glideL.multiplyScalar(k); } else { glide.set(0, 0, 0); glideL.set(0, 0, 0); }
  if (window.__camOverride) { const o = window.__camOverride; camera.position.set(o.pos[0], o.pos[1], o.pos[2]); camera.lookAt(o.target[0], o.target[1], o.target[2]); }
  const fovT = 62 + 15 * smooth(sp / 50);
  cam.fov += (fovT - cam.fov) * (1 - Math.exp(-dt * 3));
  if (Math.abs(camera.fov - cam.fov) > 0.05) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
}

// ---------- effects from physics state ----------
const DUST = [[0.8, 0.8, 0.8], [0.66, 0.6, 0.5], [0.5, 0.38, 0.25], [0.34, 0.44, 0.2], [0.28, 0.2, 0.14]];
const SNOWC = [0.93, 0.95, 0.99], MUDW = [0.56, 0.5, 0.42]; // (step 75: snow powder; the brown spray off a wet gravel road)
const acc = [0, 0, 0, 0], cAcc = [0, 0, 0, 0], sAcc = [0, 0, 0, 0], pAcc = [0, 0, 0, 0], wAcc = [0, 0, 0, 0], dAcc = [0, 0, 0, 0], pudIn = [0, 0, 0, 0];
let engAcc = 0, exAcc = 0, pudSnd = 0;
// (step 75) how much snow lies on the land / on the road (weather.js WINTER): the wheels throw snow there, not grass or gravel
const SNOW_LAND = WINTER_NOW ? WINTER_NOW.snowG : 0, SNOW_ROAD = WINTER_NOW ? WINTER_NOW.snowR : 0;
// (step 28) a light breeze for the stage (1.5-3 m/s, its direction by chance): the gravel dust drifts off the road instead of hanging over it
const WIND = (() => { const a = Math.random() * 6.283, v = 1.5 + Math.random() * 1.5; return [Math.cos(a) * v, Math.sin(a) * v]; })();
// (step 76) ROAD EVOLUTION (roadevo.js): how far the road has evolved for your place in the start order (the scene draws it), and what
// is under each wheel: on the line or off it (gravel: swept clean on the line, loose stones beside it), dirt on the asphalt, the wetness
// (a wet road that is no longer under heavy rain dries along the line first: the cars before you dried it)
const EVO = RALLY ? roadEvo(world) : null, evoWet = [0, 0, 0, 0], evoOut = { on: 1, dirt: 0, wet: 0, wetPlan: false };
let evoPos = 5, evoT = 0;
function roadEvolution(dt) {
  if ((evoT -= dt) <= 0) { evoT = 1; if (rally) evoPos = rally.roadPos; } // (the start order: once a second is plenty)
  const snowy = snowRoad >= 0.5, lv = evoLevels(evoPos, sc.wetTarget), dryK = roadWet > 0.02 && !snowy ? lv.dry : 0;
  sc.setRoadEvo(lv.ruts, snowy ? 0 : lv.dirt, dryK, clamp(roadWet / 0.3, 0, 1));
  let on = 0, dirt = 0, wsum = 0;
  for (let i = 0; i < 4; i++) {
    const W = car.wheels[i]; let o = 0, d = 0;
    const r = EVO && !inQuarry ? world.nearestRoad(W.x, W.z, world.halfW + 0.3) : null;
    if (r) { const lat = r.side * r.d, dl = lat - EVO.lineAt(r.idx, r.t); o = bandAt(dl); if (W.surf === SURF.TARMAC) d = EVO.dirtAt(r.idx, r.t, lat) * (snowy ? 0 : lv.dirt); }
    on += o / 4; dirt += d / 4; evoWet[i] = roadWet * (1 - dryK * o); wsum += evoWet[i] / 4;
  }
  evoOut.on = on; evoOut.dirt = dirt; evoOut.wet = snowRoad >= 1 ? 1 : wsum; evoOut.wetPlan = roadWet > 0.3;
  return evoOut;
}
function emitFx(dt) {
  const sp = car.speed, dry = 1 - 0.85 * clamp(roadWet, 0, 1), fxQ = sc.quality === 'low' ? 0.7 : 1, R = Math.random;
  const fxv = -Math.sin(car.yaw), fzv = -Math.cos(car.yaw), rxv = Math.cos(car.yaw), rzv = -Math.sin(car.yaw); // (forward, right)
  pudSnd -= dt;
  for (let i = 0; i < 4; i++) {
    const W = car.wheels[i];
    // (step 75) snow under this wheel: the land's snow off the road, the road's on it (a frozen / slushy stage has snow in patches)
    const snowK = W.surf >= 3 ? SNOW_LAND : SNOW_ROAD, sn = snowK >= 0.6 || (snowK > 0.25 && R() < snowK);
    const spin = Math.abs(W.slipLong), skidI = W.grounded ? clamp((W.slip - 0.85) / 1.1, 0, 1) : 0;
    if (skidI > 0.06) {
      const vx = car.vx, vz = car.vz, l = Math.hypot(vx, vz) || 1;
      if (!(replay && replay.playing)) fx.skid(i, W.x, W.h + 0.04, W.z, vx / l, vz / l, skidI, snowK >= 0.6 ? 5 : W.surf); // (the replay: the marks are already there; step 75: grey-blue in snow)
    } else fx.endSkid(i);
    if (!W.grounded) { pudIn[i] = 0; continue; }
    if (tyres && tyres.T[i].state === 'rim' && sp > 4 && W.surf === 0 && Math.random() < dt * 30) fx.spark(W.x, W.h + 0.05, W.z, car.vx * 0.5 + (Math.random() - 0.5) * 3, 0.5 + Math.random() * 2, car.vz * 0.5 + (Math.random() - 0.5) * 3); // (step 37: the rim on tarmac)
    const wetK = sn ? 0 : clamp(evoWet[i], 0, 1), loose = W.surf === 1 || W.surf === 2, sf = clamp((sp - 5) / 25, 0, 1);
    let rate = 0, c = sn ? SNOWC : DUST[W.surf], size = 1.2, alpha = 0.3;
    if (W.surf === 0 && !sn) { rate = skidI * 45; size = 1.1; alpha = 0.32 * skidI * (1 - 0.75 * wetK); } // (wet asphalt does not smoke)
    else {
      const base = (W.front ? 0.35 : 1) * clamp(sp / 28, 0, 1) * 16;
      rate = base + skidI * 50; size = 1.4 + skidI * 1.2; alpha = 0.18 + 0.2 * skidI;
      if (sn) alpha *= 1.3;
      else if (W.surf === 3) alpha *= 0.6;
      if (loose && !sn) { alpha *= 0.15 + 0.85 * dry; if (dry < 0.95) { const w = 1 - dry; c = [c[0] + (0.72 - c[0]) * w, c[1] + (0.73 - c[1]) * w, c[2] + (0.75 - c[2]) * w]; } } // (wet gravel throws a grey spray, not dust)
    }
    // (20 Nov) gravel / dirt at speed: a long lingering cloud from the rear wheels and stones flicked out behind the tyres
    // (step 75) and the same in snow (powder: whiter, settles sooner), and a PLUME rising from each rear wheel: kicked up and back, it
    // climbs and spreads; looking into a low sun the whole cloud glows (fx.js)
    const dusty = (loose && dry > 0.3) || sn;
    if ((loose || sn) && sp > 5) {
      const dk = sn ? 1 : dry;
      if (!W.front) {
        cAcc[i] += sf * 9 * dk * fxQ * dt;
        while (cAcc[i] >= 1) {
          cAcc[i] -= 1;
          const k = 1.06 + R() * 0.08, cc = sn ? SNOWC : [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];
          fx.cloud(W.x - fxv * 0.6 + (R() - 0.5) * 0.8, W.h + 0.35, W.z - fzv * 0.6 + (R() - 0.5) * 0.8,
            car.vx * 0.1 + WIND[0] + (R() - 0.5) * 1.6, 0.3 + R() * 0.6, car.vz * 0.1 + WIND[1] + (R() - 0.5) * 1.6,
            cc, 1.9 + R() * 1.2, (sn ? 2.2 : 3.4) + R() * 1.8, (sn ? 0.22 : 0.19 + 0.07 * skidI) * dk); // (step 28: less carried along with the car, drifting off with the wind)
        }
        if (dusty) {
          pAcc[i] += sf * (11 + 10 * skidI) * fxQ * dt;
          while (pAcc[i] >= 1) {
            pAcc[i] -= 1;
            const side = (R() - 0.5) * 1.4, kb = 0.78 + R() * 0.12, cc = sn ? SNOWC : [Math.min(1, c[0] * 1.08), Math.min(1, c[1] * 1.08), Math.min(1, c[2] * 1.06)];
            fx.plume(W.x - fxv * 0.5 + rxv * side * 0.3, W.h + 0.35, W.z - fzv * 0.5 + rzv * side * 0.3,
              car.vx * kb + WIND[0] * 0.4 + rxv * side, 1.5 + R() * 1.9 + spin * 1.5, car.vz * kb + WIND[1] * 0.4 + rzv * side,
              cc, 1.0 + R() * 0.7 + skidI * 0.5, 1.5 + R() * 1.1, (sn ? 0.32 : 0.26 + 0.1 * skidI) * dk);
          }
        }
      }
      sAcc[i] += ((W.front ? 2 : 7) * sf + spin * 18) * fxQ * dt;
      while (sAcc[i] >= 1) {
        sAcc[i] -= 1;
        const kick = 1.5 + R() * 3 + spin * 4, g0 = 0.3 + R() * 0.12;
        const vx = car.vx * 0.35 - fxv * kick + (R() - 0.5) * 2.2, vy = 1.4 + R() * 3.2, vz = car.vz * 0.35 - fzv * kick + (R() - 0.5) * 2.2;
        if (sn) fx.crumb(W.x - fxv * 0.35, W.h + 0.1, W.z - fzv * 0.35, vx, vy, vz); // (step 75: lumps of snow, not stones)
        else fx.stone(W.x - fxv * 0.35, W.h + 0.08, W.z - fzv * 0.35, vx, vy, vz, [g0 * 1.05, g0, g0 * 0.92]);
      }
    }
    // (step 75) WET ROAD (asphalt too): a fine mist hanging behind the tyres and the drops in it, thrown up and back with the car's speed
    if (wetK > 0.06 && sp > 6 && W.surf <= 2) {
      const sw = clamp((sp - 6) / 24, 0, 1), mud = loose ? MUDW : null;
      wAcc[i] += (W.front ? 6 : 18) * sw * wetK * fxQ * dt;
      while (wAcc[i] >= 1) {
        wAcc[i] -= 1;
        const side = (R() - 0.5) * 1.2;
        fx.mist(W.x - fxv * 0.45 + rxv * side * 0.4, W.h + 0.3, W.z - fzv * 0.45 + rzv * side * 0.4, car.vx * 0.55 + rxv * side, 0.5 + R() * 0.9, car.vz * 0.55 + rzv * side,
          0.75 + R() * 0.45 + sw * 0.45, 0.7 + R() * 0.7, (0.07 + 0.07 * sw) * wetK, mud && R() < 0.5 ? [0.7, 0.67, 0.62] : null);
      }
      dAcc[i] += (W.front ? 9 : 24) * sw * wetK * fxQ * dt;
      while (dAcc[i] >= 1) {
        dAcc[i] -= 1;
        const side = (R() - 0.5) * 2.4, back = 0.4 + R() * 1.6;
        fx.drop(W.x - fxv * 0.3, W.h + 0.12, W.z - fzv * 0.3, car.vx * 0.62 - fxv * back + rxv * side, 1.0 + R() * 2.6, car.vz * 0.62 - fzv * back + rzv * side, mud);
      }
    }
    // (step 75) PUDDLES (the same blotches the road shader draws, scene.puddleAt): a wheel going in throws a fan of water both ways, with a
    // splash sound; while it runs through, a steady spray
    if (!sn && W.surf <= 2 && roadWet > 0.05 && !inQuarry) {
      const pk = sc.puddleAt(W.x, W.z, sc.wet), inP = pk > 0.3; // (the shader's uWet is the scene's wetness)
      if (inP && sp > 3) {
        if (!pudIn[i]) {
          const n = Math.round((5 + Math.min(16, sp * 0.6)) * fxQ), up = 1.4 + Math.min(4, sp * 0.12);
          for (let q = 0; q < n; q++) {
            const side = q % 2 ? 1 : -1, out = 1.2 + R() * (1.5 + sp * 0.08);
            fx.drop(W.x + rxv * side * 0.15, W.h + 0.08, W.z + rzv * side * 0.15, car.vx * (0.35 + R() * 0.3) + rxv * side * out, up * (0.6 + R() * 0.7), car.vz * (0.35 + R() * 0.3) + rzv * side * out, loose ? MUDW : null, 0.85);
          }
          for (let q = 0; q < 2; q++) fx.mist(W.x + (R() - 0.5) * 0.6, W.h + 0.2, W.z + (R() - 0.5) * 0.6, car.vx * 0.3 + (R() - 0.5) * 2, 0.8 + R(), car.vz * 0.3 + (R() - 0.5) * 2, 0.8, 0.7, 0.22 * Math.min(1, sp / 15), null);
          if (pudSnd <= 0) { audio.splash(Math.min(0.5, 0.12 + sp / 70)); pudSnd = 0.12; }
          dirtAmt = Math.min(1, dirtAmt + 0.01);
        } else if (R() < dt * 30 * pk) fx.drop(W.x, W.h + 0.08, W.z, car.vx * 0.5 + rxv * (R() - 0.5) * 4, 1 + R() * 2, car.vz * 0.5 + rzv * (R() - 0.5) * 4, loose ? MUDW : null);
      }
      pudIn[i] = inP ? 1 : 0;
    } else pudIn[i] = 0;
    acc[i] += rate * dt;
    while (acc[i] >= 1) {
      acc[i] -= 1;
      const back = 0.3 * clamp(sp / 20, 0, 1);
      fx.dust(W.x + (R() - 0.5) * 0.4, W.h + 0.15, W.z + (R() - 0.5) * 0.4, car.vx * 0.15 + (R() - 0.5) * 1.2 * (1 + back), 0.6 + R() * 0.8, car.vz * 0.15 + (R() - 0.5) * 1.2 * (1 + back), c, size, 1.6 + R() * 0.9, alpha);
      if ((W.surf === 4 || W.surf === 3 || W.surf === 2 || sn) && spin > 0.25 && R() < 0.5) {
        const vx = -fxv * (2 + R() * 4) + (R() - 0.5) * 2, vy = 3 + R() * 4, vz = -fzv * (2 + R() * 4) + (R() - 0.5) * 2;
        if (sn) fx.crumb(W.x, W.h + 0.2, W.z, vx, vy, vz); else fx.clod(W.x, W.h + 0.2, W.z, vx, vy, vz, [c[0] * 0.6, c[1] * 0.6, c[2] * 0.6]);
      }
    }
  }
  // damaged engine: steam, then black smoke
  if (car.smoke.amount > 0) {
    engAcc += (8 + 30 * car.smoke.amount) * dt;
    const f = [-Math.sin(car.yaw), -Math.cos(car.yaw)];
    while (engAcc >= 1) {
      engAcc -= 1;
      const dk = car.smoke.dark;
      const col = dk > 0.2 ? [0.12, 0.12, 0.12] : [0.9, 0.9, 0.92];
      fx.smoke(car.px + f[0] * 1.35, car.y + 0.45, car.pz + f[1] * 1.35, col, 0.9 + dk, 2.2, 0.4 + 0.3 * dk, 1.8);
    }
  }
  // exhaust puffs
  exAcc += (car.thr > 0.5 ? 6 : 1.5) * dt;
  while (exAcc >= 1) {
    exAcc -= 1;
    const f = [-Math.sin(car.yaw), -Math.cos(car.yaw)], r = [Math.cos(car.yaw), -Math.sin(car.yaw)];
    fx.smoke(car.px - f[0] * 2.4 - r[0] * 0.5, car.y - 0.2, car.pz - f[1] * 2.4 - r[1] * 0.5, [0.7, 0.7, 0.72], 0.35, 0.9, 0.1 + 0.1 * car.thr, 0.5);
  }
}

// (29 Nov) how loud the crowd is here (0..1) and which side it is on (-1 left .. 1 right): the people standing near, by the car
const soundState = { rally: '', pod: false, lights: -1 };
const crowdOut = { k: 0, pan: 0 };
function crowdNear() {
  crowdOut.k = 0; crowdOut.pan = 0;
  const spots = stageFx && stageFx.crowdSpots; if (!spots || paused || menuPaused) return crowdOut;
  const rx = Math.cos(car.yaw), rz = -Math.sin(car.yaw);
  let sw = 0, sp = 0;
  for (const c of spots) { const dx = c.x - car.px, dz = c.z - car.pz, d2 = dx * dx + dz * dz; if (d2 > 14400) continue;
    const w = c.n / (1 + d2 / 144), d = Math.sqrt(d2) + 0.1; sw += w; sp += w * (dx * rx + dz * rz) / d; }
  crowdOut.k = Math.min(1, sw / 8); crowdOut.pan = sw > 0 ? sp / sw : 0;
  return crowdOut;
}
// (2 Dec, step 48, his list item 5) a HUGE CRASH puts the car out of the stage (rally.retire: Super Rally in a rally). Two ways: one hit
// that wrecks the car outright (severity, after the stone / thin-tree softening of stagecare.js, 0.7 and up = straight into something
// solid at about 70 km/h), or a hard hit (0.35 and up, about 50 km/h) that leaves two or more wheels' suspension broken (wheel damage
// 0.98+, usually from earlier crashes not repaired with F). Everything less is still driven on, or fixed with F for +60 s.
// (3 Dec, step 55, Ats: 'it retires too much; I may crash hard into trees too, but make it less retire-y') the lines raised: one hit
// that wrecks the car outright from 0.98 (car.js caps the severity at 1: square into a big trunk or a wall at about 84 km/h; was 0.7,
// about 70), or a hit from 0.6 (about 65 km/h; was 0.35) with THREE or more wheels' suspension broken (was two). Under that: drive on, or
// F (+60 s). A glancing hit, a thin tree, a small stone count less (stagecare.js), so most crashes are now driven on.
const WRECK = { hit: 0.98, sus: 0.6, wheel: 0.98, wheels: 3 };
function wreckCheck(e) {
  if (!rally || rally.state !== 'run' || rally.retired || !rally.retire) return;
  const eff = e.sev * (e.mech === undefined ? 1 : e.mech);
  if (faults) faults.impact(eff, e.lon, e.lat); // (step 49: the crashes that can lead to mechanical trouble later)
  const broken = car.wheels.filter((w) => w.dmg >= WRECK.wheel).length;
  if (eff < WRECK.sus || (eff < WRECK.hit && broken < WRECK.wheels)) return;
  const what = e.land ? 'the ground from high up' : e.bank ? 'a steep bank' : e.kind === 1 ? 'a tree' : e.kind === 3 ? 'a building' : e.rock ? 'a boulder' : 'a post or a rail', kmh = Math.round(e.speed * 3.6); // (step 70: landings and banks)
  rally.retire((eff >= WRECK.hit ? 'into ' + what + ' at ' + kmh + ' km/h' : 'the suspension broken: ' + what + ' at ' + kmh + ' km/h'));
}
function handleEvents() {
  const ev = car.events;
  for (const e of ev) {
    if (e.type === 'impact') {
      wreckCheck(e);
      const f = [-Math.sin(car.yaw), -Math.cos(car.yaw)], r = [Math.cos(car.yaw), -Math.sin(car.yaw)];
      const x = car.px + f[0] * e.lon + r[0] * e.lat, z = car.pz + f[1] * e.lon + r[1] * e.lat;
      const n = Math.min(24, 4 + Math.floor(e.speed * 1.6));
      for (let k = 0; k < n; k++) fx.spark(x, car.y - 0.1, z, (Math.random() - 0.5) * 8 + car.vx * 0.3, 1 + Math.random() * 5, (Math.random() - 0.5) * 8 + car.vz * 0.3);
      const dustCol = e.kind === 1 ? [0.35, 0.4, 0.2] : [0.6, 0.58, 0.55];
      for (let k = 0; k < 5; k++) fx.dust(x, car.y, z, (Math.random() - 0.5) * 3, 0.5 + Math.random(), (Math.random() - 0.5) * 3, dustCol, 1.4, 1.6, 0.4);
      audio.impact(e.rock ? e.speed * (0.6 + 0.4 * e.mech) : e.snap ? e.speed * 0.45 : e.speed, e.rock ? 3 : e.kind); // (step 36: a stone thuds, a small one softer; step 38: a thin tree snaps, a crack)
      if (e.snap) for (let k = 0; k < 10; k++) fx.dust(x, car.y + 0.6 + Math.random() * 1.5, z, (Math.random() - 0.5) * 4 + car.vx * 0.4, 0.5 + Math.random() * 2, (Math.random() - 0.5) * 4 + car.vz * 0.4, [0.3, 0.38, 0.16], 1.1, 1.3, 0.5); // (leaves and bits)
      cam.shake = Math.min(0.5, cam.shake + e.speed * (e.snap ? 0.008 : 0.025));
    } else if (e.type === 'part') {
      audio.part(e.name, e.state);
      // (step 63) a window or a lamp broken out: a spray of glass from where it was (and a little on a crack)
      const gp = carMesh.spot && /^glass|^light/.test(e.name) ? carMesh.spot(e.name) : null;
      if (gp) { const big = /^glass/.test(e.name), n = e.state === 2 ? (big ? 34 : 14) : big ? 6 : 3;
        for (let k = 0; k < n; k++) fx.glass(gp.x + (Math.random() - 0.5) * (big ? 0.7 : 0.2), gp.y + (Math.random() - 0.5) * 0.3, gp.z + (Math.random() - 0.5) * (big ? 0.7 : 0.2), car.vx * 0.6 + (Math.random() - 0.5) * 4, 0.6 + Math.random() * 2.6, car.vz * 0.6 + (Math.random() - 0.5) * 4); }
    }
    else if (e.type === 'repair') { carMesh.reset(); Object.assign(car.bodyCos, { front: 0, rear: 0, left: 0, right: 0 }); }
    else if (e.type === 'rollover') { hudUI.announce('ROLLOVER', '', 'bad'); cam.shake = Math.min(0.5, cam.shake + 0.3); } // (step 90)
    else if (e.type === 'rolled') { rolledT = 0; hudUI.announce(e.how === 'roof' ? 'ON ITS ROOF' : 'ON ITS SIDE', 'The spectators run to push it back onto its wheels · R back on the road (+10 s)', 'bad'); }
    else if (e.type === 'rollend' && e.wheels) hudUI.announce('BACK ON ITS WHEELS', 'Drive on', 'good');
  }
  ev.length = 0;
  if (tyres) tyreEvents();
  for (const d of carMesh.debris) spawnDebris(d.mesh, car.vx * 0.7 + (Math.random() - 0.5) * 4, 2 + Math.random() * 3, car.vz * 0.7 + (Math.random() - 0.5) * 4);
  carMesh.debris.length = 0;
}

// (19 Dec, step 90) A ROLLED CAR at rest on its roof or side: as on a real stage the spectators (or the marshals) push it back onto its
// wheels where it lies, after a few seconds (the clock runs on; R puts it back on the road at once for the usual +10 s)
const ROLL_PUSH = 6; // seconds from coming to rest to back on the wheels
let rolledT = 0;
function rollCare(dt) {
  if (!car.tumble || !car.tumble.rest) return;
  rolledT += dt;
  if (rolledT >= ROLL_PUSH) { car.rightUp(); hudUI.announce('BACK ON ITS WHEELS', 'Pushed over by the spectators · drive on', 'good'); }
}

// (step 37) what the tyres did this frame: announced on the HUD (and a bang for a burst); when the car stands still with a damaged tyre, a
// prompt says J changes it (or that there is no spare). The change itself shows the crew out at the wheel (carMesh.setWheelChange).
const holdKeys = { up: false, down: false, left: false, right: false, hand: true };
const tyreMsg = document.createElement('div');
tyreMsg.style.cssText = 'position:fixed;z-index:15;left:50%;bottom:21%;transform:translateX(-50%);pointer-events:none;font:600 15px Barlow,system-ui,sans-serif;color:#fff;white-space:nowrap;padding:8px 16px;border-radius:9px;background:rgba(14,18,24,.84);border:1px solid rgba(255,255,255,.22);display:none;text-align:center';
document.body.appendChild(tyreMsg);
let tyreMsgKey = '';
const KJ = '<kbd style="background:#f2c14e;color:#111;border-radius:4px;padding:1px 7px;margin-right:6px">J</kbd>';
function tyreEvents() {
  for (const e of tyres.events) {
    const nm = WHEEL_NAMES[e.k];
    if (e.type === 'puncture') { hudUI.announce(e.slow ? 'PUNCTURE' : 'FLAT TYRE', (e.slow ? 'Slow puncture, ' : 'Burst, ') + nm + (tyres.sparesLeft ? ' · stop and press J to change it' : ' · no spare: drive on'), 'bad'); if (!e.slow) audio.impact(9, 0); }
    else if (e.type === 'flat') hudUI.announce('FLAT TYRE', nm + ': the air is gone', 'bad');
    else if (e.type === 'rim') { hudUI.announce('ON THE RIM', 'The ' + nm + ' tyre has come off', 'bad'); audio.part('bumperR', 2); }
    else if (e.type === 'changed') { hudUI.announce('WHEEL CHANGED', nm + ' · ' + Math.round(e.dur) + ' s · ' + tyres.sparesLeft + ' spare' + (tyres.sparesLeft === 1 ? '' : 's') + ' left', 'good'); if (rally) rally.addStop('wheel change ' + WHEEL_SHORT[e.k], Math.round(e.dur)); }
  }
  tyres.events.length = 0;
  const chg = tyres.change, run = rally && rally.state === 'run';
  if (carMesh.setWheelChange) carMesh.setWheelChange(chg ? chg.k : -1, chg ? chg.t / chg.dur : 0);
  let key = '', html = '';
  if (chg) { key = 'c' + Math.floor(chg.t); html = `WHEEL CHANGE · ${WHEEL_NAMES[chg.k]}<div style="margin-top:6px;height:6px;border-radius:3px;background:rgba(255,255,255,.2);width:260px"><div style="height:6px;border-radius:3px;background:#f2c14e;width:${Math.round(100 * chg.t / chg.dur)}%"></div></div><div style="font-size:12px;opacity:.75;margin-top:4px">${Math.floor(chg.t)} / ${Math.round(chg.dur)} s (the clock runs on)</div>`; }
  else if (run && car.speed < 1 && !car.tumble && tyres.worst() >= 0) { /* (step 90: not while it lies on its roof) */ const k = tyres.worst(); key = 'p' + k + tyres.sparesLeft; html = tyres.sparesLeft ? `${KJ}Change the ${WHEEL_NAMES[k]} wheel · about 30-45 s · ${tyres.sparesLeft} spare${tyres.sparesLeft === 1 ? '' : 's'}` : 'No spare wheel: drive on to the finish'; }
  if (key !== tyreMsgKey) { tyreMsgKey = key; tyreMsg.innerHTML = html; tyreMsg.style.display = html ? 'block' : 'none'; }
}
function changeWheel() {
  if (!tyres || !rally || rally.state !== 'run' || car.tumble) return; // (step 90: not while the car is on its roof)
  if (tyres.startChange()) hudUI.announce('WHEEL CHANGE', 'Driver and co-driver out: ' + WHEEL_NAMES[tyres.change.k], 'good');
  else if (tyres.worst() >= 0 && !tyres.sparesLeft) swapSay('No spare wheel left', 1.6);
  else if (tyres.worst() >= 0 && car.speed >= 0.8) swapSay('Stop the car first', 1.4);
}

// ---------- HUD ----------
const hud = { fps: $('fps') };
const hudUI = createHud({ world, car, P, SURF_NAMES });
const faults = RALLY ? createFaults({ car, hud: hudUI }) : null; // (step 49) mechanical trouble (faults.js), rally only
const stageFx = RALLY ? createStageFx(world, scene) : null;
gate = RALLY ? buildGate(scene, world) : null; // (step 62: the tunnel to the old quarry)
// (step 52) the replay after a stage (replay.js): recorded during the run, played on the result card with L
let replayDirt = 0, replayDebris = null;
// (step 90) the ghost car of the best run on this stage (ghost.js): the record holder's car, at rest height (wheel centres at wheelR)
const ghost = RALLY ? createGhost({ scene, shapeFor: (id) => ghostGeometry(BODY_NAMES.includes(id) ? id : BODY_NAMES[0], car.wheels, -(P.cgHeight - P.wheelR)) }) : null;
const replay = RALLY ? createReplay({ car, world, cabin: () => (carMesh.cabin ? { body: carMesh.body, p: carMesh.cabin } : null), // (step 66: the onboard shot)
  crewHQ: (v) => { if (carMesh.setCrewHQ) carMesh.setCrewHQ(v); }, // (step 68: the detailed crew while the onboard shot is on)
  knock: { fall: (b) => knock(b, true), stand: (b) => world.breakables.unfold(b), settle: (b) => world.breakables.fold(scene, b) },
  dirt: { get: () => dirtAmt, set: (v) => { dirtAmt = v; } }, redent: () => { if (carMesh.redent) carMesh.redent(car); },
  heroes: () => (stageFx ? [stageFx.heroes.hairpin && stageFx.heroes.hairpin.s, ...stageFx.heroes.fords.map((f) => f.s), stageFx.heroes.crest && stageFx.heroes.crest.s, ...(world.jumps || []).map((J) => J.s)].filter((v) => v > 0) : []),
  onEnd: () => {
    dirtAmt = replayDirt; cam.init = false; carMesh.sync(car); carMesh.debris.length = 0; // (the parts already off at the end stay off: no new pieces)
    for (let i = debris.length - 1; i >= 0; i--) if (!replayDebris.has(debris[i])) { scene.remove(debris[i].mesh); debris.splice(i, 1); } // (the pieces the replay threw)
    if (rally) rally.showCard(true);
  } }) : null;
if (replay && world.onTreeBreak) { const ob = world.onTreeBreak; world.onTreeBreak = (t, vx, vz) => { ob(t, vx, vz); replay.treeBroke(t); }; } // (step 56)
// (step 57) a post or a stretch of tape knocked over: out of its mesh, a loose copy flies off; the car loses a little speed, no damage
function knock(b, replaying) {
  b.hit = true; world.breakables.fold(scene, b);
  const v = Math.hypot(car.vx, car.vz), bale = b.kind === 'bale', k = b.kind === 'tape' ? 0.5 : bale ? 0.55 : 0.75;
  spawnDebris(world.breakables.piece(b), car.vx * k + (Math.random() - 0.5) * 2, 1.5 + Math.random() * 2 + v * (bale ? 0.03 : 0.06), car.vz * k + (Math.random() - 0.5) * 2);
  audio.impact(Math.min(3, 1 + v * 0.06), 2);
  if (bale) { // (step 80) a burst of straw and a puff of hay dust where it was hit
    const y = world.heightAt(b.x, b.z) + 0.6;
    for (let n = 0; n < (b.big ? 46 : 22); n++) fx.straw(b.x + (Math.random() - 0.5) * 1.2, y + Math.random() * 0.8, b.z + (Math.random() - 0.5) * 1.2, car.vx * 0.4 + (Math.random() - 0.5) * 5, 1 + Math.random() * 4, car.vz * 0.4 + (Math.random() - 0.5) * 5);
    for (let n = 0; n < 4; n++) fx.dust(b.x, y, b.z, car.vx * 0.2 + (Math.random() - 0.5) * 2, 0.6, car.vz * 0.2 + (Math.random() - 0.5) * 2, [0.66, 0.6, 0.44], 1.6, 2.2, 0.35);
  }
  // (step 80) a hay bale takes speed off like in a real rally (a big round one about a tenth, a column of small ones about a twentieth); no damage
  if (!replaying) { const d = b.kind === 'tape' ? 0.995 : bale ? (b.big ? 0.9 : 0.95) : 0.985; car.vx *= d; car.vz *= d; if (replay) replay.knocked(b); }
}
// (3 Dec, step 60, Ats: 'a jump distance record: how far the car jumps, as measured in the rallies in Estonia and Finland') THE JUMP
// METER: from the last wheel leaving the ground (over 30 km/h) to the first one touching again, the distance over the ground; over 8 m and
// 0.4 s it is shown ('JUMP 34 m', the air time, how high), with the best for this stage (kept in the browser: rally_jumps_v1). In the run and
// in the free drive. A take-off from one of the stage's hidden jumps (world.hiddenJumps, step 61) finds it (rally_hidden_v1).
const jumpM = { air: false, t: 0, x: 0, z: 0, top: 0, last: 0, best: 0 };
const stageKey = RALLY && world.stage ? world.stage.short || String(stageIndex) : '';
let jumpRec = {}, hiddenFound = {};
try { jumpRec = JSON.parse(localStorage.getItem('rally_jumps_v1') || '{}'); hiddenFound = JSON.parse(localStorage.getItem('rally_hidden_v1') || '{}'); } catch (e) { /* private mode */ }
function jumpMeter(dt) {
  const on = RALLY && rally && (rally.state === 'run' || rally.state === 'free');
  if (!on) { jumpM.air = false; return; }
  if (!jumpM.air) {
    if (car.airborne && car.speed > 8.3) {
      Object.assign(jumpM, { air: true, t: 0, x: car.px, z: car.pz, top: 0 });
      const H = world.hiddenJumps || [];
      for (let k = 0; k < H.length; k++) if (Math.hypot(H[k].x - car.px, H[k].z - car.pz) < 7) {
        const L = hiddenFound[stageKey] || (hiddenFound[stageKey] = []);
        if (!L.includes(k)) { L.push(k); try { localStorage.setItem('rally_hidden_v1', JSON.stringify(hiddenFound)); } catch (e) { /* private mode */ } hudUI.announce('HIDDEN JUMP FOUND', L.length + ' of ' + H.length + ' on this stage', 'good'); }
      }
    }
    return;
  }
  jumpM.t += dt; jumpM.top = Math.max(jumpM.top, car.y - 0.55 - carWorld.heightAt(car.px, car.pz));
  if (car.airborne) return;
  jumpM.air = false;
  const d = Math.hypot(car.px - jumpM.x, car.pz - jumpM.z);
  if (d < 8 || jumpM.t < 0.4) return;
  const jk = inQuarry ? 'QUARRY' : stageKey, prev = jumpRec[jk] || 0, rec = d > prev;
  jumpM.last = d; if (rec) { jumpRec[jk] = Math.round(d * 10) / 10; try { localStorage.setItem('rally_jumps_v1', JSON.stringify(jumpRec)); } catch (e) { /* private mode */ } }
  hudUI.announce('JUMP ' + Math.round(d) + ' m', 'air ' + jumpM.t.toFixed(1) + ' s · ' + Math.max(0, jumpM.top).toFixed(1) + ' m high · ' + (rec ? (prev ? 'NEW STAGE RECORD' : 'stage record') : 'record ' + Math.round(prev) + ' m'), rec ? 'good' : '');
}
function freeInfo() { const H = world.hiddenJumps || []; return { quarry: inQuarry, gate: !!gate, found: (hiddenFound[stageKey] || []).length, hidden: H.length, last: jumpM.last, best: jumpRec[inQuarry ? 'QUARRY' : stageKey] || 0 }; }
// (3 Dec, step 62) THE OLD QUARRY (quarry.js): through the tunnel at the end of the stage's dirt path (open in the free drive). The quarry is
// built the first time (a short fade), 40 km off; the stage stays as it is behind the camera's reach and is not streamed meanwhile.
const fadeEl = document.createElement('div'); fadeEl.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:40;transition:opacity .35s';
document.body.appendChild(fadeEl);
let qFrozen = { x: 0, z: 0 }, qBusy = false, qMist = null;
function fadeDo(fn) { if (qBusy) return; qBusy = true; fadeEl.style.opacity = '1'; setTimeout(() => { try { fn(); } finally { setTimeout(() => { fadeEl.style.opacity = '0'; qBusy = false; }, 60); } }, 380); }
function enterQuarry() {
  fadeDo(() => {
    if (!quarry) quarry = createQuarry({ scene, world, breakables: world.breakables });
    if (!qGames) qGames = createQuarryGames({ announce: hudUI.announce, quarry });
    quarry.found = qGames.found; // (step 83: the hidden things already found are not drawn)
    quarry.build(); qFrozen = { x: camera.position.x, z: camera.position.z }; qMist = sc.mist; sc.setMist(0); // (no morning mist down in the pit)
    const v = Math.min(car.speed, 14), sp = quarry.spawn; inQuarry = true;
    car.reset(sp.x, sp.z, sp.yaw); car.vx = -Math.sin(sp.yaw) * v; car.vz = -Math.cos(sp.yaw) * v; for (const w of car.wheels) w.omega = v / 0.31;
    fx.clearSkids(); cam.init = false; document.getElementById('mapw').style.visibility = 'hidden';
    hudUI.announce('VANA KARJÄÄR', 'jumps · VEEHÜPE over the lake · RINGRADA · MÄKITÕUS · ' + qGames.found.length + ' / 10 hidden things · way out: VÄLJAPÄÄS', 'good');
  });
}
function leaveQuarry(quiet) {
  const back = () => {
    inQuarry = false; if (quarry) quarry.show(false); document.getElementById('mapw').style.visibility = ''; if (qMist !== null) { sc.setMist(qMist); qMist = null; }
    if (!quiet && gate) { const G = gate.G; car.reset(G.x - G.ux * 9, G.z - G.uz * 9, Math.atan2(G.ux, G.uz)); fx.clearSkids(); cam.init = false; }
  };
  if (quiet) back(); else fadeDo(back);
}
function startReplay() {
  if (!replay || !rally || !replay.ready) return false;
  replayDirt = dirtAmt; replayDebris = new Set(debris); const st = world.stage;
  if (!replay.play({ short: st ? st.short : '', name: st ? st.name : '' })) return false;
  rally.showCard(false); return true;
}
// (step 51) the stage's hero spots (stagefx.js): the water splash goes in the pace notes; main.js sprays and slows the car in it
if (stageFx && paceNotes) {
  const hc = stageFx.heroes.crest;
  if (hc) { const n = paceNotes.find((x) => Math.abs(x.s - hc.s) < 30 && (x.kind === 'crest' || (x.pre && x.kind === 'corner'))); if (n) { n.caution = true; if (n.kind === 'crest') n.hidden = true; else n.pre = 'over hidden crest'; } else paceNotes.push({ s: hc.s - 6, s1: hc.s + 6, kind: 'crest', hidden: true, caution: true }); }
  addNotes(paceNotes, stageFx.heroes.fords.map((f) => ({ s: f.s0 - 4, s1: f.s1, kind: 'water' })));
}
// (step 108) the co-driver reads the notes aloud (codriver.js); 'rally_voice' = '0' turns the voice off
const codriver = RALLY && paceNotes ? createCoDriver(audio, paceNotes, CODRIVER) : null;
let inWater = 0;
function waterSplash(dt) {
  if (!stageFx || (!stageFx.heroes.fords.length && !inQuarry) || !rally || rally.state === 'ready') { inWater = 0; return; }
  const p = replay && replay.playing ? replay.s : rally.progress; let F = null;
  if (inQuarry) { if (quarry.waterAt(car.px, car.pz) > -1e8) F = { y: quarry.waterY }; } else for (const f of stageFx.heroes.fords) if (p > f.s0 - 8 && p < f.s1 + 8) F = f; // (step 62: the quarry's lake)
  if (!F) { inWater = 0; return; }
  let n = 0; for (const w of car.wheels) if (w.h + 0.02 < F.y && w.grounded !== false) n++;
  const v = car.speed;
  if (n && v > 2) {
    if (!inWater) audio.splash(v / 18);
    const k = (n / 4) * Math.min(1, v / 25), drag = 1 - Math.min(0.5, 0.9 * k * dt); car.vx *= drag; car.vz *= drag; // (the water holds the car back)
    const f = [-Math.sin(car.yaw), -Math.cos(car.yaw)], r = [Math.cos(car.yaw), -Math.sin(car.yaw)];
    for (let q = 0; q < Math.min(14, 2 + v * 0.5); q++) { const side = q % 2 ? 1 : -1, x = car.px + f[0] * 1.2 + r[0] * side * 0.9, z = car.pz + f[1] * 1.2 + r[1] * side * 0.9;
      fx.dust(x, F.y + 0.1, z, r[0] * side * (2 + Math.random() * 3) + car.vx * 0.3, 1.5 + Math.random() * v * 0.18, r[1] * side * (2 + Math.random() * 3) + car.vz * 0.3, [0.72, 0.74, 0.72], 1.1, 0.9, 0.55); }
    if (!inWater) dirtAmt = Math.min(1, dirtAmt + 0.15);
  }
  inWater = n;
}
let rally = null; // (made in start(), once everything it uses exists)
// (step 29) the car's damage as plain data (a rally carries it from stage to stage; the service park fixes what is chosen)
// (step 36) `bw` = bodywork-only damage (dents from small stones, stagecare.js): it costs service time but does not change how the car drives
// (step 37) the tyres and wheels (tyres.js): wear, punctures, flats, the rim, the spare wheels and the roadside wheel change
const tyres = RALLY ? createTyres(car, { wearK: (surf) => wearK(tyreId, surf, roadWet, snowRoad) }) : null;
car.tyreInfo = tyres; // (hud.js shows them in the damage panel)
const care = RALLY ? createStageCare(car, world, tyres) : null;
const breakage = RALLY ? createBreakage(car) : null; // (step 63: tail lamps, side windows, mudflaps)
car.bodyCos = car.bodyCos || { front: 0, rear: 0, left: 0, right: 0 };
function getDamage() { return JSON.parse(JSON.stringify({ fl: faults ? faults.get() : [], dmg: car.dmg, eh: car.engineHealth, parts: car.parts, dents: car.dents, w: car.wheels.map((w) => w.dmg), bw: car.bodyCos, ty: tyres ? tyres.get().t : null })); }
function setDamage(D) {
  Object.assign(car.dmg, D.dmg); car.engineHealth = D.eh; car.parts = Object.assign({}, D.parts); car.dents.length = 0; for (const d of D.dents) car.dents.push(d);
  D.w.forEach((v, k) => { car.wheels[k].dmg = v; });
  Object.assign(car.bodyCos, { front: 0, rear: 0, left: 0, right: 0 }, D.bw || {});
  if (tyres) tyres.set(D.ty ? { t: D.ty } : null); // (step 37: the tyres as they left the service park; none = a new set)
  if (faults) faults.set(D.fl || []); // (step 49: faults not fixed at the service park stay)
  carMesh.reset(); carMesh.sync(car); carMesh.debris.length = 0; // (parts already off stay off, they do not fly again)
}
// R and F in the rally game (step 29, firm rules): back on the road during a stage costs 10 s, a roadside repair 60 s; in a rally the car
// is only repaired at the service park otherwise
function backOnRoad() { if (rally && rally.state === 'run') rally.penalty(10, 'back on the road'); recover(); }
function roadsideRepair() {
  if (rally) { if (rally.state === 'run') rally.penalty(60, 'roadside repair'); else if (rally.event && rally.state !== 'free') return; } // (step 55: free in the free drive)
  car.repair(); carMesh.reset(); dirtAmt = 0;
}
function restartStage(keep) { if (!keep) { car.repair(); carMesh.reset(); dirtAmt = 0; if (tyres) tyres.newSet(); } if (tyres) tyres.cancelChange(); car.reset(world.spawn.x, world.spawn.z, world.spawn.yaw); fx.clearSkids(); cam.yaw = car.yaw; }
// police: patrols on the loop, heat, chases (?police=0 turns it off, ?heat=N starts with N stars of heat)
const police = traffic && params.get('police') !== '0' ? createPolice({ world, car, traffic, hud: hudUI, audio, onBusted: () => recover() }) : null;
if (!police && params.get('heat')) hudUI.setHeat(Number(params.get('heat')));
let hudT = 0, frames = 0, fpsT = 0;
// the car picks up mud and dust on loose surfaces
let dirtAmt = 0;
const DIRT_RATE = [-0.002, 0.012, 0.025, 0.006, 0.06];
function updateDirt(dt) {
  const counts = [0, 0, 0, 0, 0];
  for (const w of car.wheels) if (w.grounded) counts[w.surf]++;
  let r = 0; for (let i = 0; i < 5; i++) r += DIRT_RATE[i] * counts[i] / 4;
  dirtAmt = clamp(dirtAmt + r * dt * clamp(car.speed / 8, 0, 1), 0, 1);
  carMesh.setDirt(dirtAmt);
}
// if the machine cannot keep up, step the graphics down once and say so
let slowT = 0, warm = 0, toastEl = null;
function autoQuality(dt, fps) {
  warm += dt;
  if (warm < 6 || sc.quality === 'low' || manualQ) return;
  if (post.adaptive && post.scale > FLAGS.minRes + 0.02) return; // the adaptive resolution gets to work first
  slowT = fps < 20 ? slowT + dt : 0;
  if (slowT > 4) {
    const next = sc.quality === 'ultra' ? 'high' : sc.quality === 'high' ? 'medium' : 'low';
    applyQuality(next); slowT = 0; warm = 0;
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.style.cssText = 'position:fixed;left:50%;top:140px;transform:translateX(-50%);background:rgba(20,22,26,.85);color:#fff;font:13px Barlow,system-ui;padding:8px 14px;border-radius:8px;z-index:9;transition:opacity .6s'; document.body.appendChild(toastEl); }
    toastEl.textContent = 'Running slowly, switched graphics to ' + next + '. Press 1 / 2 / 3 to change.'; toastEl.style.opacity = 1;
    setTimeout(() => { toastEl.style.opacity = 0; }, 6000);
  }
}
function updateHud(dt) {
  frames++; fpsT += dt;
  if (fpsT >= 1) { const f = frames / fpsT; hud.fps.textContent = Math.round(f) + ' fps' + (post.scale < 0.995 ? ' \u00b7 ' + Math.round(post.scale * 100) + '% res' : ''); autoQuality(fpsT, f); frames = 0; fpsT = 0; }
  hudUI.update(dt);
}

// ---------- places to find and crates to collect ----------
// Driving up to a place marks it as found (it gets its name on the M map; until then it is a '?'), driving through a crate collects it.
// Both are remembered in the browser (per world seed).
const FOUND_KEY = 'rally_found_v1_' + (Number(params.get('seed')) || 11);
let foundT = 0;
function saveFound() { try { localStorage.setItem(FOUND_KEY, JSON.stringify({ p: world.pois.filter((p) => p.found).map((p) => p.id), c: world.crates.filter((c) => c.got).map((c) => c.id) })); } catch (e) { /* private mode */ } }
{
  let o = {}; try { o = JSON.parse(localStorage.getItem(FOUND_KEY) || '{}'); } catch (e) { o = {}; }
  for (const p of world.pois) p.found = !!(o.p && o.p.includes(p.id));
  world.crates.forEach((c, i) => { c.got = !!(o.c && o.c.includes(c.id)); sc.places.crates[i].visible = !c.got; });
}
function updateFound(dt) {
  foundT += dt;
  for (let i = 0; i < world.crates.length; i++) {
    const c = world.crates[i];
    if (c.got || Math.abs(c.x - car.px) > 2.4 || Math.abs(c.z - car.pz) > 2.4) continue;
    c.got = true; sc.places.crates[i].visible = false;
    const n = world.crates.filter((k) => k.got).length;
    hudUI.announce('Crate ' + n + ' / ' + world.crates.length, n === world.crates.length ? 'All crates found!' : '', 'good');
    for (let k = 0; k < 14; k++) fx.spark(c.x, c.y + 1, c.z, (Math.random() - 0.5) * 7, 2 + Math.random() * 5, (Math.random() - 0.5) * 7);
    saveFound();
  }
  if (foundT < 0.3) return;
  foundT = 0;
  for (const p of world.pois) {
    if (p.found || Math.hypot(p.x - car.px, p.z - car.pz) > p.r + 14) continue;
    p.found = true;
    hudUI.announce(p.name, 'Place found: ' + world.pois.filter((k) => k.found).length + ' / ' + world.pois.length, 'good');
    saveFound();
  }
}

// ---------- swapping into traffic cars (G) ----------
// A civilian car within reach is marked on screen. G takes it over: the player is put where that car was, moving as it moved, in its body,
// paint, dirt and damage; the car he leaves stays in traffic with his damage. The driving physics (car.js / tire.js) are not touched: every
// car drives the same, as with V.
const SWAP_NAMES = { rally: 'rally car', muscle: 'muscle car', sedan: 'sedan', hatch: 'hatchback', suv: 'SUV', van: 'van', estate: 'estate', pickup: 'pickup', coupe: 'coupé', mini: 'small hatchback', lada: 'old saloon', niva: 'little 4x4', jeep: 'field car', loaf: 'loaf van', truck: 'hay truck' };
let swapCool = 0, swapMsgT = 0, tagState = '';
const swapCss = 'position:fixed;z-index:15;pointer-events:none;font:600 13px Barlow,system-ui,sans-serif;color:#fff;white-space:nowrap;';
const swapTag = document.createElement('div');
swapTag.style.cssText = swapCss + 'display:none;transform:translate(-50%,-100%);padding:5px 10px;border-radius:8px;background:rgba(14,18,24,.8);border:1px solid rgba(255,255,255,.3)';
const swapMsg = document.createElement('div');
swapMsg.style.cssText = swapCss + 'left:50%;bottom:17%;transform:translateX(-50%);padding:7px 14px;border-radius:8px;background:rgba(14,18,24,.82);opacity:0;transition:opacity .35s';
document.body.append(swapTag, swapMsg);
function swapSay(txt, secs) { swapMsg.textContent = txt; swapMsg.style.opacity = 1; swapMsgT = secs; }
const swapBlocked = () => paused || menuPaused || menu.isOpen || hudUI.mapOpen || !!(police && police.state !== 'play');
function swapCar() {
  if (!traffic || swapCool > 0 || swapBlocked()) return false;
  const c = traffic.swapTarget();
  if (!c || !c.ok) { swapSay(!c || c.d > traffic.cfg.swapShow * 0.5 ? 'No car close enough: pull up next to one' : c.d > traffic.cfg.swapRange ? 'Get closer to the car' : 'Too fast: match its speed', 1.8); return false; }
  const cam0 = camera.position.clone(), look0 = lookAt.clone();
  const r = traffic.swap(c.T, { name: bodyName, color: carMesh.paintMat.color.getHex(), dirt: dirtAmt }); // damage goes both ways in here
  setBody(r.name, true);
  carMesh.paintMat.color.setHex(r.color);
  car.reset(r.px, r.pz, r.yaw);
  car.vx = r.vx; car.vz = r.vz;
  const v = Math.hypot(r.vx, r.vz);
  for (const w of car.wheels) w.omega = v / P.wheelR;
  car.gear = v > 25 ? 4 : v > 12 ? 3 : v > 4 ? 2 : 1;
  dirtAmt = r.dirt; carMesh.setDirt(dirtAmt);
  carMesh.reset(); carMesh.sync(car); carMesh.debris.length = 0; carMesh.update(car, 0, sc.state.night); // (parts already off stay off, they do not fly again)
  fx.clearSkids();
  glide.set(0, 0, 0); glideL.set(0, 0, 0); updateCamera(0);
  glide.copy(cam0).sub(camera.position); glideL.copy(look0).sub(lookAt);
  swapCool = 1.2; tagState = '';
  swapSay('Now driving: ' + SWAP_NAMES[r.name], 2.2);
  return true;
}
const tagV = new THREE.Vector3();
function updateSwapUi(dt) {
  swapCool = Math.max(0, swapCool - dt);
  if (swapMsgT > 0 && (swapMsgT -= dt) <= 0) swapMsg.style.opacity = 0;
  const c = traffic && !photo && !swapBlocked() ? traffic.swapTarget() : null;
  if (c) {
    camera.updateMatrixWorld();
    tagV.set(c.T.A.px, c.T.A.y + 1.7, c.T.A.pz).project(camera);
    if (tagV.z > 1 || Math.abs(tagV.x) > 1.05 || Math.abs(tagV.y) > 1.05) { swapTag.style.display = 'none'; return; }
    const st = c.ok && swapCool <= 0 ? 'ok' : 'near';
    if (st !== tagState) {
      tagState = st;
      swapTag.innerHTML = st === 'ok' ? '<kbd style="background:#f2c14e;color:#111;border-radius:4px;padding:1px 7px;margin-right:6px">G</kbd>Take this car' : '<span style="opacity:.7">&#9670;</span>';
      swapTag.style.opacity = st === 'ok' ? 1 : 0.6;
    }
    swapTag.style.display = 'block';
    swapTag.style.left = (tagV.x * 0.5 + 0.5) * innerWidth + 'px'; swapTag.style.top = (-tagV.y * 0.5 + 0.5) * innerHeight + 'px';
  } else swapTag.style.display = 'none';
}

// ---------- main loop ----------
const STEP = 1 / 240;
let accT = 0, last = performance.now();
// Frame times from the browser jitter by a millisecond or two around the screen's refresh period; fed straight into the motion that
// shows up as judder. When a frame is close to a whole number of refresh periods it is treated as exactly that.
const dtHist = new Float32Array(24); let dtN = 0, vsync = 1 / 60;
const RATES = [1 / 240, 1 / 165, 1 / 144, 1 / 120, 1 / 90, 1 / 75, 1 / 60, 1 / 50];
function steadyDt(raw) {
  dtHist[dtN++ % 24] = raw;
  if (dtN >= 24 && dtN % 12 === 0) {
    let mn = 1; for (let i = 0; i < 24; i++) if (dtHist[i] > 0.003 && dtHist[i] < mn) mn = dtHist[i];
    let b = RATES[0]; for (const r of RATES) if (Math.abs(r - mn) < Math.abs(b - mn)) b = r;
    if (Math.abs(b - mn) < b * 0.1) vsync = b;
  }
  const k = Math.round(raw / vsync);
  return k >= 1 && k <= 8 && Math.abs(raw - k * vsync) < vsync * 0.2 ? k * vsync : raw;
}
const noInput = { up: false, down: false, left: false, right: false, hand: false };
const held = { on: false, px: 0, pz: 0, y: 0, yaw: 0 };
const focus = { x: 0, y: 0, z: 0 };
let bench = null;
// (20 Nov) the rally menus: the garage behind the garage pages (garage.js), the car turned on its table; the menu panel on the left, so the
// picture is shifted right (setViewOffset); the car sounds fade out in every menu, over the results, when paused and on the map
let garage = null, gWas = false, offOn = false, hemiL = null, ambL = null;
const gPose = [0, 0, 0];
function viewShift(on, k) { const w = innerWidth, h = innerHeight; if (on && k > 0.001) { camera.setViewOffset(w, h, -w * k, 0, w, h); offOn = true; } else if (offOn) { camera.clearViewOffset(); offOn = false; } }
// (step 38) leaving for another stage (rally.js toStage): the frame just drawn (the garage) is kept, small, as the next page's loading picture
let leaveSnap = null;
function takeLeaveSnap() {
  const go = leaveSnap; leaveSnap = null;
  try { const src = renderer.domElement, w = Math.min(1280, src.width), h = Math.round((src.height * w) / src.width), c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(src, 0, 0, w, h); sessionStorage.setItem('rally_snap', c.toDataURL('image/jpeg', 0.78)); } catch (e) { /* no storage: the plain loading screen */ }
  go();
}
function frame(now) {
  requestAnimationFrame(frame);
  const gOn = !!(garage && rally && rally.garage && !hudUI.mapOpen && !photo);
  const rawDt = (now - last) / 1000;
  let dt = rawDt;
  last = now;
  dt = clamp(dt, 0, 0.1); // (the first frame can arrive with a time stamp from before `last`: a negative step)
  if (FLAGS.interp) dt = steadyDt(dt);
  const benching = bench && bench.running;
  if (bench) bench.frameStart();
  if (!paused && !menuPaused && !hudUI.mapOpen) {
    if (inQuarry && (!rally || rally.state !== 'free')) leaveQuarry(true); // (step 62: the free drive ended inside the quarry)
    if (benching) bench.drive(dt);
    else if (replay && replay.playing) { replay.step(dt); accT = 0; } // (step 52: the recording drives the car, the physics waits)
    else if (qBusy) accT = 0; // (step 62: the fade in or out of the quarry: the car waits)
    else {
      accT += dt;
      let steps = 0;
      const keys = rally ? rally.input(input) : input;
      const done = !!(rally && rally.state === 'done'); // (step 36: past the finish the car stops by itself and nothing counts as damage)
      if (care) care.frame(done);
      const running = !!(rally && rally.state === 'run');
      while (accT >= STEP && steps < 20) {
        const n0 = care ? care.before() : 0;
        const chg = tyres && tyres.change; // (step 37: during a wheel change the car stands on the handbrake and the clock runs 4x)
        stepWith(car, RALLY && carChar ? CHARS[bodyName] : null, STEP, chg ? holdKeys : done && care && !rally.retired ? care.autoStop(input) : keys);
        if (care) care.after(n0);
        if (breakage) breakage.after(n0);
        if (tyres) { if (chg) { if (running) rally.addTime(STEP * (TYRE.changeSpeed - 1)); tyres.changeStep(STEP * TYRE.changeSpeed); } else tyres.step(STEP, running); }
        if (traffic) traffic.collidePlayer(); accT -= STEP; steps++;
      }
      if (steps === 20) accT = 0;
      if (rally) rally.update(steps * STEP); // (the stage clock runs on physics time)
      if (replay) replay.record(rally, steps * STEP);
      if (ghost) ghost.update(rally, steps * STEP, car, world.stage, inQuarry); // (step 90)
      if (car.speed > 1.5 && (!rally || rally.state !== 'ready')) for (const b of world.breakables.hits(car)) knock(b, false); // (step 57)
      jumpMeter(steps * STEP);
      if (gate) { const free = !!rally && rally.state === 'free'; gate.setOpen(free); if (free && !inQuarry && !qBusy && gate.at(car.px, car.pz)) enterQuarry(); }
      if (inQuarry && !qBusy && quarry.atExit(car.px, car.pz)) leaveQuarry();
      if (qGames) qGames.update(steps * STEP, car, inQuarry && !qBusy && !!rally && rally.state === 'free'); // (step 82)
      if (inQuarry && quarry) quarry.update(steps * STEP); // (step 84: the excavator, the dumper, the conveyor's stones)
    }
    if (traffic) traffic.update(dt, { camera, night: sc.state.night });
    if (police) police.update(dt, { camera });
    if (stageFx) stageFx.update(dt, car.px, car.pz, car.vx, car.vz); // (step 58: the car's velocity: the people jump aside)
    if (rally) rally.setVisible(!photo && !hudUI.mapOpen && rally.state !== 'ready' && !(replay && replay.playing));
    handleEvents();
    if (!(replay && replay.playing)) rollCare(dt); // (step 90)
    // The physics runs in fixed 1/240 s steps, so a frame shows 3, 4 or 5 of them and the scenery would move unevenly. Draw the car
    // where it will be at the true frame time (the part of a step that is left over), and put the real state back after drawing.
    if (FLAGS.interp && !benching && accT > 0) {
      held.on = true; held.px = car.px; held.pz = car.pz; held.y = car.y; held.yaw = car.yaw;
      car.px += car.vx * accT; car.pz += car.vz * accT; car.y += car.vy * accT; car.yaw += car.yawRate * accT;
    }
    if (gOn) { gPose[0] = car.yaw; gPose[1] = car.pitch; gPose[2] = car.roll; car.yaw = garage.yaw; car.pitch = 0; car.roll = 0; } // (the turntable)
    carMesh.sync(car);
    carMesh.update(car, dt, RALLY && world.stage && world.stage.lamps && sc.state.hour === world.stage.hour ? (sc.state.night > 0.9 ? 2 : Math.max(0.5, sc.state.night)) : sc.state.night); // (29 Nov) a sunset stage runs with the lamps on; (step 65) a night stage (SS5) passes 2: the long rally beams
    if (carMesh.setCheer) carMesh.setCheer(rally && rally.cheer && !(replay && replay.playing) ? 1 : 0, dt); // (step 30: the crew bounce in their seats after a top-3 stage time; step 68: not in the replay - the stage is 'done' while it plays, so they bounced all through it, his 'the driver and co-driver bounce up and down')
    if (gOn) { car.yaw = gPose[0]; car.pitch = gPose[1]; car.roll = gPose[2]; }
    updateDebris(dt);
    if (!benching) updateFound(dt);
    updateDirt(dt);
    emitFx(dt);
    updateCamera(dt);
    if (replay && replay.playing) replay.camera(camera, dt); // (step 52: the TV cameras)
    if (gOn) { // (28 Nov, step 25) the turntable's top (2.8 cm up) at the ground height, all four tyres standing on it (the car is parked on a
      // sloping stage road, so its wheels hang at different heights; the picture is level)
      const fY = car.wheels.reduce((a, w) => a + w.h, 0) / 4;
      for (const wm of carMesh.wheels) wm.group.position.y = fY + car.P.wheelR;
      garage.setPodium(rally.podium); // (step 30: the podium after a top-3 rally)
      if (garage.update(dt, car, camera, fY - 0.028) === 'pop') { audio.cork(); audio.cheer(1, 6); }
      if (window.__camOverride) { const o = window.__camOverride; camera.position.set(o.pos[0], o.pos[1], o.pos[2]); camera.lookAt(o.target[0], o.target[1], o.target[2]); } // (tests: look round the hall)
    }
    const rough = car.wheels.reduce((a, w) => a + SURF_PARAMS[w.surf].rough, 0) / 4;
    let skid = 0, skidSurf = 0;
    for (const w of car.wheels) { const s = w.grounded ? clamp((w.slip - 0.85) / 1.1, 0, 1) : 0; if (s > skid) { skid = s; skidSurf = w.surf; } }
    const rv = rally && rally.rev; // (step 28: revs held at the start line: the sound only, the car is held)
    const loose = car.wheels.reduce((a, w) => a + (w.grounded && (w.surf === SURF.GRAVEL || w.surf === SURF.DIRT) ? 0.25 : 0), 0), D = car.dmg;
    const cw = crowdNear();
    audio.update({ rpm: rv ? rv.rpm : car.rpm, thr: rv ? rv.thr : car.thr, speed: car.speed, skid, skidSurf, rough, gear: car.gear, eh: car.engineHealth, dmg: (D.front + D.rear + D.left + D.right) / 4,
      air: car.airborne, vy: car.vy, loose, snow: sc.snowy, wet: sc.wet, rain: sc.weather === 'rain' ? sc.wet : 0, hour: sc.state.hour, windK: Math.hypot(WIND[0], WIND[1]) / 3, crowd: cw.k, crowdPan: cw.pan });
    if (rally) { // (29 Nov) the finish cheer, and the podium's
      const rs = rally.state; if (rs === 'done' && soundState.rally !== 'done' && soundState.rally !== 'free' && !rally.retired) audio.cheer(1, 3); soundState.rally = rs;
      const pod = !!(gOn && rally.podium); if (pod && !soundState.pod) audio.cheer(0.9, 5); soundState.pod = pod;
    }
  }
  audio.quiet(paused || menuPaused || hudUI.mapOpen || !!(rally && rally.quiet));
  waterSplash(clamp(rawDt, 0, 0.1));
  if (faults) faults.update(clamp(rawDt, 0, 0.1), !!rally && rally.state === 'run', rally ? rally.progress : 0, world.stage ? world.stage.finishS : 1);
  if (codriver) codriver.update(clamp(rawDt, 0, 0.1), rally ? rally.progress : 0, car.speed, !inQuarry && !!rally && (rally.state === 'run' || (rally.state === 'count' && rally.countLeft < 3.6)) && !hudUI.mapOpen && !photo && !menu.isOpen && !paused && !menuPaused);
  if (paceHud) paceHud.update(paceNotes, rally ? rally.progress : 0, car.speed, paceOn && !inQuarry && !!rally && (rally.state === 'run' || rally.state === 'count' || rally.state === 'free') && !hudUI.mapOpen && !photo && !menu.isOpen);
  if (music) { // (step 40) the radio, or the garage loop when 'Garage loop' is chosen or no station can be reached
    const menuOn = musicOn && !!(rally && rally.quiet) && !photo, stageOn = musicOn && !!rally && !rally.quiet && !photo && radioStage !== 'off';
    if (radio) { radio.setMuted(audio.muted); radio.setVolume(radioVol); radio.update(clamp(rawDt, 0, 0.1), menuOn || stageOn, menuOn ? 1 : radioStage === 'full' ? 0.9 : 0.4); }
    music.set(menuOn && (!radio || radio.station === 'loop' || radio.failed));
  }
  if (RALLY) {
    if (gOn !== gWas) { gWas = gOn; camera.layers.set(gOn ? GARAGE_LAYER : 0); if (!gOn) sc.setTimeOfDay(sc.state.hour); } // (leaving: the lights of the hour come back)
    { const v = (rally && rally.state === 'ready') || (replay && replay.playing) ? 'hidden' : ''; if (hudUI.el.style.visibility !== v) hudUI.el.style.visibility = v; } // (no driving HUD on the menu pages)
    viewShift(!!rally && !hudUI.mapOpen && !photo, rally ? rally.viewShift : 0);
  }
  focus.x = car.px; focus.y = car.y; focus.z = car.pz;
  if (inQuarry) sc.update(qFrozen.x, qFrozen.z, qFrozen, dt, 4, focus); else sc.update(camera.position.x, camera.position.z, focus, dt, 4); // (step 62)
  if (gOn) { // garage light: the same lights as on the stage (same shaders), set for a hall: high soft sun through the roof, more fill, no fog
    hemiL.intensity = 0.62; ambL.intensity = 0.55; sc.sun.intensity = 2.4; sc.sun.color.setRGB(1, 0.95, 0.88);
    sc.sun.position.set(focus.x + 28, focus.y + 85, focus.z + 40); sc.sun.target.position.set(focus.x, focus.y, focus.z);
    if (rally.podium) { hemiL.intensity = 0.8; sc.sun.intensity = 3.1; sc.sun.position.set(focus.x + 9, focus.y + 17, focus.z + 26); } // (step 111: the stage lights come from the front)
    scene.environmentIntensity = 0.55; scene.fog.near = 400; scene.fog.far = 3000;
  }
  if (RALLY) { // (15 Nov) the tyre choice: grip multiplier by tyre x surface x weather; snow keeps the old base grip (like pouring rain)
    roadWet = snowRoad >= 1 ? 1 : sc.wet >= roadWet ? sc.wet : Math.max(sc.wet, roadWet - dt * 0.012);
    const E = roadEvolution(dt); // (step 76: the line, the ruts, the dirt on the asphalt, the dried line under the wheels)
    // (28 Nov) winter's frozen and slushy roads: part snow grip (snowRoad), part dry / wet; full snow as before (base grip of pouring rain)
    WEATHER.wet = Math.max(E.wet, snowRoad); WEATHER.gk = tyreGrip(tyreId, snowRoad, snowRoad >= 1 ? 0 : E.wet);
    if (rally && snowRoad < 0.5) { // (step 50: road sweeping / ruts by your start position; step 76: on the line; off it the swept stones lie)
      const sw = rally.sweep, k = E.wetPlan || !(rally.state === 'run' || rally.state === 'count') ? sw : sw * E.on + Math.min(sw, 0.97) * (1 - E.on); if (k !== 1) { WEATHER.gk.Gravel *= k; WEATHER.gk.Dirt *= k; }
      if (E.dirt > 0) WEATHER.gk.Tarmac *= 1 - (0.14 + 0.05 * Math.min(1, roadWet * 2)) * E.dirt; // (step 76: gravel and mud dragged onto the asphalt)
    }
  } else { WEATHER.wet = sc.snowy ? 1 : sc.wet; for (let i = 0; i < 4; i++) evoWet[i] = sc.wet; }
  { const day = 1 - sc.state.night; const k = 0.07 + 0.93 * day; fx.setLight(k * 1.0, k * 0.97, k * 0.93 + 0.02 * (1 - day)); }
  { const st = sc.state; fx.setSun(st.sunDir, sc.sun.color, gOn ? 0 : (1 - st.night) * (1 - sc.overcast) * clamp(1.3 - st.sunDir.y * 2.2, 0, 1)); } // (step 75: dust glowing against a low sun)
  fx.update(dt, camera);
  { const st = sc.state, low = clamp(1 - st.sunDir.y * 1.8, 0.25, 1); post.setSun(st.sunDir, sc.sun.color, gOn ? 0 : (1 - st.night) * (1 - sc.overcast) * low * (sc.quality === 'high' ? 1 : 0.8)); }
  // the mirror: not in photo mode, not on the map, and not in the benchmark (unless ?mirror=1 asks for it there)
  const mirrorOn = mirror.enabled && !photo && !hudUI.mapOpen && !(benching && FLAGS.mirror !== true);
  if (mirrorOn) mirror.update(dt, !paused && !menuPaused); else mirror.hide();
  post.render(dt, clamp((car.speed - 22) / 45, 0, 1));
  if (leaveSnap) takeLeaveSnap();
  if (mirrorOn) mirror.draw();
  if (held.on) { held.on = false; car.px = held.px; car.pz = held.pz; car.y = held.y; car.yaw = held.yaw; }
  if (!benching) post.adapt(rawDt);
  updateHud(dt);
  updateSwapUi(dt);
  if (bench) bench.frameEnd(rawDt);
}

function start() {
  buildPanel();
  if (params.get('hour')) sc.setTimeOfDay(Number(params.get('hour')));
  else if (RALLY && world.stage && typeof world.stage.hour === 'number') { sc.setTimeOfDay(world.stage.hour); sc.setMist(world.stage.mist); } // (29 Nov) each rally stage has its own hour
  else if (ui.saved && ui.saved.hourSet && typeof ui.saved.hour === 'number') { hourSet = true; sc.setTimeOfDay(ui.saved.hour); }
  else sc.setTimeOfDay(16.5);
  const q = params.get('q') || (ui.saved && ui.saved.quality) || 'medium';
  applyQuality(QUALITY[q] ? q : 'medium');
  if (params.get('tune') === '1') panel.classList.add('open');
  hudUI.prepare();
  recover();
  car.reset(world.spawn.x, world.spawn.z, world.spawn.yaw);
  updateCamera(0.016); cam.yaw = car.yaw; updateCamera(0.016);
  sc.prime(camera.position.x, camera.position.z);
  if (traffic) { traffic.populate(); traffic.warm(renderer, camera, () => mirror.warm()); } else if (!RALLY) mirror.warm();
  if (RALLY) {
    $('heat').style.display = 'none';
    hudUI.el.classList.add('rally'); // (step 28: the rally HUD - no mission box, a small damage outline that lights up only when hurt)
    const RALLY_CARS = { ridgeN: ['Nitsubishi', '90s four-door turbo saloon, red slash, big wing'], cubN: ['Vini', 'Small 60s two-door, white roof, spotlights'], sapphireN: ['Dubaru', '2000s four-door turbo saloon, gold wheels, crescents'], trioN: ['Jancia', 'Boxy 80s five-door hatch, lamp pod'], solarN: ['Oudi', 'Short 80s Group B coupé, flared arches, big wing'], savannaN: ['Wazda', '70s GT coupé, bull bar, snorkel'] };
    rally = createRally({ world, car, hud: hudUI, stages: STAGES, stageIndex, onRestart: restartStage, onStart: () => { if (tyres) { tyres.cancelChange(); tyres.setSpares(rally.spares); } }, /* (step 37) spares go in the boot */ weather: wxLabel(weatherKind, wxPlan.rainK), wxPlan, wxSet, get wxNow() { return wxNow; }, get roadWet() { return roadWet; },
      tyre: () => tyreId, setTyre,
      cars: BODY_NAMES.map((id) => ({ id, name: (RALLY_CARS[id] || [id])[0], desc: (RALLY_CARS[id] || ['', ''])[1], get feel() { return carChar ? (CHARS[id] ? CHARS[id].text : 'Balanced: the car you know') : ''; }, credit: __RALLY__ ? glbCredit(id) : undefined })),
      carId: () => bodyName, setCar: (id) => { setBody(id); carMesh.reset(); carMesh.sync(car); },
      setup: (v) => { panel.classList.toggle('dock', v); panel.classList.toggle('open', v); }, get setupOpen() { return panel.classList.contains('dock'); },
      setupKind, ghost, openSettings: () => menu.open('Settings'), openMap: () => hudUI.openMap(true), leave: (go) => { leaveSnap = go; setTimeout(() => { if (leaveSnap === go) { leaveSnap = null; go(); } }, 500); }, startLights: (n, go) => { if (stageFx) stageFx.startLights(n, go); const v = go ? 99 : n; if (v !== soundState.lights) { if (go) audio.beep(true); else if (n > 0) audio.beep(false); soundState.lights = v; } }, getDamage, setDamage, freeInfo, replay: { ready: () => !!replay && replay.ready, play: startReplay }, suitOf: (id) => (__RALLY__ ? glbSuit(id) : 0) });
    $('help').classList.add('hide'); helpShown = false; // (no keyboard box over the screen: the game opens on the main menu, the keys are its Controls page)
  }
  // every body the player can switch to (V, or swapping into a traffic car) is built and its shaders compiled now, behind the loading screen
  for (const n of BODY_NAMES) showMesh(buildBody(n), true);
  try { renderer.compile(scene, camera); } catch (e) { /* the first frame compiles instead */ }
  mirror.tagLights(); // (the six bodies have head lamps of their own)
  if (RALLY) {
    garage = createGarage('Sauga Rally'); scene.add(garage.group);
    scene.traverse((o) => { if (o.isLight) { o.layers.enable(GARAGE_LAYER); if (o.isHemisphereLight) hemiL = o; if (o.isAmbientLight) ambL = o; } });
    camera.layers.set(GARAGE_LAYER); try { renderer.compile(scene, camera); } catch (e) { /* compiled on first use */ } camera.layers.set(0);
  }
  for (const n of BODY_NAMES) if (bodyMeshes[n] !== carMesh) showMesh(bodyMeshes[n], false);
  if (police) {
    if (ui.saved && ui.saved.police === false) police.setEnabled(false);
    if (params.get('heat')) police.setHeat(Number(params.get('heat')));
  }
  $('loading').classList.add('hide');
  if (RALLY) try { localStorage.setItem('rally_load_ms', String(Math.round(performance.now()))); sessionStorage.removeItem('rally_snap'); } catch (e) { /* no storage */ } // (step 38: how long a stage takes to load, for the next loading bar)
  if (FLAGS.bench) {
    const before = manualQ;
    bench = createBench({ world, car, renderer, sc, post, traffic, police, params, noInput, bodyNames: BODY_NAMES,
      setQuality: (q) => { manualQ = true; applyQuality(q, false, true); },
      resetCamera: () => { cam.init = false; cam.orbitYaw = 0; cam.orbitPitch = 0; glide.set(0, 0, 0); glideL.set(0, 0, 0); fx.clearSkids(); },
      onDone: () => { manualQ = before; recover(); cam.init = false; } });
    $('help').classList.add('hide'); helpShown = false;
    bench.start();
  }
  last = performance.now();
  requestAnimationFrame(frame);
}
function teleport(frac, speedKmh, side) {
  const rd = world.road, i = Math.floor(frac * world.M) % world.M;
  const yaw = Math.atan2(-rd.tx[i], -rd.tz[i]);
  car.reset(rd.rx[i] + (side || 0) * -rd.tz[i], rd.rz[i] + (side || 0) * rd.tx[i], yaw);
  const v = (speedKmh || 0) / 3.6;
  car.vx = -Math.sin(yaw) * v; car.vz = -Math.cos(yaw) * v;
  for (const w of car.wheels) w.omega = v / P.wheelR;
  car.gear = v > 25 ? 4 : v > 12 ? 3 : v > 4 ? 2 : 1;
  cam.init = false;
  fx.clearSkids();
  if (traffic) { traffic.clear(); traffic.populate(); }
  if (police) police.reset();
}
const menu = createMenu({
  bodies: BODY_NAMES,
  state: () => ({ handling: RALLY ? handling : '', pace: paceOn, voice: codriver ? codriver.on : undefined, voiceVol: codriver ? codriver.vol : 1, ghost: ghost ? ghost.on : undefined, tyre: tyreId, wxNow, body: bodyName, quality: sc.quality, hour: sc.state.hour, wet: sc.wetTarget, weather: weatherKind, muted: audio.muted, music: musicOn, camMode, fps: hud.fps.textContent, mirror: mirror.enabled }),
  setBody: (n) => { setBody(n); carMesh.reset(); carMesh.sync(car); },
  setQuality: (q) => applyQuality(q, true),
  setHour: (h) => { hourSet = true; sc.setTimeOfDay(h); },
  setWet: (w) => sc.setWet(w),
  setCam: (m) => { camMode = m; },
  setMirror: (v) => setMirror(v),
  repair: () => roadsideRepair(),
  setDirt: (v) => { dirtAmt = v; carMesh.setDirt(v); }, // (test tools: test/carstand.mjs)
  recover: () => backOnRoad(),
  tune: () => panel.classList.add('open'),
  // rally game: the tuning panel is part of the Esc menu's 'Car setup' tab (docked on the right while that tab is open)
  dockTune: RALLY ? (v) => { panel.classList.toggle('dock', v); panel.classList.toggle('open', v); } : null,
  carLocked: () => (rally ? (rally.state === 'run' || rally.state === 'count' || rally.state === 'done' || rally.state === 'free' ? 'The car cannot be changed during a stage.' : rally.event && rally.event.car ? 'The car is fixed for the whole rally.' : '') : ''),
  afterCar: () => { if (rally) rally.refresh(); },
  mute: () => audio.setMuted(!audio.muted),
  music: () => setMusic(!musicOn),
  radio: () => (radio ? { station: radio.station, state: radio.state, stations: radio.stations, stage: radioStage, vol: radioVol } : null),
  setPace: (v) => setPace(v), setVoice: (v) => { if (codriver) { codriver.setOn(v); if (v) codriver.test(); } }, setVoiceVol: (v) => { if (codriver) codriver.setVol(v); }, voiceTest: () => { if (codriver) codriver.test(); }, setHandling: (m) => setHandling(m), setGhost: (v) => { if (ghost) ghost.setOn(v); },
  setStation: (id) => { if (radio) { radio.setStation(id); if (!musicOn) setMusic(true); } }, setRadioStage, setRadioVol,
  photo: () => { photo = true; },
  openMap: () => hudUI.openMap(true),
  pause: (v) => { menuPaused = v; },
  rally: RALLY, inStage: () => !!(rally && rally.state !== 'ready'),
  running: () => !!(rally && (rally.state === 'run' || rally.state === 'count')), inEvent: () => !!(rally && rally.event),
  restart: () => { if (rally) rally.restart(); }, toMain: () => { if (rally) rally.toMain(); },
});
window.__game = { get garage() { return garage; }, get rally() { return rally; }, ghost, codriver, get qGames() { return qGames; }, get quarry() { return quarry; }, enterQuarry, get inQuarry() { return inQuarry; }, replay, tyres, breakage, audio, radio, paceNotes, paceHud, faults, get heroes() { return stageFx && stageFx.heroes; }, get crowdSound() { return crowdOut; }, music, get musicOn() { return musicOn; }, get tyre() { return tyreId; }, setTyre, get wxPlan() { return wxPlan; }, get wxNow() { return wxNow; }, get roadWet() { return roadWet; }, wxSet, WEATHER, stageFx, post, mirror, setMirror, get photo() { return photo; }, setPhoto(v) { photo = v; }, flags: FLAGS, get bench() { return bench; }, traffic, police, swap: swapCar, swapBlocked, get swapCool() { return swapCool; }, setDirt(v) { dirtAmt = v; }, teleport, setPaused(v) { paused = v; }, world, car, sc, hud: hudUI, get carMesh() { return carMesh; }, get body() { return bodyName; }, setBody, input, fx, renderer, camera, get camMode() { return camMode; }, setCam(m) { camMode = m; }, recover, makeRaycaster: () => new THREE.Raycaster() };
setTimeout(start, 30);
