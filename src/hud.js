// In-game interface: mission box (top left), police heat (top right), round minimap (bottom left)
// and the damage / speedometer cluster (bottom right). Laid out on a 1364 x 768 design canvas and scaled to the window.
const VILLAGE_NAMES = ['Kuusiku', 'Männiku', 'Soodla', 'Lepiku', 'Kivisaare', 'Tammiku'];
const FONT = '"Barlow Condensed","Roboto Condensed","Avenir Next Condensed","Arial Narrow","Helvetica Neue",Arial,sans-serif';
const HIDE_COL = '#35d0c0'; // hideouts on the maps and the at-risk read-out

const CSS = `
#ui{position:fixed;inset:0;pointer-events:none;font-family:${FONT};color:#f3efe6;--s:1;text-shadow:0 1px 3px rgba(0,0,0,.55)}
#ui .pan{background:linear-gradient(180deg,rgba(24,27,32,.78),rgba(14,16,20,.78));border:1px solid rgba(255,255,255,.07);border-radius:7px;box-shadow:0 3px 16px rgba(0,0,0,.35)}
#mission{position:absolute;left:20px;top:14px;transform-origin:0 0;transform:scale(var(--s));width:412px;box-sizing:border-box;padding:9px 14px 10px 12px;display:flex;gap:10px;font-size:19px;line-height:1.22}
#mission .dia{flex:none;width:11px;height:11px;margin-top:7px;border:2px solid #e8913a;transform:rotate(45deg)}
#mission .act{color:#e8913a}
#mission b{font-weight:700}
#mission .l2{opacity:.92}
#heat{position:absolute;right:12px;top:22px;transform-origin:100% 0;transform:scale(var(--s));width:254px;box-sizing:border-box;padding:7px 8px 8px}
#heat .hd{display:flex;justify-content:space-between;align-items:baseline;font-size:19px;font-weight:700;padding:0 2px}
#heat .hd span{font-weight:400;opacity:.72;font-size:17px}
#heat .bar{display:flex;gap:3px;height:19px;margin:5px 0 7px;padding:2px;background:rgba(0,0,0,.45);border-radius:2px}
#heat .bar i{flex:1;background:rgba(255,255,255,.05);position:relative;overflow:hidden}
#heat .bar i u{position:absolute;inset:0 auto 0 0;width:0;background:#ee8a1f}
#heat.max .bar i u{background:#c3202c}
#heat .ic{display:flex;align-items:center;gap:9px;font-size:17px;letter-spacing:.02em;color:#6f6f6f;margin:2px 0;min-height:26px}
#heat .ic>*{display:flex;align-items:center;gap:5px}
#heat .on{color:#ee8a1f}
#heat.max .on{color:#e8312f}
#heat .hid{visibility:hidden}
#heat .ic.r2>*{flex:1 1 50%;font-size:16px}
#heat .ic.r2 svg{width:20px;height:20px}
#heat svg{width:22px;height:22px;fill:currentColor;flex:none}
#heat .ic .lbl{margin-left:2px}
#heat .grey{color:#6f6f6f}
#mapw{position:absolute;left:34px;bottom:30px;transform-origin:0 100%;transform:scale(var(--s));width:214px;height:214px}
#mapw canvas{width:214px;height:214px;display:block;border-radius:50%;box-shadow:0 3px 16px rgba(0,0,0,.5)}
#cluster{position:absolute;right:12px;bottom:16px;transform-origin:100% 100%;transform:scale(var(--s));width:512px;height:158px}
#cluster .pan{position:absolute;inset:0}
#dmg{position:absolute;left:14px;top:6px;width:132px;height:146px}
#dmg .t{font-size:17px;text-align:center;margin-bottom:0}
#dmg svg{display:block;margin:0 auto}
#bars{position:absolute;left:156px;top:10px;width:108px;border-left:1px solid rgba(255,255,255,.1);padding-left:14px;height:136px}
#bars .row{margin:0 0 3px}
#bars .lb{font-size:17px;height:20px;line-height:20px}
#bars .sg{display:flex;gap:3px;height:9px}
#bars .sg i{flex:1;background:rgba(255,255,255,.14);border-radius:1px}
#gauge{position:absolute;right:-16px;bottom:-8px;width:240px;height:240px}
#readout{position:absolute;right:12px;bottom:16px;width:200px}
#bartop{position:absolute;right:16px;bottom:-1px;width:160px;height:8px;background:rgba(255,255,255,.14);border-radius:2px;overflow:hidden}
#bartop i{display:block;height:100%;width:0;background:#e8a03a}
#fade{position:absolute;inset:0;background:#000;opacity:0;transition:opacity .9s;z-index:1}
#fade.on{opacity:1}
#ui.rally #mission{display:none}
#ui.rally #cluster{width:404px}
#ui.rally #bars{display:none}#ui.rally #bartop{display:none}
#ui.rally #dmg{width:118px;opacity:.42;transition:opacity .4s}
#ui.rally #dmg.hurt{opacity:1}
#ui.rally #dmg .t{font-size:14px;letter-spacing:.08em;text-transform:uppercase}
#ui.rally #dmg.hurt .t{color:#ff8a6a}
#ui.rally #dmg{top:0}#ui.rally #dsvg{height:108px}#tyreTxt{display:none;font:600 11px/1.15 Barlow,system-ui,sans-serif;text-align:center;white-space:nowrap;margin-top:-1px}#ui.rally #tyreTxt{display:block}
#banner{position:absolute;left:50%;top:23%;transform:translateX(-50%) scale(var(--s));text-align:center;opacity:0;transition:opacity .35s;z-index:2;white-space:nowrap}
#banner.on{opacity:1}
#banner .t{font-size:68px;font-weight:800;letter-spacing:.14em;line-height:1;padding-left:.14em}
#banner .s{font-size:22px;margin-top:8px;opacity:.92;letter-spacing:.05em}
#banner.good .t{color:#9be58f}
#banner.bad .t{color:#ff4b3e}
#bigmap{position:fixed;inset:0;z-index:46;background:rgba(8,10,14,.82);display:none;pointer-events:auto;font-family:${FONT}}
#bigmap.open{display:block}
#bigmap canvas{position:absolute;left:0;top:0;width:100%;height:100%;cursor:crosshair}
#bigmap .hdr{position:absolute;left:24px;top:18px;font-size:26px;font-weight:700;letter-spacing:.02em}
#bigmap .hdr small{display:block;font-size:15px;font-weight:400;opacity:.75;margin-top:4px}
#bigmap .leg{position:absolute;right:24px;top:18px;background:rgba(20,24,30,.85);border:1px solid rgba(255,255,255,.08);border-radius:8px;padding:10px 14px;font-size:15px;line-height:1.7}
#bigmap .leg i{display:inline-block;width:26px;height:5px;border-radius:2px;margin-right:8px;vertical-align:middle}
`;

