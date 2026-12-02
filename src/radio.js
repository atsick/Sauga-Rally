// (2 Dec, step 40, rally game) THE RADIO: five online stations as the background music, picked in Settings > Sound (or the menus' music
// line). Lege FM (Legendaarne Raadio, Tallinn 99.3: a real station, so hosts and adverts) and four music-only stations without adverts or
// talk. Stream addresses change over the years, so each station has a list: the address that worked last time (remembered), the addresses
// known on 2 Dec 2026, a lookup by name in the open Radio Browser directory (radio-browser.info, https, no key), a lookup by genre tag, and
// a SomaFM stream (listener-supported, no adverts) as the last resort. If nothing plays (offline, blocked), the game says so and the
// synthesised garage loop (music.js) plays in the menus instead.
// Played by a plain <audio> element (not through the WebAudio graph: radio streams do not allow that across sites), so it has its own
// volume; main.js mutes it with the game sound (N) and fades it between the menus and the stage.
export const STATIONS = [
  { id: 'lege', name: 'Lege FM', sub: 'Legendaarne Raadio 99.3 · Estonian hip-hop · hosts and adverts',
    urls: ['https://stream.skymedia.ee/live/Legendaarne', 'https://edge01.cdn.bitflip.ee:8888/Legendaarne', 'http://stream.skymedia.ee/live/Legendaarne', 'http://edge01.cdn.bitflip.ee:8888/Legendaarne', 'http://edge03.cdn.bitflip.ee:8888/Legendaarne'],
    names: ['Legendaarne Raadio', 'Legendaarne'], tags: [], soma: null },
  { id: 'garage', name: 'Garage Rock', sub: 'Raw garage rock, non-stop · no adverts, no talk',
    urls: [], names: ['Radio Caprice - Garage Rock'], tags: ['garage rock', 'garage'], soma: 'bagel' },
  { id: 'metal', name: 'Metal Classics', sub: 'The famous metal songs · no adverts, no talk',
    urls: [], names: ['Radio Caprice - Classic Heavy Metal', 'Radio Caprice - Heavy Metal'], tags: ['heavy metal', 'classic metal'], soma: 'metal', somaFirst: true },
  { id: 'numetal', name: 'Nu-Metal', sub: 'Nu-metal, all day · no adverts, no talk',
    urls: [], names: ['Radio Caprice - Nu Metal'], tags: ['nu metal', 'numetal', 'nu-metal'], soma: 'metal', somaFirst: true },
  { id: 'pop', name: 'Bubblegum FM', sub: 'Pure pop, as a joke · no adverts, no talk',
    urls: [], names: ['Radio Caprice - Bubblegum Pop', 'Radio Caprice - Teen Pop'], tags: ['bubblegum pop', 'teen pop'], soma: 'poptron', somaFirst: true },
];
const RB_HOSTS = ['all.api.radio-browser.info', 'de1.api.radio-browser.info', 'fi1.api.radio-browser.info', 'nl1.api.radio-browser.info'];
const TRY_MS = 9000; // a stream that has not started playing in this time is given up for the next one
const httpsPage = () => typeof location !== 'undefined' && location.protocol === 'https:';
const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };

async function rbQuery(path) { // the first directory server that answers
  for (const h of RB_HOSTS) {
    try {
      const c = new AbortController(), t = setTimeout(() => c.abort(), 5000);
      const r = await fetch('https://' + h + '/json/stations/' + path, { signal: c.signal }); clearTimeout(t);
      if (r.ok) return await r.json();
    } catch (e) { /* next server */ }
  }
  return [];
}
const pickUrls = (list) => list.filter((s) => s && s.lastcheckok !== 0 && (s.url_resolved || s.url)).sort((a, b) => (b.votes || 0) - (a.votes || 0)).map((s) => s.url_resolved || s.url);
const somaUrl = (ch) => ['https://ice1.somafm.com/' + ch + '-128-mp3', 'https://ice2.somafm.com/' + ch + '-128-mp3', 'https://ice4.somafm.com/' + ch + '-128-aac'];

