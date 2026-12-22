// Rally mode: the stage menu, one timed run, and the results.
//   ready  : the MENUS, the car parked at the start. The game opens on the main menu (Start rally / Standings / Controls / Driver name);
//            Start rally = THE RALLY: always SS1 first (choose the car once), then the SERVICE page (the gap between stages where
//            weather, tyres and repairs will go), then SS2 with the same car, then the rally result (the stage times added up).
//            Single stage = the stage list, then the car, then the countdown (practice; nothing is added up)
//            (15 Nov) TYRES: before every stage a page with the weather forecast and the four tyre compounds (in a rally the service
//            park is that page for SS2 onwards: the forecast of the next stage is made there). The weather may turn during the run.
//   count  : 3, 2, 1, GO. The car waits on the handbrake; driving off before GO is a JUMP START (+10 s). Physics untouched.
//   run    : the clock runs on physics time; splits are announced against the stage record
//   done   : results: time, split and sector breakdown against the record, your standings on this stage
// Progress only counts forward along the road in small steps, so splits and the finish cannot be reached by cutting across fields.
// A bar under the mission box (top left) shows where the car is on the stage, the splits with their times, and the record's pace.
// Saved in the browser (localStorage 'rally_stage_best_v1'): per stage the record (time, car, splits), the best per car, and the
// 20 best runs (time, car, splits, date, jump start, DRIVER NAME). The name is typed on the results screen after a run that makes the
// top 20 (remembered for next time in 'rally_driver') and shown in the standings.

import { FAULT_INFO } from './faults.js';
import { BUILD } from './version.js';
import { RIVALS, rivalById, idealProfile, stageResults, rivalPos, hashStr, DIFFICULTY, bioOf, traitsOf, titleNotes, sweepGrip, sweepTime, sweepText, evoText } from './rivals.js';
import { RALLIES, CHAMP_NAME, rallyIdOf, rallyById, rallyStages } from './rallies.js';
import { rallyPoints, champTable, seasonDone, nextRally, closeSeason, newSeason, addRally, titles } from './points.js';
import { MAX_SETS, startSets, setsLeft, setFor, fitSet } from './tyresets.js';
import { WX_NAMES, TYRES, tyreById, drawTyre, forecastText, makePlan, drawOutcome, wxLabel, WX_ICON, tyreScore, tyresFor, tyreForPlan } from './weather.js';

const KEY = 'rally_stage_best_v1', NAME_KEY = 'rally_driver', EV_KEY = 'rally_event_v1', SAVE_KEY = 'rally_event_save_v1', EVBEST_KEY = 'rally_event_best_v1', CHAMP_KEY = 'rally_champ_v1';
// RECORDS_EPOCH: raise it to wipe every saved stage record and rally total once (the stages changed too much to compare: 20 Nov
// evening, Ats: 'remove all the records, SS1 was 2 km shorter'). Settings stay.
// (5 Dec, epoch 3, Ats: 'refresh the game records so it starts from scratch for the next person'): ALSO the driver's name, the saved
// rally (Continue) and the one in progress, the jump records and the hidden jumps found, the quarry's bests and hidden things found.
// Kept: the car setup, handling, difficulty, pace notes, season, spares, car, tyres, radio, music, mirror (settings, not records).
const RECORDS_EPOCH = '3';
try { if (localStorage.getItem('rally_records_epoch') !== RECORDS_EPOCH) {
  for (const k of [KEY, EVBEST_KEY, NAME_KEY, SAVE_KEY, CHAMP_KEY, 'rally_jumps_v1', 'rally_hidden_v1', 'rally_quarry_v1']) localStorage.removeItem(k);
  try { sessionStorage.removeItem(EV_KEY); sessionStorage.removeItem('rally_page'); } catch (e) { /* private mode */ }
  localStorage.setItem('rally_records_epoch', RECORDS_EPOCH); } } catch (e) { /* private mode */ }
const fmt = (t) => { if (!(t >= 0)) return '--:--.-'; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); };
const fmtD = (d) => (d < 0 ? '-' : '+') + Math.abs(d).toFixed(1);
const FONT = "Barlow,'Avenir Next','Segoe UI',Arial,sans-serif", COND = "'Barlow Condensed','Avenir Next Condensed','Arial Narrow',Arial,sans-serif"; // (step 101: in the file, build.mjs) FONT = the menus' text, COND = titles, times and the bar on the stage; // (single quotes: it is also used inside style="..." attributes)
const KBD = (k, hot) => `<kbd style="background:${hot ? '#f2c14e;color:#111' : '#2a3340;color:#fff'};border-radius:4px;padding:1px 7px;font:600 13px ${FONT}">${k}</kbd>`;