const ICON = {
  car: '<svg viewBox="0 0 24 24"><path d="M4.2 11.2 5.6 7.4A2.2 2.2 0 0 1 7.7 6h8.6a2.2 2.2 0 0 1 2.1 1.4l1.4 3.8c.9.3 1.5 1.1 1.5 2.1V17h-2v1.6a1.2 1.2 0 0 1-2.4 0V17H7.1v1.6a1.2 1.2 0 0 1-2.4 0V17H2.8v-3.7c0-1 .6-1.8 1.4-2.1ZM7.2 8l-1 3h11.6l-1-3Zm-.7 5a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2Zm11 0a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2Z"/></svg>',
  flame: '<svg viewBox="0 0 24 24"><path d="M12.6 2c.5 3.3 4.4 5.1 4.4 10a5 5 0 0 1-10 0c0-1.9.9-3.2 1.9-4.3.5 1.1 1 1.8 1.7 2.1C10 6.7 11.6 4.5 12.6 2Zm-.5 11.2c-1.3.9-1.9 1.8-1.9 2.8a1.9 1.9 0 0 0 3.8 0c0-1-.7-1.9-1.9-2.8Z"/></svg>',
  info: '<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 2a7 7 0 1 1 0 14 7 7 0 0 1 0-14Zm-1 3h2v6h-2V8Zm0 7.5h2v2h-2v-2Z"/></svg>',
  cop: '<svg viewBox="0 0 24 24"><path d="M8 3h3v2H8V3Zm5 0h3v2h-3V3ZM4.2 12.2 5.6 8.4A2.2 2.2 0 0 1 7.7 7h8.6a2.2 2.2 0 0 1 2.1 1.4l1.4 3.8c.9.3 1.5 1.1 1.5 2.1V18h-2v1.6a1.2 1.2 0 0 1-2.4 0V18H7.1v1.6a1.2 1.2 0 0 1-2.4 0V18H2.8v-3.7c0-1 .6-1.8 1.4-2.1ZM7.2 9l-1 3h11.6l-1-3Z"/></svg>',
  heli: '<svg viewBox="0 0 24 24"><path d="M3 4h18v1.8H13v1.4c3.6.4 6 2.7 6 5.2 0 .6-.2 1.1-.5 1.6l2.5 1.8-1 1.4-3-2.1A7.6 7.6 0 0 1 12 17.6c-3.9 0-7-2.4-7-5.4s3.1-5 7-5V5.8H3V4Zm5.2 9.3h6.6c.2-.4.3-.7.3-1.1 0-1.6-1.7-3.3-3.6-3.3-1.9 0-3.5 1.6-3.6 3.3 0 .4 0 .8.3 1.1ZM9 19h7v1.8H9V19Z"/></svg>',
  block: '<svg viewBox="0 0 24 24"><path d="M3 8h18v6H3V8Zm2 1.8v2.4h3.2l1.6-2.4H5Zm5.6 0-1.6 2.4h3.6l1.6-2.4h-3.6Zm5 0L14 12.2h3.2l1.6-2.4h-3.2ZM5 15h2v5H5v-5Zm12 0h2v5h-2v-5Z"/></svg>',
  warn: '<svg viewBox="0 0 24 24"><path d="M12 3 22 20H2L12 3Zm-1 6v6h2V9h-2Zm0 7.5v2h2v-2h-2Z"/></svg>',
};

// damage 0 (fine) .. 1 (wrecked) -> colour
const hsl = (v) => `hsl(${Math.round(125 - 125 * Math.min(1, Math.max(0, v * 1.15)))},${v < 0.05 ? 62 : 82}%,${v < 0.05 ? 42 : 50}%)`;
const healthCol = (h) => (h > 0.82 ? '#ece8dc' : h > 0.55 ? '#f0b52e' : h > 0.3 ? '#ee7a24' : '#d6342a');

