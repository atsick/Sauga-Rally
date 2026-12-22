// Pause menu (Esc): resume, map, car, graphics, world and controls. Pure DOM; all actions come in through `api`.
import { glbCars, glbCredit } from './carglb.js';
import { BUILD } from './version.js';
import { figureCredit } from './figures.js';
import { stageCredits } from './stagefx.js';
// (5 Dec, step 87, Ats: 'add names of people who were helpful with the game building' - his family, in Estonian, his words and roles;
// above the 3D model makers' lines)
const FAMILY_CREDITS = (() => {
  const L = [['Ats', 'mängu idee, katsete marsruudid ja videod'], ['Ott', 'kohalikud teadmised (tunneb iga kraavi nimepidi)'], ['Anu', 'rallitarkus (ja esimene, kes ütleb „sõida aeglasemalt!")'],
    ['Mati', 'auto juhitavus ja seadistus (teab täpselt, kuidas üks vana auto peab kõlama)'], ['Linda Lee', 'peatestsõitja (teeb avariisid meelega, et kahjustusi testida)'],
    ['Liis', 'autod ja värvid (valis värvid, keelas igavad ära)'], ['Tom', 'helid ja raadio (vastutab, et hääl oleks piisavalt valjult)'], ['Katri', 'tugi ja kannatlikkus (kuulis sõna „ralli" 10 000 korda)'],
    ['Ave', 'ajajuhtimine („veel viis minutit" tähendas viit, mitte viitkümmend)'], ['Teo', 'mängulisuse juht (hoolitses, et miski liiga tõsiseks ei läheks)'],
    ['Emili', 'hüpped ja maandumised (ametlik testija: kui kõrge on liiga kõrge)'], ['Sofi', 'mänguloogika aju'], ['Uku', 'peadirektor (kinnitas iga otsuse lõunauinakuga)']];
  return '<div style="font-size:14px;line-height:1.55;margin:2px 0 12px"><div style="font-weight:800;letter-spacing:.12em;color:#f2c14e;margin-bottom:4px">SAUGA RALLI</div>'
    + L.map(([n, r]) => `<div><b>${n}</b> <span style="opacity:.85">– ${r}</span></div>`).join('')
    + '<div style="margin-top:8px;font-style:italic;opacity:.9">Aitäh kõigile, kes sõitsid, puruks sõitsid ja ikka veel tahtsid!</div></div>';
})();
import { treeCredit } from './treemodels.js';
const CSS = `
#menu{position:fixed;inset:0;z-index:50;display:none;background:radial-gradient(ellipse at 30% 40%,rgba(14,18,24,.72),rgba(6,8,11,.9));backdrop-filter:blur(6px);font-family:"Roboto Condensed","Avenir Next Condensed","Arial Narrow","Helvetica Neue",Arial,sans-serif;color:#f3efe6}
#menu.open{display:flex}
#menu .side{width:300px;padding:56px 0 0 56px;display:flex;flex-direction:column;gap:6px}
#menu .side h1{margin:0 0 22px;font-size:40px;letter-spacing:.04em;font-weight:800}
#menu .side h1 small{display:block;font-size:14px;font-weight:400;letter-spacing:.2em;opacity:.6;margin-top:2px}
#menu .tab{all:unset;cursor:pointer;font-size:22px;padding:9px 16px;border-left:3px solid transparent;opacity:.75}
#menu .tab:hover{opacity:1;background:rgba(255,255,255,.04)}
#menu .tab.on{opacity:1;border-color:#e8913a;background:linear-gradient(90deg,rgba(232,145,58,.18),transparent)}
#menu .body{flex:1;padding:120px 56px 40px 30px;overflow:auto}
#menu h3{font-size:14px;letter-spacing:.18em;text-transform:uppercase;color:#e8913a;margin:0 0 12px;font-weight:700}
#menu .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px;max-width:900px;margin-bottom:30px}
#menu .opt{all:unset;cursor:pointer;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);border-radius:8px;padding:14px 16px;font-size:18px;line-height:1.25}
#menu .opt small{display:block;opacity:.6;font-size:13px;margin-top:4px}
#menu .opt:hover{background:rgba(255,255,255,.09)}
#menu .opt.on{border-color:#e8913a;background:rgba(232,145,58,.14)}
#menu .row{display:flex;align-items:center;gap:16px;max-width:900px;margin-bottom:26px;font-size:18px}
#menu input[type=range]{flex:1;accent-color:#e8913a}
#menu .keys{display:grid;grid-template-columns:150px 1fr;gap:8px 18px;font-size:17px;max-width:700px}
#menu.tuning .body{padding-right:340px}
#tune.dock{left:auto;right:0;z-index:55;transform:none;width:310px;border-left:1px solid rgba(255,255,255,.1)}
#menu .note{max-width:900px;margin:-14px 0 26px;opacity:.75;font-size:15px}
#menu kbd{background:#2a3340;border-radius:4px;padding:2px 8px;font-size:14px;margin-right:4px;font-family:inherit}
`;