// the addresses to try for a station, in order (the directory lookups are done once per station and kept)
const found = {};
async function candidates(S) {
  const out = [], add = (u) => { if (u && !out.includes(u)) out.push(u); };
  add(lsGet('rally_radio_ok_' + S.id));
  for (const u of S.urls) add(u);
  if (S.somaFirst && S.soma) somaUrl(S.soma).forEach(add);
  if (!found[S.id]) {
    let byName = [];
    for (const n of S.names) byName = byName.concat(pickUrls(await rbQuery('byname/' + encodeURIComponent(n) + '?hidebroken=true')));
    let byTag = [];
    for (const t of S.tags) byTag = byTag.concat(pickUrls(await rbQuery('search?tag=' + encodeURIComponent(t) + '&tagExact=true&hidebroken=true&order=votes&reverse=true&limit=12')));
    found[S.id] = { byName, byTag: byTag.slice(0, 8) };
  }
  // on an https page (GitHub Pages) a plain http stream is blocked: try the https ones first, then the http ones (Chrome may upgrade them)
  const sortH = (a) => (httpsPage() ? a.filter((u) => u.startsWith('https:')).concat(a.filter((u) => !u.startsWith('https:'))) : a);
  sortH(found[S.id].byName).forEach(add);
  if (!S.somaFirst && S.soma) { sortH(found[S.id].byTag).slice(0, 4).forEach(add); somaUrl(S.soma).forEach(add); }
  else sortH(found[S.id].byTag).slice(0, 4).forEach(add);
  return out;
}

export function createRadio() {
  const el = new Audio(); el.preload = 'none'; el.crossOrigin = null;
  let station = lsGet('rally_radio') || 'lege'; if (station !== 'loop' && !STATIONS.find((s) => s.id === station)) station = 'lege';
  let want = false, level = 0, target = 0, gain = 1, muted = false, state = 'off', tryId = 0, waitGesture = false, tunedTo = null, stopT = 0;
  const listeners = new Set(), emit = () => listeners.forEach((f) => f());
  const setState = (s) => { if (s !== state) { state = s; emit(); } };
  async function tune() {
    const S = STATIONS.find((s) => s.id === station); if (!S) return;
    const my = ++tryId; tunedTo = station; setState('connecting');
    let list; try { list = await candidates(S); } catch (e) { list = []; }
    for (const u of list) {
      if (my !== tryId) return;
      const ok = await new Promise((res) => {
        let done = false; const fin = (v) => { if (done) return; done = true; clearTimeout(t); el.removeEventListener('playing', onP); el.removeEventListener('error', onE); res(v); };
        const onP = () => fin(true), onE = () => fin(false), t = setTimeout(() => fin(false), TRY_MS);
        el.addEventListener('playing', onP); el.addEventListener('error', onE);
        el.src = u;
        const p = el.play(); if (p && p.catch) p.catch((e) => { if (e && e.name === 'NotAllowedError') { waitGesture = true; fin('gesture'); } });
      });
      if (my !== tryId) return;
      if (ok === 'gesture') { setState('click'); return; } // the browser wants a click or a key first: tried again then
      if (ok) { lsSet('rally_radio_ok_' + S.id, u); setState('playing'); return; }
    }
    if (my === tryId) { el.removeAttribute('src'); el.load(); setState('failed'); }
  }
  function stop() { tryId++; tunedTo = null; try { el.pause(); } catch (e) { /* */ } el.removeAttribute('src'); el.load(); setState('off'); }
  // every frame: on = the radio should be heard now, k = its loudness (1 menus, less on the stage)
  function update(dt, on, k) {
    const isRadio = station !== 'loop';
    want = !!on && isRadio; target = want ? k : 0;
    level += (target - level) * Math.min(1, dt * (target > level ? 1.2 : 2.5));
    el.volume = Math.max(0, Math.min(1, level * gain)); el.muted = muted;
    if (want) { clearTimeout(stopT); stopT = 0; if (tunedTo !== station || state === 'off') tune(); else if (state === 'playing' && el.paused) { const p = el.play(); if (p && p.catch) p.catch(() => {}); } }
    else if (tunedTo && level < 0.01 && !stopT) stopT = setTimeout(() => { stopT = 0; if (!want) stop(); }, 4000); // (kept a moment: menu -> stage -> menu does not reconnect)
  }
  function gesture() { if (waitGesture) { waitGesture = false; if (want) tune(); } }
  if (typeof addEventListener !== 'undefined') { addEventListener('pointerdown', gesture); addEventListener('keydown', gesture); }
  el.addEventListener('stalled', () => { if (want && state === 'playing') setTimeout(() => { if (want && el.paused && state === 'playing') tune(); }, 6000); });
  return {
    get station() { return station; }, get state() { return state; }, get stations() { return STATIONS; },
    setStation(id) { if (id === station) return; station = id; lsSet('rally_radio', id); if (tunedTo) stop(); emit(); },
    next(dir = 1) { const ids = ['loop'].concat(STATIONS.map((s) => s.id)); const i = ids.indexOf(station); this.setStation(ids[(i + dir + ids.length) % ids.length]); },
    setVolume(v) { gain = v; }, setMuted(v) { muted = !!v; }, update, onChange(f) { listeners.add(f); return () => listeners.delete(f); },
    // true when the radio is wanted but cannot play: main.js plays the garage loop instead
    get failed() { return station !== 'loop' && (state === 'failed'); },
    label() { const S = STATIONS.find((s) => s.id === station); return S ? S.name : 'Garage loop (offline)'; },
  };
}