export function createHud({ world, car, P, SURF_NAMES }) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const ui = document.createElement('div'); ui.id = 'ui';
  ui.innerHTML = `
  <div id="mission" class="pan"><div class="dia"></div><div><div class="l1"><span class="act">[ACTIVE]</span> <b>Free Roam.</b></div><div class="l2">Drive to the next village</div></div></div>
  <div id="heat" class="pan">
    <div class="hd">Police Heat<span id="hlvl">Level 0 / 5</span></div>
    <div class="bar"><i><u></u></i><i><u></u></i><i><u></u></i><i><u></u></i><i><u></u></i></div>
    <div class="ic"><div id="i1">${ICON.car}<span class="lbl off">SEARCH</span>${ICON.flame}</div><div id="i2">${ICON.info}</div><div id="i3">${ICON.cop}</div><div id="i4">${ICON.heli}</div></div>
    <div class="ic r2"><div id="i5" class="hid">${ICON.block}<span class="lbl">ROADBLOCK</span></div><div id="i6" class="hid">${ICON.warn}<span class="lbl">DANGER</span></div></div>
    <div id="stars" style="display:flex;justify-content:space-between;align-items:baseline;font-size:17px;padding:5px 2px 0;border-top:1px solid rgba(255,255,255,.14);margin-top:5px"><b id="st1" style="color:#ffd24a;font-size:20px">\u2605 0</b><span id="st2" style="opacity:.75;font-size:15px"></span></div>
    <div id="st3" style="display:none;font-size:15px;padding:3px 2px 0;color:#7fe6d8"></div>
  </div>
  <div id="mapw"><canvas id="mapc" width="428" height="428"></canvas></div>
  <div id="cluster">
    <div class="pan"></div>
    <div id="dmg"><div class="t">Damage</div>
      <svg id="dsvg" width="96" height="116" viewBox="0 0 96 116">
        <path id="dfr" d="M26 20 Q48 8 70 20" fill="none" stroke="#dcdcdc" stroke-width="2.4" stroke-linecap="round"/>
        <path id="drr" d="M26 96 Q48 106 70 96" fill="none" stroke="#dcdcdc" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M27 21 L27 95 M69 21 L69 95 M27 58 L69 58 M48 20 L48 38 M34 38 L62 38 L62 80 L34 80 Z" fill="none" stroke="rgba(220,220,220,.7)" stroke-width="1.3"/>
        <rect id="w0" x="2" y="12" width="17" height="26" rx="3.5"/><rect id="w1" x="77" y="12" width="17" height="26" rx="3.5"/>
        <rect id="w2" x="2" y="80" width="17" height="26" rx="3.5"/><rect id="w3" x="77" y="80" width="17" height="26" rx="3.5"/>
      </svg><div id="tyreTxt"></div></div>
    <div id="bars">
      <div class="row"><div class="lb">Suspension</div><div class="sg" id="sgF"></div></div>
      <div class="row"><div class="lb"></div><div class="sg" id="sgR"></div></div>
      <div class="row"><div class="lb">Engine</div><div class="sg" id="sgE"></div></div>
      <div class="row"><div class="lb">Body Health</div><div class="sg" id="sgB"></div></div>
    </div>
    <canvas id="gauge" width="480" height="480"></canvas>
    <div id="bartop"><i id="thr"></i></div>
  </div>
  <div id="fade"></div>
  <div id="banner"><div class="t"></div><div class="s"></div></div>`;
  document.body.appendChild(ui);
  const $ = (id) => ui.querySelector('#' + id);

  // segmented bars
  const segs = {};
  for (const [k, n] of [['sgF', 5], ['sgR', 5], ['sgE', 5], ['sgB', 5]]) {
    const el = $(k); for (let i = 0; i < n; i++) el.appendChild(document.createElement('i'));
    segs[k] = [...el.children];
  }
  function setBar(k, health) {
    const cells = segs[k], n = cells.length, col = healthCol(health), lit = Math.ceil(health * n - 0.001);
    for (let i = 0; i < n; i++) cells[i].style.background = i < lit ? col : 'rgba(255,255,255,.14)';
  }
  // ----- scale to the window -----
  function rescale() { ui.style.setProperty('--s', String(Math.max(0.55, Math.min(1.7, Math.min(innerWidth / 1364, innerHeight / 768))))); }
  rescale(); addEventListener('resize', rescale);

  // ----- police heat -----
  let heat = 0;
  const heatEl = $('heat'), fills = [...heatEl.querySelectorAll('.bar u')];
  function setHeat(v) {
    heat = Math.max(0, Math.min(5, v));
    const lvl = Math.ceil(heat - 0.001);
    $('hlvl').textContent = `Level ${lvl} / 5`;
    heatEl.classList.toggle('max', lvl >= 5);
    fills.forEach((u, i) => { u.style.width = Math.max(0, Math.min(1, heat - i)) * 100 + '%'; });
    const lit = (id, on) => { const e = $(id); e.classList.toggle('on', on); e.classList.toggle('grey', !on); };
    lit('i1', lvl >= 1); lit('i2', lvl >= 2); lit('i3', lvl >= 3); lit('i4', lvl >= 4);
    $('i5').classList.toggle('hid', lvl < 5); $('i5').classList.add('on');
    $('i6').classList.toggle('hid', lvl < 3); $('i6').classList.add('on');
  }
  setHeat(0);

  // ----- minimap -----
  const rd = world.road, M = world.M;
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (let i = 0; i < M; i++) { minX = Math.min(minX, rd.rx[i]); maxX = Math.max(maxX, rd.rx[i]); minZ = Math.min(minZ, rd.rz[i]); maxZ = Math.max(maxZ, rd.rz[i]); }
  const MARG = world.stage ? 260 : 700, MAPN = 640; // (a stage is only built along its road)
  const mx0 = (minX + maxX) / 2, mz0 = (minZ + maxZ) / 2, mspan = Math.max(maxX - minX, maxZ - minZ) + 2 * MARG, mmpp = mspan / MAPN;
  const terr = document.createElement('canvas'); terr.width = terr.height = MAPN;
  const tctx = terr.getContext('2d'); tctx.fillStyle = '#6f9d47'; tctx.fillRect(0, 0, MAPN, MAPN);
  const timg = tctx.createImageData(MAPN, 16);
  let trow = 0;
  const N = world.N;
  const C = { grass: [118, 168, 74], grass2: [138, 178, 84], hay: [186, 182, 106], forest: [58, 112, 54], bog: [112, 92, 60] };
  const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  function paintTerrain() { // a few rows per frame so the game never hitches
    if (trow >= MAPN) return;
    const rows = Math.min(16, MAPN - trow), d = timg.data;
    for (let r = 0; r < rows; r++) {
      const wz = mz0 - mspan / 2 + (trow + r + 0.5) * mmpp;
      for (let c = 0; c < MAPN; c++) {
        const wx = mx0 - mspan / 2 + (c + 0.5) * mmpp;
        let col = mixc(C.grass, C.grass2, N.n2(wx / 37 + 5, wz / 37 - 9) * 0.5 + 0.5);
        col = mixc(col, C.hay, Math.max(0, Math.min(1, (N.n2(wx / 130 + 40, wz / 130 + 10) - 0.1) / 0.5)) * 0.7);
        const f = world.forestAt(wx, wz);
        col = mixc(col, C.forest, f * 0.9);
        if (N.n2(wx / 35 + 300, wz / 35 + 300) > 0.58) col = mixc(col, C.bog, 0.5);
        for (const f of world.features) {
          const fd = Math.hypot(wx - f.x, wz - f.z);
          if (fd > f.R * 1.15) continue;
          if (f.kind === 'lake') { if (world.heightAt(wx, wz) < f.waterY) col = [64, 112, 138]; else col = mixc(col, [170, 150, 110], 0.5); }
          else col = mixc([150, 142, 126], [118, 110, 100], Math.min(1, Math.max(0, (f.R * 0.7 - fd) / (f.R * 0.7)))) ;
        }
        const k = (r * MAPN + c) * 4;
        d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2]; d[k + 3] = 255;
      }
    }
    tctx.putImageData(timg, 0, trow, 0, 0, MAPN, rows);
    trow += rows;
  }
  const mapc = $('mapc'), mctx = mapc.getContext('2d');
  const MR = 214, MPP = 4.6; // minimap radius in css px, metres per css px
  const SURF_LINE = ['#6c7076', '#bfae86', '#a98a5a', '#6c7076', '#6e4f32'];
  let zoom = MPP;
  function drawMap(ang, objIdx) {
    zoom += (MPP * (1 + Math.min(1, car.speed / 45) * 0.9) - zoom) * 0.08;
    const W = mapc.width, k = (W / 214) / zoom; // canvas px per metre
    mctx.setTransform(1, 0, 0, 1, 0, 0);
    mctx.clearRect(0, 0, W, W);
    mctx.save();
    mctx.beginPath(); mctx.arc(W / 2, W / 2, W / 2 - 3, 0, 6.2832); mctx.clip();
    mctx.fillStyle = '#6f9d47'; mctx.fillRect(0, 0, W, W);
    mctx.translate(W / 2, W / 2); mctx.rotate(ang); mctx.scale(k, k); mctx.translate(-car.px, -car.pz);
    mctx.imageSmoothingEnabled = true; mctx.imageSmoothingQuality = 'high';
    mctx.drawImage(terr, mx0 - mspan / 2, mz0 - mspan / 2, mspan, mspan);
    // roads in view
    const R2 = (W / 2 / k + 60) ** 2;
    mctx.lineCap = 'round'; mctx.lineJoin = 'round';
    for (const pass of [0, 1]) {
      let run = false, lastCol = '';
      for (let i = 0; i < M; i += 2) {
        const dx = rd.rx[i] - car.px, dz = rd.rz[i] - car.pz;
        if (dx * dx + dz * dz > R2) { if (run) { mctx.stroke(); run = false; } continue; }
        const col = SURF_LINE[world.roadSurfAt(i * world.DS)];
        if (!run || (pass && col !== lastCol)) {
          if (run) mctx.stroke();
          mctx.beginPath(); mctx.moveTo(rd.rx[i], rd.rz[i]); run = true;
          mctx.strokeStyle = pass ? col : '#2b2a26'; mctx.lineWidth = (pass ? 3.2 : 5.6) / (k / (W / 214));
          lastCol = col;
        } else mctx.lineTo(rd.rx[i], rd.rz[i]);
      }
      if (run) mctx.stroke();
    }
    // side tracks
    mctx.lineCap = 'round';
    for (const T of world.tracks) {
      if (T.hidden) continue; // (step 67: the hidden paths are not on the map)
      for (const pass of [0, 1]) {
        mctx.beginPath(); let on = false;
        for (let i = 0; i < T.n; i += 2) { const dx = T.x[i] - car.px, dz = T.z[i] - car.pz; if (dx * dx + dz * dz > R2) { on = false; continue; } if (!on) { mctx.moveTo(T.x[i], T.z[i]); on = true; } else mctx.lineTo(T.x[i], T.z[i]); }
        mctx.strokeStyle = pass ? (T.surf === 1 ? '#bfae86' : '#a98a5a') : '#2b2a26'; mctx.lineWidth = (pass ? 2.2 : 4.2) / (k / (W / 214)); mctx.stroke();
      }
    }
    // waypoint
    if (waypoint) {
      const uu = 1 / (k / (W / 214));
      mctx.save(); mctx.translate(waypoint.x, waypoint.z); mctx.rotate(-ang); mctx.scale(uu, uu);
      mctx.fillStyle = '#ffcf3a'; mctx.strokeStyle = '#2b2a26'; mctx.lineWidth = 2;
      mctx.beginPath(); mctx.arc(0, -8, 7, Math.PI, 0); mctx.lineTo(0, 6); mctx.closePath(); mctx.fill(); mctx.stroke();
      mctx.restore();
    }
    // villages
    const u = 1 / (k / (W / 214));
    for (let v = 0; v < world.villages.length; v++) {
      const vv = world.villages[v], isObj = v === objIdx;
      mctx.save(); mctx.translate(vv.x, vv.z); mctx.rotate(-ang); mctx.scale(u, u);
      mctx.fillStyle = isObj ? '#f2a03c' : '#efe9d8'; mctx.strokeStyle = '#2b2a26'; mctx.lineWidth = 1.4;
      mctx.beginPath(); mctx.moveTo(-6, 1); mctx.lineTo(0, -6); mctx.lineTo(6, 1); mctx.lineTo(4.5, 1); mctx.lineTo(4.5, 6); mctx.lineTo(-4.5, 6); mctx.lineTo(-4.5, 1); mctx.closePath(); mctx.fill(); mctx.stroke();
      mctx.font = `bold ${11}px ${FONT}`; mctx.textAlign = 'center'; mctx.lineWidth = 3; mctx.strokeStyle = 'rgba(20,20,20,.8)';
      const vn = (vv.name || VILLAGE_NAMES[v % VILLAGE_NAMES.length]).toUpperCase();
      mctx.strokeText(vn, 0, -10); mctx.fillStyle = isObj ? '#ffd9a0' : '#fff'; mctx.fillText(vn, 0, -10);
      mctx.restore();
    }
    // places to find ('?' until found, then a green dot) and crates still to collect (small gold dots)
    for (const p of world.pois) {
      if ((p.x - car.px) ** 2 + (p.z - car.pz) ** 2 > R2) continue;
      mctx.save(); mctx.translate(p.x, p.z); mctx.rotate(-ang); mctx.scale(u, u);
      if (p.hide) hideIcon(mctx, 1);
      else if (p.found) { mctx.fillStyle = '#9be0a6'; mctx.strokeStyle = '#1d1c18'; mctx.lineWidth = 1.4; mctx.beginPath(); mctx.arc(0, 0, 3.6, 0, 6.2832); mctx.fill(); mctx.stroke(); }
      else { mctx.font = `bold 15px ${FONT}`; mctx.textAlign = 'center'; mctx.lineWidth = 3.5; mctx.strokeStyle = 'rgba(20,20,20,.85)'; mctx.strokeText('?', 0, 5); mctx.fillStyle = '#fff3c4'; mctx.fillText('?', 0, 5); }
      mctx.restore();
    }
    for (const c of world.crates) {
      if (c.got || (c.x - car.px) ** 2 + (c.z - car.pz) ** 2 > R2) continue;
      mctx.save(); mctx.translate(c.x, c.z); mctx.scale(u, u);
      mctx.fillStyle = '#ffc533'; mctx.strokeStyle = '#1d1c18'; mctx.lineWidth = 1.2; mctx.beginPath(); mctx.arc(0, 0, 2.6, 0, 6.2832); mctx.fill(); mctx.stroke();
      mctx.restore();
    }
    // police cars after you: flashing dots
    const fl = (performance.now() / 170 | 0) % 2;
    for (const b of blips) {
      mctx.save(); mctx.translate(b.x, b.z); mctx.rotate(-ang); mctx.scale(u, u);
      mctx.fillStyle = fl ? '#3f7dff' : '#f4f6ff'; mctx.strokeStyle = '#10141c'; mctx.lineWidth = 2;
      mctx.beginPath(); mctx.arc(0, 0, 6.5, 0, 6.2832); mctx.fill(); mctx.stroke(); mctx.restore();
    }
    mctx.restore();
    // player arrow
    mctx.save(); mctx.translate(W / 2, W / 2); const a = W / 214;
    mctx.fillStyle = '#2f8cf0'; mctx.strokeStyle = '#fff'; mctx.lineWidth = 2 * a; mctx.lineJoin = 'round';
    mctx.beginPath(); mctx.moveTo(0, -11 * a); mctx.lineTo(8 * a, 9 * a); mctx.lineTo(0, 4 * a); mctx.lineTo(-8 * a, 9 * a); mctx.closePath(); mctx.stroke(); mctx.fill();
    mctx.restore();
    // frame
    mctx.beginPath(); mctx.arc(W / 2, W / 2, W / 2 - 3, 0, 6.2832); mctx.lineWidth = 5; mctx.strokeStyle = '#e9e5d8'; mctx.stroke();
    for (const b of blips) { // a police car off the edge of the map: a small marker on the rim
      const dx = b.x - car.px, dz = b.z - car.pz;
      if (Math.hypot(dx, dz) * k <= W / 2 - 14 || Math.hypot(dx, dz) > 600) continue;
      const ca = Math.cos(ang), sa = Math.sin(ang), sx = dx * ca - dz * sa, sy = dx * sa + dz * ca, l = Math.hypot(sx, sy), rr = W / 2 - 12;
      mctx.save(); mctx.translate(W / 2 + (sx / l) * rr, W / 2 + (sy / l) * rr); mctx.rotate(Math.atan2(sy, sx)); mctx.fillStyle = fl ? '#3f7dff' : '#f4f6ff'; mctx.strokeStyle = '#10141c'; mctx.lineWidth = 2;
      mctx.beginPath(); mctx.moveTo(9, 0); mctx.lineTo(-5, -7); mctx.lineTo(-5, 7); mctx.closePath(); mctx.fill(); mctx.stroke(); mctx.restore();
    }
    if (risk > 0 && hideTo) { // stars at risk: an arrow on the rim towards the nearest hideout
      const dx = hideTo.x - car.px, dz = hideTo.z - car.pz;
      if (Math.hypot(dx, dz) * k > W / 2 - 14) {
        const ca = Math.cos(ang), sa = Math.sin(ang), sx = dx * ca - dz * sa, sy = dx * sa + dz * ca, l = Math.hypot(sx, sy), rr = W / 2 - 16;
        mctx.save(); mctx.translate(W / 2 + (sx / l) * rr, W / 2 + (sy / l) * rr); mctx.rotate(Math.atan2(sy, sx)); mctx.fillStyle = HIDE_COL; mctx.strokeStyle = '#10201e'; mctx.lineWidth = 3;
        mctx.beginPath(); mctx.moveTo(15, 0); mctx.lineTo(-8, -11); mctx.lineTo(-3, 0); mctx.lineTo(-8, 11); mctx.closePath(); mctx.fill(); mctx.stroke(); mctx.restore();
      }
    }
    if (waypoint) {
      const dx = waypoint.x - car.px, dz = waypoint.z - car.pz, dist = Math.hypot(dx, dz) * k;
      if (dist > W / 2 - 14) {
        const ca = Math.cos(ang), sa = Math.sin(ang), sx = dx * ca - dz * sa, sy = dx * sa + dz * ca, l = Math.hypot(sx, sy), rr = W / 2 - 16;
        const ex = W / 2 + (sx / l) * rr, ey = W / 2 + (sy / l) * rr, aa = Math.atan2(sy, sx);
        mctx.save(); mctx.translate(ex, ey); mctx.rotate(aa); mctx.fillStyle = '#ffcf3a'; mctx.strokeStyle = '#2b2a26'; mctx.lineWidth = 3;
        mctx.beginPath(); mctx.moveTo(14, 0); mctx.lineTo(-8, -10); mctx.lineTo(-8, 10); mctx.closePath(); mctx.fill(); mctx.stroke(); mctx.restore();
      }
    }
  }

  // ----- mission: drive to the next village ahead on the loop -----
  let lastS = world.spawn.s, objIdx = 0, arrived = 0;
  function updateMission(dt) {
    const r = world.nearestRoad(car.px, car.pz, 90);
    if (r) lastS = r.s;
    let best = 1e9, bi = 0;
    for (let v = 0; v < world.villages.length; v++) {
      const d = ((world.villages[v].s - lastS) % world.L + world.L) % world.L;
      if (d > 70 && d < best) { best = d; bi = v; }
    }
    objIdx = bi;
    const name = VILLAGE_NAMES[bi % VILLAGE_NAMES.length];
    let txt = `Drive to ${name} - ${(best / 1000).toFixed(1)} km`;
    if (waypoint) {
      const d = Math.hypot(waypoint.x - car.px, waypoint.z - car.pz);
      if (d < 18) waypoint = null; else txt = `Waypoint: ${waypoint.label} - ${(d / 1000).toFixed(1)} km`;
    }
    if (!missionOv && $('mission').lastTxt !== txt) { $('mission').querySelector('.l2').textContent = txt; $('mission').lastTxt = txt; }
  }
  // the police (or any event) can take over the mission box; setMission(null) gives it back
  let missionOv = null, bannerTimer = 0, blips = [];
  function setMission(l1, l2) {
    const m = $('mission');
    missionOv = l1 ? { l1, l2 } : null;
    m.querySelector('.l1').innerHTML = `<span class="act">[ACTIVE]</span> <b>${l1 || 'Free Roam.'}</b>`;
    m.lastTxt = undefined;
    if (l1) m.querySelector('.l2').textContent = l2 || '';
  }
  function announce(title, sub, kind) {
    const b = $('banner');
    b.querySelector('.t').textContent = title; b.querySelector('.s').textContent = sub || '';
    b.className = (kind || '') + ' on';
    clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.remove('on'), kind === 'bad' ? 2800 : 3400);
  }
  const fade = (on) => $('fade').classList.toggle('on', !!on);
  const setBlips = (a) => { blips = a; };
  // a hideout on the maps: a teal square with an H (the context is already at the place)
  let risk = 0, hideTo = null;
  function hideIcon(c, sc) {
    c.fillStyle = HIDE_COL; c.strokeStyle = '#10201e'; c.lineWidth = 1.6 * sc; c.beginPath(); c.rect(-6 * sc, -6 * sc, 12 * sc, 12 * sc); c.fill(); c.stroke();
    c.strokeStyle = '#10201e'; c.lineWidth = 2 * sc; c.beginPath(); c.moveTo(-2.6 * sc, -3.4 * sc); c.lineTo(-2.6 * sc, 3.4 * sc); c.moveTo(2.6 * sc, -3.4 * sc); c.lineTo(2.6 * sc, 3.4 * sc); c.moveTo(-2.6 * sc, 0); c.lineTo(2.6 * sc, 0); c.stroke();
  }

  // ----- speedometer -----
  const gc = $('gauge'), g = gc.getContext('2d');
  const A0 = 133 * Math.PI / 180, SWEEP = 224 * Math.PI / 180, RPM_MAX = 8000;
  function drawGauge(rpm, kmh, gearTxt, surfTxt, surfCol) {
    const W = gc.width, c = W / 2, s = W / 240;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, W);
    const ang = (r) => A0 + SWEEP * Math.min(1, r / RPM_MAX);
    g.lineCap = 'butt';
    // track
    g.beginPath(); g.arc(c, c, 100 * s, A0, A0 + SWEEP); g.strokeStyle = 'rgba(0,0,0,.42)'; g.lineWidth = 12 * s; g.stroke();
    // redline zone
    g.beginPath(); g.arc(c, c, 100 * s, ang(P.redline), A0 + SWEEP); g.strokeStyle = rpm > P.redline - 100 ? '#ff3b2f' : '#8f1c20'; g.lineWidth = 9 * s; g.stroke();
    // revs
    g.beginPath(); g.arc(c, c, 100 * s, A0, ang(Math.min(rpm, P.redline))); g.strokeStyle = '#f4f1e8'; g.lineWidth = 9 * s; g.stroke();
    if (rpm > P.redline) { g.beginPath(); g.arc(c, c, 100 * s, ang(P.redline), ang(rpm)); g.strokeStyle = '#ff5a48'; g.lineWidth = 9 * s; g.stroke(); }
    // numbers
    g.font = `bold ${15 * s}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let n = 0; n <= 8; n++) {
      const a = A0 + SWEEP * (n / 8), x = c + Math.cos(a) * 79 * s, y = c + Math.sin(a) * 79 * s;
      g.fillStyle = n * 1000 <= rpm + 200 ? '#fff' : 'rgba(255,255,255,.8)';
      g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 4 * s;
      g.fillText(String(n), x, y);
    }
    g.shadowBlur = 0;
    // speed
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 6 * s;
    g.font = `bold ${64 * s}px ${FONT}`; g.fillText(String(kmh), c - 8 * s, c - 4 * s);
    g.font = `${14 * s}px ${FONT}`; g.textAlign = 'left'; g.fillText('km/h', c + 40 * s, c + 8 * s);
    g.shadowBlur = 0;
    // gear + surface, right-aligned pairs
    const pair = (label, value, vcol, y) => {
      const xe = c + 84 * s;
      g.font = `bold ${14 * s}px ${FONT}`; const w1 = g.measureText(value).width;
      g.textAlign = 'right'; g.fillStyle = vcol; g.fillText(value, xe, y);
      g.font = `${13 * s}px ${FONT}`; g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText(label, xe - w1 - 5 * s, y);
    };
    g.textBaseline = 'alphabetic';
    pair('Gear:', gearTxt, '#f4c24e', c + 34 * s);
    pair('Surface:', surfTxt, surfCol, c + 53 * s);
  }
  // (4 Dec, step 69, Ats: 'make the speedometer cooler, like the real rally games ... higher quality') THE RALLY CLUSTER, from what
  // DiRT Rally 2.0 / EA WRC / sim dashboards show and drivers actually use: a rev dial with a needle and the redline, a halo of SHIFT LIGHTS
  // over it (green, amber, red, all flashing at the limiter), the GEAR big in the middle (red at the limiter), the SPEED digital under it,
  // throttle and brake bars, and dashboard WARNING LIGHTS that are dark until something is wrong (TEMP = the radiator fault's heat,
  // BRAKES, GEARBOX, TYRE, ENGINE, LIGHTS). The face (bezel, ticks, numbers, redline) is drawn once into its own canvas. Rally game only.
  let face = null, faceKey = '';
  function rallyFace(W, s) {
    const key = W + ':' + P.redline; if (face && faceKey === key) return face; faceKey = key;
    face = document.createElement('canvas'); face.width = face.height = W; const f = face.getContext('2d'), cx = 120 * s, cy = 124 * s;
    const ang = (r) => A0 + SWEEP * Math.min(1, r / RPM_MAX);
    // the body: smoked glass with a soft light from the top, a dark metal bezel with a bright edge
    let gr = f.createRadialGradient(cx, cy - 40 * s, 10 * s, cx, cy, 104 * s); gr.addColorStop(0, 'rgba(38,42,48,.93)'); gr.addColorStop(0.7, 'rgba(14,16,19,.92)'); gr.addColorStop(1, 'rgba(6,7,9,.95)');
    f.beginPath(); f.arc(cx, cy, 104 * s, 0, Math.PI * 2); f.fillStyle = gr; f.fill();
    gr = f.createLinearGradient(0, cy - 108 * s, 0, cy + 108 * s); gr.addColorStop(0, '#8d939b'); gr.addColorStop(0.35, '#3a3f46'); gr.addColorStop(0.7, '#1c1f23'); gr.addColorStop(1, '#5d636b');
    f.beginPath(); f.arc(cx, cy, 105 * s, 0, Math.PI * 2); f.lineWidth = 4.5 * s; f.strokeStyle = gr; f.stroke();
    f.beginPath(); f.arc(cx, cy, 102.5 * s, 0, Math.PI * 2); f.lineWidth = 1 * s; f.strokeStyle = 'rgba(255,255,255,.08)'; f.stroke();
    // the redline band and the scale ring
    f.lineCap = 'butt';
    f.beginPath(); f.arc(cx, cy, 93 * s, ang(P.redline), A0 + SWEEP); f.strokeStyle = 'rgba(214,38,30,.85)'; f.lineWidth = 6 * s; f.stroke();
    f.beginPath(); f.arc(cx, cy, 93 * s, ang(P.redline - 600), ang(P.redline)); f.strokeStyle = 'rgba(240,170,40,.45)'; f.lineWidth = 6 * s; f.stroke();
    // ticks: every 250 rpm, longer every 1000
    for (let r = 0; r <= RPM_MAX; r += 250) {
      const a = ang(r), maj = r % 1000 === 0, r0 = (maj ? 80 : 86) * s, r1 = 96 * s, red = r >= P.redline;
      f.beginPath(); f.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); f.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      f.strokeStyle = red ? '#ff6a5a' : maj ? 'rgba(255,255,255,.92)' : 'rgba(255,255,255,.4)'; f.lineWidth = (maj ? 2.6 : 1.2) * s; f.stroke();
    }
    f.font = `600 ${15 * s}px ${FONT}`; f.textAlign = 'center'; f.textBaseline = 'middle';
    for (let n = 0; n <= RPM_MAX / 1000; n++) { const a = ang(n * 1000), x = cx + Math.cos(a) * 67 * s, y = cy + Math.sin(a) * 67 * s; f.fillStyle = n * 1000 >= P.redline ? '#ff7a6a' : 'rgba(255,255,255,.88)'; f.fillText(String(n), x, y); }
    f.font = `500 ${9 * s}px ${FONT}`; f.fillStyle = 'rgba(255,255,255,.45)'; f.fillText('x1000 rpm', cx, cy - 46 * s);
    return face;
  }
  const WARN = [['TEMP', 'temp'], ['BRAKE', 'brakes'], ['GEARS', 'gearbox'], ['TYRE', 'tyre'], ['ENGINE', 'engine'], ['LAMPS', 'lights']];
  let blinkT = 0;
  function drawRallyGauge(rpm, kmh, gear, drive, surfTxt, surfCol, thr, brk, warn) {
    const W = gc.width, s = W / 240, cx = 120 * s, cy = 124 * s, rl = P.redline;
    blinkT += 0.04; const blink = Math.floor(blinkT * 8) % 2 === 0;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, W); g.drawImage(rallyFace(W, s), 0, 0);
    const ang = (r) => A0 + SWEEP * Math.min(1, Math.max(0, r) / RPM_MAX), lim = rpm > rl - 60;
    // the revs: a glowing arc inside the scale (white, warming to amber, red at the top)
    const ra = ang(Math.min(rpm, RPM_MAX));
    g.save(); g.lineCap = 'round'; g.shadowBlur = 10 * s; g.shadowColor = lim ? 'rgba(255,60,40,.9)' : 'rgba(255,190,90,.55)';
    const gr = g.createLinearGradient(cx - 90 * s, cy + 60 * s, cx + 90 * s, cy - 40 * s); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(0.65, '#ffd27a'); gr.addColorStop(1, '#ff4a32');
    g.beginPath(); g.arc(cx, cy, 99.5 * s, A0, ra); g.strokeStyle = gr; g.lineWidth = 3.2 * s; g.stroke(); g.restore();
    // the shift lights: a halo of 12 over the dial from 72 % of the redline; all flash blue-white at the limiter
    for (let k = 0; k < 12; k++) {
      const a = -Math.PI / 2 + (k - 5.5) * 0.118, x = cx + Math.cos(a) * 116 * s, y = cy + Math.sin(a) * 116 * s;
      const on = rpm >= rl * (0.72 + 0.26 * (k / 11)), col = k < 5 ? '#3bef6a' : k < 9 ? '#ffc02a' : '#ff3b2f';
      g.beginPath(); g.arc(x, y, 4.1 * s, 0, Math.PI * 2);
      if (lim) { g.fillStyle = blink ? '#9fdcff' : 'rgba(60,70,80,.6)'; g.shadowBlur = blink ? 12 * s : 0; g.shadowColor = '#6cc8ff'; }
      else if (on) { g.fillStyle = col; g.shadowBlur = 9 * s; g.shadowColor = col; }
      else { g.fillStyle = 'rgba(40,44,50,.85)'; g.shadowBlur = 0; }
      g.fill(); g.shadowBlur = 0; g.lineWidth = 1 * s; g.strokeStyle = 'rgba(0,0,0,.6)'; g.stroke();
    }
    // the needle: tapered, with a glow, over a dark hub
    { const a = ang(rpm), ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
      g.save(); g.shadowBlur = 8 * s; g.shadowColor = 'rgba(255,90,40,.8)';
      g.beginPath(); g.moveTo(cx + ca * 95 * s, cy + sa * 95 * s); g.lineTo(cx + nx * 3.2 * s - ca * 14 * s, cy + ny * 3.2 * s - sa * 14 * s); g.lineTo(cx - nx * 3.2 * s - ca * 14 * s, cy - ny * 3.2 * s - sa * 14 * s); g.closePath();
      g.fillStyle = '#ff5a2e'; g.fill(); g.restore();
      const hg = g.createRadialGradient(cx - 3 * s, cy - 3 * s, 1, cx, cy, 11 * s); hg.addColorStop(0, '#5b6068'); hg.addColorStop(1, '#121417');
      g.beginPath(); g.arc(cx, cy, 10 * s, 0, Math.PI * 2); g.fillStyle = hg; g.fill(); g.lineWidth = 1.2 * s; g.strokeStyle = 'rgba(255,255,255,.25)'; g.stroke(); }
    // the gear (big, over the hub's lower half: the needle passes behind it) and the speed
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = `800 ${50 * s}px ${FONT}`; g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 8 * s;
    g.fillStyle = lim ? '#ff4a36' : '#ffffff'; g.fillText(gear, cx, cy + 46 * s);
    g.font = `700 ${23 * s}px ${FONT}`; g.fillStyle = '#ffffff'; g.fillText(String(kmh), cx, cy + 71 * s);
    g.shadowBlur = 0; g.font = `600 ${9.5 * s}px ${FONT}`; g.fillStyle = 'rgba(255,255,255,.7)'; g.fillText('KM/H', cx, cy + 81 * s);
    g.textAlign = 'left'; g.fillText(drive, cx + 18 * s, cy + 22 * s);
    // the pedals: brake left, throttle right, inside the bottom of the dial
    const bar = (x, v, col) => { const h = 34 * s, y0 = cy + 84 * s; g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(x, y0 - h, 4.5 * s, h); g.fillStyle = col; g.fillRect(x, y0 - h * Math.min(1, v), 4.5 * s, h * Math.min(1, v)); };
    bar(cx - 44 * s, brk, '#ff4a3a'); bar(cx + 40 * s, thr, '#47e27a');
    // the warning lights: a row of small dash lamps under the dial, dark until something is wrong (red ones blink)
    g.font = `700 ${10 * s}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; // (step 102: readable; was 6 px, with the surface squeezed under it)
    const pw = 35.5 * s, gap = 2 * s, y = 230 * s, x0 = 3 * s; // (from the left: the last 4 px of the canvas are off the window)
    WARN.forEach(([lb, k], i) => {
      const st = warn[k] || 0, x = x0 + i * (pw + gap); // (0 off, 1 amber, 2 red)
      const lit = st === 2 ? blink : st === 1, col = st === 2 ? '#ff3b2f' : '#ffb020';
      g.beginPath(); g.roundRect ? g.roundRect(x, y - 7.5 * s, pw, 15 * s, 3 * s) : g.rect(x, y - 7.5 * s, pw, 15 * s);
      g.fillStyle = lit ? col : 'rgba(20,22,26,.78)'; g.shadowBlur = lit ? 8 * s : 0; g.shadowColor = col; g.fill(); g.shadowBlur = 0;
      g.fillStyle = lit ? '#1a0d06' : 'rgba(255,255,255,.38)'; g.fillText(lb, x + pw / 2, y + 0.5 * s);
    });
    g.textBaseline = 'alphabetic'; g.font = `600 ${11 * s}px ${FONT}`; g.fillStyle = surfCol; g.textAlign = 'center'; g.fillText(surfTxt.toUpperCase(), cx, cy - 27 * s); // (step 102: in the dial; it was cut by the bottom edge)
  }
  const SURF_SHOW = ['Asphalt', 'Gravel', 'Dirt', 'Grass', 'Mud'];
  const SURF_COL = ['#f4f1e8', '#f4f1e8', '#ee9a3a', '#cfe8a8', '#ee8a2a'];

  let t = 0, lastGauge = '';
  const wr = [$('w0'), $('w1'), $('w2'), $('w3')]; const tyreTxt = $('tyreTxt');
  function update(dt) {
    t += dt;
    paintTerrain();
    if (t < 0.04) return;
    t = 0;
    const kmh = Math.round(Math.abs(car.u) * 3.6);
    const gearTxt = (car.gear < 0 ? 'R' : String(car.gear)) + ' (' + P.drive + ')';
    const counts = [0, 0, 0, 0, 0];
    for (const w of car.wheels) counts[w.surf]++;
    const si = counts.indexOf(Math.max(...counts));
    if (ui.classList.contains('rally')) { // (step 69) the rally cluster
      const F = car.fault || {}, L = F.list || [], TI = car.tyreInfo, h = F.heat || 0;
      const warn = { temp: L.includes('radiator') ? (h > 0.55 ? 2 : 1) : 0, brakes: L.includes('brakes') ? 1 : 0, gearbox: L.includes('gearbox') ? 1 : 0, lights: L.includes('lights') ? 1 : 0,
        engine: car.engineHealth < 0.35 ? 2 : car.engineHealth < 0.7 ? 1 : 0, tyre: TI ? (TI.T.some((x) => x.state === 'flat' || x.state === 'rim') ? 2 : TI.T.some((x) => x.state !== 'ok') ? 1 : 0) : 0 };
      drawRallyGauge(car.rpm, kmh, car.gear < 0 ? 'R' : car.gear === 0 ? 'N' : String(car.gear), P.drive, SURF_SHOW[si], SURF_COL[si], car.thr, car.brk, warn);
    } else drawGauge(car.rpm, kmh, gearTxt, SURF_SHOW[si], SURF_COL[si]);
    $('thr').style.width = Math.round(car.thr * 100) + '%';
    updateMission(0.04);
    drawMap(car.yaw, objIdx);
    // damage diagram + bars
    const D = car.dmg, W = car.wheels;
    const wd = [Math.max(W[0].dmg, D.left * 0.8, D.front * 0.5), Math.max(W[1].dmg, D.right * 0.8, D.front * 0.5), Math.max(W[2].dmg, D.left * 0.8, D.rear * 0.5), Math.max(W[3].dmg, D.right * 0.8, D.rear * 0.5)];
    for (let i = 0; i < 4; i++) wr[i].setAttribute('fill', hsl(wd[i]));
    $('dfr').setAttribute('stroke', D.front > 0.04 ? hsl(D.front) : '#dcdcdc'); $('drr').setAttribute('stroke', D.rear > 0.04 ? hsl(D.rear) : '#dcdcdc');
    setBar('sgF', 1 - (W[0].dmg + W[1].dmg) / 2); setBar('sgR', 1 - (W[2].dmg + W[3].dmg) / 2);
    setBar('sgE', Math.max(0, car.engineHealth));
    setBar('sgB', 1 - Math.min(1, (D.front + D.rear + D.left + D.right) / 4 * 1.6));
    // (step 37) the tyres: a slow puncture amber round the wheel, a flat red, on the rim red and dashed; under the car the grip left on the
    // tyres (wear) and the spare wheels in the boot
    const TI = car.tyreInfo; let tyreBad = false;
    if (TI) {
      for (let i = 0; i < 4; i++) { const st = TI.T[i].state; wr[i].setAttribute('stroke', st === 'ok' ? 'none' : st === 'slow' ? '#f0b52e' : '#ff4a3a'); wr[i].setAttribute('stroke-width', st === 'ok' ? 0 : 3); wr[i].setAttribute('stroke-dasharray', st === 'rim' ? '4 3' : 'none'); if (st !== 'ok') tyreBad = true; }
      const wearPct = Math.round(100 * (1 - 0.11 * Math.min(1, TI.avgWear()))), txt = 'Tyres ' + wearPct + '% · ' + TI.sparesLeft + ' spare' + (TI.sparesLeft === 1 ? '' : 's');
      if (tyreTxt.textContent !== txt) tyreTxt.textContent = txt;
      tyreTxt.style.color = wearPct < 93 ? '#f0b52e' : '';
    }
    $('dmg').classList.toggle('hurt', tyreBad || Math.max(wd[0], wd[1], wd[2], wd[3], D.front, D.rear, 1 - car.engineHealth) > 0.06); // (rally: the car outline lights up only when something is hurt)
  }
  function prepare() { while (trow < MAPN) paintTerrain(); }

  // ----- full-screen map: drag to pan, wheel to zoom, click to set a waypoint -----
  let waypoint = null;
  const LAND = { lake: 'Metsajärv', quarry: 'Kivikarjäär' };
  const big = document.createElement('div'); big.id = 'bigmap';
  big.innerHTML = '<canvas></canvas><div class="hdr">Map<small>Click to set a waypoint &middot; drag to move &middot; wheel to zoom &middot; M or Esc to close</small></div><div class="leg"><div><i style="background:#8a8e94"></i>Asphalt</div><div><i style="background:#d8c79c"></i>Gravel</div><div><i style="background:#b8915a"></i>Dirt / forest track</div><div><i style="background:#7a5636"></i>Mud</div><div><i style="background:#4a86a8"></i>Water</div><div><i style="background:#ffcf3a"></i>Waypoint</div></div>';
  document.body.appendChild(big);
  const ST = world.stage; // (rally stages, 20 Nov: the stage's name and length on top, start / splits / finish / km markers, no waypoints)
  if (ST) big.innerHTML = `<canvas></canvas><div class="hdr">${ST.title}<small>${(ST.finishS / 1000).toFixed(2)} km &middot; drag to move &middot; wheel to zoom &middot; M or Esc to close</small></div><div class="leg"><div><i style="background:#8a8e94"></i>Tarmac</div><div><i style="background:#d8c79c"></i>Gravel</div><div><i style="background:#3fbf5a"></i>Start</div><div><i style="background:#f2c14e"></i>Splits</div><div><i style="background:#ffffff"></i>Finish, km</div><div><i style="background:#2f8cf0"></i>Your car</div></div>`;
  const bc = big.querySelector('canvas'), bx = bc.getContext('2d');
  let view = { cx: 0, cz: 0, mpp: 3 }, drag = null, moved = false;
  function fitView() {
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
    for (let i = 0; i < M; i += 10) { a = Math.min(a, rd.rx[i]); b = Math.max(b, rd.rx[i]); c = Math.min(c, rd.rz[i]); d = Math.max(d, rd.rz[i]); }
    view.cx = (a + b) / 2; view.cz = (c + d) / 2;
    view.mpp = Math.max((b - a + 300) / innerWidth, (d - c + 300) / innerHeight) / devicePixelRatio;
  }
  const toScr = (x, z) => [(x - view.cx) / view.mpp + bc.width / 2, (z - view.cz) / view.mpp + bc.height / 2];
  const toWorld = (sx, sy) => [(sx - bc.width / 2) * view.mpp + view.cx, (sy - bc.height / 2) * view.mpp + view.cz];
  function drawBig() {
    const dpr = devicePixelRatio || 1;
    if (bc.width !== Math.floor(innerWidth * dpr)) { bc.width = Math.floor(innerWidth * dpr); bc.height = Math.floor(innerHeight * dpr); }
    const W = bc.width, H = bc.height, k = 1 / view.mpp;
    bx.setTransform(1, 0, 0, 1, 0, 0); bx.fillStyle = '#4d6b3a'; bx.fillRect(0, 0, W, H);
    bx.save(); bx.translate(W / 2, H / 2); bx.scale(k, k); bx.translate(-view.cx, -view.cz);
    bx.imageSmoothingEnabled = true; bx.imageSmoothingQuality = 'high';
    bx.globalAlpha = 0.95; bx.drawImage(terr, mx0 - mspan / 2, mz0 - mspan / 2, mspan, mspan); bx.globalAlpha = 1;
    bx.lineCap = 'round'; bx.lineJoin = 'round';
    const px = 1 / k;
    for (const T of world.tracks) {
      if (T.hidden) continue; // (step 67)
      for (const pass of [0, 1]) { bx.beginPath(); bx.moveTo(T.x[0], T.z[0]); for (let i = 2; i < T.n; i += 2) bx.lineTo(T.x[i], T.z[i]); bx.strokeStyle = pass ? (T.surf === 1 ? '#d8c79c' : '#b8915a') : '#26241f'; bx.lineWidth = (pass ? 3 : 6) * px * dpr; bx.setLineDash(pass ? [] : []); bx.stroke(); }
    }
    const SC = ['#8a8e94', '#d8c79c', '#b8915a', '#8a8e94', '#7a5636'];
    for (const pass of [0, 1]) {
      let last = -1; bx.beginPath();
      for (let i = 0; i <= (world.closed === false ? M - 1 : M); i += 2) {
        const j = i % M, sc = world.roadSurfAt(j * world.DS);
        if (pass && sc !== last) { if (last >= 0) { bx.lineTo(rd.rx[j], rd.rz[j]); bx.strokeStyle = SC[last]; bx.stroke(); } bx.beginPath(); bx.moveTo(rd.rx[j], rd.rz[j]); last = sc; }
        else if (i === 0) bx.moveTo(rd.rx[j], rd.rz[j]); else bx.lineTo(rd.rx[j], rd.rz[j]);
      }
      if (pass) bx.strokeStyle = SC[last]; else bx.strokeStyle = '#1d1c18';
      bx.lineWidth = (pass ? 4.5 : 8.5) * px * dpr; bx.stroke();
    }
    bx.restore();
    if (ST) { // start, km markers, splits, finish
      const at = (s) => { const i = Math.max(0, Math.min(M - 1, Math.round(s / world.DS))); return toScr(rd.rx[i], rd.rz[i]); };
      const disc = (s, col, txt, r) => { const [sx, sy] = at(s); bx.fillStyle = col; bx.strokeStyle = '#111'; bx.lineWidth = 2 * dpr; bx.beginPath(); bx.arc(sx, sy, r * dpr, 0, 6.2832); bx.fill(); bx.stroke(); if (txt) { bx.font = `bold ${Math.round(r * 1.25) * dpr}px ${FONT}`; bx.fillStyle = '#111'; bx.textAlign = 'center'; bx.textBaseline = 'middle'; bx.fillText(txt, sx, sy + dpr); bx.textBaseline = 'alphabetic'; } };
      for (let s = 1000; s < ST.finishS - 150; s += 1000) { const [sx, sy] = at(s); bx.fillStyle = '#fff'; bx.beginPath(); bx.arc(sx, sy, 3.5 * dpr, 0, 6.2832); bx.fill(); bx.font = `bold ${13 * dpr}px ${FONT}`; bx.textAlign = 'left'; bx.lineWidth = 3 * dpr; bx.strokeStyle = 'rgba(15,15,15,.85)'; bx.strokeText(s / 1000 + ' km', sx + 7 * dpr, sy + 4 * dpr); bx.fillText(s / 1000 + ' km', sx + 7 * dpr, sy + 4 * dpr); }
      ST.splits.forEach((s, k) => disc(s, '#f2c14e', String(k + 1), 10));
      disc(ST.startS || 0, '#3fbf5a', 'S', 11);
      { const [sx, sy] = at(ST.finishS), q = 6 * dpr; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { bx.fillStyle = (i + j) % 2 ? '#111' : '#fff'; bx.fillRect(sx - 1.5 * q + i * q, sy - 1.5 * q + j * q, q, q); } bx.strokeStyle = '#111'; bx.lineWidth = 2 * dpr; bx.strokeRect(sx - 1.5 * q, sy - 1.5 * q, 3 * q, 3 * q); }
    }
    // labels
    const label = (x, z, txt, col, size, icon) => {
      const [sx, sy] = toScr(x, z); bx.font = `bold ${size * dpr}px ${FONT}`; bx.textAlign = 'center';
      if (icon) { bx.fillStyle = col; bx.strokeStyle = '#1d1c18'; bx.lineWidth = 2 * dpr; bx.beginPath(); bx.arc(sx, sy, 6 * dpr, 0, 6.2832); bx.fill(); bx.stroke(); }
      bx.lineWidth = 4 * dpr; bx.strokeStyle = 'rgba(15,15,15,.85)'; bx.strokeText(txt, sx, sy - 12 * dpr); bx.fillStyle = col; bx.fillText(txt, sx, sy - 12 * dpr);
    };
    world.villages.forEach((v, i) => label(v.x, v.z, (v.name || VILLAGE_NAMES[i % VILLAGE_NAMES.length]).toUpperCase(), i === objIdx ? '#ffd9a0' : '#fff', 17, true));
    for (const f of world.features) label(f.x, f.z, LAND[f.kind], '#d6ecff', 16, false);
    for (const T of world.tracks) { const m = Math.floor(T.n / 2); label(T.x[m], T.z[m], T.name, '#f0dcb0', 13, false); }
    // places: named once found, a '?' until then; crates not yet collected as small gold dots
    if (world.pois) for (const p of world.pois) { if (p.hide) { const [sx, sy] = toScr(p.x, p.z); bx.save(); bx.translate(sx, sy); hideIcon(bx, 1.5 * dpr); bx.restore(); bx.font = `bold ${13 * dpr}px ${FONT}`; bx.textAlign = 'center'; bx.lineWidth = 4 * dpr; bx.strokeStyle = 'rgba(15,15,15,.85)'; const t = p.name + ' \u00b7 hideout'; bx.strokeText(t, sx, sy - 14 * dpr); bx.fillStyle = HIDE_COL; bx.fillText(t, sx, sy - 14 * dpr); } else if (p.found) label(p.x, p.z, p.name, '#b9f0c0', 13, true); else { const [sx, sy] = toScr(p.x, p.z); bx.font = `bold ${15 * dpr}px ${FONT}`; bx.textAlign = 'center'; bx.lineWidth = 4 * dpr; bx.strokeStyle = 'rgba(15,15,15,.8)'; bx.strokeText('?', sx, sy + 5 * dpr); bx.fillStyle = '#e6e2d2'; bx.fillText('?', sx, sy + 5 * dpr); } }
    if (world.crates) for (const c of world.crates) if (!c.got) { const [sx, sy] = toScr(c.x, c.z); bx.fillStyle = '#ffc533'; bx.strokeStyle = '#1d1c18'; bx.lineWidth = 1.5 * dpr; bx.beginPath(); bx.arc(sx, sy, 3.5 * dpr, 0, 6.2832); bx.fill(); bx.stroke(); }
    if (world.crates && !ST) { const got = world.crates.filter((c) => c.got).length, fp = world.pois.filter((p) => p.found).length; bx.font = `bold ${14 * dpr}px ${FONT}`; bx.textAlign = 'right'; bx.lineWidth = 4 * dpr; bx.strokeStyle = 'rgba(15,15,15,.85)'; const t = `Places ${fp} / ${world.pois.length}   Crates ${got} / ${world.crates.length}`; bx.strokeText(t, W - 18 * dpr, 30 * dpr); bx.fillStyle = '#ffe9a8'; bx.fillText(t, W - 18 * dpr, 30 * dpr); }
    if (waypoint) { const [sx, sy] = toScr(waypoint.x, waypoint.z); bx.fillStyle = '#ffcf3a'; bx.strokeStyle = '#1d1c18'; bx.lineWidth = 2.5 * dpr; bx.beginPath(); bx.arc(sx, sy - 16 * dpr, 10 * dpr, Math.PI, 0); bx.lineTo(sx, sy); bx.closePath(); bx.fill(); bx.stroke(); }
    // player
    { const [sx, sy] = toScr(car.px, car.pz), a = dpr * 1.3; bx.save(); bx.translate(sx, sy); bx.rotate(-car.yaw + Math.PI); bx.fillStyle = '#2f8cf0'; bx.strokeStyle = '#fff'; bx.lineWidth = 2 * a; bx.beginPath(); bx.moveTo(0, -12 * a); bx.lineTo(9 * a, 10 * a); bx.lineTo(0, 5 * a); bx.lineTo(-9 * a, 10 * a); bx.closePath(); bx.stroke(); bx.fill(); bx.restore(); }
  }
  function nearestPlace(x, z) {
    let best = 'Point on the map', bd = 120;
    world.villages.forEach((v, i) => { const d = Math.hypot(v.x - x, v.z - z); if (d < bd) { bd = d; best = VILLAGE_NAMES[i % VILLAGE_NAMES.length]; } });
    for (const f of world.features) { const d = Math.hypot(f.x - x, f.z - z); if (d < f.R * 1.4 && d < bd + 40) { bd = d; best = LAND[f.kind]; } }
    return best;
  }
  bc.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY, view.cx, view.cz]; moved = false; bc.setPointerCapture(e.pointerId); });
  bc.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; if (Math.abs(dx) + Math.abs(dy) > 4) moved = true; const d = devicePixelRatio || 1; view.cx = drag[2] - dx * d * view.mpp; view.cz = drag[3] - dy * d * view.mpp; drawBig(); });
  bc.addEventListener('pointerup', (e) => {
    const was = drag; drag = null; if (!was || moved || ST) return; // (no waypoints on a rally stage)
    const d = devicePixelRatio || 1, [wx, wz] = toWorld(e.clientX * d, e.clientY * d);
    if (waypoint && Math.hypot(waypoint.x - wx, waypoint.z - wz) < 30 * view.mpp * d) waypoint = null;
    else waypoint = { x: wx, z: wz, label: nearestPlace(wx, wz) };
    drawBig();
  });
  bc.addEventListener('wheel', (e) => { e.preventDefault(); const d = devicePixelRatio || 1, [wx, wz] = toWorld(e.clientX * d, e.clientY * d); const f = Math.exp(e.deltaY * 0.0015); view.mpp = Math.min(8, Math.max(0.25, view.mpp * f)); const [nx, nz] = toWorld(e.clientX * d, e.clientY * d); view.cx += wx - nx; view.cz += wz - nz; drawBig(); }, { passive: false });
  function openMap(on) {
    if (on) { prepare(); fitView(); big.classList.add('open'); drawBig(); } else big.classList.remove('open');
  }
  // stars: the banked total, what is at risk (not banked yet, the chase in progress included), and the way to the nearest hideout
  function setStars(sc, atRisk, info) {
    risk = atRisk || 0; hideTo = info && info.hideout ? info.hideout : null;
    $('st1').textContent = '\u2605 ' + sc.total + ' banked';
    const s2 = $('st2'), s3 = $('st3');
    s2.textContent = risk ? '\u26a0 ' + risk + ' at risk' : 'escapes ' + sc.escapes + ' \u00b7 best ' + sc.best;
    s2.style.cssText = risk ? 'opacity:1;font-size:18px;font-weight:bold;color:#ff8a3c' : 'opacity:.75;font-size:15px';
    s3.style.display = risk && hideTo ? 'block' : 'none';
    if (risk && hideTo) {
      s3.style.color = info.inside && info.seen ? '#ff6a5a' : HIDE_COL;
      s3.textContent = info.inside ? (info.seen ? 'Police can see you: cannot bank' : 'Hideout: slow down to bank') : 'Bank at ' + hideTo.name + ' \u00b7 ' + Math.round(info.dist / 10) * 10 + ' m';
    }
  }
  return { setStars, update, setHeat, setMission, announce, fade, setBlips, prepare, el: ui, get heat() { return heat; }, openMap, get mapOpen() { return big.classList.contains('open'); }, get waypoint() { return waypoint; }, setWaypoint(w) { waypoint = w; } };
}