// (step 101, 22 Dec) the rally's Esc menu in the same dress as its main menu (yellow, Barlow); the keys work in it (up / down, Enter, Backspace)
const RALLY_CSS = `
#menu .side{width:300px;padding:44px 0 0 44px;gap:3px;overflow:auto}
#menu .side h1{font:700 44px/1 "Barlow Condensed",sans-serif;letter-spacing:.01em;margin:0 0 20px}
#menu .side h1 small{font:600 15px/1.4 "Barlow Condensed",sans-serif;letter-spacing:.09em;opacity:1;color:#f2c14e}
#menu .tab{font-size:18px;padding:8px 16px;opacity:.85;border-radius:0 7px 7px 0}
#menu .tab.sep{margin-top:16px}
#menu .tab.cur{opacity:1;background:rgba(255,255,255,.1)}
#menu .body{padding:52px 48px 40px 36px}
#menu h3{font:600 17px/1.3 "Barlow Condensed",sans-serif;letter-spacing:.07em;margin:0 0 10px}
#menu .opt{font-size:17px;font-weight:600;padding:12px 15px}#menu .opt small{font-size:14px;font-weight:400;opacity:.75;margin-top:3px}
#menu .opt:focus-visible{outline:2px solid #fff}
#menu .grid{grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;margin-bottom:24px}
#menu .note{font-size:15px;opacity:.8}
#menu .keys{font-size:16px;gap:5px 18px}`;