export function createRally(o) {
  const { world, car, hud, cars, carId, setCar, onRestart, stages: allStages, stageIndex: stageIdx, weather } = o;
  // (step 91) TWO RALLIES (rallies.js): the loaded stage's rally is THE rally of this page. Inside this function `stages` are that rally's
  // stages and `stageIndex` the loaded stage's place in them; allStages / stageIdx / gIdx() are the whole game's list (the URL's ?stage).
  const RALLY = rallyById(rallyIdOf(allStages[stageIdx])), RALLY_NAME = RALLY.name;
  const stages = rallyStages(allStages, RALLY.id), stageIndex = stages.indexOf(allStages[stageIdx]);
  const gIdx = (k, rid) => allStages.indexOf(rallyStages(allStages, rid || RALLY.id)[k]); // (stage k of a rally -> the game's stage index)
  const plan = o.wxPlan || { start: 'sun', rainK: 0.8, alt: null, p: 0 }, tyre = () => (o.tyre ? o.tyre() : 'gravel'), setTyre = (id) => { if (o.setTyre) o.setTyre(id); };
  // (step 37) the SPARE WHEELS for the next stage: 0, 1 or 2 (each 40 kg in the boot with the jack: a second or so over a stage; none = lightest, but
  // no wheel change). Remembered in localStorage 'rally_spares'; in a rally the choice at the service park goes into the event.
  let sparesLocal = 1; try { const v = localStorage.getItem('rally_spares'); if (v !== null) sparesLocal = Math.max(0, Math.min(2, Number(v) || 0)); } catch (e) { /* private mode */ }
  const spares = () => (event && event.spares !== undefined ? event.spares : sparesLocal);
  function setSpares(n) { sparesLocal = Math.max(0, Math.min(2, n)); try { localStorage.setItem('rally_spares', String(sparesLocal)); } catch (e) { /* private mode */ } if (event) { event.spares = sparesLocal; saveEvent(); } }
  const SPARE_TXT = ['lightest · no wheel change', '+40 kg · one change', '+80 kg · two changes'];
  const sparesHtml = () => `<div style="display:flex;align-items:center;gap:6px;margin-top:9px;flex-wrap:wrap"><span style="font-size:12px;letter-spacing:.12em;color:#9fc7ff">SPARE WHEELS</span>${[0, 1, 2].map((n) => `<button data-spares="${n}" style="cursor:pointer;font:bold 13.5px ${FONT};color:${n === spares() ? '#111' : '#fff'};background:${n === spares() ? '#f2c14e' : '#1b232d'};border:1.5px solid ${n === spares() ? '#f2c14e' : '#2c3644'};border-radius:6px;padding:2px 10px">${n}</button>`).join('')}<span style="opacity:.72;font-size:12px">${SPARE_TXT[spares()]} · keys ${KBD('0')} ${KBD('1')} ${KBD('2')}</span></div>`;
  const st = world.stage, L = st.finishS;
  const JUMP_PEN = 10, JUMP_DIST = 1.0;
  // the stage's share of tarmac (for the tyre page): the road surface every 20 m from the start to the finish
  const tarmacShare = (() => { let n = 0, k = 0; for (let s = st.startS; s < L; s += 20, n++) if (world.roadSurfAt(s) === 0) k++; return n ? k / n : 0; })();
  // the same for a stage that is not loaded (the next one, on the service page), from its surface notes
  const tarmacOf = (S) => { const sf = S.surfaces || [], Lk = (S.km || 1) * 1000; let tar = 0; for (let k = 0; k < sf.length; k++) { const a = sf[k][0], b = k + 1 < sf.length ? sf[k + 1][0] : Lk; if (sf[k][1] === 'tarmac') tar += Math.max(0, Math.min(b, Lk) - Math.max(a, 0)); } return tar / Lk; };
  let outcome = null, turned = false; // this run's weather change (drawn at the start from the forecast's chance) and whether it has come
  // (step 28) the start: the car is held at the line by the start clock's five red lights, one going out a second, then green; the
  // throttle can be held during the count to bring the revs up (the sound only: the car stays held), and the reaction is timed from green
  const rev = { rpm: 900, thr: 0 }; let keyUp = false, keyHand = false, reacted = true, finT = 0, pens = [];
  // (step 38, Ats: 'only the 5 lights on the small stand, the big ones cover the start arch') no lights on screen: the start clock by the
  // car shows them; only a small hint low down (the HUD stays clear of the arch)
  const lightsHtml = (n, go) => `<div style="font:600 15px ${COND};text-align:center;opacity:.92;text-shadow:0 1px 4px #000;white-space:nowrap">${go ? '<span style="color:#7fe08a;font-size:22px">GO!</span>' : `start in ${n} · hold SPACE + &uarr; to rev on the handbrake · moving before green = +10 s`}</div>`;
    [0, 1, 2, 3, 4].map((k) => `<i style="display:block;width:58px;height:58px;border-radius:50%;background:${go ? '#38e070' : k < n ? '#ff2a1e' : '#2a2c30'};box-shadow:${go ? '0 0 26px #38e070' : k < n ? '0 0 24px #ff2a1e' : 'inset 0 2px 6px rgba(0,0,0,.6)'}"></i>`).join('') + '</div>';
  let retired = null, retT = 0; // (step 48) why the car is out of this stage, and the time the stage then counts
  let state = 'ready', t = 0, cd = 0, prog = st.startS, nextSplit = 0, splits = [], lastBeat = '', jump = false, cx0 = 0, cz0 = 0, lastRun = null;
  let best = {};
  try { best = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { best = {}; }
  // (14 Nov, Ats: every time in the standings must have a driver name) saved runs without a name are deleted, once, at load; the
  // record and the best per car are then worked out again from the runs that are left
  { let changed = false;
    for (const id of Object.keys(best)) {
      const m = best[id]; if (!m || typeof m !== 'object') continue;
      const runs = (m.runs || []).filter((r) => r && typeof r.name === 'string' && r.name.trim());
      const recOk = m.all && typeof m.all.name === 'string' && m.all.name.trim();
      if (runs.length === (m.runs || []).length && (recOk || !m.all)) continue;
      changed = true; runs.sort((a, b) => a.t - b.t); m.runs = runs; m.byCar = {};
      for (const r of runs) if (!(m.byCar[r.car] <= r.t)) m.byCar[r.car] = r.t;
      m.all = runs.length ? { t: runs[0].t, car: runs[0].car, name: runs[0].name, splits: (runs[0].splits || []).slice() } : null;
    }
    if (changed) { try { localStorage.setItem(KEY, JSON.stringify(best)); } catch (e) { /* private mode */ } }
  }
  // (step 104) FAIR TIMES. Each run keeps the weather it started in (w0) and the car setup it was driven with (su: 'std' | 'own' | 'boost' =
  // more grip or power, or less damage, than the standard car). A boosted run is listed but is never a record, and the record you drive
  // against is the best clean run in the same kind of weather (dry / wet / winter). Older runs count as clean.
  const clsOf = (w) => (w === 'rain' ? 'wet' : w === 'snow' || w === 'frozen' || w === 'slush' ? 'winter' : 'dry'), CLS = { dry: 'in the dry', wet: 'in the rain', winter: 'in winter' };
  const wxOf = (r) => clsOf(r.w0 || r.wx), clean = (r) => r.su !== 'boost', cls0 = clsOf(plan.start);
  const recOf = (id, c) => ((best[id] || {}).runs || []).find((r) => clean(r) && wxOf(r) === c) || null; // (the runs are kept fastest first)
  const mine = () => { const m = best[st.id] || (best[st.id] = { all: null, byCar: {} }); if (!m.runs) m.runs = []; return m; };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(best)); } catch (e) { /* private mode */ } };
  const OLD_CARS = { ridge: 'Nitsubishi (old)', cub: 'Vini (old)', sapphire: 'Dubaru (old)', trio: 'Jancia (old)', solar: 'Oudi (old)', savanna: 'Wazda (old)' }; // (28 Nov, step 25: saved times of the cars that left)
  const carLabel = (id) => (cars.find((c) => c.id === id) || { name: OLD_CARS[id] || id }).name;

  // ---------- panels ----------
  const panel = document.createElement('div');
  panel.id = 'rallyCard';
  panel.style.cssText = `position:fixed;z-index:30;left:50%;top:50%;transform:translate(-50%,-50%);width:min(760px,92vw);max-height:86vh;overflow:auto;background:rgba(10,14,20,.9);border-radius:14px;padding:20px 26px;font:15px/1.5 ${FONT};color:#fff;backdrop-filter:blur(4px);pointer-events:auto;box-shadow:0 10px 40px rgba(0,0,0,.5)`;
  document.body.appendChild(panel);
  { const cs = document.createElement('style'); cs.textContent = '#rallyCard [data-rally]{display:flex;flex-direction:column;justify-content:flex-start;align-items:stretch}#rallyCard button:hover,#rallyDock button:hover{filter:brightness(1.18)}#rallyCard button:focus-visible,#rallyDock button:focus-visible{outline:2px solid #fff;outline-offset:1px}#rallyCard,#rallyDock{font-variant-numeric:tabular-nums}'; document.head.appendChild(cs); } // (step 101)
  const big = document.createElement('div');
  big.id = 'rallyBig';
  big.style.cssText = `position:fixed;z-index:31;left:50%;top:34%;transform:translate(-50%,-50%);font:700 130px/1 ${COND};color:#fff;text-shadow:0 4px 18px rgba(0,0,0,.6);pointer-events:none;display:none`;
  document.body.appendChild(big);
  const head = (sub) => `<div style="font:600 15px/1.4 ${COND};letter-spacing:.09em;color:#f2c14e;padding-right:90px">${sub}</div>`;
  const H1 = (t) => `<div style="font:700 34px/1.1 ${COND};letter-spacing:.01em">${t}</div>`; // (step 101) a page's title
  const btn = (attr, on, html) => `<button ${attr} style="cursor:pointer;text-align:left;font:inherit;line-height:1.35;color:#fff;background:${on ? '#3a2f12' : '#1b232d'};border:2px solid ${on ? '#f2c14e' : '#2c3644'};border-radius:9px;padding:${attr.includes('data-pad') ? '6px 8px' : '8px 12px'};min-width:0">${html}</button>`;

  const esc = (v) => String(v || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let driver = ''; try { driver = localStorage.getItem(NAME_KEY) || ''; } catch (e) { driver = ''; }
  const setDriver = (v) => { driver = String(v || '').trim().slice(0, 16); try { localStorage.setItem(NAME_KEY, driver); } catch (e) { /* private mode */ } };
  function standingsHtml(highlight, stageId, rows) {
    const runs = (stageId ? ((best[stageId] || {}).runs || []) : mine().runs);
    if (!runs.length) return '<div style="opacity:.6">No runs yet on this stage.</div>';
    const rec = runs[0].t, td = 'padding:2px 6px';
    return '<table style="width:100%;border-collapse:collapse;font-size:14px">' + runs.slice(0, rows || 10).map((r, k) => {
      const me = highlight && r === highlight;
      return `<tr style="${me ? 'background:rgba(242,193,78,.18);' : ''}"><td style="${td};opacity:.7">${k + 1}.</td><td style="${td};font-weight:bold">${esc(r.name) || '<span style="opacity:.5">-</span>'}</td><td style="${td};font-weight:bold">${fmt(r.t)}</td><td style="${td};opacity:.75">${k ? '+' + (r.t - rec).toFixed(1) : ''}</td><td style="${td}">${carLabel(r.car)}${r.jump ? ' <span style="color:#ff8a6a">(jump start)</span>' : ''}</td><td style="${td};opacity:.85;white-space:nowrap">${WX_ICON[r.w0 || r.wx] || ''}${r.su === 'boost' ? ' <span style="color:#ff8a6a">boosted</span>' : r.su === 'own' ? ' <span style="opacity:.6">own setup</span>' : ''}</td><td style="${td};opacity:.6;text-align:right">${r.date || ''}</td></tr>`;
    }).join('') + '</table>';
  }

  // ---------- the rally (an event): the stages in order with one car, the times added up ----------
  // event = { car, legs: [{ id, t }], next: index of the stage to drive next }, kept in sessionStorage because another stage is another
  // page load. Finished rallies go to localStorage (EVBEST_KEY): the 20 best totals with driver, car and stage times.
  const title = (S) => S.title || (S.short + ' ' + S.name);
  let event = null;
  try { event = JSON.parse(sessionStorage.getItem(EV_KEY) || 'null'); } catch (e) { event = null; }
  // (step 35: the field changed; a rally begun with the old crews is dropped rather than shown with names that no longer exist)
  if (event && (event.rv || []).some((st) => (st || []).some((x) => !rivalById(x.id)))) event = null;
  if (event && (event.rally || 'uru') !== RALLY.id) event = null; // (step 91: a rally belongs to its own stages; older saves are the Uru Rally)
  // (step 42, his list item 2: SAVE AND CONTINUE) a rally with at least one stage driven is also kept in localStorage, so it survives
  // closing the browser: the main menu then offers 'Continue rally' (back to the service park before the next stage, with the times,
  // the rivals, the damage, the tyres and the forecast as they were). drop = the player ended it (finished, gave up, started another).
  const SR_PEN = 300;
  // (step 104) A RALLY STAGE LEFT IN THE MIDDLE (the page closed or loaded again, or Esc > Quit) is a retirement from that stage, the same
  // either way: Super Rally time, the car as it left the service park, and the rally goes on. event.on = the stage being driven now.
  function abandon() {
    const S = stages[event.next]; if (!S || event.on !== S.id) return false;
    const fin = ((event.rv || [])[event.next] || []).filter((r) => !r.dnf), slow = fin.length ? Math.max(...fin.map((r) => r.t)) : (S.km || 5) * 60;
    event.legs.push({ id: S.id, t: slow + SR_PEN, sr: true, why: 'left in the middle of the stage', tyre: event.tyre, wx: event.wx ? event.wx.start : 'sun' }); event.next++; delete event.on; saveEvent(); return true;
  }
  const saveEvent = (drop) => {
    try { if (event) sessionStorage.setItem(EV_KEY, JSON.stringify(event)); else sessionStorage.removeItem(EV_KEY); } catch (e) { /* no session storage */ }
    try {
      if (event && event.legs.length > 0 && event.legs.length < stages.length) {
        let sum = ''; try { const n = event.legs.length, T = totalsAfter(n), me = T.findIndex((r) => r.me); sum = RALLY_NAME + ' · after ' + stages[n - 1].short + ' ' + stages[n - 1].name + ' · ' + fmt(T[me].t) + ' · P' + (me + 1) + ' of ' + T.length; } catch (e) { sum = ''; }
        localStorage.setItem(SAVE_KEY, JSON.stringify({ ev: event, at: Date.now(), sum, driver }));
      } else if (drop || (event && event.legs.length >= stages.length)) localStorage.removeItem(SAVE_KEY);
    } catch (e) { /* private mode */ }
  };
  const savedRally = () => { try { const x = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return x && x.ev && x.ev.legs && x.ev.legs.length > 0 && x.ev.next < rallyStages(allStages, x.ev.rally || 'uru').length && !(x.ev.rv || []).some((st) => (st || []).some((y) => !rivalById(y.id))) ? x : null; } catch (e) { return null; } };
  function continueRally() { const x = savedRally(); if (!x) return;
    const rid = x.ev.rally || 'uru'; // (step 91: the saved rally is another rally's: load its first stage, then continue there)
    if (rid !== RALLY.id) { try { sessionStorage.setItem('rally_continue', '1'); } catch (e) { /* no session storage */ } toStage(gIdx(0, rid), 'main'); return; }
    event = x.ev; abandon(); if (event.legs.length >= stages.length) { finishRally(); go('final'); return; } saveEvent(); go('service'); }
  let evBest = []; try { evBest = JSON.parse(localStorage.getItem(EVBEST_KEY) || '[]'); } catch (e) { evBest = []; }
  const evAll = evBest; // (step 91: every rally's totals, kept when this rally's are saved)
  evBest = evBest.filter((r) => (r.rally || 'uru') === RALLY.id && (r.legs || []).length === stages.length); // (25 Nov) rally totals only compare over the same stages: a 3-stage total from before SS4 is not shown (and is dropped at the next save)
  const svcPen = (n) => (event && event.svc ? event.svc.reduce((a, v, k) => a + (k <= (n === undefined ? 99 : n) && v ? v : 0), 0) : 0);
  const evTotal = () => (event ? event.legs.reduce((a, l) => a + l.t, 0) + svcPen() : 0);
  // ---------- (step 29) the other crews (rivals.js): their times on this stage, the rally standings, the start order ----------
  const prof = idealProfile(world, st.startS, L), gravelSh = 1 - tarmacShare;
  const outBefore = () => { const out = []; if (event && event.rv) for (let k = 0; k < stageIndex; k++) for (const r of event.rv[k] || []) if (r.dnf && !out.includes(r.id)) out.push(r.id); return out; };
  let field = null;
  function ensureField() { // (in a rally the times are drawn once per stage from the rally's own seed and kept in the event)
    if (event && event.next === stageIndex) {
      if (!event.seed) event.seed = (Date.now() % 2147483647) >>> 0;
      event.rv = event.rv || []; if (!event.rv[stageIndex]) event.rv[stageIndex] = swept(stageResults(hashStr(event.seed + ':' + st.id), prof.total, gravelSh, plan.start, outBefore(), event.diff || 'normal'));
      saveEvent(); field = event.rv[stageIndex];
    } else field = swept(stageResults(hashStr(st.id + ':' + plan.start), prof.total, gravelSh, plan.start, [], diffSel));
    return field;
  }
  // (step 50) road sweeping / ruts: each crew's time by its place in the start order (rivals.js sweepTime); yours through the grip (main.js)
  const wetPlan = () => plan.start === 'rain' || plan.start === 'slush';
  function swept(rows) { const ord = startOrder(); for (const r of rows) { const p = ord.indexOf(r.id); if (p < 0 || r.dnf) continue; const k = sweepTime(p + 1, wetPlan(), gravelSh); r.t *= k; r.f *= k; } return rows; }
  const myRoadPos = () => { const o2 = startOrder(); return Math.max(1, o2.indexOf('me') + 1); };
  // the rally after its first n stages, fastest first (out of the rally at the end): { id, name, car, num, t, dnf, me }
  function totalsAfter(n) {
    const rows = RIVALS.map((r) => { let tt = 0, dnf = false, why = ''; for (let k = 0; k < n; k++) { const x = ((event.rv || [])[k] || []).find((y) => y.id === r.id); if (!x || x.dnf) { dnf = true; why = x ? x.why : ''; break; } tt += x.t; } return { id: r.id, name: r.name, car: r.car, num: r.num, t: tt, dnf, why }; });
    rows.push({ id: 'me', name: driver || 'You', car: carLabel(event.car || carId()), num: '', t: event.legs.slice(0, n).reduce((a, l) => a + l.t, 0) + svcPen(n), me: true });
    return rows.filter((r) => !r.dnf).sort((a, b) => a.t - b.t).concat(rows.filter((r) => r.dnf));
  }
  // the start order of this stage (ids, 'me' among them): SS1 and a single stage in the seeded order, fastest first, you as the 5th car;
  // from SS2 on the REVERSE of the rally standings, like a real rally: the slowest first, the leader last
  function startOrder() {
    if (!event || stageIndex === 0) { const ids = RIVALS.filter((r) => !outBefore().includes(r.id)).map((r) => r.id); ids.splice(Math.min(4, ids.length), 0, 'me'); return ids; }
    return totalsAfter(stageIndex).filter((r) => !r.dnf).map((r) => r.id).reverse();
  }
  // the crews already through this stage when you start (a single stage: all of them, to race against)
  const ranBefore = () => { if (!event) return field.filter((r) => !r.dnf); const ord = startOrder(), me = ord.indexOf('me'); return field.filter((r) => !r.dnf && ord.indexOf(r.id) >= 0 && ord.indexOf(r.id) < me); };
  const rtAt = (r, s) => { const rel = s - st.startS, len = (prof.n - 1) * prof.DS; return prof.at(s) * r.f + (r.tr >= 0 && rel > r.tr * len ? r.d : 0); }; // (a rival's time at road distance s)
  function classHtml(myT, rows0) { // the stage classification (or, given rows0, the rally standings): position, number, driver, car, time, gap
    const td = 'padding:2px 6px';
    const rows = rows0 || field.filter((r) => !r.dnf).map((r) => { const R = rivalById(r.id); return { id: r.id, name: R.name, car: R.car, num: R.num, t: r.t, why: r.d ? r.why + ' (' + r.d + ' s)' : '' }; }).concat([{ id: 'me', name: driver || 'You', car: carLabel(carId()), num: '', t: myT, me: true }]).sort((a, b) => a.t - b.t).concat(field.filter((r) => r.dnf).map((r) => { const R = rivalById(r.id); return { id: r.id, name: R.name, car: R.car, num: R.num, dnf: true, why: r.why }; }));
    const lead = rows[0].t;
    return '<table style="width:100%;border-collapse:collapse;font-size:14px">' + rows.map((r, k) => `<tr style="${r.me ? 'background:rgba(242,193,78,.2);font-weight:bold' : ''}${r.dnf ? ';opacity:.5' : ''}"><td style="${td};opacity:.7">${r.dnf ? '-' : k + 1 + '.'}</td><td style="${td};opacity:.7">${r.num ? '#' + r.num : ''}</td><td style="${td}">${esc(r.name)}${r.why ? ` <span style="opacity:.6;font-weight:normal;font-size:13px">${esc(r.why)}</span>` : ''}</td><td style="${td};opacity:.75">${esc(r.car)}</td><td style="${td};font-variant-numeric:tabular-nums">${r.dnf ? 'out' : fmt(r.t)}</td><td style="${td};opacity:.8">${r.dnf || k === 0 ? '' : '+' + (r.t - lead).toFixed(1)}</td></tr>`).join('') + '</table>';
  }
  // ---------- (step 29) the service park's repairs: 30 minutes of service time; more = 10 s for each minute (or part) over ----------
  const RIVAL_SUIT = { ogier: 0x16181c, evans: 0x1b3d99, tanak: 0xc41d27, movanpera: 0xd8d4c8, meuville: 0x1d3f8f, zolberg: 0x9a2a2a, bajari: 0x2f6b3a, wourmaux: 0xf2c230, kirves: 0x2a4a7a, gatsuta: 0x6a3a5a, nerderidis: 0x8a5a2a };
  const BUDGET = 30 * 60, PART_NAMES = { hood: 'bonnet', trunk: 'boot lid', doorL: 'left door', doorR: 'right door', bumperF: 'front bumper', bumperR: 'rear bumper', mirrorL: 'left mirror', mirrorR: 'right mirror', lightL: 'left head lamp', lightR: 'right head lamp', glassF: 'windscreen', glassR: 'rear window', lightTL: 'left tail lamp', lightTR: 'right tail lamp', glassSL: 'left side window', glassSR: 'right side window', flapFL: 'mudflap FL', flapFR: 'mudflap FR', flapRL: 'mudflap RL', flapRR: 'mudflap RR' }; // (step 63: the last eight)
  // (step 109) the rally's tyre sets (tyresets.js); a rally begun before they came starts with the set it has on
  const tset = () => { if (!event.ts) event.ts = startSets(event.legs.length ? event.legs[event.legs.length - 1].tyre || tyre() : tyre()); return event.ts; };
  const tyNow = () => (event.legs.length && o.getDamage ? o.getDamage().ty : null);
  const canFit = (id) => !event || !event.legs.length || setFor(tset(), id, null).kind !== 'none';
  // (step 110) NO SERVICE before every other stage on Hard and Expert: only a regroup (after SS1, SS3 and SS5), so tyres and repairs last two
  const noSvc = (k) => !!event && (k === undefined ? event.next : k) % 2 === 1 && !!(DIFFICULTY[event.diff || 'normal'] || {}).pairs;
  const r30 = (v) => Math.max(60, Math.round(v / 30) * 30);
  // (step 32: about 2.5x cheaper than step 29: an ordinary stage's damage fits in the 30 minutes, a heavy one is about 70 % fixable)
  function repairItems(D) {
    const it = [], WN = ['front left', 'front right', 'rear left', 'rear right'];
    D.w.forEach((v, k) => { if (v > 0.03) it.push({ key: 'w' + k, label: 'Suspension ' + WN[k], sec: r30(60 + 360 * v), v }); });
    for (const z of ['front', 'rear', 'left', 'right']) { const v = Math.min(1, D.dmg[z] + ((D.bw && D.bw[z]) || 0)); if (v > 0.03) it.push({ key: 'z' + z, label: 'Bodywork ' + z, sec: r30(45 + 300 * v), v }); } // (step 36: + the dents of small stones, bodywork only)
    if (D.eh < 0.97) it.push({ key: 'eng', label: 'Engine', sec: r30(90 + 600 * (1 - D.eh)), v: 1 - D.eh });
    for (const k of D.fl || []) if (FAULT_INFO[k]) it.push({ key: 'f' + k, label: FAULT_INFO[k].name + ' (fault)', sec: FAULT_INFO[k].svc, v: 0.9 }); // (step 49)
    const ps = Object.keys(D.parts).filter((p) => D.parts[p]); // (panels, lamps and glass: one job, so the list stays short)
    // (step 37) tyres: a NEW SET (3:00; a new compound is always a new set, so it is on the list and chosen by itself), or one wheel's
    // tyre (1:00) for a puncture, a flat or a wheel on the rim when no new set is chosen
    if (D.ty) {
      const F = setFor(tset(), tyre(), D.ty), comp = F.kind === 'new' || F.kind === 'used', left = setsLeft(tset()), wmax = Math.max(...D.ty.map((t) => t.wear)), bad = D.ty.map((t, k) => (t.state !== 'ok' ? k : -1)).filter((k) => k >= 0);
      if (comp) svcSel.add('tyres');
      if (comp || (left > 0 && (wmax > 0.08 || bad.length))) it.push({ key: 'tyres', label: comp ? (F.kind === 'used' ? 'Fit your used ' + tyreById(tyre()).short + ' set' : 'New set: ' + tyreById(tyre()).short) : 'New ' + tyreById(tyre()).short + ' set · these ' + Math.round(100 * D.ty.reduce((a, t) => a + t.wear, 0) / 4) + ' % worn', sec: 180, v: comp ? 0.3 : Math.min(1, wmax), forced: comp });
      if (!svcSel.has('tyres')) for (const k of bad) it.push({ key: 'tw' + k, label: 'Tyre ' + ['FL', 'FR', 'RL', 'RR'][k] + ' (' + (D.ty[k].state === 'rim' ? 'off the rim' : D.ty[k].state === 'flat' ? 'flat' : 'puncture') + ')', sec: 60, v: 0.9 });
    }
    if (ps.length) it.push({ key: 'parts', label: ps.length === 1 ? (D.parts[ps[0]] > 1 ? 'New ' : 'Refit ') + (PART_NAMES[ps[0]] || ps[0]) : ps.length + ' parts: ' + ps.map((p) => PART_NAMES[p] || p).join(', '), sec: ps.reduce((a, p) => a + (/^flap/.test(p) ? 15 : D.parts[p] > 1 ? 60 : 30), 0), v: Math.max(...ps.map((p) => (D.parts[p] > 1 ? 0.8 : 0.4))) });
    return it;
  }
  let svcSel = new Set(), svcFor = -1, svcAsk = null, svcSkip = {}, svcTyre0 = null;
  const forceTyres = (it) => { for (const x of it) if (x.forced) svcSel.add(x.key); return it; }; // (step 37: a new compound = a new set, always chosen)
  // (step 32) on the way out of the service park: a question if damage that FITS in the time left is not chosen (he forgot to fix),
  // or if the weather turns for the next stage and the tyres were not touched while they no longer suit it
  function svcFixLeft() {
    if (!o.getDamage) return null;
    const it = forceTyres(repairItems(o.getDamage())), used = it.filter((x) => svcSel.has(x.key)).reduce((a, x) => a + x.sec, 0);
    let left = BUDGET - used; const fits = [];
    for (const x of it) if (!svcSel.has(x.key) && x.key !== 'tyres' && x.sec <= left) { fits.push(x); left -= x.sec; }
    return fits.length ? { fits, left: BUDGET - used } : null;
  }
  function svcTyreAdvice() {
    if (!event || !event.legs.length) return null;
    const P = event.next === stageIndex ? plan : nextPlan(), last = event.legs[event.legs.length - 1].wx, tar = event.next === stageIndex ? tarmacShare : tarmacOf(stages[event.next]);
    if (!last || last === P.start || tyre() !== svcTyre0) return null; // (the weather stays, or he chose the tyres himself)
    let best = null, bs = -1; for (const T of tyreList()) { if (!canFit(T.id)) continue; const v = tyreForPlan(T.id, P, tar); if (v > bs) { bs = v; best = T.id; } }
    return best && best !== tyre() && bs - tyreForPlan(tyre(), P, tar) > 0.02 ? { best, from: last, to: P.start } : null;
  }
  function askHtml() {
    if (!svcAsk) return '';
    const box = (t, body, btns) => `<div style="position:fixed;inset:0;z-index:30;background:rgba(5,8,12,.55);display:flex;align-items:center;justify-content:center"><div style="max-width:460px;background:#121a23;border:2px solid #f2c14e;border-radius:12px;padding:16px 18px;box-shadow:0 10px 40px #000a"><div style="font-size:13px;letter-spacing:.14em;color:#f2c14e">${t}</div>${body}<div style="margin-top:14px;display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap">${btns}</div></div></div>`;
    if (svcAsk === 'fix') { const F = svcFixLeft(); if (!F) return '';
      return box('SERVICE PARK · REPAIRS NOT CHOSEN', `<div style="font-size:18px;font-weight:bold;margin-top:4px">Leave without fixing the car?</div><div style="opacity:.85;margin-top:6px">${mmss(Math.max(0, F.left))} of service time is left, and it is enough for: ${F.fits.map((x) => `<b>${x.label}</b> (${mmss(x.sec)})`).join(', ')}.</div>`,
        second('data-ask="back"', `Back ${KBD('Backspace')}`) + second('data-ask="go"', 'Go without fixing') + primary('data-ask="fixgo"', `Fix these and go ${KBD('Enter', true)}`)); }
    const A = svcTyreAdvice(); if (!A) return '';
    return box('SERVICE PARK · TYRES', `<div style="font-size:18px;font-weight:bold;margin-top:4px">The weather turns: ${WX_ICON[A.from] || ''} ${WX_NAMES[A.from] || A.from} &rarr; ${WX_ICON[A.to] || ''} ${WX_NAMES[A.to] || A.to}</div><div style="opacity:.85;margin-top:6px">You still have <b>${tyreById(tyre()).name}</b> on. For ${stages[event.next].short} the forecast suits <b>${tyreById(A.best).name}</b> better.</div>`,
      second('data-ask="back"', `Back ${KBD('Backspace')}`) + second('data-ask="keep"', `Keep ${tyreById(tyre()).short}`) + primary('data-ask="tyrego"', `Fit ${tyreById(A.best).short} and go ${KBD('Enter', true)}`));
  }
  function askDo(k) {
    if (k === 'back') { svcAsk = null; showMenu(); return; }
    if (k === 'fixgo') { const F = svcFixLeft(); if (F) for (const x of F.fits) svcSel.add(x.key); svcSkip.fix = true; }
    else if (k === 'go') svcSkip.fix = true;
    else if (k === 'tyrego') { const A = svcTyreAdvice(); if (A) { setTyre(A.best); event.tyre = tyre(); saveEvent(); } svcSkip.tyre = true; }
    else if (k === 'keep') svcSkip.tyre = true;
    svcAsk = null; serviceGo();
  }
  const mmss = (v) => Math.floor(v / 60) + ':' + String(Math.round(v % 60)).padStart(2, '0');
  function repairHtml() {
    if (!event || !event.legs.length || !o.getDamage) return '';
    if (noSvc()) { const it = repairItems(o.getDamage()).filter((x) => x.key !== 'tyres'); return `<div style="margin-top:10px;font-size:14px;line-height:1.45"><span style="font-size:13px;letter-spacing:.12em;color:#f2c14e">THE CAR AS IT IS</span><br>${it.length ? it.map((x) => `<span style="color:${x.v > 0.5 ? '#ff8a6a' : x.v > 0.2 ? '#f0b52e' : '#c8c4b8'}">&#9679;</span> ${x.label}`).join(' &nbsp; ') : 'No damage.'}<br><span style="opacity:.75">F on the stage still repairs everything for +60 s.</span></div>`; }
    if (svcFor !== event.next) { svcFor = event.next; svcSel = new Set(); svcSkip = {}; svcAsk = null; svcTyre0 = tyre(); }
    const it = forceTyres(repairItems(o.getDamage())), used = it.filter((x) => svcSel.has(x.key)).reduce((a, x) => a + x.sec, 0), over = Math.max(0, used - BUDGET);
    if (!it.length) return `<div style="margin-top:10px;font-size:14px"><span style="font-size:13px;letter-spacing:.12em;color:#f2c14e">REPAIRS · 30:00 SERVICE TIME</span> <span style="opacity:.8">· no damage: nothing to fix</span></div>`;
    const sm = (attr, txt) => `<button ${attr} style="cursor:pointer;font:12px ${FONT};color:#fff;background:#1b232d;border:1px solid #2c3644;border-radius:6px;padding:1px 7px;margin-left:6px">${txt}</button>`;
    return `<div style="margin-top:8px"><div style="display:flex;justify-content:space-between;align-items:center"><span style="font-size:13px;letter-spacing:.12em;color:#f2c14e">REPAIRS · 30:00${sm('data-fixall', 'all')}${sm('data-fixnone', 'none')}</span><span style="font-size:14px;font-weight:bold;color:${over ? '#ff8a6a' : '#7fe08a'}">${over ? 'over by ' + mmss(over) + ': +' + Math.ceil(over / 60) * 10 + ' s' : 'used ' + mmss(used) + ' · left ' + mmss(BUDGET - used)}</span></div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:3px 5px;margin-top:4px">${it.map((x) => `<button data-fix="${x.key}" title="${x.label}" style="cursor:pointer;display:flex;justify-content:space-between;gap:4px;font:12px/1.25 ${FONT};color:#fff;background:${svcSel.has(x.key) ? '#173a22' : '#1b232d'};border:1.5px solid ${svcSel.has(x.key) ? '#7fe08a' : '#2c3644'};border-radius:6px;padding:2px 6px;text-align:left;white-space:nowrap;overflow:hidden"><span style="overflow:hidden;text-overflow:ellipsis">${svcSel.has(x.key) ? '&#10003; ' : ''}<span style="color:${x.v > 0.5 ? '#ff8a6a' : x.v > 0.2 ? '#f0b52e' : '#c8c4b8'}">&#9679;</span> ${x.label.replace('Suspension ', 'Susp. ').replace('Replace the ', 'New ').replace('Refit the ', 'Refit ')}</span><span style="opacity:.8">${mmss(x.sec)}</span></button>`).join('')}</div></div>`;
  }
  function applyService() { // (on the way out of the service park) the chosen repairs, the time penalty, the car's state into the event
    if (!event || !event.legs.length || !o.getDamage) return;
    if (noSvc()) { event.cs = o.getDamage(); saveEvent(); return; } // (step 110)
    const D = o.getDamage(), it = forceTyres(repairItems(D)), used = it.filter((x) => svcSel.has(x.key)).reduce((a, x) => a + x.sec, 0);
    for (const x of it) if (svcSel.has(x.key)) {
      if (x.key[0] === 'w') D.w[+x.key[1]] = 0;
      else if (x.key[0] === 'z') { const z = x.key.slice(1); D.dmg[z] = 0; if (D.bw) D.bw[z] = 0; D.dents = D.dents.filter((d) => (Math.abs(d.lon) > Math.abs(d.lat) * 1.5 ? (d.lon > 0 ? 'front' : 'rear') : d.lat > 0 ? 'left' : 'right') !== z); }
      else if (x.key === 'eng') D.eh = 1;
      else if (x.key[0] === 'f' && D.fl) D.fl = D.fl.filter((k) => 'f' + k !== x.key);
      else if (x.key === 'parts') D.parts = {};
      else if (x.key === 'tyres' && D.ty) D.ty = fitSet(tset(), tyre(), D.ty, true) || D.ty.map(() => ({ wear: 0, air: 1, leak: 0, state: 'ok', flatM: 0, rimAt: 0 }));
      else if (x.key.startsWith('tw') && D.ty) D.ty[+x.key[2]] = { wear: 0, air: 1, leak: 0, state: 'ok', flatM: 0, rimAt: 0 };
    }
    o.setDamage(D); event.cs = D; event.svc = event.svc || []; event.svc[event.next] = Math.ceil(Math.max(0, used - BUDGET) / 60) * 10; saveEvent();
  }
  // (step 38) the page for another stage loads behind a picture of this garage (main.js o.leave: taken right after the next frame is drawn)
  const toStage = (k, pg, race) => {
    try { if (race) sessionStorage.setItem('rally_race', JSON.stringify(race)); else sessionStorage.removeItem('rally_race'); sessionStorage.setItem('rally_page', pg); sessionStorage.setItem('rally_snap_txt', allStages[k] ? allStages[k].short + ' ' + allStages[k].name : ''); } catch (e) { /* no session storage */ }
    const q = new URLSearchParams(location.search); q.set('stage', k); const go = () => { location.search = q.toString(); };
    if (o.leave) o.leave(go); else go();
  };

  // ---------- the menus ----------
  // (20 Nov, Ats: 'make the menu logical; a racing menu background instead of the stage; better map checking; clear steps before and
  // after the stages'). The pages and their order (the step chips at the top of each page show where you are):
  //   main      Start rally / Single stage / Garage / Standings / Settings / Driver name                       [garage behind]
  //   rally     the rally at a glance + THE SEASON (summer / winter, 28 Nov): Enter reloads SS1 with that season's weather   [garage]
  //   car       the car for the rally (fixed for all of it) or for the single stage; car setup (T)             [garage]
  //   service   SERVICE PARK before EVERY stage of a rally (also before SS1): times so far, the next stage's
  //             map + height profile, its forecast, the tyres, car setup; repairs will go here                [garage]
  //   grid      START LINE of a rally stage: forecast, the tyres fitted, map, record; Enter = countdown       [the stage, camera round the car]
  //   tyres     START LINE of a single stage: the same with the tyre choice on it                             [the stage]
  //   stage     single stage: the stage list with a big map + height profile of the chosen one              [garage]
  //   garage    the six cars and their setup, outside a rally                                                 [garage]
  //   standings, controls, final                                                                              [garage]
  // rally : main > rally > car > service(SS1) > grid(SS1) > run > results > service(SS2: loads SS2) > grid(SS2) > ... > final
  // single: main > stage > car > tyres (start line) > run > results > start line again / another car / main menu
  const STG = stages[stageIndex]; // (the loaded stage's own data: route points, surfaces, villages; world.stage only carries a summary)
  const GARAGE_PAGES = new Set(['main', 'rallies', 'rally', 'stage', 'car', 'garage', 'standings', 'controls', 'service', 'final', 'podium', 'crown', 'champ']);
  let page = 'main', sel = 0, stageSel = stageIdx, viewStage = stageIdx, ralSel = Math.max(0, RALLIES.findIndex((R) => R.id === RALLY.id)), resView = 'champ'; // (step 101) ralSel: the card chosen on the Rally page, resView: the Results page's tab
  try { const p0 = sessionStorage.getItem('rally_page'); if (p0) { page = p0; sessionStorage.removeItem('rally_page'); } } catch (e) { /* no session storage */ }
  // a rally in progress belongs to this page only if this is the stage it has reached; anything else (the file opened afresh, another
  // stage picked by hand) drops it
  if (event && abandon()) { // (step 104: loaded again in the middle of a stage) out of that stage; the rally waits under Continue, or its result shows
    if (event.legs.length < stages.length) { event = null; saveEvent(); page = 'main'; } }
  if (event && event.legs.length < stages.length && !(event.next === stageIndex && (event.legs.length > 0 || page === 'car' || page === 'rally'))) { event = null; saveEvent(); if (page === 'grid' || page === 'service') page = 'main'; }
  if (event && event.legs.length > 0 && event.legs.length < stages.length) { page = 'grid'; if (event.car && event.car !== carId()) setCar(event.car); if (event.tyre) setTyre(event.tyre); } // (the tyres fitted at the service park)
  if (event && event.legs.length > 0 && event.cs && o.setDamage) o.setDamage(event.cs); // (step 29: the damage the car left the service park with)
  if (!event && (page === 'grid' || page === 'service' || page === 'rally')) page = 'main';
  const totKm = stages.reduce((a, S) => a + (S.km || 0), 0);
  // (step 101, 22 Dec, Ats: 'it's just a lot of different parts like Rally Tartu, Uru Rally, championship, free ride and single stages ... so it's
  // more thought through and comfortable for the player') THE MAIN MENU by what you want to do: a rally (both rallies and the championship on one
  // page), one stage (timed or free drive, a switch on that page), the car, the results, the settings. 'Continue' is first when a rally is waiting.
  const MAIN0 = [['rallies', 'Rally', `${RALLIES.map((R) => R.name).join(' and ')}: a full rally for championship points`],
    ['stage', 'Single stage', 'Any stage: against the clock, or a free drive'], ['garage', 'Garage', 'Choose your car and set it up'],
    ['standings', 'Results', 'Championship, stage times, rally times'], ['settings', 'Settings', 'Graphics, sound, radio, camera, keys'], ['name', 'Driver', '']];
  const MAINS = () => { const x = !event && savedRally(); return x ? [['continue', 'Continue the rally', (x.sum || 'The rally you left')]].concat(MAIN0) : MAIN0; };
  let MAIN = MAINS();
  const hint = (t) => `<div style="margin-top:14px;opacity:.6;font-size:14px">${t}</div>`;
  const BACK = `${KBD('Backspace')} back`;
  const primary = (attr, html) => `<button ${attr} style="cursor:pointer;white-space:nowrap;font:bold 18px ${FONT};color:#111;background:#f2c14e;border:0;border-radius:9px;padding:10px 20px">${html}</button>`;
  const second = (attr, html) => `<button ${attr} style="cursor:pointer;white-space:nowrap;font:bold 15px ${FONT};color:#fff;background:#1b232d;border:2px solid #2c3644;border-radius:9px;padding:8px 14px">${html}</button>`;
  const footer = (left, ...btns) => `<div style="margin-top:14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div style="opacity:.8;flex:1;min-width:160px">${left || ''}</div><div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end">${btns.join('')}</div></div>`;
  const PW = () => Math.max(280, Math.min(568, Math.round(Math.min(620, innerWidth * 0.46) - 54))); // (inner width of the side panel)
  const CONTROLS = [
    ['Driving', [['W / &uarr;', 'throttle'], ['S / &darr;', 'brake, then reverse'], ['A D / &larr; &rarr;', 'steer'], ['Space', 'handbrake'], ['R', 'back on the road (the clock keeps running)'], ['F', 'repair the car (+60 s; a huge crash ends the stage)']]],
    ['Menus', [['&uarr; &darr; &larr; &rarr;', 'choose'], ['Enter', 'OK / next step'], ['Backspace', 'back one step'], ['M', 'map of the stage'], ['T', 'car setup'], ['Esc', 'pause + menu: settings, restart']]],
    ['View and the rest', [['C', 'camera'], ['B', 'look back'], ['Q Z / mouse drag', 'look around the car'], ['O', 'photo mode'], ['[ ]', 'time of day'], ['1 2 3 4', 'graphics: Low, Medium, High, Ultra'], ['N', 'sound on / off']]],
  ];
  function legsHtml() { // the stages of the rally so far: time each, the stage record, and the total
    const td = 'padding:3px 8px';
    return `<table style="width:100%;border-collapse:collapse;font-size:15px">${stages.map((S, k) => { const l = event.legs[k], rec = best[S.id] && best[S.id].all; return `<tr style="${l ? '' : 'opacity:.5'}"><td style="${td}">${S.short} ${S.name}</td><td style="${td};opacity:.7">${S.km ? S.km.toFixed(2) + ' km' : ''}</td><td style="${td};opacity:.6;font-size:14px">${l && rec ? 'record ' + fmt(rec.t) : ''}</td><td style="${td};font-weight:bold;text-align:right">${l ? (l.sr ? '<span style="color:#ff8a6a;font-size:13px" title="' + esc(l.why || '') + '">SUPER RALLY </span>' : '') + fmt(l.t) : k === event.next ? 'next' : '--'}</td></tr>`; }).join('')}<tr style="border-top:1px solid #3a4656"><td style="${td};font-weight:bold">Rally time</td><td></td><td></td><td style="${td};font-weight:bold;text-align:right;color:#f2c14e">${fmt(evTotal())}</td></tr></table>`;
  }
  function eventStandingsHtml(hi, list) {
    const evB = list || evBest;
    if (!evB.length) return '<div style="opacity:.65">No finished rallies yet.</div>';
    const td = 'padding:2px 6px', rec = evB[0].total;
    return '<table style="width:100%;border-collapse:collapse;font-size:14px">' + evB.slice(0, 20).map((r, k) => `<tr style="${hi && r.id === hi ? 'background:rgba(242,193,78,.18);' : ''}"><td style="${td};opacity:.7">${k + 1}.</td><td style="${td};font-weight:bold">${esc(r.name)}</td><td style="${td};font-weight:bold">${fmt(r.total)}</td><td style="${td};opacity:.75">${k ? '+' + (r.total - rec).toFixed(1) : ''}</td><td style="${td}">${carLabel(r.car)}${r.diff && r.diff !== 'normal' ? ' · ' + DIFFICULTY[r.diff].name : ''}${r.bo ? ' · <span style="color:#ff8a6a">boosted</span>' : ''}</td><td style="${td};opacity:.7">${(r.legs || []).map((t) => fmt(t)).join(' + ')}</td><td style="${td};opacity:.6;text-align:right">${r.date || ''}</td></tr>`).join('') + '</table>';
  }
  function startRally(rid) { // always from the first stage (step 91: of this rally, or of rid: its first stage loads)
    rid = rid || RALLY.id; event = { car: null, legs: [], next: 0, rally: rid }; saveEvent(); // (step 101: a saved rally is dropped only when the new one's season is chosen)
    if (rid !== RALLY.id || stageIndex !== 0) toStage(gIdx(0, rid), 'rally'); else if (state !== 'ready') again('rally'); else go('rally'); // (from a results screen too: back to the start first)
  }
  function endRally() { const drop = !!(event && (event.season || event.legs.length)); event = null; saveEvent(drop); sel = 0; go('main'); }
  function quitResults() { // (step 101) from a stage's result card: in a rally the stage is in the books, so it stays saved; the last stage goes on to the rally's result
    if (event && event.legs.length >= stages.length) { onward(); return; }
    if (event) { rebuildWreck(); event = null; saveEvent(); } again('main');
  }
  function leaveRally() { event = null; saveEvent(); sel = 0; go('main'); } // (step 101) out of the service park / off the start line: the rally stays saved ('Continue the rally')
  function nextStage() { if (event && event.next < stages.length) toStage(gIdx(event.next), 'grid'); }
  function finishRally() { // after the last stage: the total goes into the rally standings (once)
    if (!event.saved) {
      const d = new Date(), id = d.getTime();
      evBest.push({ id, rally: RALLY.id, name: driver || 'Driver', car: event.car, diff: event.diff || 'normal', total: evTotal(), legs: event.legs.map((l) => l.t), ...(event.legs.some((l) => l.bo) ? { bo: 1 } : null), date: d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear() });
      evBest.sort((a, b) => a.total - b.total); evBest.length = Math.min(evBest.length, 20);
      try { localStorage.setItem(EVBEST_KEY, JSON.stringify(evAll.filter((r) => (r.rally || 'uru') !== RALLY.id).concat(evBest))); } catch (e) { /* private mode */ }
      event.saved = id; saveChamp(); saveEvent();
    }
  }
  // ---------- (step 91) CHAMPIONSHIP POINTS: when a rally ends, every finisher's points (points.js) go into the championship
  // (localStorage CHAMP_KEY: { rallies: { uru: { pts, at, driver, car } } }). The latest finished result of each rally counts. ----------
  const loadChamp = () => { try { const c = JSON.parse(localStorage.getItem(CHAMP_KEY) || 'null'); return c && c.rallies ? c : { rallies: {} }; } catch (e) { return { rallies: {} }; } };
  function evPoints() {
    const n = stages.length, time = (id, k) => (id === 'me' ? event.legs[k].t : (((event.rv || [])[k] || []).find((y) => y.id === id) || { t: 1e9 }).t);
    return rallyPoints(totalsAfter(n), time, n, RALLY.sundayN);
  }
  function saveChamp() {
    putChamp(addRally(loadChamp(), RALLY.id, { pts: evPoints(), at: Date.now(), driver: driver || 'You', car: event.car }));
  }
  // (step 111) THE SEASON: after a rally on to the one not driven yet; after the last one the champion's ceremony (page 'crown'), then a new season
  const RIDS = RALLIES.map((R) => R.id), putChamp = (c) => { try { localStorage.setItem(CHAMP_KEY, JSON.stringify(c)); } catch (e) { /* private mode */ } };
  const champRows = (c) => champTable((c || loadChamp()).rallies, RIDS, champCrews());
  function crown() { const c = loadChamp(); putChamp(closeSeason(c, champRows(c), Date.now())); go('crown'); }
  function startSeason() { putChamp(newSeason(loadChamp())); startRally(RIDS[0]); }
  function seasonStep() { if (page === 'crown') { startSeason(); return; } const c = loadChamp(), n = nextRally(c, RIDS); if (n) startRally(n); else if (!c.closed) crown(); else startSeason(); } // (the final page's yellow button)
  const seasonBtn = () => { const c = loadChamp(), n = nextRally(c, RIDS); return n ? 'Next: ' + RALLIES.find((R) => R.id === n).name : c.closed ? 'New season' : 'The champion\u2019s ceremony'; };
  function seasonsHtml() { // under the championship table: the ceremony when both rallies are driven, the seasons before this one
    const c = loadChamp(), S = c.seasons || [];
    return (seasonDone(c, RIDS) ? `<div style="margin-top:10px;display:flex;justify-content:flex-end">${primary('data-season1', seasonBtn())}</div>` : '')
      + (S.length ? `<div style="font:600 18px ${COND};margin:8px 0 2px;color:#f2c14e">Seasons</div>` + S.slice(-6).map((x, k) => `<div style="font-size:14px;margin:2px 0">${S.length - Math.min(6, S.length) + k + 1}. Champion: <b>${esc(x.champ)}</b>${x.pos > 1 ? ` · you P${x.pos}, ${x.pts} points` : ''}</div>`).join('') : '');
  }
  let showKey = '', showNow = null;
  function ceremony() { // what the stage shows (podium.js): the rally's top three, or the championship's
    if (state !== 'ready' || !(page === 'crown' || (page === 'podium' && event))) { showKey = ''; return null; }
    const k = page + (event ? event.saved || event.legs.length : ''); if (k === showKey) return showNow; showKey = k;
    const row = (r) => ({ name: r.name, short: r.name.split(' ').pop(), me: !!r.me, suit: r.me ? (o.suitOf ? o.suitOf(event && event.car) : 0xc8102e) : RIVAL_SUIT[r.id] || 0x3a4a5a });
    return (showNow = page === 'crown' ? { kicker: CHAMP_NAME.toUpperCase() + ' CHAMPIONSHIP', title: 'CHAMPIONS', big: true, rows: champRows().slice(0, 3).map(row) }
      : { kicker: 'SAUGA RALLY · PODIUM', title: RALLY_NAME.toUpperCase(), rows: totalsAfter(stages.length).filter((r) => !r.dnf).slice(0, 3).map(row) });
  }
  const champCrews = () => RIVALS.map((r) => ({ id: r.id, name: r.name, car: r.car, num: r.num })).concat([{ id: 'me', name: driver || 'You', car: '', me: true }]);
  function champHtml(full) { // the championship table: position, crew, points per rally, total
    const c = loadChamp(), ids = RALLIES.map((R) => R.id), rows = champTable(c.rallies, ids, champCrews()), td = 'padding:2px 6px', any = ids.some((id) => c.rallies[id]);
    const head = `<tr style="opacity:.65;font-size:13px"><td style="${td}"></td><td style="${td}"></td><td style="${td}">Crew</td>${RALLIES.map((R) => `<td style="${td};text-align:right">${R.name}</td>`).join('')}<td style="${td};text-align:right">Points</td></tr>`;
    const cell = (p) => (p ? `${p.total}${p.pos ? ` <span style="opacity:.55;font-size:13px">P${p.pos}</span>` : ' <span style="opacity:.55;font-size:13px">out</span>'}` : '<span style="opacity:.4">-</span>');
    return (any ? '' : `<div style="opacity:.7;margin:4px 0 6px">No rally finished yet: points come at the end of each rally.</div>`)
      + `<table style="width:100%;border-collapse:collapse;font-size:${full ? 14 : 13}px">${head}${rows.slice(0, full ? 99 : 12).map((r, k) => `<tr style="${r.me ? 'background:rgba(242,193,78,.2);font-weight:bold' : ''}"><td style="${td};opacity:.7">${k + 1}.</td><td style="${td};opacity:.7">${r.num ? '#' + r.num : ''}</td><td style="${td}">${esc(r.name)}${r.car ? ` <span style="opacity:.6;font-weight:normal;font-size:13px">${esc(r.car)}</span>` : ''}</td>${r.per.map((p) => `<td style="${td};text-align:right;font-variant-numeric:tabular-nums">${cell(p)}</td>`).join('')}<td style="${td};text-align:right;font-weight:bold;color:#f2c14e">${r.total}</td></tr>`).join('')}</table>`;
  }
  function pointsHtml() { // this rally's points: the classification, Super Sunday and the Power Stage (the scorers)
    const P = evPoints(), td = 'padding:2px 6px', crews = champCrews(), sun = stages.slice(-Math.max(1, RALLY.sundayN)).map((S) => S.short).join(' + ');
    const rows = Object.keys(P).filter((id) => P[id].total > 0).sort((a, b) => P[b].total - P[a].total || P[a].pos - P[b].pos);
    return `<div style="opacity:.75;font-size:13px;margin-bottom:3px">Rally 25-17-15-12-10-8-6-4-2-1 · Super Sunday (${sun}) 5-4-3-2-1 · Power Stage (${stages[stages.length - 1].short}) 5-4-3-2-1</div>`
      + `<table style="width:100%;border-collapse:collapse;font-size:14px"><tr style="opacity:.65;font-size:13px"><td style="${td}">Crew</td><td style="${td};text-align:right">Rally</td><td style="${td};text-align:right">Sunday</td><td style="${td};text-align:right">Power</td><td style="${td};text-align:right">Points</td></tr>`
      + rows.map((id) => { const p = P[id], c = crews.find((x) => x.id === id) || { name: id }; return `<tr style="${id === 'me' ? 'background:rgba(242,193,78,.2);font-weight:bold' : ''}"><td style="${td}">P${p.pos} ${esc(c.name)}</td><td style="${td};text-align:right">${p.rally || ''}</td><td style="${td};text-align:right">${p.sunday || ''}</td><td style="${td};text-align:right">${p.power || ''}</td><td style="${td};text-align:right;font-weight:bold;color:#f2c14e">${p.total}</td></tr>`; }).join('')
      + (P.me && !P.me.total ? `<tr><td style="${td};opacity:.7" colspan="5">You: ${P.me.pos ? 'P' + P.me.pos + ', no points' : 'out of the rally, no points'}</td></tr>` : '') + '</table>';
  }
  // the steps of the flow you are in, as chips at the top of the page
  function stepsHtml() { // (step 101) in a rally: its stages as one row (done, next, to come); a single stage: the three steps to the start
    if (event) {
      const now = Math.min(event.next, stages.length), fin = page === 'final' || page === 'podium';
      return `<div style="display:flex;gap:4px;margin:7px 0 9px">${stages.map((S, k) => { const done = fin || k < now, on = !fin && k === now;
        return `<div style="flex:1;min-width:0"><div style="height:4px;border-radius:2px;background:${done ? '#7fb98a' : on ? '#f2c14e' : '#2c3644'}"></div><div style="font:600 13px/1.3 ${COND};margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:${on ? '#f2c14e' : done ? '#b9d6bf' : '#8494a5'}">${S.short} ${S.name}</div></div>`; }).join('')}</div>`;
    }
    const L = ['Stage', 'Car', 'Start line'], i = state === 'done' || state !== 'ready' ? 3 : page === 'tyres' ? 2 : page === 'car' ? 1 : 0;
    if (i === 3) return '<div style="height:6px"></div>';
    return `<div style="display:flex;gap:4px;margin:7px 0 9px">${L.map((t, k) => `<div style="flex:1"><div style="height:4px;border-radius:2px;background:${k < i ? '#7fb98a' : k === i ? '#f2c14e' : '#2c3644'}"></div><div style="font:600 13px/1.3 ${COND};margin-top:3px;color:${k === i ? '#f2c14e' : k < i ? '#b9d6bf' : '#8494a5'}">${k + 1}. ${t}</div></div>`).join('')}</div>`;
  }

  // ---------- stage maps: the route from the GPX, coloured by surface, start / splits / finish, villages, and the height profile ----------
  const SURF_COL = { gravel: '#d6b36c', tarmac: '#a3adb8', dirt: '#b8915a', mud: '#8a6440' };
  function routeOf(S) {
    if (S._route) return S._route;
    const lat0 = S.pts[0][0], lon0 = S.pts[0][1], kx = 6371000 * Math.PI / 180 * Math.cos(lat0 * Math.PI / 180), kz = 6371000 * Math.PI / 180;
    const P = []; let s = 0;
    for (const [la, lo, e] of S.pts) { const x = (lo - lon0) * kx, z = -(la - lat0) * kz; if (P.length) { const q = P[P.length - 1], d = Math.hypot(x - q.x, z - q.z); if (d < 0.8) continue; s += d; } P.push({ x, z, e, s }); }
    return (S._route = { P, L: s });
  }
  const surfName = (S, s) => { let v = S.surfaces[0][1]; for (const [s0, n] of S.surfaces) if (s >= s0) v = n; return v; };
  const finOf = (S) => S.finishS || (S.km || 1) * 1000;
  function pointAt(R, s) { const P = R.P; let k = 1; while (k < P.length - 1 && P[k].s < s) k++; const a = P[k - 1], b = P[k], f = Math.max(0, Math.min(1, (s - a.s) / ((b.s - a.s) || 1))); return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, e: a.e + (b.e - a.e) * f }; }
  const mapCache = {};
  function stageMapURL(S, w, h, big) {
    const key = S.id + '|' + w + '|' + h + '|' + (big ? 1 : 0); if (mapCache[key]) return mapCache[key];
    const R = routeOf(S), fin = Math.min(finOf(S), R.L), cv = document.createElement('canvas'); cv.width = w * 2; cv.height = h * 2;
    const g = cv.getContext('2d'); g.scale(2, 2);
    const ph = Math.round(h * (big ? 0.18 : 0.26)), mh = h - ph - 4;
    g.fillStyle = '#0e141b'; g.fillRect(0, 0, w, h);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of R.P) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    const pad = big ? 46 : 16, sc = Math.min((w - 2 * pad) / (x1 - x0 || 1), (mh - 2 * pad) / (z1 - z0 || 1));
    const ox = (w - (x1 - x0) * sc) / 2 - x0 * sc, oz = (mh - (z1 - z0) * sc) / 2 - z0 * sc, X = (p) => [ox + p.x * sc, oz + p.z * sc];
    g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 1; const step = 500 * sc;
    if (step > 10) { g.beginPath(); for (let x = ((ox % step) + step) % step; x < w; x += step) { g.moveTo(x, 0); g.lineTo(x, mh); } for (let z = ((oz % step) + step) % step; z < mh; z += step) { g.moveTo(0, z); g.lineTo(w, z); } g.stroke(); }
    g.lineCap = 'round'; g.lineJoin = 'round';
    const lw = big ? 6 : 3.2;
    g.strokeStyle = '#000'; g.lineWidth = lw + (big ? 5 : 2.6); g.beginPath(); R.P.forEach((p, i) => { const [a, b] = X(p); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); g.stroke();
    for (let i = 1; i < R.P.length; i++) {
      const a = R.P[i - 1], b = R.P[i], after = a.s >= fin;
      g.strokeStyle = after ? 'rgba(255,255,255,.28)' : SURF_COL[surfName(S, (a.s + b.s) / 2)] || '#ccc'; g.lineWidth = after ? lw * 0.45 : lw;
      g.beginPath(); g.moveTo(...X(a)); g.lineTo(...X(b)); g.stroke();
    }
    const font = (px, bold) => `${bold ? 'bold ' : ''}${px}px ${FONT}`;
    const label = (txt, a, b, px, col) => { g.font = font(px, true); g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(txt, a, b); g.fillStyle = col; g.fillText(txt, a, b); };
    if (big) for (let s = 1000; s < fin - 150; s += 1000) { const [a, b] = X(pointAt(R, s)); g.fillStyle = '#fff'; g.beginPath(); g.arc(a, b, 3.2, 0, 7); g.fill(); label(String(s / 1000), a + 6, b + 14, 12, '#dfe7ef'); }
    if (big || w >= 300) for (const v of S.villages || []) { const [a, b] = X(pointAt(R, v.s)); label(v.name.toUpperCase(), a + 9, b - 8, big ? 15 : 11, 'rgba(255,255,255,.85)'); }
    const disc = (p, r, fill, txt) => { const [a, b] = X(p); g.fillStyle = fill; g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.beginPath(); g.arc(a, b, r, 0, 7); g.fill(); g.stroke(); if (txt) { g.font = font(r * 1.3, true); g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, a, b + 0.5); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; } };
    (S.splits || []).forEach((s, k) => disc(pointAt(R, s), big ? 9 : 5.5, '#f2c14e', big || w >= 300 ? String(k + 1) : ''));
    disc(pointAt(R, S.startS || 0), big ? 10 : 6, '#3fbf5a', big ? 'S' : '');
    { const [a, b] = X(pointAt(R, fin)), q = big ? 6 : 3.5; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(a - 1.5 * q + i * q, b - 1.5 * q + j * q, q, q); } g.strokeStyle = '#fff'; g.lineWidth = 1; g.strokeRect(a - 1.5 * q, b - 1.5 * q, 3 * q, 3 * q); }
    if (big || w >= 300) { // north arrow and scale bar
      const nx = w - (big ? 26 : 16), ny = big ? 30 : 18; g.fillStyle = '#dfe7ef'; g.beginPath(); g.moveTo(nx, ny - 10); g.lineTo(nx + 6, ny + 6); g.lineTo(nx, ny + 2); g.lineTo(nx - 6, ny + 6); g.closePath(); g.fill(); label('N', nx - 4, ny + 20, 11, '#dfe7ef');
      const len = 1000 * sc < w * 0.3 ? 1000 : 500, bx = big ? 24 : 12, by = mh - (big ? 18 : 10); g.fillStyle = '#dfe7ef'; g.fillRect(bx, by, len * sc, 3); g.fillRect(bx, by - 4, 2, 7); g.fillRect(bx + len * sc - 2, by - 4, 2, 7); label(len === 1000 ? '1 km' : '500 m', bx, by - 7, 11, '#dfe7ef');
    }
    // the height profile under the map: the road height from start to finish, the surface as a strip under it, the splits as lines
    const py = mh + 4, n = 160; g.fillStyle = '#121a23'; g.fillRect(0, py, w, ph);
    const E = []; let mn = 1e9, mx = -1e9; for (let k = 0; k <= n; k++) { const e = pointAt(R, fin * k / n).e; E.push(e); mn = Math.min(mn, e); mx = Math.max(mx, e); }
    const span = Math.max(12, mx - mn), mid = (mx + mn) / 2, lo = mid - span / 2, Y = (e) => py + ph - 8 - (e - lo) / span * (ph - 18), Xp = (k) => 8 + (w - 16) * k / n;
    g.beginPath(); g.moveTo(Xp(0), py + ph - 6); E.forEach((e, k) => g.lineTo(Xp(k), Y(e))); g.lineTo(Xp(n), py + ph - 6); g.closePath(); g.fillStyle = 'rgba(80,120,160,.35)'; g.fill();
    g.beginPath(); E.forEach((e, k) => { if (k) g.lineTo(Xp(k), Y(e)); else g.moveTo(Xp(k), Y(e)); }); g.strokeStyle = '#9fc7ff'; g.lineWidth = 1.5; g.stroke();
    for (let k = 0; k < n; k++) { g.fillStyle = SURF_COL[surfName(S, fin * (k + 0.5) / n)] || '#ccc'; g.fillRect(Xp(k), py + ph - 5, (w - 16) / n + 0.5, 3); }
    g.strokeStyle = 'rgba(242,193,78,.6)'; g.setLineDash([3, 3]); (S.splits || []).forEach((s) => { const x = 8 + (w - 16) * s / fin; g.beginPath(); g.moveTo(x, py + 4); g.lineTo(x, py + ph - 6); g.stroke(); }); g.setLineDash([]);
    label(`${Math.round(mn)}–${Math.round(mx)} m`, w - (big ? 90 : 62), py + 14, big ? 12 : 10, '#9fc7ff');
    if (big) label('HEIGHT PROFILE', 10, py + 14, 11, '#9fc7ff');
    return (mapCache[key] = cv.toDataURL());
  }
  const mapImg = (S, w, h, big) => `<img src="${stageMapURL(S, w, h, big)}" width="${w}" height="${h}" style="display:block;border-radius:8px;border:1px solid #2c3644;flex:none">`;
  const surfMix = (S) => { const t = S.id === st.id ? tarmacShare : tarmacOf(S), gr = Math.round((1 - t) * 100); return (gr ? 'Gravel ' + gr + ' %' : '') + (gr && gr < 100 ? ' · ' : '') + (gr < 100 ? 'Tarmac ' + (100 - gr) + ' %' : ''); };
  const recLine = (S) => { const b = S.id === st.id ? recOf(st.id, cls0) : best[S.id] && best[S.id].all; return b ? `<b style="color:#f2c14e">${fmt(b.t)}</b> · ${esc(b.name || '')} · ${carLabel(b.car)}` : '--'; };
  const legendHtml = `<span style="display:inline-flex;gap:12px;align-items:center;flex-wrap:wrap"><span><i style="display:inline-block;width:18px;height:5px;background:${SURF_COL.gravel};vertical-align:middle;margin-right:5px"></i>gravel</span><span><i style="display:inline-block;width:18px;height:5px;background:${SURF_COL.tarmac};vertical-align:middle;margin-right:5px"></i>tarmac</span><span><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#3fbf5a;vertical-align:middle;margin-right:5px"></i>start</span><span><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#f2c14e;vertical-align:middle;margin-right:5px"></i>splits</span><span>&#9873; finish</span></span>`;
  // M on a menu page: the map of the stage that page is about, full size, with the height profile
  const prev = document.createElement('div'); prev.id = 'rallyMap';
  prev.style.cssText = `position:fixed;inset:0;z-index:45;display:none;align-items:center;justify-content:center;background:rgba(5,8,12,.84);backdrop-filter:blur(3px);cursor:pointer;font:15px ${FONT};color:#fff`;
  document.body.appendChild(prev); prev.addEventListener('click', () => closePreview());
  function openPreview(S) {
    const w = Math.max(400, Math.min(1100, innerWidth - 80)), h = Math.max(300, Math.min(760, innerHeight - 120));
    prev.innerHTML = `<div><div style="display:flex;justify-content:space-between;align-items:baseline;gap:20px;margin-bottom:8px"><b style="font-size:24px">${title(S)}</b><span style="opacity:.75">${S.km ? S.km.toFixed(2) + ' km · ' : ''}${surfMix(S)} · ${S.place || ''}</span></div>${mapImg(S, w, h, true)}
      <div style="display:flex;justify-content:space-between;margin-top:8px;opacity:.8;font-size:14px">${legendHtml}<span>${KBD('M')} ${KBD('Esc')} or click to close</span></div></div>`;
    prev.style.display = 'flex';
  }
  function closePreview() { if (prev.style.display === 'none') return false; prev.style.display = 'none'; return true; }
  function previewStage() { if (state !== 'ready') return null; if (page === 'stage') return allStages[stageSel]; if ((page === 'service' || page === 'rally') && event) return stages[event.next]; return GARAGE_PAGES.has(page) ? STG : null; }
  function mapKey() { if (closePreview()) return true; const S = previewStage(); if (!S) return false; openPreview(S); return true; }
  // ---------- weather forecast + tyres ----------
  const dots = (v) => { const n = v >= 0.99 ? 3 : v >= 0.9 ? 2 : 1; return '<span style="letter-spacing:1px">' + '\u25cf'.repeat(n) + '<span style="opacity:.25">' + '\u25cf'.repeat(3 - n) + '</span></span>'; };
  const isNight = (S) => S.hour >= 22, wxIcon = (w, S) => (w === 'sun' && isNight(S) ? '\u263e' : WX_ICON[w]); // (step 113: no sun on a night stage)
  function forecastHtml(P, S, tShare) { // the forecast card: weather at the start, the chance of a change, the stage's surface
    const [hd0, ln] = forecastText(P), hd = isNight(S) ? hd0.replace(/sunny/i, 'Clear') : hd0, gr = Math.round((1 - tShare) * 100);
    return `<div style="display:flex;gap:14px;align-items:center;background:#16202b;border:1px solid #2c3644;border-radius:10px;padding:7px 12px;margin-top:8px">
      <div style="font-size:38px;line-height:1">${wxIcon(P.start, S)}${P.alt ? `<span style="font-size:22px;opacity:.75;vertical-align:middle"> &rarr; ${WX_ICON[P.alt]}</span>` : ''}</div>
      <div style="flex:1"><div style="font-size:13px;letter-spacing:.12em;color:#9fc7ff">WEATHER FORECAST · ${S.short} ${S.name.toUpperCase()}</div><div style="font-size:20px;font-weight:bold">At the start: ${hd}</div><div style="opacity:.85">${ln}</div>${typeof S.hour === 'number' ? `<div style="opacity:.7;font-size:14px">Start ${String(Math.floor(S.hour)).padStart(2, '0')}:${String(Math.round((S.hour % 1) * 60)).padStart(2, '0')}${S.light ? ' · ' + S.light : ''}</div>` : ''}</div>
      <div style="text-align:right;font-size:14px;white-space:nowrap"><span style="opacity:.6">ROAD</span><br><b>${gr ? 'Gravel ' + gr + ' %' : ''}${gr && gr < 100 ? ' · ' : ''}${gr < 100 ? 'Tarmac ' + (100 - gr) + ' %' : ''}</b><br><span style="opacity:.6">${S.km ? S.km.toFixed(2) + ' km' : ''}</span></div></div>`;
  }
  // (28 Nov, step 26) the tyres: the ones the season allows (a summer rally has no studs), small cards right under the forecast so the choice
  // is on screen without scrolling; the dots are for the conditions of the season (winter: snow / ice / slush / dry tarmac)
  const season = () => (event ? event.season : null), tyreList = () => tyresFor(season());
  const WP = { snow: { start: 'snow' }, frozen: { start: 'frozen' }, slush: { start: 'slush', rainK: 0.7 } };
  function tyresHtml(sel) {
    const td = 'opacity:.72;font-size:13px;white-space:nowrap', winter = season() === 'winter';
    const rows = winter ? [['Snow', (id) => tyreForPlan(id, WP.snow, 0.5)], ['Ice', (id) => tyreForPlan(id, WP.frozen, 0.5)], ['Slush', (id) => tyreForPlan(id, WP.slush, 0.5) / 1.03], ['Tarmac', (id) => tyreScore(id, 'dry', 1)]]
      : [['Dry gravel', (id) => tyreScore(id, 'dry', 0)], ['Dry tarmac', (id) => tyreScore(id, 'dry', 1)], ['Wet', (id) => tyreScore(id, 'wet', 0.5)], ['Snow', (id) => tyreScore(id, 'snow', 0.5)]];
    const shown = season() === 'summer' ? rows.slice(0, 3) : rows;
    return `<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:5px">${tyreList().map((T) => btn(`data-tyre="${T.id}" data-pad${canFit(T.id) ? '' : ' disabled'}`, T.id === sel, `<div style="display:flex;gap:8px;align-items:center${canFit(T.id) ? '' : ';opacity:.4'}"><img src="${drawTyre(T.id)}" width="36" height="27" style="border-radius:4px;border:2px solid ${T.col};flex:none">
      <div style="flex:1;min-width:0"><b style="font-size:14.5px;white-space:nowrap">${T.name}</b> <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${T.col};margin-left:2px"></span>${setNote(T.id)}
      <div style="display:grid;grid-template-columns:auto auto auto auto;justify-content:start;gap:0 5px;margin-top:1px;font-size:13px">${shown.map(([n, f]) => `<span style="${td}">${n}</span><span style="white-space:nowrap;font-size:14px">${dots(f(T.id))}</span>`).join('')}</div></div></div>`)).join('')}</div>`;
  }
  function setNote(id) { // (step 109) on a tyre card in a rally: which set that would be
    if (!event || !event.legs.length) return '';
    const F = setFor(tset(), id, tyNow()), w = Math.round(100 * F.wear) + ' % worn';
    return `<span style="float:right;font-size:13px;color:${F.kind === 'new' ? '#9fc7ff' : F.kind === 'none' ? '#ff8a6a' : F.wear > 0.8 ? '#ff8a6a' : '#7fe08a'}">${F.kind === 'on' ? 'on the car · ' + w : F.kind === 'used' ? 'your set · ' + w : F.kind === 'new' ? 'new set' : 'no set left'}</span>`;
  }
  const setsHtml = () => { const n = event.legs.length ? tset().list.length : 1; return `<span style="float:right;letter-spacing:0;color:#fff;opacity:.85">sets for the rally: ${'\u25a0'.repeat(n)}<span style="opacity:.35">${'\u25a0'.repeat(MAX_SETS - n)}</span> ${n} of ${MAX_SETS} used</span>`; };
  const TYRE_HEAD = `<div style="font-size:13px;letter-spacing:.12em;color:#9fc7ff;margin-top:9px">TYRES · ${KBD('&larr;')} ${KBD('&rarr;')} ${KBD('&uarr;')} ${KBD('&darr;')} or click</div>`;
  const tyreChip = (id) => { const T = tyreById(id); return `<span style="white-space:nowrap"><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${T.col};margin-right:4px"></span>${T.name}</span>`; };
  function stepTyre(dir) { const TL = tyreList(); let k = Math.max(0, TL.findIndex((T) => T.id === tyre())); for (let q = 0; q < TL.length; q++) { k = (k + dir + TL.length * 2) % TL.length; if (canFit(TL[k].id)) break; } setTyre(TL[k].id); if (event && page === 'service') { event.tyre = tyre(); saveEvent(); } showMenu(); drawWx(); }
  // the next stage's forecast in a rally, made once at the service park and handed to the next page load in the event (main.js reads it)
  // (step 110: and the one after it when there is no service between them: event.wx2, for the stage event.wx2For)
  const nextPlan = () => { if (!event.wx || event.wxFor !== event.next) { event.wx = event.wx2 && event.wx2For === event.next ? event.wx2 : makePlan({ season: event.season }); event.wxFor = event.next; saveEvent(); } return event.wx; };
  const planAfter = () => { const k = event.next + 1; if (k >= stages.length || !noSvc(k)) return null; if (!event.wx2 || event.wx2For !== k) { event.wx2 = makePlan({ season: event.season }); event.wx2For = k; saveEvent(); } return event.wx2; };
  // (28 Nov, step 26) the season of the rally, chosen on the rally page: summer (sun, cloud, rain) or winter (each stage snow, frozen or a thaw)
  // (step 43) the difficulty: chosen on the rally page with the season (kept in the event), and used for a single stage too
  let diffSel = 'normal'; try { const d0 = localStorage.getItem('rally_diff'); if (DIFFICULTY[d0]) diffSel = d0; } catch (e) { /* private mode */ }
  const DIFFS = Object.keys(DIFFICULTY);
  function setDiff(k) { if (!DIFFICULTY[k]) return; diffSel = k; try { localStorage.setItem('rally_diff', k); } catch (e) { /* private mode */ } if (!event || !event.legs.length) field = null; showMenu(); }
  const diffRow = () => `<div style="margin-top:8px;font-size:14px;letter-spacing:.12em;color:#f2c14e">DIFFICULTY <span style="opacity:.6;letter-spacing:0">${KBD('&uarr;')} ${KBD('&darr;')}</span></div><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:4px">${DIFFS.map((k) => btn(`data-diff="${k}"`, k === diffSel, `<b style="font-size:15px">${DIFFICULTY[k].name}</b><div style="opacity:.72;font-size:13px;line-height:1.25;margin-top:2px">${DIFFICULTY[k].d}</div>`)).join('')}</div>`;
  let seasonSel = 'summer'; try { seasonSel = localStorage.getItem('rally_season') === 'winter' ? 'winter' : 'summer'; } catch (e) { /* private mode */ }
  const SEASONS = [['summer', 'Summer rally', '☀ ☁ ☔', 'Sun, cloud or rain: each stage has its own forecast, and rain may start or stop during a stage. Gravel, wet and tarmac tyres (no studs).'],
    ['winter', 'Winter rally', '❄ ❅ ☂', 'Each stage its own winter: deep packed snow, frozen and icy with snow on the fields, or a thaw above zero with slush and sleet. Read the temperature and the ground: studs for snow and ice, wet tyres for slush.']];
  function chooseSeason(k) {
    seasonSel = k; try { localStorage.setItem('rally_season', k); } catch (e) { /* private mode */ }
    event.season = k; event.diff = diffSel; event.wx = makePlan({ season: k }); event.wxFor = 0; event.tyre = null;
    { const c = loadChamp(); if (c.closed) putChamp(newSeason(c)); } // (step 111: the champion is crowned: this rally opens the next season)
    if (k === 'summer' && tyre() === 'snow') setTyre('gravel');
    saveEvent(true); toStage(gIdx(0), 'car'); // (SS1 loads again with the season's weather: snow needs its own shaders, made at load)
  }

  // (step 38, Ats: 'no menu scrolling anywhere') the panel is never taller than the window and never scrolls: the long lists went into the
  // dock (below) or into tabs, and whatever still does not fit on a small window is drawn a little smaller (fitPanel: CSS zoom on the inside)
  const PANEL_BASE = `position:fixed;z-index:30;max-height:calc(100vh - 24px);overflow:hidden;box-sizing:border-box;background:rgba(10,14,20,.88);border-radius:14px;padding:15px 24px;font:15px/1.5 ${FONT};color:#fff;backdrop-filter:blur(4px);pointer-events:auto;box-shadow:0 10px 40px rgba(0,0,0,.5)`;
  function fitPanel(el) {
    const In = el.querySelector('.fitIn'); if (!In) return;
    In.style.zoom = ''; const over = el.scrollHeight - el.clientHeight;
    if (over > 1) In.style.zoom = Math.max(0.68, (In.offsetHeight - over - 3) / In.offsetHeight).toFixed(3);
  }
  // (step 38) THE DOCK, bottom right, under the turning car: the details a page has besides its choices (the stage map and its description, the
  // rally standings, the stage times, the stages of the rally). One view at a time; Tab (or a click on its name) shows the next one.
  const dock = document.createElement('div');
  dock.id = 'rallyDock';
  document.body.appendChild(dock);
  const DOCK_BASE = `position:fixed;z-index:30;right:2vw;bottom:2.5vh;width:min(560px,44vw);max-height:calc(100vh - 30px);overflow:hidden;box-sizing:border-box;background:rgba(10,14,20,.86);border-radius:12px;padding:9px 14px 11px;font:14px/1.4 ${FONT};color:#fff;backdrop-filter:blur(4px);pointer-events:auto;box-shadow:0 8px 30px rgba(0,0,0,.45)`;
  dock.style.cssText = DOCK_BASE + ';display:none';
  let dockTab = 0, dockN = 0;
  const tabBtn = (attr, on, t) => `<button ${attr} style="cursor:pointer;white-space:nowrap;font:600 12.5px ${FONT};letter-spacing:.03em;color:${on ? '#111' : '#cfd8e2'};background:${on ? '#f2c14e' : '#1b232d'};border:1px solid ${on ? '#f2c14e' : '#2c3644'};border-radius:7px;padding:3px 10px">${t}</button>`;
  const tabRow = (names, on, attr, keys) => `<div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap">${names.map((t, k) => tabBtn(`${attr}="${k}"`, k === on, t)).join('')}${names.length > 1 ? `<span style="margin-left:auto;opacity:.55;font-size:13px;white-space:nowrap">${keys}</span>` : ''}</div>`;
  function setDock(views) {
    views = (views || []).filter(Boolean); dockN = views.length;
    if (!dockN) { dock.style.display = 'none'; dock.innerHTML = ''; return; }
    if (dockTab >= dockN) dockTab = 0;
    dock.innerHTML = tabRow(views.map((v) => v[0]), dockTab, 'data-dock', `${KBD('Tab')} next`) + `<div class="fitIn" style="margin-top:8px">${views[dockTab][1]}</div>`;
    dock.style.display = 'block'; fitPanel(dock);
  }
  dock.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && b.dataset.dock !== undefined && state === 'ready') { dockTab = +b.dataset.dock; showMenu(); } });
  // the rally standings in two columns, so that every crew fits in the dock at once
  // (step 44) the crews' cards and the title race (rivals.js)
  function crewsHtml() {
    return `<div style="display:grid;grid-template-columns:1fr 1fr;gap:3px 12px;font-size:13px;line-height:1.3">${RIVALS.map((r) => `<div><b style="font-size:13px">#${r.num} ${esc(r.name)}</b> <span style="opacity:.6">${esc(r.car)}</span><br><span style="color:#f2c14e">${traitsOf(r).join(' · ')}</span></div>`).join('')}</div>`;
  }
  function titleHtml(nx) {
    const n = event.legs.length, gr = 1 - tarmacOf(nx), P = nextPlan(), L = titleNotes(totalsAfter(n), gr, P.start, nx.short);
    return `<div style="display:grid;gap:5px;font-size:14px;line-height:1.35">${L.map((t, k) => `<div style="${k ? '' : 'font-weight:bold;'}">${esc(t)}</div>`).join('')}</div><div style="margin-top:7px;opacity:.65;font-size:13px">${nx.short}: ${Math.round(gr * 100)} % gravel · forecast ${P.start}</div>`;
  }
  function classMini(rows) {
    const lead = rows[0].t, half = Math.ceil(rows.length / 2);
    const one = (r, k) => `<div style="display:grid;grid-template-columns:24px 1fr auto 46px;gap:6px;padding:1px 6px;border-radius:5px;${r.me ? 'background:rgba(242,193,78,.2);font-weight:bold;' : ''}${r.dnf ? 'opacity:.5' : ''}"><span style="opacity:.7">${r.dnf ? '-' : k + 1 + '.'}</span><span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.name)}</span><span style="font-variant-numeric:tabular-nums">${r.dnf ? 'out' : fmt(r.t)}</span><span style="opacity:.75;text-align:right;font-variant-numeric:tabular-nums">${r.dnf || !k ? '' : '+' + (r.t - lead).toFixed(1)}</span></div>`;
    return `<div style="display:grid;grid-template-columns:1fr 1fr;grid-auto-flow:column;grid-template-rows:repeat(${half},auto);gap:1px 16px;font-size:14px">${rows.map(one).join('')}</div>`;
  }
  const surfShort = (S) => { const g = Math.round((1 - tarmacOf(S)) * 100); return g >= 95 ? 'gravel' : g <= 5 ? 'tarmac' : g + ' % gravel'; }; // (step 101)
  const mapView = (S, w, h) => [`${S.short} map`, `<div style="display:flex;gap:12px;align-items:flex-start">${mapImg(S, w || 250, h || 150)}<div style="font-size:14px;line-height:1.45"><b style="font-size:15px">${S.short} ${S.name}</b><br><span style="opacity:.8">${S.place || ''}</span><br><span style="opacity:.75">${S.km ? S.km.toFixed(2) + ' km · ' : ''}${surfMix(S)}</span><div style="opacity:.75;margin-top:4px">${S.desc || ''}</div></div></div>`];
  const WIDE = new Set(['rallies', 'stage', 'standings']); // (step 101: two columns)
  function layout(side) { panel.style.cssText = PANEL_BASE + (side ? `;left:3vw;top:50%;transform:translateY(-50%);width:${WIDE.has(page) ? 'min(760px,54vw)' : 'min(620px,46vw)'}` : ';left:50%;top:50%;transform:translate(-50%,-50%);width:min(760px,92vw)'); }
  const carCards = (m, cid) => `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">${cars.map((c) => btn(`data-car="${c.id}"`, c.id === cid, `<b>${c.name}</b>${m.byCar[c.id] ? ` <span style="color:#f2c14e;font-size:13px">${fmt(m.byCar[c.id])}</span>` : ''}<br><span style="opacity:.65;font-size:13px">${c.desc}</span>${c.feel ? `<br><span style="font-size:13px;color:#cfe3ff">${c.feel}</span>` : ''}`)).join('')}</div>`;
  const SETUP_BTN = () => second('data-setup', (o.setupOpen ? 'Close car setup ' : 'Car setup ') + KBD('T'));
  const MAP_BTN = second('data-map', 'Stage map ' + KBD('M'));
  function showMenu() {
    const m = mine(), cid = carId();
    if ((page === 'service' || page === 'grid' || page === 'final' || page === 'rally' || page === 'podium') && !event) page = 'main';
    let h = '', dk = null; // (step 38) dk: the dock's views for this page, [[name, html], ...]
    if (page === 'main') {
      MAIN = MAINS(); if (sel >= MAIN.length) sel = 0;
      h = `<div style="padding:4px 0 0"><div style="font:700 62px/.92 ${COND};letter-spacing:.01em">SAUGA <span style="color:#f2c14e">RALLY</span></div>
        <div style="opacity:.75;margin-top:6px;font-size:16px">Real roads of Estonia, against the clock</div></div>
        <div style="display:grid;gap:7px;margin-top:18px">${MAIN.map(([id, t, d], k) => (id === 'name'
          ? `<div data-main="name" style="display:flex;align-items:center;gap:12px;margin-top:6px;padding:7px 14px;border-radius:9px;border:2px solid ${k === sel ? '#f2c14e' : 'transparent'}"><span style="opacity:.75">Driver</span><input data-drv maxlength="16" value="${esc(driver)}" placeholder="your name" style="width:190px;font:600 16px ${FONT};color:#fff;background:#0e141b;border:1px solid #3a4656;border-radius:6px;padding:4px 9px"><span style="margin-left:auto;font-size:14px;opacity:.55">${BUILD}</span></div>`
          : id === 'continue' ? `<button data-main="continue" style="cursor:pointer;text-align:left;font:inherit;color:#14181d;background:#f2c14e;border:2px solid ${k === sel ? '#fff' : '#f2c14e'};border-radius:9px;padding:11px 16px;margin-bottom:5px"><div style="font:700 25px/1.1 ${COND}">${t}</div><div style="font-size:14.5px;margin-top:3px">${esc(d)}</div></button>`
            : btn(`data-main="${id}"`, k === sel, `<div style="padding:2px 4px"><div style="font:700 23px/1.1 ${COND}">${t}</div><div style="opacity:.75;font-size:14.5px;margin-top:2px">${d}</div></div>`))).join('')}</div>
        ${hint(`${KBD('&uarr;')} ${KBD('&darr;')} choose &nbsp; ${KBD('Enter', true)} open`)}`;
    } else if (page === 'rallies') { // (step 101) the two rallies side by side, and where you are in the championship
      const c = loadChamp(), sv = savedRally(), any = RALLIES.some((R) => c.rallies[R.id]), T = champTable(c.rallies, RALLIES.map((R) => R.id), champCrews()), mp = T.findIndex((r) => r.me);
      const card = (R, k) => { const S = rallyStages(allStages, R.id), km = S.reduce((a, x) => a + (x.km || 0), 0), gr = S.reduce((a, x) => a + (x.km || 0) * (1 - tarmacOf(x)), 0) / (km || 1), r = c.rallies[R.id], p = r && r.pts && r.pts.me, wait = sv && (sv.ev.rally || 'uru') === R.id;
        return btn(`data-rally="${k}"`, k === ralSel, `<div style="padding:4px 4px 6px"><div style="font:700 29px/1.05 ${COND}">${R.name}</div><div style="opacity:.8;margin-top:2px">${R.place} · ${S.length} stages · ${km.toFixed(0)} km · ${Math.round(gr * 100)} % gravel</div>
          <div style="margin:10px 0 11px;display:grid;gap:3px">${S.map((x) => `<div style="display:flex;gap:9px;font-size:14.5px"><b style="font:700 16px/1.35 ${COND};color:#f2c14e;width:30px">${x.short}</b><span style="flex:1">${x.name}</span><span style="opacity:.7">${(x.km || 0).toFixed(1)} km</span></div>`).join('')}</div>
          <div style="border-top:1px solid #33404f;padding-top:8px;font-size:14.5px">${wait ? '<b style="color:#f2c14e">Under way</b>: Continue is in the main menu' : p ? `Last result: <b>${p.pos ? 'P' + p.pos : 'out'}</b> · <b style="color:#f2c14e">${p.total} points</b>` : '<span style="opacity:.75">Not driven yet</span>'}</div></div>`); };
      h = head('RALLY') + H1('Choose the rally') + `<div style="opacity:.8;margin-top:2px">One car and three sets of tyres for all six stages. Points count for the championship.</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px">${RALLIES.map(card).join('')}</div>`
        + footer(any ? `Championship: <b>you are P${mp + 1}</b> with <b style="color:#f2c14e">${T[mp].total}</b> points${mp ? ` · leader ${esc(T[0].name)} ${T[0].total}` : ''}` : 'Championship: no rally finished yet', second('data-champ', 'Championship table'), primary('data-startrally', `${RALLIES[ralSel].name} ${KBD('Enter', true)}`))
        + (sv ? `<div style="margin-top:8px;font-size:14px;opacity:.8">You have a rally under way. It is kept until you choose the season of a new one.</div>` : '');
    } else if (page === 'rally') {
      const rows = stages.map((S) => `<div style="display:flex;gap:10px;align-items:baseline;background:#16202b;border:1px solid #2c3644;border-radius:8px;padding:4px 10px"><b style="font-size:15px;min-width:118px">${S.short} ${S.name}</b><span style="flex:1;opacity:.75;font-size:13px">${S.km ? S.km.toFixed(2) + ' km' : ''} · ${surfMix(S)}</span><span style="font-size:13px;white-space:nowrap"><span style="opacity:.6">record</span> ${(best[S.id] && best[S.id].all) ? `<b style="color:#f2c14e">${fmt(best[S.id].all.t)}</b>` : '--'}</span></div>`).join('');
      h = head(RALLY_NAME.toUpperCase()) + H1('Season and difficulty') + `<div style="opacity:.8;margin-top:2px">${stages.length} stages · ${totKm.toFixed(1)} km against the clock</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px">${SEASONS.map(([k, n, ic, d]) => btn(`data-season="${k}"`, k === seasonSel, `<div style="font-size:24px;letter-spacing:.1em">${ic}</div><b style="font-size:19px">${n}</b><div style="opacity:.75;font-size:13px;line-height:1.35;margin-top:3px">${d}</div>`)).join('')}</div>${diffRow()}
`
        + footer(`Best rally: <b>${evBest[0] ? fmt(evBest[0].total) + '</b> · ' + esc(evBest[0].name) : '--</b>'}`, MAP_BTN, primary('data-gocar', `Next: the car ${KBD('Enter', true)}`))
        + hint(`${KBD('&larr;')} ${KBD('&rarr;')} season &nbsp; ${KBD('&uarr;')} ${KBD('&darr;')} difficulty`);
      dk = [['The stages', `<div style="display:grid;gap:4px">${rows}</div>`], ['The crews', crewsHtml()]];
    } else if (page === 'stage') {
      const S = allStages[stageSel];
      // (step 101) both rallies' stages side by side, six rows each, and the switch: against the clock / free drive (it was its own line in the main menu)
      const row = (T) => { const k = allStages.indexOf(T), b = best[T.id] && best[T.id].all; return btn(`data-stage="${k}"`, k === stageSel, `<div style="display:flex;gap:10px;align-items:center"><b style="font:700 20px/1 ${COND};color:#f2c14e;width:34px">${T.short}</b><div style="flex:1;min-width:0"><div style="font:700 18px/1.15 ${COND};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${T.name}</div><div style="opacity:.75;font-size:14px;white-space:nowrap">${T.km ? T.km.toFixed(1) + ' km · ' : ''}${surfShort(T)}</div></div><div style="text-align:right;font:600 16px/1.2 ${COND};color:${b ? '#f2c14e' : '#6f7f90'}">${b ? fmt(b.t) : 'no time'}</div></div>`); };
      h = head('SINGLE STAGE') + H1('Choose the stage')
        + `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0 12px">${[[false, 'Against the clock', 'Countdown, splits, your record'], [true, 'Free drive', 'No clock: jumps, hidden places, the quarry']].map(([v, t, d]) => btn(`data-free="${v ? 1 : 0}"`, freeRoam === v, `<b style="font-size:16px">${t}</b><div style="opacity:.75;font-size:14px">${d}</div>`)).join('')}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 12px">${RALLIES.map((R) => `<div style="min-width:0"><div style="font:600 16px ${COND};letter-spacing:.05em;opacity:.85;margin-bottom:5px">${R.name}</div><div style="display:grid;grid-template-columns:minmax(0,1fr);gap:6px">${rallyStages(allStages, R.id).map(row).join('')}</div></div>`).join('')}</div>`
        + footer('', second('data-paste', 'Race a shared time'), MAP_BTN, primary('data-picked', `Next: the car ${KBD('Enter', true)}`))
        + hint(`${KBD('&uarr;')} ${KBD('&darr;')} ${KBD('&larr;')} ${KBD('&rarr;')} stage &nbsp; ${KBD('F')} clock / free drive`);
      dk = [mapView(S, 270, 170)];
    } else if (page === 'car' || page === 'garage') {
      const c = cars.find((x) => x.id === cid) || { name: cid, desc: '' };
      const sub = page === 'garage' ? 'GARAGE' : event ? `${RALLY_NAME.toUpperCase()} · CAR FOR THE WHOLE RALLY` : `${freeRoam ? 'FREE DRIVE' : 'SINGLE STAGE'} · ${title(st).toUpperCase()}`;
      h = head(sub) + (page === 'car' ? stepsHtml() : '') + `${H1(c.name)}${event ? '<div style="opacity:.75">It cannot be changed during the rally</div>' : ''}${c.credit ? `<div style="opacity:.55;font-size:13px;margin-top:2px">Model: ${c.credit}</div>` : ''}
        ${carCards(m, cid)}`
        + (page === 'garage'
          ? footer(`Best on ${st.short}: <b>${m.byCar[cid] ? fmt(m.byCar[cid]) : '--'}</b>`, SETUP_BTN()) + hint(`${KBD('&larr;')} ${KBD('&rarr;')} choose &nbsp; ${KBD('Enter', true)} car setup`)
          : footer(`Stage record ${st.short}: ${recLine(st)}`, SETUP_BTN(), primary('data-tyres', `${event ? 'To the service park' : 'To the start line'} ${KBD('Enter', true)}`))
            + hint(`${KBD('&larr;')} ${KBD('&rarr;')} choose`));
    } else if (page === 'tyres') { // the start line of a single stage
      h = head(freeRoam ? 'FREE DRIVE' : 'SINGLE STAGE') + stepsHtml() + `${H1(title(st))}<div style="opacity:.75;font-size:14px">${(L / 1000).toFixed(2)} km · ${surfMix(st)} · car: <b>${carLabel(cid)}</b> · record ${recLine(st)}</div>`
        + (() => { const g = freeRoam ? null : sharedNow(); return g ? `<div style="display:flex;align-items:center;gap:12px;margin-top:8px;padding:6px 12px;border:1px solid #a8681c;border-radius:9px;background:#2a2012"><span style="flex:1">Racing <b>${esc(g.name)}</b>'s time <b style="color:#ffb04a">${fmt(g.t)}</b> · ${esc(carLabel(g.car))} · the amber ghost</span>${second('data-dropshared', 'Remove')}</div>` : ''; })()
        + forecastHtml(plan, st, tarmacShare) + TYRE_HEAD + tyresHtml(tyre()) + sparesHtml()
        + footer('', SETUP_BTN(), MAP_BTN, primary('data-go', `Start ${st.short} ${KBD('Enter', true)}`))
        + hint(`${KBD('&larr;')} ${KBD('&rarr;')} ${KBD('&uarr;')} ${KBD('&darr;')} tyres &nbsp; ${KBD('0')}-${KBD('2')} spare wheels`);
      dk = [mapView(STG, 220, 130)];
    } else if (page === 'standings') {
      const S = allStages[viewStage] || allStages[0]; // (step 101) RESULTS: the championship, the stage times and the rally times, one page with three tabs
      const V = [['champ', 'Championship'], ['stage', 'Stage times'], ['rally', 'Rally times']];
      h = head('RESULTS') + tabRow(V.map((v) => v[1]), V.findIndex((v) => v[0] === resView), 'data-res', '') + '<div style="height:10px"></div>';
      if (resView === 'champ') h += `<div style="opacity:.8;font-size:14px;margin-bottom:6px">Each rally 25-17-15-12-10-8-6-4-2-1, plus 5-4-3-2-1 for Super Sunday and for the Power Stage. The latest result of each rally counts.</div>${champHtml(true)}${seasonsHtml()}`;
      else if (resView === 'rally') h += RALLIES.map((R) => `<div style="font:600 18px ${COND};margin:8px 0 2px;color:#f2c14e">${R.name}</div>${eventStandingsHtml(null, evAll.concat(R.id === RALLY.id ? evBest : []).filter((r, k, A) => (r.rally || 'uru') === R.id && A.findIndex((q) => q.id === r.id) === k).sort((a, b) => a.total - b.total).slice(0, 10))}`).join('');
      else h += `<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 12px;margin-bottom:10px">${RALLIES.map((R) => `<div style="min-width:0"><div style="font:600 15px ${COND};opacity:.8;margin-bottom:4px">${R.name}</div><div style="display:grid;grid-template-columns:repeat(6,1fr);gap:4px">${rallyStages(allStages, R.id).map((T) => { const k = allStages.indexOf(T); return `<button data-view="${k}" title="${T.name}" style="cursor:pointer;font:700 16px ${COND};padding:5px 0;border-radius:7px;color:${k === viewStage ? '#111' : '#dfe6ee'};background:${k === viewStage ? '#f2c14e' : '#1b232d'};border:1px solid ${k === viewStage ? '#f2c14e' : '#2c3644'}">${T.short}</button>`; }).join('')}</div></div>`).join('')}</div>
        <div style="font:700 24px/1.2 ${COND};margin-bottom:4px">${title(S)}</div>${standingsHtml(null, S.id, 12)}${o.ghost ? footer('', second('data-paste', 'Race a shared time'), ...['dry', 'wet', 'winter'].filter((c) => o.ghost.has(S.id + SFX[c])).map((c) => second(`data-sharebest="${c}"`, `Share my best ${CLS[c]}`))) : ''}`;
      h += hint(`${KBD('Tab')} next tab${resView === 'stage' ? ` &nbsp; ${KBD('&larr;')} ${KBD('&rarr;')} stage` : ''}`);
    } else if (page === 'service' && event) {
      // SERVICE PARK: before every stage of the rally (SS1 too). The next stage, its forecast, the tyres, the setup; repairs will go here.
      const nx = stages[event.next], here = event.next === stageIndex; // (before SS1 the stage is already loaded: its own forecast)
      if (!event.tyre) { event.tyre = tyre(); saveEvent(); }
      // (28 Nov, step 26) the order: the next stage in one line, its forecast, the tyres, the buttons: all of it on screen without scrolling;
      // the rally times, the map and the stage description underneath
      if (season() === 'summer' && tyre() === 'snow') { setTyre('gravel'); event.tyre = 'gravel'; saveEvent(); }
      const ns = noSvc(), P2 = planAfter(), S2 = stages[event.next + 1];
      h = head(`${RALLY_NAME.toUpperCase()} · ${ns ? 'REGROUP · NO SERVICE' : 'SERVICE PARK'}${season() === 'winter' ? ' · WINTER' : ''}`) + stepsHtml()
        + `<div><span style="font-size:13px;letter-spacing:.12em;color:#f2c14e">NEXT </span><b style="font-size:19px">${nx.short} ${nx.name}</b> <span style="opacity:.8;font-size:14px">· ${nx.km ? nx.km.toFixed(2) + ' km · ' : ''}${surfMix(nx)} · ${event.legs.length ? `rally <b style="color:#f2c14e">${fmt(evTotal())}</b> · <b style="color:#fff">P${totalsAfter(event.legs.length).findIndex((r) => r.me) + 1}</b> of ${totalsAfter(event.legs.length).filter((r) => !r.dnf).length}` : 'record ' + recLine(nx)}</span></div>`
        + forecastHtml(here ? plan : nextPlan(), nx, here ? tarmacShare : tarmacOf(nx))
        + (P2 ? `<div style="display:flex;gap:10px;align-items:center;background:#2a2412;border:1px solid #6b5a24;border-radius:9px;padding:4px 12px;margin-top:5px;font-size:14px"><span style="font-size:22px;line-height:1;white-space:nowrap">${WX_ICON[P2.start]}${P2.alt ? ` <span style="font-size:15px;opacity:.75">&rarr; ${WX_ICON[P2.alt]} ${Math.round(P2.p * 100)} %</span>` : ''}</span><span><b>Then ${S2.short} ${S2.name}, with no service before it.</b> ${wxLabel(P2.start, P2.rainK)} · ${surfMix(S2)} · ${(S2.km || 0).toFixed(1)} km</span></div>` : '')
        + (ns ? `<div style="margin-top:9px;font-size:14.5px">On the car: <b>${tyreChip(tyre())}</b>${tyNow() ? ' · ' + Math.round(100 * setFor(tset(), tyre(), tyNow()).wear) + ' % worn' : ''} · <b>${spares()}</b> spare wheel${spares() === 1 ? '' : 's'}. ${event.next + 1 < stages.length ? `The next service is after ${nx.short}.` : 'This is the last stage.'}</div>` : TYRE_HEAD.replace('</div>', setsHtml() + '</div>') + tyresHtml(tyre()) + sparesHtml()) + repairHtml() + askHtml()
        + footer('', SETUP_BTN(), MAP_BTN, primary('data-next', `To the start of ${nx.short} ${KBD('Enter', true)}`))
        + (ns ? '' : hint(`${KBD('&larr;')} ${KBD('&rarr;')} ${KBD('&uarr;')} ${KBD('&darr;')} tyres &nbsp; ${KBD('0')}-${KBD('2')} spare wheels`))
;
      // (step 38) the details in the dock: the next stage's map, the rally standings, the stage times
      dk = [mapView(nx), event.legs.length ? [`Standings after ${stages[event.legs.length - 1].short}`, classMini(totalsAfter(event.legs.length))
          + `<div style="margin-top:6px;opacity:.8;font-size:13px">${nx.short} start order: the slowest first, the leader last${(() => { const tot = totalsAfter(event.legs.length).filter((r) => !r.dnf), k = tot.length - 1 - tot.findIndex((r) => r.me); return ` · you start <b>${k + 1}${['st', 'nd', 'rd'][k] || 'th'}</b> of ${tot.length}` + (tarmacOf(nx) < 0.9 ? ' · ' + sweepText(k + 1, nextPlan().start === 'rain' || nextPlan().start === 'slush') : '') + (evoText(k + 1, tarmacOf(nx)) ? ' · ' + evoText(k + 1, tarmacOf(nx)) : ''); })()}</div>`] : null,
        event.legs.length ? ['Title race', titleHtml(nx)] : null, event.legs.length ? ['Stage times', legsHtml()] : null];
    } else if (page === 'grid' && event) { // the start line of a rally stage
      h = head(`${RALLY_NAME.toUpperCase()} · STAGE ${event.next + 1} OF ${stages.length} · START LINE`) + stepsHtml() + `${H1(st.short + ' ' + st.name)}
        <div style="opacity:.8">${st.place || ''} · ${(L / 1000).toFixed(2)} km · ${surfMix(st)}</div>
        ${forecastHtml(plan, st, tarmacShare)}
        <div style="display:flex;gap:12px;align-items:center;margin-top:10px">${mapImg(STG, 200, 120)}<div style="opacity:.85;font-size:14px">Car: <b>${carLabel(event.car || cid)}</b><br>Tyres: <b>${tyreChip(tyre())}</b> (fitted at the service park) · <b>${spares()}</b> spare wheel${spares() === 1 ? '' : 's'}<br>Stage record: ${recLine(st)}${event.legs.length ? `<br>Rally after ${stages[event.legs.length - 1].short}: <b style="color:#f2c14e">${fmt(evTotal())}</b> · <b>P${totalsAfter(event.legs.length).findIndex((r) => r.me) + 1}</b> of ${totalsAfter(event.legs.length).length}` : ''}<br>${(() => { const ord = startOrder(), k = ord.indexOf('me'); return `Start order: you are car <b>${k + 1}</b> of ${ord.length} on the road${stageIndex ? ' (the slowest first, the leader last)' : ''}${k ? ' · ahead of you: ' + ord.slice(Math.max(0, k - 2), k).map((id) => esc(rivalById(id).short)).join(', ') : ''}${tarmacShare < 0.9 ? '<br><span style="color:#f2c14e">Road: ' + sweepText(k + 1, wetPlan()) + '</span>' : ''}${evoText(k + 1, tarmacShare) ? '<br><span style="color:#f2c14e">Asphalt: ' + evoText(k + 1, tarmacShare) + '</span>' : ''}`; })()}</div></div>
`
        + footer('', MAP_BTN, primary('data-go', `Start ${st.short} ${KBD('Enter', true)}`))
        + hint(`${KBD('Enter', true)} countdown: hold ${KBD('Space')} + ${KBD('&uarr;')} to rev on the handbrake, go at green (moving before it: +10 s)`);
      // (step 38) no dock here: on the stage it would cover the car; the rally so far is one line in the panel (the whole list: service park)
    } else if (page === 'podium' && event) { // (step 30) the podium ceremony in the service hall: the top three, then the final result
      const top = totalsAfter(stages.length).filter((r) => !r.dnf).slice(0, 3), med = ['#f2c14e', '#c8ccd2', '#c8823a'];
      h = `<div style="display:flex;justify-content:center;align-items:center;gap:30px;flex-wrap:wrap">${top.map((r, k) => `<div><div style="font:700 24px/1.1 ${COND};color:${med[k]}">${k + 1}. ${esc(r.name)}</div><div style="font-size:14px;opacity:.85">${esc(r.car)} · ${k ? '+' + (r.t - top[0].t).toFixed(1) : fmt(r.t)}</div></div>`).join('')}${primary('data-final', `The final result ${KBD('Enter', true)}`)}</div>`;
    } else if (page === 'crown') { // (step 111) the champion's ceremony
      const c = loadChamp(), T = champRows(c), mp = T.findIndex((r) => r.me), n = titles(c), med = ['#f2c14e', '#c8ccd2', '#c8823a'];
      h = `<div style="display:flex;justify-content:center;gap:34px;text-align:center">${T.slice(0, 3).map((r, k) => `<div><span style="font:700 25px/1.1 ${COND};color:${med[k]}">${k + 1}. ${esc(r.name)}</span><div style="font-size:14px;opacity:.85">${r.total} points</div></div>`).join('')}</div>
        <div style="display:flex;justify-content:center;align-items:center;gap:16px;margin-top:10px"><span style="opacity:.9">${mp === 0 ? `You are the champion${n > 1 ? `: title number ${n}` : ''}` : `You finish the season P${mp + 1} with ${T[mp].total} points${n ? ` · ${n} title${n > 1 ? 's' : ''} so far` : ''}`}</span>${second('data-final', `Main menu ${KBD('Backspace')}`)}${primary('data-season1', `New season ${KBD('Enter', true)}`)}</div>`;
    } else if (page === 'final' && event) {
      const cls = totalsAfter(event.legs.length), place = cls.findIndex((r) => r.me) + 1, tot = evTotal(), pos = event.saved ? evBest.findIndex((r) => r.id === event.saved) + 1 : 0;
      h = head(`${RALLY_NAME.toUpperCase()} · FINAL RESULT`) + stepsHtml() + `<div style="display:flex;justify-content:space-between;align-items:flex-end;margin:6px 0 10px"><div><div style="font:700 60px/1 ${COND}">${fmt(tot)}</div><div style="opacity:.8">${esc(driver || 'Driver')} · ${carLabel(event.car)}</div></div>
        <div style="text-align:right"><div style="font:700 60px/1 ${COND};color:#f2c14e">P${place}</div><div style="opacity:.8">${place > 1 ? '+' + (tot - cls[0].t).toFixed(1) + ' to ' + esc(cls[0].name) : 'rally winner'}</div></div></div>
        <div style="opacity:.8;margin:-4px 0 8px">${pos === 1 ? '<b style="color:#7fe08a">Your best time for this rally</b>' : pos ? `Your ${pos}${['', 'st', 'nd', 'rd'][pos] || 'th'} best time for this rally of ${evBest.length}` : ''}</div>
        <div style="opacity:.7;font-size:13px;letter-spacing:.1em;margin:4px 0">${RALLY_NAME.toUpperCase()} · FINAL CLASSIFICATION</div>${classHtml(0, cls)}
        ${(() => { const p = event.saved && evPoints().me; return p ? `<div style="margin-top:8px;font-size:16px">Championship points: <b style="color:#f2c14e;font-size:20px">${p.total}</b> <span style="opacity:.75;font-size:14px">(rally ${p.rally} · Super Sunday ${p.sunday} · Power Stage ${p.power})</span></div>` : ''; })()}
        ${footer('', second('data-final', `Main menu ${KBD('Backspace')}`), primary('data-season1', `${seasonBtn()} ${KBD('Enter', true)}`))}`;
      dk = [['Points', pointsHtml()], [CHAMP_NAME + ' championship', champHtml(false)], ['Your stages', legsHtml()], ['Your best rallies', eventStandingsHtml(event.saved)]];
    } else if (page === 'controls') {
      h = head('CONTROLS') + `<div style="display:grid;grid-template-columns:1fr;gap:4px 26px;margin-top:8px">${CONTROLS.map(([t, rows]) => `<div><div style="opacity:.7;font-size:14px;margin:6px 0 4px">${t.toUpperCase()}</div>${rows.map(([k, d]) => `<div style="display:flex;gap:10px;margin:3px 0"><span style="min-width:150px">${KBD(k)}</span><span style="opacity:.85">${d}</span></div>`).join('')}</div>`).join('')}</div>${hint(BACK)}`;
    }
    layout(page !== 'podium' && page !== 'crown'); if (page === 'podium' || page === 'crown') panel.style.cssText = PANEL_BASE + ';left:50%;bottom:3vh;top:auto;transform:translateX(-50%);width:min(980px,94vw);padding:12px 20px';
    // (step 101) a way back for the mouse on every page (the same as Backspace)
    if (page !== 'main' && page !== 'podium' && page !== 'crown' && page !== 'final') h = `<button data-back title="Backspace" style="position:absolute;right:18px;top:12px;cursor:pointer;font:600 14px ${FONT};color:#dfe6ee;background:#1b232d;border:1px solid #2c3644;border-radius:7px;padding:4px 12px">&lsaquo; ${event && event.legs.length ? 'Save and exit' : 'Back'}</button>` + h;
    panel.innerHTML = `<div class="fitIn">${h}</div>`;
    panel.style.display = 'block';
    setDock(dk); fitPanel(panel);
    const drv = panel.querySelector('[data-drv]');
    if (drv) {
      drv.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') { setDriver(drv.value); drv.blur(); showMenu(); } });
      drv.addEventListener('keyup', (e) => e.stopPropagation());
      drv.addEventListener('change', () => setDriver(drv.value));
    }
  }
  // ---------- (step 117) A SHARED TIME: a run as a code (sharecode.js, ghost.js) to copy or save as a file; a code taken in is raced on its stage ----------
  const SFX = { dry: '', wet: '_wet', winter: '_winter' }, stageOf = (id) => allStages.findIndex((S) => S.id === id.replace(/_(wet|winter)$/, ''));
  const box = document.createElement('div'); box.style.cssText = 'position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(4,7,11,.66)'; document.body.appendChild(box);
  const closeBox = () => { box.style.display = 'none'; box.innerHTML = ''; };
  function openBox(html) { box.innerHTML = `<div style="${PANEL_BASE};position:relative;width:min(640px,92vw);background:#0e141b">${html}<div data-msg style="min-height:22px;margin-top:8px;color:#f2c14e"></div></div>`; box.style.display = 'flex'; const t = box.querySelector('textarea'); if (t) { t.focus(); t.select(); } }
  const AREA = (v, ro) => `<textarea ${ro ? 'readonly' : ''} spellcheck="false" style="width:100%;height:130px;box-sizing:border-box;margin-top:10px;resize:none;font:13px/1.35 ui-monospace,Consolas,monospace;color:#cfe3ff;background:#16202b;border:1px solid #2c3644;border-radius:8px;padding:8px;word-break:break-all">${v}</textarea>`;
  let boxCode = '', boxFile = '';
  function shareBox(code, name, tm, S) {
    if (!code) return; boxCode = code; boxFile = `${S.rally === 'tartu' ? 'Tartu' : 'Uru'}_${S.short}_${fmt(tm).replace(':', '.')}.txt`;
    openBox(head('SHARE A TIME') + H1(`${S.short} ${S.name} · ${fmt(tm)}`) + `<div style="opacity:.85">${esc(name)}'s time and drive as a code. The other player opens Single stage > Race a shared time and pastes it: your ghost drives beside them in the same weather.</div>${AREA(code, true)}<div style="font-size:13px;opacity:.7;margin-top:4px">${Math.ceil(code.length / 1000)} 000 characters: if your message does not take it all, send the file.</div>`
      + footer('', second('data-x', `Close ${KBD('Esc')}`), second('data-file', 'Save as a file'), primary('data-copy', 'Copy the code')));
  }
  function pasteBox() { openBox(head('RACE A SHARED TIME') + H1('Paste the code') + `<div style="opacity:.85">The time's stage opens in the same weather, with its ghost (amber) beside you.</div>${AREA('')}<input data-pick type="file" accept=".txt,text/plain" style="display:none">` + footer('', second('data-x', `Close ${KBD('Esc')}`), second('data-open', 'Open a file'), primary('data-race', 'Race it'))); }
  function raceIt(text) {
    const d = o.ghost.take(text, (id) => stageOf(id) >= 0), m = box.querySelector('[data-msg]'); if (d.error) { m.textContent = d.error; return; }
    const k = stageOf(d.run.stage); m.textContent = `${d.run.name} · ${allStages[k].short} ${allStages[k].name} · ${fmt(d.run.t)}`; if (event) { event = null; saveEvent(); } setFreeRoam(false);
    toStage(k, 'car', { stage: allStages[k].id, w: d.run.w, rk: d.run.rk });
  }
  box.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') closeBox(); }); box.addEventListener('keyup', (e) => e.stopPropagation());
  box.addEventListener('click', (e) => {
    if (e.target === box) { closeBox(); return; } const b = e.target.closest('button'); if (!b) return; const D = b.dataset, m = box.querySelector('[data-msg]'), ta = box.querySelector('textarea');
    if (D.x !== undefined) closeBox();
    else if (D.copy !== undefined) { const ok = () => { m.textContent = 'Copied: paste it into a message.'; }, old = () => { ta.focus(); ta.select(); if (document.execCommand('copy')) ok(); else m.textContent = 'Press Ctrl + C (Mac: Cmd + C) to copy.'; }; if (navigator.clipboard) navigator.clipboard.writeText(boxCode).then(ok, old); else old(); }
    else if (D.file !== undefined) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([boxCode], { type: 'text/plain' })); a.download = boxFile; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); m.textContent = 'Saved: ' + boxFile; }
    else if (D.open !== undefined) { const f = box.querySelector('[data-pick]'); f.onchange = () => { if (f.files[0]) f.files[0].text().then((t) => { ta.value = t; raceIt(t); }); }; f.click(); }
    else if (D.race !== undefined) raceIt(ta.value);
  });
  const sharedNow = () => (o.ghost && !event ? o.ghost.shared(st.id + SFX[cls0]) : null); // (the time somebody sent for this stage in this weather)
  function shareClick(D) { // the buttons on the pages
    if (D.paste !== undefined) pasteBox();
    else if (D.sharerun !== undefined) shareBox(o.ghost.codeLast(lastRun), lastRun.name, lastRun.t, st);
    else if (D.sharebest !== undefined) { const S = allStages[viewStage], id = S.id + SFX[D.sharebest], b = (best[S.id].runs || []).find((r) => clean(r) && wxOf(r) === D.sharebest); shareBox(o.ghost.codeBest(id), b ? b.name : driver, b ? b.t : 0, S); }
    else if (D.dropshared !== undefined) { o.ghost.drop(st.id + SFX[cls0]); showMenu(); }
    else return false;
    return true;
  }
  const SETUP_PAGES = new Set(['car', 'garage', 'service', 'tyres']);
  function setup(v) { if (!o.setup) return; const on = v === undefined ? !o.setupOpen : !!v; if (on && !(state === 'ready' && SETUP_PAGES.has(page))) return; o.setup(on); if (state === 'ready') showMenu(); }
  function go(p) {
    if (p === 'champ') { resView = 'champ'; p = 'standings'; } // (step 101)
    if (p !== page) dockTab = 0;
    page = p; closePreview();
    if (p === 'stage') { stageSel = stageIdx; if (event) { event = null; saveEvent(); } }
    if (p === 'standings' && viewStage < 0) viewStage = stageIdx;
    if (o.setup && o.setupOpen && !SETUP_PAGES.has(p)) o.setup(false);
    showMenu();
  }
  function pickStage(k) {
    if (k === stageIdx) { go('car'); return; }
    toStage(k, 'car'); // (another stage is another map: reload)
  }
  function serviceGo() { if (!event) return;
    if (page === 'service' && event.legs.length && !noSvc()) { // (step 32: the questions, once each per service)
      if (!svcSkip.fix && svcFixLeft()) { svcAsk = 'fix'; showMenu(); return; }
      if (!svcSkip.tyre && svcTyreAdvice()) { svcAsk = 'tyre'; showMenu(); return; }
    }
    if (!event.legs.length) { event.ts = startSets(tyre()); saveEvent(); }
    applyService(); if (event.next === stageIndex) go('grid'); else nextStage(); } // (before SS1 the stage is here already)
  // (3 Dec, step 62) FREE DRIVE from the main menu: choose a stage and a car, then straight into the free drive (no countdown, no clock);
  // Backspace or the finish ends it (back to the stage list). The flag lives in sessionStorage, over the reload to another stage.
  function setFreeRoam(v) { freeRoam = v; try { if (v) sessionStorage.setItem('rally_freeroam', '1'); else sessionStorage.removeItem('rally_freeroam'); } catch (e) { /* private mode */ } }
  function mainPick(id) {
    setFreeRoam(id === 'free'); if (id === 'free') { go('stage'); return; }
    if (id === 'continue') continueRally();
    else if (id === 'rally') startRally();
    else if (id.startsWith('rally:')) startRally(id.slice(6)); // (step 91: another rally: its first stage loads)
    else if (id.startsWith('soon:')) return; // (a rally whose stages are not built yet)
    else if (id === 'settings') { if (o.openSettings) o.openSettings(); }
    else if (id === 'name') { const drv = panel.querySelector('[data-drv]'); if (drv) { drv.focus(); drv.select(); } }
    else go(id);
  }
  panel.addEventListener('click', (e) => {
    if (e.target.closest('input')) return;
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.back !== undefined) { key('Backspace'); return; }
    if (o.ghost && shareClick(b.dataset)) return; // (step 117)
    if (state === 'done') { if (b.dataset.rtab !== undefined) { resultTab(+b.dataset.rtab - resTab); return; } if (b.dataset.go !== undefined) onward(); else if (b.dataset.menu !== undefined) quitResults(); else if (b.dataset.othercar !== undefined) again('car'); else if (b.dataset.replay !== undefined) { if (o.replay) o.replay.play(); } else if (b.dataset.free !== undefined) freeDrive(); else if (b.dataset.save !== undefined) confirmName(); return; }
    if (state !== 'ready') return;
    if (b.dataset.rally !== undefined) { const k = +b.dataset.rally; if (k === ralSel) startRally(RALLIES[k].id); else { ralSel = k; showMenu(); } }
    else if (b.dataset.startrally !== undefined) startRally(RALLIES[ralSel].id);
    else if (b.dataset.champ !== undefined) go('champ');
    else if (b.dataset.free !== undefined) { setFreeRoam(b.dataset.free === '1'); showMenu(); }
    else if (b.dataset.picked !== undefined) pickStage(stageSel);
    else if (b.dataset.res !== undefined) { resView = ['champ', 'stage', 'rally'][+b.dataset.res]; showMenu(); }
    else if (b.dataset.main) { sel = MAIN.findIndex((x) => x[0] === b.dataset.main); mainPick(b.dataset.main); }
    else if (b.dataset.car) { if (!(event && event.car)) { setCar(b.dataset.car); showMenu(); } }
    else if (b.dataset.tyre) { if (!canFit(b.dataset.tyre)) return; setTyre(b.dataset.tyre); if (event && page === 'service') { event.tyre = tyre(); saveEvent(); } showMenu(); drawWx(); }
    else if (b.dataset.tyres !== undefined) { if (event) go('service'); else go('tyres'); }
    else if (b.dataset.gocar !== undefined) { if (page === 'rally' && event) chooseSeason(seasonSel); else go('car'); }
    else if (b.dataset.diff) setDiff(b.dataset.diff);
    else if (b.dataset.season) { if (b.dataset.season === seasonSel) chooseSeason(seasonSel); else { seasonSel = b.dataset.season; showMenu(); } }
    else if (b.dataset.setup !== undefined) setup();
    else if (b.dataset.map !== undefined) { if (!mapKey() && o.openMap) o.openMap(); }
    else if (b.dataset.stage !== undefined) { const k = Number(b.dataset.stage); if (k === stageSel) pickStage(k); else { stageSel = k; showMenu(); } }
    else if (b.dataset.view !== undefined) { viewStage = Number(b.dataset.view); showMenu(); }
    else if (b.dataset.spares !== undefined) { setSpares(+b.dataset.spares); showMenu(); drawWx(); }
    else if (b.dataset.fix) { if (svcSel.has(b.dataset.fix)) svcSel.delete(b.dataset.fix); else svcSel.add(b.dataset.fix); showMenu(); }
    else if (b.dataset.fixall !== undefined) { for (const x of repairItems(o.getDamage())) if (x.key !== 'tyres' || x.forced) svcSel.add(x.key); showMenu(); } // (step 109: a new set is always his own choice: there are three)
    else if (b.dataset.fixnone !== undefined) { svcSel.clear(); showMenu(); }
    else if (b.dataset.ask) askDo(b.dataset.ask);
    else if (b.dataset.next !== undefined) serviceGo();
    else if (b.dataset.final !== undefined) { if (page === 'podium') go('final'); else endRally(); }
    else if (b.dataset.season1 !== undefined) seasonStep();
    else if (b.dataset.go !== undefined) startStage();
  });

  let nameDone = false, resArgs = null;
  function confirmName() { // the name typed on the results screen goes into this run, the record if this run is it, and is remembered
    if (!lastRun || nameDone) return;
    const inp = panel.querySelector('[data-name]'), v = inp ? inp.value : nameDraft; if (v && v.trim()) setDriver(v); nameDraft = null;
    lastRun.name = driver || 'Driver'; const m = mine(); if (m.all && m.all.t === lastRun.t && m.all.car === lastRun.car) m.all.name = lastRun.name;
    nameDone = true; save(); if (resArgs) showResults(resArgs[0], resArgs[1]);
  }
  function again(toPage) { onRestart(!!event); page = toPage || (event ? 'grid' : 'tyres'); reset(); } // ('drive again' lands on the start line: weather + tyres)
  // after the results: in a rally on to the service page (or the final result after the last stage), otherwise drive the stage again
  function rebuildWreck() {
    if (retired && event && o.getDamage && o.setDamage) { // (step 48) Super Rally: the crew rebuilds the wreck (the body, the suspension, the engine; the tyres stay as they are)
      const D = o.getDamage(); for (const z in D.dmg) D.dmg[z] = 0; if (D.bw) for (const z in D.bw) D.bw[z] = 0; D.w = D.w.map(() => 0); D.eh = 1; D.parts = {}; D.dents = []; D.fl = [];
      o.setDamage(D); event.cs = D; saveEvent(); retired = null;
    }
  }
  function onward() {
    rebuildWreck();
    if (event && event.legs.length === event.next && event.legs.length > 0 && event.legs[event.legs.length - 1].id === st.id) {
      if (event.next >= stages.length) { finishRally(); const pos = totalsAfter(stages.length).findIndex((r) => r.me) + 1; again(pos >= 1 && pos <= 3 ? 'podium' : 'final'); } else again('service'); // (step 30: the top 3 get the podium first)
    } else again();
  }
  function startStage() { if (event && !event.car) { event.car = carId(); saveEvent(); } closePreview(); if (o.setup && o.setupOpen) o.setup(false); start(); }
  let resTab = 0, resTabN = 0, nameDraft = null; // (step 38: the results card's tab, and the name typed but not saved yet when the tab changes)
  function showResults(run, prevAll) {
    const rec = prevAll; // the record before this run
    const rows = [], names = st.splits.map((s, k) => 'Split ' + (k + 1) + ' · ' + (s / 1000).toFixed(1) + ' km').concat(['Finish · ' + (L / 1000).toFixed(2) + ' km']);
    const mineT = run.splits.concat([run.t]), recT = rec ? (rec.splits || []).concat([rec.t]) : null;
    for (let k = 0; k < names.length; k++) {
      const sec = mineT[k] - (k ? mineT[k - 1] : 0), rsec = recT ? recT[k] - (k ? recT[k - 1] : 0) : null;
      const d = recT ? mineT[k] - recT[k] : null, ds = recT ? sec - rsec : null;
      const col = (v) => (v <= 0 ? '#7fe08a' : '#ff8a6a');
      rows.push(`<tr><td style="padding:3px 8px">${names[k]}</td><td style="padding:3px 8px;font-weight:bold">${fmt(mineT[k])}</td><td style="padding:3px 8px;color:${d === null ? '#fff' : col(d)}">${d === null ? '' : fmtD(d)}</td><td style="padding:3px 8px;opacity:.85">${fmt(sec)}</td><td style="padding:3px 8px;color:${ds === null ? '#fff' : col(ds)}">${ds === null ? '' : fmtD(ds)}</td></tr>`);
    }
    const kind = mine().runs.filter((r) => clean(r) && wxOf(r) === cls0), pos = kind.indexOf(run) + 1, n = kind.length, listed = mine().runs.includes(run);
    // (step 103) the story first: your place on the stage, the gap, and what it did to the rally; the record is a smaller line
    const done = field.filter((r) => !r.dnf), P = 1 + done.filter((r) => r.t < run.t).length, F1 = done.reduce((a, r) => (!a || r.t < a.t ? r : a), null), nm = (id) => esc(rivalById(id).short || rivalById(id).name);
    const newBest = clean(run) && rec && run.t < rec.t;
    const inEv = event && event.legs.length && event.legs[event.legs.length - 1].id === st.id, lastLeg = inEv && event.next >= stages.length;
    layout(false);
    const T0 = `${head((inEv ? RALLY_NAME.toUpperCase() + ' · ' : '') + st.short + ' ' + st.name.toUpperCase() + ' · RESULT')}${stepsHtml()}`;
    const R0 = `<div style="display:flex;justify-content:space-between;align-items:flex-end;margin:4px 0 8px">
        <div><div style="font:700 60px/1 ${COND}">${fmt(run.t)}</div>${run.jump ? `<div style="color:#ff8a6a">includes the ${JUMP_PEN} s jump-start penalty</div>` : ''}</div>
        <div style="text-align:right"><div style="font:700 44px/1 ${COND};color:${P === 1 ? '#7fe08a' : P <= 3 ? '#f2c14e' : '#fff'}">P${P} <span style="font-size:22px;opacity:.75">of ${done.length + 1}</span></div>
          <div style="font-size:17px;margin:3px 0 2px">${F1 ? (P === 1 ? `Fastest, <b>${(F1.t - run.t).toFixed(1)} s</b> ahead of ${nm(F1.id)}` : `<b>+${(run.t - F1.t).toFixed(1)} s</b> to ${nm(F1.id)}`) : ''}</div>
          <div style="opacity:.8">${carLabel(run.car)} · ${tyreChip(run.tyre)} · ${wxIcon(run.wx, STG) || ''} ${wxLabel(run.wx, run.wx === plan.start ? plan.rainK : plan.altRainK, isNight(STG))}${turned ? ' (turned during the stage)' : ''}</div>
          </div>
      </div>
      <div style="margin:0 0 8px;padding:6px 10px;border-radius:8px;background:#16202b;display:flex;justify-content:space-between;gap:12px;font-size:14.5px"><span>${(() => { if (!inEv) return ''; const T = totalsAfter(event.legs.length), k = T.findIndex((r) => r.me), q = event.legs.length > 1 ? totalsAfter(event.legs.length - 1).findIndex((r) => r.me) : k; return `Rally after ${st.short}: <b style="color:#f2c14e">P${k + 1}</b>${q > k ? ` <span style="color:#7fe08a">up ${q - k}</span>` : q < k ? ` <span style="color:#ff8a6a">down ${k - q}</span>` : ''}${k ? ` · +${(T[k].t - T[0].t).toFixed(1)} s to ${esc(T[0].name)}` : T[1] && !T[1].dnf ? ` · leading by ${(T[1].t - T[0].t).toFixed(1)} s` : ''}`; })()}</span>
      <span style="text-align:right">${!clean(run) ? '<span style="color:#ff8a6a">Boosted setup: listed, not a record</span>' : newBest ? `<b style="color:#7fe08a">Your best ${CLS[cls0]}</b>, by ${(rec.t - run.t).toFixed(1)} s` : rec ? `Your best ${CLS[cls0]}: ${fmt(rec.t)} <span style="color:#ff8a6a">${fmtD(run.t - rec.t)}</span>` : `Your first time here ${CLS[cls0]}`}${pos > 1 ? ` · ${pos}. of your ${n}` : ''}</span></div>
      <table style="width:100%;border-collapse:collapse;font-size:15px"><tr style="opacity:.6;font-size:12.5px"><td style="padding:2px 8px">CHECKPOINT</td><td style="padding:2px 8px">TIME</td><td style="padding:2px 8px">VS YOUR BEST</td><td style="padding:2px 8px">SECTOR</td><td style="padding:2px 8px">SECTOR VS BEST</td></tr>${rows.join('')}</table>
      ${inEv ? `<div style="margin:10px 0 0;opacity:.85">Rally time after ${event.legs.length} of ${stages.length} stages: <b>${fmt(evTotal())}</b></div>` : ''}
      ${listed && !nameDone ? `<div style="margin:14px 0 2px;padding:10px 12px;border:2px solid #f2c14e;border-radius:9px;background:#3a2f12;display:flex;align-items:center;gap:10px;flex-wrap:wrap"><b>Your name for the standings:</b> <input data-name maxlength="16" value="${esc(nameDraft !== null ? nameDraft : driver)}" placeholder="type your name" style="flex:1;min-width:140px;font:bold 17px ${FONT};color:#fff;background:#0e141b;border:1px solid #6a5a2a;border-radius:6px;padding:5px 9px"> <button data-save style="cursor:pointer;font:bold 15px ${FONT};color:#111;background:#f2c14e;border:0;border-radius:7px;padding:7px 14px">Save ${KBD('Enter', true)}</button></div>` : pos ? `<div style="margin:12px 0 0;color:#7fe08a">Saved in the standings as <b>${esc(run.name)}</b>.</div>` : ''}
      ${run.pens && run.pens.length ? `<div style="margin:8px 0 0;color:#ff8a6a">Penalties: ${run.pens.map(([w, v]) => esc(w) + ' +' + v + ' s').join(' · ')}</div>` : ''}
      ${run.stops && run.stops.length ? `<div style="margin:6px 0 0;color:#f2c14e">Roadside: ${run.stops.map(([w, v]) => esc(w) + ' ' + v + ' s').join(' · ')} (in the time)</div>` : ''}`;
    const SG = sharedNow(), SR = SG ? `<div style="margin:0 0 8px;padding:6px 10px;border-radius:8px;border:1px solid #a8681c;background:#2a2012;font-size:15px">${run.t < SG.t ? `<b style="color:#7fe08a">You beat ${esc(SG.name)}'s time</b> (${fmt(SG.t)}) by ${(SG.t - run.t).toFixed(1)} s` : `<b style="color:#ffb04a">${esc(SG.name)}'s time ${fmt(SG.t)} stands</b>: you were ${(run.t - SG.t).toFixed(1)} s slower`}</div>` : ''; // (step 117)
    const B0 = `<div style="margin-top:12px;display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap">${lastLeg ? '' : second('data-menu', `${inEv && !lastLeg ? 'Save and exit' : 'Main menu'} ${KBD('Backspace')}`)}${REPLAY_BTN()}${clean(run) && o.ghost ? second('data-sharerun', 'Share this time') : ''}${inEv ? '' : second('data-othercar', 'Another car')}${primary('data-go', `${inEv ? (lastLeg ? 'Rally result' : 'On to the service park') : 'Drive again'}${listed && !nameDone ? '' : ' ' + KBD('Enter', true)}`)}</div>`;
    // (step 38, Ats: 'the lists need scrolling: fit one screen, the data in parts') the card in tabs: the result, the stage classification,
    // the rally standings, your runs; Left / Right (or Tab, or a click) for the next one. The buttons are always on it.
    const tabs = [['Result', SR + R0], [`${st.short} classification`, classHtml(run.t)], inEv ? [`Rally after ${st.short}`, classHtml(0, totalsAfter(event.legs.length))] : null, ['Your runs', standingsHtml(run, null, 10)]].filter(Boolean);
    resTabN = tabs.length; if (resTab >= resTabN) resTab = 0;
    panel.innerHTML = `<div class="fitIn">${T0}${tabRow(tabs.map((x) => x[0]), resTab, 'data-rtab', `${KBD('&larr;')} ${KBD('&rarr;')} more`)}<div style="margin-top:8px">${tabs[resTab][1]}</div>${B0}</div>`;
    resArgs = [run, prevAll];
    const inp = panel.querySelector('[data-name]');
    if (inp) {
      inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); confirmName(); } });
      inp.addEventListener('keyup', (e) => e.stopPropagation());
      setTimeout(() => { try { inp.focus(); inp.select(); } catch (e) { /* not on screen */ } }, 30);
    }
    panel.style.display = 'block'; fitPanel(panel);
  }
  function resultTab(dir) { const inp = panel.querySelector('[data-name]'); if (inp) nameDraft = inp.value; resTab = (resTab + dir + resTabN) % resTabN; if (resArgs) showResults(resArgs[0], resArgs[1]); }

  // ---------- progress bar (top left, under the mission box) ----------
  const bar = document.createElement('div');
  bar.id = 'rallyBar';
  bar.style.cssText = `position:fixed;z-index:12;left:20px;top:14px;width:412px;box-sizing:border-box;padding:8px 12px 7px;border-radius:7px;background:linear-gradient(180deg,rgba(24,27,32,.8),rgba(14,16,20,.8));border:1px solid rgba(255,255,255,.07);font:13px/1.2 ${COND};color:#f3efe6;pointer-events:none;text-shadow:0 1px 2px rgba(0,0,0,.6)`;
  const fr = (s) => Math.max(0, Math.min(1, s / L));
  const splitMarks = st.splits.map((s, k) => `<div style="position:absolute;left:${(fr(s) * 100).toFixed(2)}%;top:-4px;width:2px;height:14px;background:#f2c14e;transform:translateX(-1px)"></div><div data-sl="${k}" style="position:absolute;left:${(fr(s) * 100).toFixed(2)}%;top:13px;transform:translateX(-50%);white-space:nowrap;font-size:12px"><b>S${k + 1}</b> <span data-st="${k}" style="opacity:.75">--</span></div>`).join('');
  // (step 28) the rally HUD: this panel replaces the open-world mission box. (step 36, his ask: the RALLY YOU ARE IN is the main thing)
  // The stage clock big; beside it your live place among the crews already through this stage and the gap to the fastest of them at this
  // point of the road (green ahead, red behind); under it the crew just ahead of you (or, leading, the one behind) and the next split;
  // the progress line with their bubbles and the split ticks (before a split: the fastest crew's time there; after: yours, +/- to it and
  // your place). The OLD STAGE RECORD is only extra information now: one small line in the bottom corner.
  bar.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between"><span data-clock style="font:800 40px/1 ${FONT};font-variant-numeric:tabular-nums;letter-spacing:.01em">0:00.0</span><span style="display:flex;align-items:center;gap:7px"><span data-live style="font:800 22px/1 ${FONT};padding:3px 7px;border-radius:5px;background:rgba(255,255,255,.12);display:none"></span><span data-gap style="font:800 22px/1 ${FONT};font-variant-numeric:tabular-nums;padding:3px 8px;border-radius:5px;display:none"></span></span></div>
    <div style="display:flex;justify-content:space-between;margin:6px 0 2px"><span><b>${st.short} ${st.name}</b><span data-wx style="opacity:.75"></span></span><span data-next style="font-weight:700;color:#f2c14e"></span></div>
    <div style="display:flex;justify-content:space-between;margin-bottom:4px;font-size:13.5px"><span data-near style="font-weight:600"></span><span data-km style="opacity:.85">0.00 / ${(L / 1000).toFixed(2)} km</span></div>
    <div style="position:relative;height:30px;margin:11px 6px 0">
      <div style="position:absolute;left:0;right:0;top:1px;height:6px;border-radius:3px;background:rgba(255,255,255,.18)"></div>
      <div data-fill style="position:absolute;left:0;top:1px;height:6px;width:0;border-radius:3px;background:linear-gradient(90deg,#e8913a,#f2c14e)"></div>
      <div style="position:absolute;left:0;top:-5px;width:3px;height:16px;background:#7fe08a"></div><div style="position:absolute;right:0;top:-5px;width:3px;height:16px;background:#fff"></div>
      ${splitMarks}
      <div data-rvs></div>
      <div data-rec style="position:absolute;top:-3px;width:10px;height:10px;border:2px dashed #9fc7ff;border-radius:50%;transform:translateX(-50%);display:none;box-sizing:border-box;opacity:.7" title="record pace"></div>
      <div data-car style="position:absolute;top:-6px;width:0;height:0;border-left:7px solid transparent;border-right:7px solid transparent;border-top:12px solid #ff6a3c;transform:translateX(-50%);filter:drop-shadow(0 1px 1px rgba(0,0,0,.6))"></div>
    </div>
    <div data-recl style="text-align:right;font-size:11px;line-height:1.1;opacity:.62;margin-top:1px;white-space:nowrap"></div>`;
  document.body.appendChild(bar);
  const Q = (sel) => bar.querySelector(sel);
  const eFill = Q('[data-fill]'), eCar = Q('[data-car]'), eRec = Q('[data-rec]'), eKm = Q('[data-km]'), eWx = Q('[data-wx]'), eClock = Q('[data-clock]'), eGap = Q('[data-gap]'), eNext = Q('[data-next]'), eLive = Q('[data-live]'), eRvs = Q('[data-rvs]'), eNear = Q('[data-near]'), eRecL = Q('[data-recl]');
  // (step 29) the crews through this stage before you, as numbered bubbles where they were at this moment of their run (gold = the
  // fastest of them); at most six: that one and the ones nearest you. And your live place among them, at the same point of the road.
  let bubs = [], bubShow = new Set(), bubT = 0;
  function buildBubbles() {
    bubs = ranBefore().map((r) => { const R = rivalById(r.id), e = document.createElement('div'); e.textContent = R.num; e.title = R.name; e.style.cssText = `position:absolute;top:-9px;width:19px;height:19px;border-radius:50%;background:#e9e6dc;color:#111;font:bold 10px/19px ${FONT};text-align:center;transform:translateX(-50%);display:none;box-shadow:0 1px 3px rgba(0,0,0,.7);text-shadow:none`; return { r, e }; });
    const fast = bubs.reduce((a, b) => (!a || b.r.t < a.r.t ? b : a), null); if (fast) { fast.e.style.background = '#f2c14e'; fast.e.style.zIndex = 2; }
    eRvs.replaceChildren(...bubs.map((b) => b.e)); bubShow = new Set();
  }
  function drawBubbles() {
    if (state !== 'run' || !bubs.length) { for (const b of bubs) b.e.style.display = 'none'; return; }
    const me = prog - st.startS;
    for (const b of bubs) b.pos = rivalPos(b.r, prof, t);
    if ((bubT += 1) % 15 === 1) { // (which six: the fastest and the nearest to you)
      const fast = bubs.reduce((a, b) => (b.r.t < a.r.t ? b : a), bubs[0]);
      bubShow = new Set([fast].concat(bubs.filter((b) => b !== fast).sort((a, b) => Math.abs(a.pos - me) - Math.abs(b.pos - me)).slice(0, 5)));
    }
    for (const b of bubs) { const on = bubShow.has(b); b.e.style.display = on ? 'block' : 'none'; if (on) b.e.style.left = (fr(st.startS + b.pos) * 100).toFixed(2) + '%'; }
  }
  // when the record run passed road distance s (straight lines between its checkpoints), or null
  function recordTimeAt(s) {
    const r = recOf(st.id, cls0); if (!r || !r.splits) return null;
    const ts = [0].concat(r.splits, [r.t]), ss = [st.startS].concat(st.splits, [L]);
    for (let k = 1; k < ss.length; k++) if (s <= ss[k]) return ts[k - 1] + (ts[k] - ts[k - 1]) * (s - ss[k - 1]) / Math.max(1, ss[k] - ss[k - 1]);
    return r.t;
  }
  let hudT = 0;
  // (step 36) you against the crews already through this stage, at road distance s and time tt: your place, the fastest of them there
  // (lead), the one just ahead of you and the one just behind (null when nobody ran before you: first on the road)
  function fieldAt(s, tt) {
    if (!bubs.length) return null;
    let lead = null, ahead = null, behind = null, n = 0;
    for (const b of bubs) { const v = rtAt(b.r, s); if (v < tt) n++; if (!lead || v < lead.v) lead = { b, v }; if (v < tt && (!ahead || v > ahead.v)) ahead = { b, v }; if (v >= tt && (!behind || v < behind.v)) behind = { b, v }; }
    return { pos: n + 1, of: bubs.length + 1, lead, ahead, behind };
  }
  const shortOf = (b) => rivalById(b.r.id).short || rivalById(b.r.id).name;
  function drawClock(force) {
    if (!force && (hudT += 1) % 4) return; // (a few times a second is plenty for the text)
    eClock.textContent = fmt(t + (jump ? JUMP_PEN : 0));
    const on = state === 'run' && prog > st.startS + 30, F = on ? fieldAt(prog, t) : null;
    if (!F) { eGap.style.display = 'none'; eLive.style.display = 'none'; eNear.textContent = on && !bubs.length ? 'First on the road: no times yet' : ''; }
    else {
      const d = t - F.lead.v; eGap.style.display = 'inline-block'; eGap.textContent = fmtD(d); eGap.style.background = d <= 0 ? 'rgba(46,160,80,.85)' : 'rgba(200,52,40,.85)';
      eLive.style.display = 'inline-block'; eLive.textContent = 'P' + F.pos + '/' + F.of; eLive.style.color = F.pos === 1 ? '#7fe08a' : F.pos <= 3 ? '#f2c14e' : '#fff';
      eNear.innerHTML = F.pos === 1 ? (F.behind ? `Leading · <span style="color:#7fe08a">${fmtD(t - F.behind.v)}</span> on ${esc(shortOf(F.behind.b))} <span style="opacity:.6">#${rivalById(F.behind.b.r.id).num}</span>` : 'Leading')
        : `${F.pos === 2 ? 'Leader' : 'Ahead'} ${esc(shortOf(F.ahead.b))} <span style="opacity:.6">#${rivalById(F.ahead.b.r.id).num}</span> <span style="color:#ff8a6a">${fmtD(t - F.ahead.v)}</span>${F.pos > 2 ? ` · leader ${esc(shortOf(F.lead.b))}` : ''}`;
    }
    const rt = on ? recordTimeAt(prog) : null, rec = recOf(st.id, cls0); // (the stage record: the small corner line)
    eRecL.textContent = rec ? 'Stage record ' + fmt(rec.t) + (rt !== null ? ' · ' + fmtD(t - rt) : '') : '';
    const ns = nextSplit < st.splits.length ? st.splits[nextSplit] : L, left = Math.max(0, ns - prog);
    eNext.textContent = (nextSplit < st.splits.length ? 'Split ' + (nextSplit + 1) : 'Finish') + ' in ' + (left >= 1000 ? (left / 1000).toFixed(1) + ' km' : Math.round(left / 10) * 10 + ' m');
  }
  function drawWx() { const w = o.wxNow || plan.start; eWx.textContent = ' · ' + wxIcon(w, STG) + ' ' + wxLabel(w, w === plan.start ? plan.rainK : plan.altRainK, isNight(STG)) + ' · ' + tyreById(tyre()).short + ' tyres'; }
  // where the record run was at time tt (straight lines between its checkpoints)
  function recordAt(tt) {
    const r = recOf(st.id, cls0); if (!r || !r.splits) return null;
    const ts = [0].concat(r.splits, [r.t]), ss = [st.startS].concat(st.splits, [L]);
    for (let k = 1; k < ts.length; k++) if (tt <= ts[k]) return ss[k - 1] + (ss[k] - ss[k - 1]) * (tt - ts[k - 1]) / (ts[k] - ts[k - 1]);
    return L;
  }
  function drawBar() {
    const f = fr(prog);
    eFill.style.width = (f * 100).toFixed(2) + '%'; eCar.style.left = (f * 100).toFixed(2) + '%';
    eKm.textContent = (Math.min(L, Math.max(0, prog - st.startS)) / 1000).toFixed(2) + ' / ' + (L / 1000).toFixed(2) + ' km';
    const rs = state === 'run' ? recordAt(t) : null;
    eRec.style.display = rs === null || bubs.length ? 'none' : 'block'; if (rs !== null) eRec.style.left = (fr(rs) * 100).toFixed(2) + '%'; // (step 36: the record ring only when nobody ran before you)
    drawBubbles();
  }
  function setSplitLabel(k, txt, col) { const e = Q(`[data-st="${k}"]`); e.textContent = txt; e.style.color = col || ''; e.style.opacity = col ? 1 : 0.75; }
  function resetSplitLabels() { // (step 36) before a split: the fastest time there of the crews through before you (else the record's)
    const r = recOf(st.id, cls0);
    st.splits.forEach((s, k) => { const F = fieldAt(s, 0); setSplitLabel(k, F ? fmt(F.lead.v) : r && r.splits && r.splits[k] ? fmt(r.splits[k]) : '--'); });
  }

  // ---------- the run ----------
  function reset() {
    if (o.startLights) o.startLights(0, false); big.dataset.n = '';
    ensureField(); buildBubbles(); pens = [];
    retired = null; freeEl.style.display = 'none'; state = 'ready'; t = 0; cd = 0; jump = false; prog = st.startS; nextSplit = 0; splits = []; lastBeat = ''; resultsShown = true; finTok++;
    outcome = null; turned = false; if (o.wxSet) o.wxSet(plan.start, plan.rainK, true); // (back to the start weather)
    big.style.display = 'none'; hud.setMission(st.short + ' ' + st.name, 'In the menu'); showMenu(); resetSplitLabels(); drawBar(); drawWx(); drawClock(true);
  }
  function start() {
    if (state !== 'ready') return;
    ensureField(); buildBubbles(); resetSplitLabels(); pens = []; stops = [];
    if (o.onStart) o.onStart(); // (step 37: the spare wheels go in)
    // the weather of this run: the start weather, and maybe the change the forecast gave a chance of (?wchange=... forces it)
    outcome = drawOutcome(plan); turned = false; if (o.wxSet) o.wxSet(plan.start, plan.rainK, true); drawWx();
    if (freeRoam) { // (step 62) the free drive from the main menu: off you go
      state = 'free'; freeDone = false; t = 0; prog = st.startS; panel.style.display = 'none'; big.style.display = 'none'; setDock(null);
      hud.announce('FREE DRIVE', 'no clock · F repairs the car · Backspace ends', 'good'); drawFree(); freeEl.style.display = 'block'; return;
    }
    state = 'count'; cd = 5; cx0 = car.px; cz0 = car.pz; panel.style.display = 'none'; setDock(null); big.style.top = '84%'; big.style.display = 'block'; rev.rpm = 900; rev.thr = 0; reacted = false; big.dataset.n = ''; }
  function finish() {
    state = 'done';
    if (jump) t += JUMP_PEN;
    const m = mine(), name = carId(), su = o.setupKind ? o.setupKind() : 'std', ok = su !== 'boost', prevAll = recOf(st.id, cls0), prevCar = m.byCar[name];
    const run = { t, car: name, name: driver || 'Driver', splits: splits.slice(), jump, pens: pens.slice(), stops: stops.slice(), spares: spares(), tyre: tyre(), wx: o.wxNow || plan.start, w0: plan.start, rk: plan.rainK, su, date: (() => { const d = new Date(); return d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear(); })() };
    if (ok && (!m.all || t < m.all.t)) m.all = { t, car: name, name: run.name, splits: splits.slice() };
    if (ok && (!prevCar || t < prevCar)) m.byCar[name] = t;
    m.runs.push(run); m.runs.sort((a, b) => a.t - b.t); { const n = {}; m.runs = m.runs.filter((r) => { const k = wxOf(r) + clean(r); return (n[k] = (n[k] || 0) + 1) <= 20; }); } // (the 20 best of each kind)
    save(); lastRun = run; nameDone = !!driver; // (step 103: the name is asked only while there is none; it is changed in the main menu)
    if (event && event.next === stageIndex && event.legs.length === stageIndex) { event.legs.push(Object.assign({ id: st.id, t, tyre: tyre(), wx: run.wx }, ok ? null : { bo: 1 })); event.next = stageIndex + 1; delete event.on; saveEvent(); }
    hud.setMission(st.short + ' ' + st.name, 'Finished ' + fmt(t));
    // (20 Nov) first a moment of the finish itself: FINISH and the time over the car as it brakes, then the results card
    resArgs = [run, prevAll]; resultsShown = false; panel.style.display = 'none'; setDock(null); resTab = 0; nameDraft = null;
    big.innerHTML = `FINISH<div style="font-size:66px;margin-top:10px;font-variant-numeric:tabular-nums">${fmt(t)}${jump ? ' <span style="font-size:24px;color:#ff8a6a">(+' + JUMP_PEN + ' s)</span>' : ''}</div>`;
    { const done = field.filter((r) => !r.dnf), pos = 1 + done.filter((r) => r.t < t).length, lead = done.reduce((a, r) => (!a || r.t < a.t ? r : a), null);
      big.innerHTML += `<div style="font-size:44px;margin-top:8px;color:${pos === 1 ? '#7fe08a' : pos <= 3 ? '#f2c14e' : '#fff'}">P${pos} of ${done.length + 1}${pos > 1 && lead ? ` · +${(t - lead.t).toFixed(1)} to ${esc(rivalById(lead.id).short)}` : ' · FASTEST'}</div>`; }
    if (prevAll && ok) big.innerHTML += `<div style="font-size:22px;margin-top:6px;opacity:.9;color:${t < prevAll.t ? '#7fe08a' : '#fff'}">${t < prevAll.t ? 'your best here by ' + (prevAll.t - t).toFixed(1) + ' s' : fmtD(t - prevAll.t) + ' to your best'}</div>`; // (step 103)
    big.style.color = '#fff'; big.style.textAlign = 'center'; big.style.top = '34%'; big.style.display = 'block';
    finT = 0; ++finTok; // (update() shows the card once the car has stopped)
  }
  let resultsShown = true, finTok = 0;
  function revealResults() { if (state !== 'done' || resultsShown) return; resultsShown = true; big.style.display = 'none'; if (retired) showRetired(); else showResults(resArgs[0], resArgs[1]); }
  // (2 Dec, step 48, his list item 5) OUT OF THE STAGE only after a HUGE crash (main.js decides: a hit that wrecks the car outright, or one
  // that leaves two wheels' suspension broken). Most crashes are still fixed on the stage with F for +60 s. In a rally it is SUPER RALLY,
  // as in the real championship: the crew rebuilds the car, you start the next stage, and this stage counts as the slowest finisher's time
  // + 5:00 (SR_PEN). A single stage: retired, drive it again. The stage record and your runs list are not touched.
  function retire(why) {
    if (state !== 'run') return false;
    state = 'done'; retired = why; nameDone = true; resultsShown = false; freeDone = false;
    const fin = (field || []).filter((r) => !r.dnf), slow = fin.length ? Math.max(...fin.map((r) => r.t)) : t;
    retT = Math.max(slow, t) + SR_PEN;
    const inEv = event && event.next === stageIndex && event.legs.length === stageIndex;
    if (inEv) { event.legs.push({ id: st.id, t: retT, sr: true, why, tyre: tyre(), wx: o.wxNow || plan.start }); event.next = stageIndex + 1; delete event.on; saveEvent(); }
    hud.setMission(st.short + ' ' + st.name, 'Out: ' + why);
    panel.style.display = 'none'; setDock(null);
    big.innerHTML = `OUT OF ${st.short}<div style="font-size:26px;margin-top:10px">${esc(why)}</div><div style="font-size:22px;margin-top:8px;color:#f2c14e">${inEv ? (event.next >= stages.length ? 'The car is wrecked: the rally ends here' : 'Super Rally: back for ' + stages[event.next].short + ' with the car rebuilt') : 'Retired from the stage'}</div>`;
    big.style.color = '#ff8a6a'; big.style.textAlign = 'center'; big.style.top = '34%'; big.style.display = 'block';
    finT = 0; ++finTok; return true;
  }
  // (3 Dec, step 55, Ats: 'after I crash hard, ask to retire, but ask if I want to keep on driving until the end of the stage, the time does not
  // run, just for fun, F fixes the car; at the end of the stage it takes me on to the next stage without that part') THE FREE DRIVE: from the
  // WRECKED card (G). The result is already the Super Rally one (kept in the event when the car went out); nothing of the free drive counts.
  let freeDone = false, freeT = 0, freeRoam = false;
  try { freeRoam = sessionStorage.getItem('rally_freeroam') === '1'; } catch (e) { /* private mode */ }
  const freeEl = document.createElement('div'); // (in place of the timing bar: no clock)
  freeEl.style.cssText = 'position:fixed;left:20px;top:16px;z-index:20;display:none;padding:10px 16px;border-radius:10px;background:rgba(12,17,24,.82);color:#fff;font:15px Barlow,Segoe UI,Arial,sans-serif;pointer-events:none';
  document.body.appendChild(freeEl);
  function drawFree() {
    const I = o.freeInfo ? o.freeInfo() : null; // (steps 60-61: the jumps)
    const J = I ? `<div style="opacity:.85;margin-top:4px;font-size:14px">${I.quarry ? 'The old quarry · the way out: the tunnel (VÄLJAPÄÄS)' : `Hidden jumps found: <b>${I.found} of ${I.hidden}</b>${I.gate ? ' · and an old tunnel somewhere' : ''}`} · longest jump: <b>${I.best ? Math.round(I.best) + ' m' : '-'}</b>${I.last ? ' (last ' + Math.round(I.last) + ' m)' : ''}</div>` : '';
    freeEl.innerHTML = `<div style="font-weight:bold;font-size:20px;letter-spacing:.06em;color:#7fe08a">FREE DRIVE</div><div style="opacity:.85;margin-top:2px">${st.short} ${esc(st.name)} · no clock · ${((L - prog) / 1000).toFixed(1)} km to the finish</div>${J}<div style="opacity:.7;font-size:13px;margin-top:3px">${KBD('F')} repairs the car (free) &nbsp; ${KBD('Backspace')} ends</div>`;
  }
  function freeDrive() {
    if (state !== 'done' || !retired || !resultsShown) return false;
    state = 'free'; freeDone = false; panel.style.display = 'none'; big.style.display = 'none'; setDock(null);
    hud.announce('FREE DRIVE', 'no clock: just drive · F repairs the car', 'good');
    drawFree(); freeEl.style.display = 'block';
    return true;
  }
  function endFree(atFinish) {
    if (state !== 'free') return;
    if (freeRoam && !retired) { freeEl.style.display = 'none'; hud.announce('FREE DRIVE', atFinish ? 'the finish: back to the stages' : 'ended', 'good'); state = 'done'; again('stage'); return; }
    state = 'done'; resultsShown = true; freeDone = !!atFinish; freeEl.style.display = 'none';
    hud.setMission(st.short + ' ' + st.name, 'Out: ' + retired);
    showRetired();
  }
  const REPLAY_BTN = () => (o.replay && o.replay.ready() ? second('data-replay', `Watch the replay ${KBD('L')}`) : ''); // (step 52)
  function showRetired() {
    const inEv = event && event.legs.length && event.legs[event.legs.length - 1].id === st.id, lastLeg = inEv && event.next >= stages.length;
    layout(false);
    const pos = inEv ? totalsAfter(event.legs.length).findIndex((r) => r.me) + 1 : 0;
    const body = inEv
      ? `<div style="margin-top:6px;font-size:15px;line-height:1.45">The car is too badly damaged to go on: <b>${esc(retired)}</b>.</div>
         <div style="margin-top:8px;font-size:15px;line-height:1.45"><b>Super Rally</b>: ${st.short} counts as the slowest finisher's time + 5:00 = <b>${fmt(retT)}</b>.${lastLeg ? '' : ` Your crew rebuilds the car at the service park (no repair time used for the wreck) and you start ${stages[event.next].short}.`}</div>
         <div style="margin-top:8px;opacity:.85">In the rally now: P${pos} of ${totalsAfter(event.legs.length).filter((r) => !r.dnf).length}</div>`
      : `<div style="margin-top:6px;font-size:15px;line-height:1.45">The car is too badly damaged to go on: <b>${esc(retired)}</b>. No time for this run.</div>`;
    const free = freeDone ? `<div style="margin-top:8px;font-size:14px;opacity:.85">Free drive: you took it to the finish (not timed).</div>`
      : `<div style="margin-top:8px;font-size:14px;opacity:.85">Or drive on to the finish for fun: no clock, F repairs the car, nothing of it counts.</div>`;
    const B = `<div style="margin-top:14px;display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap">${second('data-menu', `${inEv && !lastLeg ? 'Save and exit' : lastLeg ? 'Rally result' : 'Main menu'} ${KBD('Backspace')}`)}${REPLAY_BTN()}${freeDone ? '' : second('data-free', `Drive on for fun ${KBD('G')}`)}${primary('data-go', `${inEv ? (lastLeg ? 'Rally result' : 'On to the service park') : 'Drive again'} ${KBD('Enter', true)}`)}</div>`;
    panel.innerHTML = `<div class="fitIn">${head((inEv ? RALLY_NAME.toUpperCase() + ' · ' : '') + st.short + ' ' + st.name.toUpperCase() + ' · OUT OF THE STAGE')}${stepsHtml()}<div style="font:700 40px/1.1 ${COND};color:#ff8a6a;margin-top:6px">WRECKED</div>${body}${free}${B}</div>`;
    panel.style.display = 'block'; fitPanel(panel);
  }
  // the physics sees the player's keys only during the run and after the finish; at the start the car is parked on the handbrake
  const hold = { up: false, down: false, left: false, right: false, hand: true };
  const stopBrake = { up: true, down: true, left: false, right: false, hand: false }; // (throttle + brake together = brake only in car.js, never reverse)
  function input(keys) {
    stopBrake.left = keys.left; stopBrake.right = keys.right;
    if (state === 'run' || state === 'free') return keys;
    if (state === 'done') return retired ? hold : car.speed > 1.2 ? stopBrake : hold; // past the flying finish the car brakes to a stop by itself (step 36: main.js autoStop also steers it along the road, per physics step)
    keyUp = keys.up; keyHand = keys.hand;
    // (step 29, his wish: the false start back) on the HANDBRAKE (Space) the car is held and the throttle brings the revs up (the sound only);
    // throttle or brake without it lets the car go: moving before green = JUMP START, +10 s
    if (state === 'count') return keys.hand ? hold : keys.up || keys.down ? keys : hold;
    return hold;
  }
  function update(dt) {
    if (state === 'count') {
      cd -= dt;
      if (!jump && Math.hypot(car.px - cx0, car.pz - cz0) > JUMP_DIST) { jump = true; hud.announce('JUMP START', '+' + JUMP_PEN + ' s penalty', 'bad'); }
      const n = Math.max(0, Math.min(5, Math.ceil(cd)));
      if (big.dataset.n !== String(n)) { big.dataset.n = String(n); big.innerHTML = lightsHtml(n, n === 0); if (o.startLights) o.startLights(n, n === 0); }
      const revUp = keyUp && keyHand; rev.thr += ((revUp ? 1 : 0) - rev.thr) * Math.min(1, dt * 8); rev.rpm += ((revUp ? 6400 + Math.sin(cd * 23) * 250 : 900) - rev.rpm) * Math.min(1, dt * (revUp ? 4.5 : 2.5));
      if (cd <= 0) { state = 'run'; t = 0; if (event) { event.on = st.id; saveEvent(); } big.dataset.n = ''; setTimeout(() => { if (state === 'run') { big.style.display = 'none'; if (o.startLights) o.startLights(0, false); } }, 900); }
      drawBar();
      return;
    }
    if (state === 'done' && !resultsShown) { // (step 28) the time stays up big while the car rolls to the stop, then the card
      finT += dt; if (finT > 2 && (car.speed < 1.5 || finT > 8)) revealResults();
      return;
    }
    if (state === 'free') { // (step 55) the free drive after a wreck: no clock, the progress only; at the finish back to the wrecked card
      const r = world.nearestRoad(car.px, car.pz, 30);
      if (r && r.s > prog && (r.s - prog < 90 || (r.d < 15 && r.s - prog < 900))) prog = r.s;
      if (r && r.s >= L && r.d < 25) prog = L;
      if (prog >= L) { endFree(true); return; }
      freeT += dt; if (freeT > 0.25) { freeT = 0; drawFree(); }
      return;
    }
    if (state !== 'run') return;
    t += dt;
    if (!reacted && jump) reacted = true;
    if (!reacted && (keyUp || car.speed > 0.8)) { // the reaction from green to the throttle (0 = already on it at zero)
      reacted = true; const r = t;
      hud.announce(r < 0.25 ? 'GOOD START' : r < 0.6 ? 'START' : 'SLOW START', 'reaction ' + r.toFixed(2) + ' s', r < 0.6 ? 'good' : 'bad');
    }
    const r = world.nearestRoad(car.px, car.pz, 30);
    // forward along the road only. Normally a little at a time (under 90 m a frame); a bigger step is accepted when the car is right at the
    // road again (15 Nov, Ats: he cut a bend across a field, came back on the road 190 m further on, and the progress stayed frozen for
    // good: the clock never stopped at the finish arch). The road never comes within 45 m of itself, so a car this near is unambiguous.
    if (r && r.s > prog && (r.s - prog < 90 || (r.d < 15 && r.s - prog < 900))) prog = r.s;
    const crossed = !!r && r.s >= L && r.d < 25; // (at the arch: no matter what the progress says, the finish is the finish)
    if (crossed && prog < L) prog = L;
    while (nextSplit < st.splits.length && prog >= st.splits[nextSplit]) { // (while: a cut across a field can pass two splits at once)
      splits.push(t);
      const all = recOf(st.id, cls0), F = fieldAt(st.splits[nextSplit], t), ref = F ? F.lead.v : all && all.splits ? all.splits[nextSplit] : null; // (step 36: against the crews through before you; the record only when there are none)
      const vs = F ? (F.pos === 1 ? 'P1 · fastest by ' + Math.abs(t - (F.behind ? F.behind.v : t)).toFixed(1) : 'P' + F.pos + ' · ' + fmtD(t - ref) + ' to ' + shortOf(F.lead.b)) : ref ? fmtD(t - ref) + ' to the record' : '';
      lastBeat = 'Split ' + (nextSplit + 1) + ' ' + fmt(t) + (vs ? '  ' + vs : '');
      hud.announce('SPLIT ' + (nextSplit + 1), fmt(t) + (vs ? '   ' + vs : ''), ref && t > ref ? 'bad' : 'good');
      setSplitLabel(nextSplit, fmt(t) + (ref ? ' ' + fmtD(t - ref) : '') + (F ? ' P' + F.pos : ''), ref ? (t <= ref ? '#7fe08a' : '#ff8a6a') : '#fff');
      nextSplit++;
    }
    if (outcome && !turned && prog >= st.startS + (L - st.startS) * outcome.at) { // the weather turns, as the forecast said it might
      turned = true; const to = outcome.to; if (o.wxSet) o.wxSet(to, plan.altRainK);
      hud.announce('WEATHER', to === 'rain' ? 'Rain is starting' : plan.start === 'rain' ? 'The rain has stopped: the road dries slowly' : to === 'cloud' ? 'Clouds coming in' : 'The sun is out', to === 'rain' ? 'bad' : 'good');
      drawWx();
    }
    drawBar(); drawClock();
    if (prog >= L) { finish(); drawClock(true); return; }
    hud.setMission(st.short + ' ' + st.name + '  ' + fmt(t) + (jump ? ' (+' + JUMP_PEN + ')' : ''), lastBeat || ((L - prog) / 1000).toFixed(1) + ' km to the finish');
  }
  // (step 37) a wheel change at the roadside: the clock runs on (main.js adds the extra time while it is shown at 4x) and it is listed
  let stops = [];
  function addTime(sec) { if (state === 'run') t += sec; }
  function addStop(why, sec) { if (state === 'run') stops.push([why, sec]); }
    function penalty(sec, why) { // (step 29) R back on the road +10 s, the roadside repair +60 s: straight onto the clock
    if (state !== 'run') return false;
    t += sec; pens.push([why, sec]); hud.announce('+' + sec + ' s', why, 'bad'); drawClock(true); return true;
  }
  function stepCar(dir) { const k = cars.findIndex((c) => c.id === carId()); setCar(cars[(k + dir + cars.length) % cars.length].id); showMenu(); }
  let askT = -1e9; // (step 102: Enter in the middle of a run asks first)
  function key(code) {
    const enter = code === 'Enter' || code === 'NumpadEnter';
    if (state === 'done') {
      if (!resultsShown) { if (enter || code === 'Backspace') { revealResults(); return true; } return false; }
      if (enter) { if (!retired && !nameDone && lastRun && mine().runs.includes(lastRun)) confirmName(); else onward(); return true; }
      if (code === 'ArrowRight' || code === 'ArrowLeft' || code === 'Tab' || code === 'KeyD' || code === 'KeyA') { resultTab(code === 'ArrowLeft' || code === 'KeyA' ? -1 : 1); return true; } // (step 38: the card's tabs)
      if (code === 'Backspace') { quitResults(); return true; }
      if (code === 'KeyL' && o.replay && o.replay.ready()) { o.replay.play(); return true; } // (step 52: the replay)
      if (code === 'KeyG' && retired && !freeDone) { freeDrive(); return true; } // (step 55: the free drive)
      return false;
    }
    if (state === 'free') { if (code === 'Backspace') { endFree(false); return true; } return false; } // (step 55: the free drive ends)
    if (state === 'run' || state === 'count') { if (enter) { if (!event) { if (performance.now() - askT < 4000) { askT = -1e9; again(); } else { askT = performance.now(); hud.announce('RESTART?', 'Enter once more: back to the start line', 'bad'); } } return true; } return false; } // (a rally stage cannot be restarted)
    // the menus
    if (code === 'Tab' && page === 'standings') { const V = ['champ', 'stage', 'rally']; resView = V[(V.indexOf(resView) + 1) % 3]; showMenu(); return true; } // (step 101)
    if (code === 'Tab') { if (dockN > 1) { dockTab = (dockTab + 1) % dockN; showMenu(); } return true; } // (step 38: the dock's next view)
    if (prev.style.display !== 'none') { if (code === 'Backspace' || enter) { closePreview(); return true; } return false; }
    const up = code === 'ArrowUp' || code === 'KeyW', down = code === 'ArrowDown' || code === 'KeyS', left = code === 'ArrowLeft' || code === 'KeyA', right = code === 'ArrowRight' || code === 'KeyD';
    const arrows = up || down || left || right;
    if (page === 'main') {
      if (up || down) { sel = (sel + (down ? 1 : MAIN.length - 1)) % MAIN.length; showMenu(); return true; }
      if (enter) { mainPick(MAIN[sel][0]); return true; }
      return left || right;
    }
    if (page === 'rallies') { // (step 101)
      if (left || right) { ralSel = (ralSel + 1) % RALLIES.length; showMenu(); return true; }
      if (enter) { startRally(RALLIES[ralSel].id); return true; }
      if (code === 'Backspace') { go('main'); return true; }
      return arrows;
    }
    if (page === 'rally') {
      if (enter) { chooseSeason(seasonSel); return true; }
      if (left || right) { seasonSel = seasonSel === 'summer' ? 'winter' : 'summer'; showMenu(); return true; }
      if (up || down) { setDiff(DIFFS[(DIFFS.indexOf(diffSel) + (down ? 1 : DIFFS.length - 1)) % DIFFS.length]); return true; }
      if (code === 'Backspace') { event = null; saveEvent(); go('rallies'); return true; }
      return arrows || code === 'KeyV';
    }
    if (page === 'crown') { if (enter) seasonStep(); else if (code === 'Backspace') endRally(); return true; } // (step 111)
    if (page === 'service' || page === 'grid' || page === 'final' || page === 'podium') { // the rally's own pages
      if (page === 'final') { if (enter) { seasonStep(); return true; } if (code === 'Backspace') { endRally(); return true; } return arrows || code === 'KeyV'; }
      if (page === 'podium') { if (enter || code === 'Backspace') go('final'); return true; }
      if (page === 'service' && svcAsk) { if (enter) askDo(svcAsk === 'fix' ? 'fixgo' : 'tyrego'); else if (code === 'Backspace' || code === 'Escape') askDo('back'); return true; } // (the question box)
      if (code === 'Backspace') { if (event && !event.legs.length) go(page === 'grid' ? 'service' : 'car'); else leaveRally(); return true; }
      if (enter) { if (page === 'service') serviceGo(); else startStage(); return true; }
      if (page === 'service' && noSvc()) return arrows || code === 'KeyV' || /^(Digit|Numpad)/.test(code); // (step 110)
      if (page === 'service' && arrows) { stepTyre(left ? -1 : right ? 1 : up ? -2 : 2); return true; } // (the tyres for the next stage)
      if (page === 'service' && /^(Digit|Numpad)[012]$/.test(code)) { setSpares(+code.slice(-1)); showMenu(); drawWx(); return true; } // (step 37: the spare wheels)
      return arrows || code === 'KeyV'; // (the car cannot be changed during a rally; Esc, M and the rest still work)
    }
    if (page === 'tyres') {
      if (code === 'Backspace') { go('car'); return true; }
      if (arrows) { stepTyre(left ? -1 : right ? 1 : up ? -2 : 2); return true; }
      if (/^(Digit|Numpad)[012]$/.test(code)) { setSpares(+code.slice(-1)); showMenu(); drawWx(); return true; } // (step 37: the spare wheels)
      if (enter) { startStage(); return true; }
      return false;
    }
    if (code === 'Backspace') {
      if (o.setup && o.setupOpen) { setup(false); return true; }
      if (page === 'car' && event) { go('rally'); return true; }
      go(page === 'car' ? 'stage' : 'main'); return true;
    }
    if (page === 'stage') {
      const C = RALLIES.map((R) => rallyStages(allStages, R.id).map((T) => allStages.indexOf(T))), cx = Math.max(0, C.findIndex((c) => c.includes(stageSel))), cy = C[cx].indexOf(stageSel); // (step 101: two columns)
      if (up || down) { stageSel = C[cx][(cy + (down ? 1 : C[cx].length - 1)) % C[cx].length]; showMenu(); return true; }
      if (left || right) { const c = C[(cx + 1) % C.length]; stageSel = c[Math.min(cy, c.length - 1)]; showMenu(); return true; }
      if (code === 'KeyF') { setFreeRoam(!freeRoam); showMenu(); return true; }
      if (enter) { pickStage(stageSel); return true; }
    } else if (page === 'car' || page === 'garage') {
      if (arrows || code === 'KeyV') { if (!(event && event.car)) stepCar(left ? -1 : right || code === 'KeyV' ? 1 : up ? -2 : 2); return true; }
      if (enter) { if (page === 'garage') setup(); else if (event) go('service'); else go('tyres'); return true; }
    } else if (page === 'standings') {
      if ((left || right) && resView === 'stage') { viewStage = (viewStage + (right ? 1 : allStages.length - 1)) % allStages.length; showMenu(); return true; }
    }
    return arrows || enter;
  }
  if (event && event.legs.length >= stages.length) { finishRally(); page = 'final'; } // (step 104: the last stage was left in the middle)
  addEventListener('beforeunload', (e) => { if (event && state === 'run') { e.preventDefault(); e.returnValue = ''; } }); // (step 104: the browser asks before a rally stage is closed)
  reset();
  try { if (sessionStorage.getItem('rally_continue')) { sessionStorage.removeItem('rally_continue'); if (!event) continueRally(); } } catch (e) { /* no session storage */ } // (step 91)
  return {
    get countLeft() { return cd; }, retire, get retired() { return retired; }, recKind: cls0,
    get sweep() { if (state !== 'run' && state !== 'count') return 1; const p = myRoadPos(); return sweepGrip(p, wetPlan()); }, get roadPos() { return myRoadPos(); },
    update, input, key, reset, start() { if (!event) page = 'car'; startStage(); }, go, startRally, get event() { return event; }, setDriver, confirmName, get page() { return page; }, get driver() { return driver; }, refresh() { if (state === 'ready') showMenu(); },
    // (20 Nov) for main.js: the garage behind the menu pages, the camera round the car at the start line, the car sounds off in menus,
    // how far the picture is shifted right (the panel is on the left), M on a menu page, the car setup panel, restart / main menu from Esc
    get garage() { return state === 'ready' && GARAGE_PAGES.has(page); }, get showcase() { return state === 'ready' && (page === 'grid' || page === 'tyres'); },
    get quiet() { return state === 'ready' || (state === 'done' && resultsShown); }, get viewShift() { return state === 'ready' && page !== 'podium' && page !== 'crown' ? (o.setupOpen ? 0.03 : 0.2) : 0; },
    get podium() { return ceremony(); },
    get cheer() { return state === 'done' && !retired && field && (1 + field.filter((r) => !r.dnf && r.t < t).length) <= 3; },
    mapKey, closePreview, setup, get resultsShown() { return resultsShown; },
    restart() { again(); }, toMain() { if (event && state !== 'ready') { if (state === 'run') abandon(); if (event.legs.length >= stages.length) { finishRally(); again('final'); return; } event = null; saveEvent(); } again('main'); }, // (step 104: the rally is kept)
    setVisible(v) { bar.style.visibility = v && state !== 'free' ? 'visible' : 'hidden'; freeEl.style.visibility = v ? 'visible' : 'hidden'; },
    showCard(v) { if (state === 'done' && resultsShown) panel.style.display = v ? 'block' : 'none'; }, // (step 52: away during the replay)
    get rev() { return state === 'count' && keyHand ? rev : null; },
    get field() { return field; }, get ideal() { return prof.total; }, startOrder, totalsAfter,
    penalty, addTime, addStop, get spares() { return spares(); }, setSpares,
    get state() { return state; }, get outcome() { return outcome; }, get turned() { return turned; }, plan, get time() { return t; }, get progress() { return prog; }, get splits() { return splits; }, get jump() { return jump; }, get best() { return mine(); }, get lastRun() { return lastRun; },
  };
}