export function createMenu(api) {
  const st = document.createElement('style'); st.textContent = api.rally ? CSS.replace(/#e8913a/g, '#f2c14e').replace(/232,145,58/g, '242,193,78').replace('font-family:"Roboto', 'font-family:Barlow,"Roboto') + RALLY_CSS : CSS; document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'menu';
  // (20 Nov) the rally game has its own, shorter list: the car is chosen in the Garage / before a stage, repairs belong to the service park,
  // the weather comes from the forecast; in the middle of a stage the menu offers restart, back on the road and the way back to the main menu
  const RALLY_UI = !!api.rally;
  const tabsNow = () => {
    if (!RALLY_UI) return api.dockTune ? ['Resume', 'Map', 'Car', 'Car setup', 'Graphics', 'World', 'Camera', 'Controls'] : ['Resume', 'Map', 'Car', 'Graphics', 'World', 'Camera', 'Controls'];
    const inStage = api.inStage();
    const inEv = api.inEvent && api.inEvent(); // (step 29: a rally stage cannot be restarted; R costs 10 s, the roadside repair 60 s)
    return [inStage ? 'Resume' : 'Back'].concat(inStage ? (inEv ? [] : ['Restart stage']).concat(['Back on the road (+10 s)', 'Roadside repair (+60 s)']) : [], inStage ? ['Map'] : [], ['Settings'].concat(api.running && api.running() ? [] : ['Car setup'], ['Radio', 'Controls', 'Credits']), inStage ? ['Main menu'] : []);
  };
  el.innerHTML = `<div class="side"></div><div class="body"></div>`;
  document.body.appendChild(el);
  const side = el.querySelector('.side'), body = el.querySelector('.body');
  let tab = RALLY_UI ? 'Settings' : 'Car', cur = ''; // (cur: the line the keys are on; a page opens at once, an action waits for Enter)
  const PAGES = new Set(['Settings', 'Car setup', 'Radio', 'Controls', 'Credits', 'Main menu']);
  const drawSide = () => { const T = tabsNow(); if (!T.includes(tab)) tab = RALLY_UI ? 'Settings' : 'Car'; side.innerHTML = `<h1>${RALLY_UI ? 'SAUGA RALLY' : 'GRAVEL ROAD'}<small>${RALLY_UI && !api.inStage() ? 'SETTINGS' : 'PAUSED'}</small></h1>${T.map((t) => `<button class="tab${RALLY_UI && (t === 'Settings' || t === 'Main menu') ? ' sep' : ''}" data-t="${t}">${t === 'Main menu' ? 'Quit to main menu' : t}</button>`).join('')}<div style="margin-top:18px;font-size:12px;opacity:.5">Version: ${BUILD}${(() => { const h = api.state().handling; return h ? ' · handling: ' + h : ''; })()}</div>`; };

  const CARS = { // (rally: only the model cars since 28 Nov, step 25)
    trioN: ['Jancia', 'Boxy 80s five-door hatch, lamp pod'], ridgeN: ['Nitsubishi', '90s four-door turbo saloon, big wing'], solarN: ['Oudi', 'Short 80s Group B coupé, flared arches, big wing'], savannaN: ['Wazda', '70s GT coupé, bull bar, snorkel'], sapphireN: ['Dubaru', '2000s four-door saloon, gold wheels'], cubN: ['Vini', 'Small 60s two-door, white roof, spotlights'], 
    rally: ['Rally hatch', 'Wide arches, big wing, gold wheels'], muscle: ['Muscle coupé', 'Fastback, chrome bumpers, twin stripes'], sedan: ['Executive saloon', 'Silver, LED lights, chrome trim'],
    hatch: ['Hot hatch', 'Green, red calipers, front lip'], suv: ['Premium SUV', 'Tall, roof rails, light bar'], van: ['Panel van', 'Olive, roof rack, barn doors'],
    estate: ['80s estate', 'Boxy, long roof, tall rear lamps'], pickup: ['Farm pickup', 'Open bed, roll bar, white steel wheels'], coupe: ['GT coupé', 'Long bonnet, lattice wheels, chrome'],
    mini: ['Small hatch', 'Short, square lamps, four-spoke alloys'], lada: ['Old saloon', 'Four round lamps, chrome, moon hubcaps'],
    niva: ['Little 4x4', 'Short, lifted, spare wheel on the back'], jeep: ['Field car', 'Flat panels, canvas top, drop tailgate'], loaf: ['Loaf van', 'Driver over the front wheels, round nose'],
    truck: ['Hay truck', 'Wooden drop sides, loaded with bales'],
  };
  const QUAL = { low: ['Low', 'Old laptops'], medium: ['Medium', 'Balanced'], high: ['High', 'Strong GPU'], ultra: ['Ultra', 'Best looks: far forests, dense grass, sharp shadows'] };
  function render() {
    const s = api.state();
    drawSide();
    el.querySelectorAll('.tab').forEach((b) => { b.classList.toggle('on', b.dataset.t === tab); b.classList.toggle('cur', b.dataset.t === cur); });
    const lock = api.carLocked ? api.carLocked() : '';
    if (api.dockTune) { api.dockTune(tab === 'Car setup'); el.classList.toggle('tuning', tab === 'Car setup'); }
    if (tab === 'Car setup') {
      body.innerHTML = `<h3>Car setup · ${(CARS[s.body] || [s.body])[0]}</h3><div class="note" style="margin-top:0">The sliders on the right change this car: ride height and springs, anti-roll bars, dampers, brakes, drive, steering, grip, damage. The game is paused while you set them; they are saved and stay for the next stage. <b>Reset</b> at the bottom of the panel puts everything back.</div>
      ${s.handling ? `<h3>Handling</h3><div class="grid"><button class="opt ${s.handling === 'classic' ? 'on' : ''}" data-hand="classic">Classic<small>Quick to turn in, as up to step 38</small></button><button class="opt ${s.handling === 'planted' ? 'on' : ''}" data-hand="planted">Planted<small>Steps 39-47: ABS, catches slides</small></button></div>` : ''}
      ${RALLY_UI ? '' : '<h3>Workshop</h3><div class="grid"><button class="opt" data-act="repair">Repair and wash<small>Fix every dent and part</small></button><button class="opt" data-act="recover">Back on the road<small>Nearest road or track</small></button></div>'}`;
    } else if (tab === 'Settings') { // (rally game) graphics, camera, time of day and sound on one page
      body.innerHTML = `<h3>Graphics quality</h3><div class="grid">${Object.entries(QUAL).map(([k, [n, d]]) => `<button class="opt ${s.quality === k ? 'on' : ''}" data-q="${k}">${n}<small>${d}</small></button>`).join('')}</div>
      <div class="row">Frame rate: <b>${s.fps || '–'}</b></div>
      <h3>Camera</h3><div class="grid">${['Chase', 'Far chase', 'Close'].map((n, i) => `<button class="opt ${s.camMode === i ? 'on' : ''}" data-cam="${i}">${n}</button>`).join('')}<button class="opt ${s.pace ? 'on' : ''}" data-act="pace">${s.pace ? 'Pace notes on' : 'Pace notes off'}<small>The next bends, top centre</small></button>${s.ghost !== undefined ? `<button class="opt ${s.ghost ? 'on' : ''}" data-act="ghost">${s.ghost ? 'Ghost car on' : 'Ghost car off'}<small>Your best run on the stage, see-through</small></button>` : ''}</div>
      ${api.running && api.running() ? '' : `<h3>Time of day</h3><div class="row"><span>00</span><input id="mhour" type="range" min="0" max="24" step="0.25" value="${s.hour}"><span>24</span><b id="mhv">${fmtH(s.hour)}</b></div>`}
      <div class="note">The weather is not set here: every stage has its own forecast (shown before the start) and may change during the run.</div>
      <h3>Sound</h3><div class="grid"><button class="opt ${s.muted ? '' : 'on'}" data-act="mute">${s.muted ? 'Sound off' : 'Sound on'}<small>Key N does the same</small></button><button class="opt ${s.music ? 'on' : ''}" data-act="music">${s.music ? 'Music on' : 'Music off'}<small>Radio or the garage loop</small></button><button class="opt" data-t="Radio">Radio<small>Five stations · key P: next</small></button>${s.voice !== undefined ? `<button class="opt ${s.voice ? 'on' : ''}" data-act="voice">${s.voice ? 'Co-driver on' : 'Co-driver off'}<small>Reads the pace notes aloud</small></button>` : ''}</div>
      ${s.voice ? `<div class="row">Co-driver volume <input id="mcvol" type="range" min="0.2" max="1.6" step="0.1" value="${s.voiceVol}"><b id="mcvv">${Math.round(s.voiceVol * 100)} %</b></div>` : ''}`;
    } else if (tab === 'Radio') { // (step 40) the five stations
      body.innerHTML = radioHtml() + `<div class="note">${s.music ? 'Music is on.' : 'Music is OFF (Settings > Sound): pick a station to switch it on.'} Lege FM is a real station; the other four play music only. Without internet the garage loop plays.</div>`;
    } else if (tab === 'Main menu') { // (20 Nov) asked before a running stage is thrown away
      const ev = api.inEvent && api.inEvent();
      body.innerHTML = `<h3>Quit the stage?</h3><div class="note" style="margin-top:0">${ev ? 'This stage counts as retired: the slowest time + 5:00. The rally is saved and goes on from the next service park (Continue).' : 'The time of this run is lost.'}</div>
      <div class="grid"><button class="opt" data-act="quit">Yes, quit<small>Back to the main menu</small></button><button class="opt on" data-act="stay">No, keep driving<small>Back to the stage</small></button></div>`;
    } else if (tab === 'Car') {
      body.innerHTML = `<h3>Choose a car</h3>${lock ? `<div class="note" style="margin-top:0">${lock}</div>` : ''}<div class="grid" style="${lock ? 'opacity:.45;pointer-events:none' : ''}">${Object.entries(CARS).filter(([k]) => !api.bodies || api.bodies.includes(k)).map(([k, [n, d]]) => `<button class="opt ${s.body === k ? 'on' : ''}" data-car="${k}">${n}<small>${d}</small></button>`).join('')}</div>
      <h3>Workshop</h3><div class="grid"><button class="opt" data-act="repair">Repair and wash<small>Fix every dent and part</small></button><button class="opt" data-act="recover">Back on the road<small>Nearest road or track</small></button>${api.dockTune ? '<button class="opt" data-t="Car setup">Car setup<small>Ride height, springs, brakes, steering…</small></button>' : '<button class="opt" data-act="tune">Handling tuning<small>Opens the tuning panel</small></button>'}</div>`;
    } else if (tab === 'Graphics') {
      body.innerHTML = `<h3>Quality</h3><div class="grid">${Object.entries(QUAL).map(([k, [n, d]]) => `<button class="opt ${s.quality === k ? 'on' : ''}" data-q="${k}">${n}<small>${d}</small></button>`).join('')}</div>
      <div class="row">Frame rate: <b>${s.fps || '–'}</b></div>`;
    } else if (tab === 'World') {
      body.innerHTML = `<h3>Time of day</h3><div class="row"><span>00</span><input id="mhour" type="range" min="0" max="24" step="0.25" value="${s.hour}"><span>24</span><b id="mhv">${fmtH(s.hour)}</b></div>
      <h3>Weather</h3><div class="grid"><button class="opt ${s.wet < 0.5 ? 'on' : ''}" data-w="0">Dry<small>Sun and clouds</small></button><button class="opt ${s.wet >= 0.5 ? 'on' : ''}" data-w="1">Rain<small>Wet roads, puddles, less grip</small></button></div>
      <h3>Sound</h3><div class="grid"><button class="opt ${s.muted ? '' : 'on'}" data-act="mute">${s.muted ? 'Sound off' : 'Sound on'}<small>Toggle</small></button></div>`;
    } else if (tab === 'Camera') {
      body.innerHTML = `<h3>Camera</h3><div class="grid">${['Chase', 'Far chase', 'Close'].map((n, i) => `<button class="opt ${s.camMode === i ? 'on' : ''}" data-cam="${i}">${n}</button>`).join('')}<button class="opt" data-act="photo">Photo mode<small>Free orbit around the car</small></button></div>
      <h3>Rear-view mirror</h3><div class="grid"><button class="opt ${s.mirror ? 'on' : ''}" data-mir="1">On<small>Top centre of the screen</small></button><button class="opt ${s.mirror ? '' : 'on'}" data-mir="0">Off<small>Key X does the same</small></button></div>
      <h3>Look around while driving</h3><div class="keys"><div>Drag the mouse</div><div>Orbit around the car (any side), springs back after a moment</div><div>Mouse wheel</div><div>Zoom in and out</div><div><kbd>B</kbd> (hold)</div><div>Look behind</div><div><kbd>Q</kbd> / <kbd>Z</kbd></div><div>Turn the camera left / right around the car</div><div><kbd>O</kbd></div><div>Photo mode on or off</div></div>`;
    } else if (tab === 'Controls' && RALLY_UI) {
      body.innerHTML = `<h3>Driving</h3><div class="keys"><div><kbd>W</kbd><kbd>↑</kbd></div><div>Throttle</div><div><kbd>S</kbd><kbd>↓</kbd></div><div>Brake / reverse</div><div><kbd>A</kbd><kbd>D</kbd></div><div>Steer</div><div><kbd>Space</kbd></div><div>Handbrake</div><div><kbd>R</kbd></div><div>Back on the road (+10 s)</div><div><kbd>F</kbd></div><div>Repair the car at the roadside (+60 s)</div><div><kbd>J</kbd></div><div>Change a damaged wheel: stand still, one spare, 30-45 s</div><div><kbd>Enter</kbd></div><div>Single stage: press twice to start again</div></div><br>
      <h3>Menus</h3><div class="keys"><div><kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd></div><div>Choose</div><div><kbd>Enter</kbd></div><div>OK / next step</div><div><kbd>Backspace</kbd></div><div>Back one step</div><div><kbd>M</kbd></div><div>Map of the stage</div><div><kbd>T</kbd></div><div>Car setup</div><div><kbd>Esc</kbd></div><div>Pause and this menu</div></div><br>
      <h3>View</h3><div class="keys"><div><kbd>C</kbd></div><div>Camera distance</div><div><kbd>B</kbd> (hold)</div><div>Look behind</div><div><kbd>Q</kbd> <kbd>Z</kbd> / mouse drag</div><div>Look around the car</div><div><kbd>O</kbd></div><div>Photo mode</div><div><kbd>[</kbd><kbd>]</kbd></div><div>Time of day</div><div><kbd>1</kbd>–<kbd>4</kbd></div><div>Graphics Low / Medium / High / Ultra</div><div><kbd>N</kbd></div><div>Sound on / off</div><div><kbd>P</kbd></div><div>Next radio station</div><div><kbd>L</kbd></div><div>Watch the replay (on the result card)</div></div><br>
      `;
    } else if (tab === 'Credits') {
      body.innerHTML = `<h3>Credits</h3>${FAMILY_CREDITS}<div style="opacity:.8;font-size:13px;line-height:1.6">${__RALLY__ ? glbCars().map(glbCredit).concat([figureCredit + ' (marshals, photographers and cameramen on the stages)', treeCredit, ...stageCredits(), 'Co-driver voice: made with Kokoro-82M by hexgrad (Apache 2.0)', 'People at the podium: made with MakeHuman (CC0)', 'Fonts: Barlow and Barlow Condensed by The Barlow Project Authors (SIL Open Font License 1.1)']).join('<br>') : ''}</div>`;
    } else if (tab === 'Controls') {
      body.innerHTML = `<h3>Driving</h3><div class="keys"><div><kbd>W</kbd><kbd>↑</kbd></div><div>Throttle</div><div><kbd>S</kbd><kbd>↓</kbd></div><div>Brake / reverse</div><div><kbd>A</kbd><kbd>D</kbd></div><div>Steer</div><div><kbd>Space</kbd></div><div>Handbrake</div></div><br>
      <h3>Game</h3><div class="keys"><div><kbd>Esc</kbd></div><div>This menu</div><div><kbd>M</kbd></div><div>Full map, click to set a waypoint</div><div><kbd>R</kbd></div><div>Back on the road</div><div><kbd>F</kbd></div><div>Repair</div>${RALLY_UI ? "<div><kbd>J</kbd></div><div>Change a punctured wheel (standing still, with a spare: 30-45 s)</div>" : ""}<div><kbd>V</kbd></div><div>Next car</div><div><kbd>C</kbd></div><div>Camera distance</div><div><kbd>X</kbd></div><div>Rear-view mirror on / off</div><div><kbd>E</kbd></div><div>Rain on / off</div><div><kbd>[</kbd><kbd>]</kbd></div><div>Time of day</div><div><kbd>1</kbd>–<kbd>4</kbd></div><div>Graphics Low / Medium / High / Ultra</div><div><kbd>N</kbd></div><div>Sound on / off</div><div><kbd>T</kbd></div><div>Tuning panel</div><div><kbd>P</kbd></div><div>Pause</div></div>`;
    }
  }
  // (step 40) the radio stations, how loud on the stage, the volume
  const RST = { connecting: 'tuning in…', playing: 'playing', click: 'click or press a key to start', failed: 'no signal (offline or blocked): the garage loop plays instead', off: '' };
  function radioHtml() {
    const r = api.radio && api.radio(); if (!r) return '';
    const st = (id) => (r.station === id && RST[r.state] ? ' · ' + RST[r.state] : '');
    return `<h3>Radio <span style="opacity:.6;font-size:12px;font-weight:normal">key P: next station</span></h3><div class="grid">${r.stations.map((S) => `<button class="opt ${r.station === S.id ? 'on' : ''}" data-radio="${S.id}">${S.name}<small>${S.sub}${st(S.id)}</small></button>`).join('')}<button class="opt ${r.station === 'loop' ? 'on' : ''}" data-radio="loop">Garage loop<small>The game's own tune, works offline</small></button></div>
      <div class="grid">${[['off', 'Off on the stage', 'Only in the menus'], ['quiet', 'Quiet on the stage', 'Under the engine'], ['full', 'Loud on the stage', 'Over the engine']].map(([k, n, d]) => `<button class="opt ${r.stage === k ? 'on' : ''}" data-rstage="${k}">${n}<small>${d}</small></button>`).join('')}</div>
      <div class="row">Radio volume <input id="mrvol" type="range" min="0" max="1" step="0.05" value="${r.vol}"><b id="mrvv">${Math.round(r.vol * 100)} %</b></div>`;
  }
  const fmtH = (h) => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.t) {
      if (b.dataset.t === 'Resume' || b.dataset.t === 'Back') return close();
      if (b.dataset.t === 'Map') { close(); api.openMap(); return; }
      if (b.dataset.t === 'Restart stage') { close(); api.restart(); return; }
      if (b.dataset.t === 'Back on the road' || b.dataset.t === 'Back on the road (+10 s)') { close(); api.recover(); return; }
      if (b.dataset.t === 'Main menu' && !(api.running && api.running())) { close(); api.toMain(); return; }
      if (b.dataset.t === 'Repair car' || b.dataset.t === 'Roadside repair (+60 s)') { close(); api.repair(); return; }
      tab = cur = b.dataset.t; return render();
    }
    if (b.dataset.car) { if (api.carLocked && api.carLocked()) return; api.setBody(b.dataset.car); if (api.afterCar) api.afterCar(); }
    if (b.dataset.q) api.setQuality(b.dataset.q);
    if (b.dataset.w) api.setWet(+b.dataset.w);
    if (b.dataset.cam) api.setCam(+b.dataset.cam);
    if (b.dataset.mir) api.setMirror(b.dataset.mir === '1');
    if (b.dataset.radio && api.setStation) api.setStation(b.dataset.radio);
    if (b.dataset.rstage && api.setRadioStage) api.setRadioStage(b.dataset.rstage);
    if (b.dataset.hand && api.setHandling) api.setHandling(b.dataset.hand);
    const a = b.dataset.act;
    if (a === 'repair') api.repair();
    if (a === 'recover') { api.recover(); close(); return; }
    if (a === 'tune') { close(); api.tune(); return; }
    if (a === 'mute') api.mute();
    if (a === 'music') api.music();
    if (a === 'pace' && api.setPace) api.setPace(!api.state().pace);
    if (a === 'voice' && api.setVoice) api.setVoice(!api.state().voice); // (step 108)
    if (a === 'ghost' && api.setGhost) api.setGhost(!api.state().ghost); // (step 90)
    if (a === 'quit') { close(); api.toMain(); return; }
    if (a === 'stay') return close();
    if (a === 'photo') { close(); api.photo(); return; }
    render();
  });
  el.addEventListener('input', (e) => { if (e.target.id === 'mrvol' && api.setRadioVol) { api.setRadioVol(+e.target.value); el.querySelector('#mrvv').textContent = Math.round(+e.target.value * 100) + ' %'; } if (e.target.id === 'mcvol') { api.setVoiceVol(+e.target.value); el.querySelector('#mcvv').textContent = Math.round(+e.target.value * 100) + ' %'; } if (e.target.id === 'mhour') { api.setHour(+e.target.value); el.querySelector('#mhv').textContent = fmtH(+e.target.value); } });
  el.addEventListener('change', (e) => { if (e.target.id === 'mcvol') api.voiceTest(); });
  function key(code) { // (step 101) the rally's menu by keys; true = used
    if (!RALLY_UI) return false;
    const T = tabsNow(), up = code === 'ArrowUp' || code === 'KeyW', down = code === 'ArrowDown' || code === 'KeyS';
    if (up || down) { const i = Math.max(0, T.indexOf(cur || tab)); cur = T[(i + (down ? 1 : T.length - 1)) % T.length]; if (PAGES.has(cur)) tab = cur; render(); return true; }
    if (code === 'Enter' || code === 'NumpadEnter') { const b = [...el.querySelectorAll('.tab')].find((x) => x.dataset.t === (cur || 'Resume')); if (!b) { close(); return true; } if (cur === 'Main menu' && tab === cur) { const q = body.querySelector('[data-act="quit"]'); if (q) { q.click(); return true; } } b.click(); return true; }
    if (code === 'Backspace') { close(); return true; }
    return false;
  }
  function open(t) { if (t) tab = t; cur = t || (RALLY_UI && api.inStage() ? 'Resume' : tab); el.classList.add('open'); render(); api.pause(true); }
  function close() { el.classList.remove('open'); el.classList.remove('tuning'); if (api.dockTune) api.dockTune(false); api.pause(false); }
  return { open, close, key, refresh() { if (el.classList.contains('open') && tab === 'Radio' && !(document.activeElement && document.activeElement.id === 'mrvol')) render(); }, toggle() { if (el.classList.contains('open')) close(); else open(); }, get isOpen() { return el.classList.contains('open'); } };
}
