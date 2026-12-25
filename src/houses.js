// Village buildings: painted plank walls, tile / standing-seam roofs, windows with frames and curtains,
// doors, porches, chimneys, stone foundations and picket-less farm fences. All textures are painted on canvases.
import { drawUru } from './uru.js';
import * as THREE from 'three';
import { hash2 } from './noise.js';
import { lin, joinGeometries } from './mesher.js';

const rngFor = (seed) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const lerp = (a, b, t) => a + (b - a) * t;

function canvasTex(w, h, draw, opts = {}) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = opts.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = opts.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// ---------------- textures ----------------
// painted horizontal planks, 8 planks per 1.2 m tile; white-ish so the vertex colour carries the paint
function plankTexture() {
  return canvasTex(512, 512, (g) => {
    const r = rngFor(7);
    for (let p = 0; p < 8; p++) {
      const y0 = p * 64, tone = 0.9 + r() * 0.1;
      g.fillStyle = `rgb(${Math.round(250 * tone)},${Math.round(248 * tone)},${Math.round(243 * tone)})`;
      g.fillRect(0, y0, 512, 64);
      for (let k = 0; k < 24; k++) { // grain
        const y = y0 + 4 + r() * 54, x = r() * 512, len = 60 + r() * 200, a = 0.04 + r() * 0.1, lw = 0.8 + r() * 1.2;
        const c1 = (r() - 0.5) * 3, c2 = (r() - 0.5) * 3, c3 = (r() - 0.5) * 2;
        g.strokeStyle = `rgba(95,82,68,${a})`; g.lineWidth = lw;
        for (const dx of [-512, 0, 512]) { g.beginPath(); g.moveTo(x + dx, y); g.bezierCurveTo(x + dx + len * 0.3, y + c1, x + dx + len * 0.7, y + c2, x + dx + len, y + c3); g.stroke(); }
      }
      if (r() < 0.35) { // knot
        const kx = r() * 512, ky = y0 + 14 + r() * 36;
        for (const dx of [-512, 0, 512]) for (let ring = 3; ring >= 1; ring--) { g.strokeStyle = `rgba(80,60,40,${0.12 * ring})`; g.lineWidth = 1.2; g.beginPath(); g.ellipse(kx + dx, ky, 5 + ring * 4, 2.6 + ring * 1.6, 0, 0, 6.2832); g.stroke(); }
      }
      if (r() < 0.5) { const jx = r() * 512; g.fillStyle = 'rgba(40,34,28,0.4)'; g.fillRect(jx, y0, 2, 62); } // butt joint
      g.fillStyle = 'rgba(40,34,28,0.62)'; g.fillRect(0, y0 + 61, 512, 3); // groove
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, y0, 512, 2); // lip
    }
    for (let k = 0; k < 14; k++) { // rain streaks
      const x = r() * 512, w = 5 + r() * 18;
      const grd = g.createLinearGradient(0, 0, 0, 512);
      grd.addColorStop(0, 'rgba(60,55,45,0)'); grd.addColorStop(0.2, `rgba(60,55,45,${0.04 + r() * 0.05})`); grd.addColorStop(1, 'rgba(60,55,45,0.03)');
      g.fillStyle = grd; for (const dx of [-512, 0, 512]) g.fillRect(x + dx, 0, w, 512);
    }
  });
}

// concrete / clay roof tiles, 4 courses of 4 tiles per 1.4 m tile
function roofTileTexture() {
  return canvasTex(512, 512, (g) => {
    const r = rngFor(21);
    g.fillStyle = 'rgb(200,200,200)'; g.fillRect(0, 0, 512, 512);
    for (let c = 0; c < 4; c++) {
      const y0 = 512 - (c + 1) * 128, off = (c % 2) * 64;
      for (let t = 0; t < 5; t++) {
        const x0 = t * 128 - off, tone = 0.84 + r() * 0.2;
        for (const dx of [0, 512]) {
          const gr = g.createLinearGradient(x0 + dx, 0, x0 + dx + 128, 0);
          const a = Math.round(236 * tone), b = Math.round(176 * tone);
          gr.addColorStop(0, `rgb(${b},${b},${b})`); gr.addColorStop(0.35, `rgb(${a},${a},${a})`); gr.addColorStop(0.7, `rgb(${Math.round(a * 0.93)},${Math.round(a * 0.93)},${Math.round(a * 0.93)})`); gr.addColorStop(1, `rgb(${Math.round(b * 0.8)},${Math.round(b * 0.8)},${Math.round(b * 0.8)})`);
          g.fillStyle = gr; g.fillRect(x0 + dx, y0, 128, 128);
        }
      }
      const sh = g.createLinearGradient(0, y0, 0, y0 + 128); // overlap shading: dark under the course above, bright lip at the bottom
      sh.addColorStop(0, 'rgba(0,0,0,0.5)'); sh.addColorStop(0.16, 'rgba(0,0,0,0.05)'); sh.addColorStop(0.9, 'rgba(0,0,0,0)'); sh.addColorStop(0.96, 'rgba(0,0,0,0.38)'); sh.addColorStop(1, 'rgba(0,0,0,0.6)');
      g.fillStyle = sh; g.fillRect(0, y0, 512, 128);
    }
    for (let k = 0; k < 60; k++) { // moss and soot blotches
      const x = r() * 512, y = r() * 512, rad = 6 + r() * 22, moss = r() < 0.5;
      for (const dx of [-512, 0, 512]) { const gr = g.createRadialGradient(x + dx, y, 0, x + dx, y, rad); gr.addColorStop(0, moss ? 'rgba(70,90,40,0.22)' : 'rgba(30,30,30,0.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x + dx - rad, y - rad, rad * 2, rad * 2); }
    }
  });
}

// standing-seam sheet metal, 4 panels per 1.5 m tile, seams run up the slope
function roofMetalTexture() {
  return canvasTex(512, 512, (g) => {
    const r = rngFor(33);
    for (let p = 0; p < 4; p++) {
      const x0 = p * 128, tone = 0.9 + r() * 0.1;
      const gr = g.createLinearGradient(x0, 0, x0 + 128, 0);
      const a = Math.round(224 * tone);
      gr.addColorStop(0, `rgb(${a},${a},${a})`); gr.addColorStop(0.5, `rgb(${Math.round(a * 0.94)},${Math.round(a * 0.94)},${Math.round(a * 0.94)})`); gr.addColorStop(1, `rgb(${Math.round(a * 0.9)},${Math.round(a * 0.9)},${Math.round(a * 0.9)})`);
      g.fillStyle = gr; g.fillRect(x0, 0, 128, 512);
      g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(x0 + 2, 0, 3, 512); // seam highlight
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x0 + 5, 0, 4, 512); // seam shadow
    }
    for (let k = 0; k < 90; k++) { // faint scratches and weathering
      const x = r() * 512, y = r() * 512, l = 20 + r() * 120;
      g.strokeStyle = `rgba(${r() < 0.2 ? '120,70,40' : '40,40,40'},${0.04 + r() * 0.08})`; g.lineWidth = 1 + r() * 2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 6, y + l); g.stroke();
    }
    for (let k = 0; k < 8; k++) { // rust spots
      const x = r() * 512, y = r() * 512, rad = 4 + r() * 14;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(120,60,30,0.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  });
}

// rubble foundation / brick, 1 m tile
function stoneTexture() {
  return canvasTex(256, 256, (g) => {
    const r = rngFor(55);
    g.fillStyle = 'rgb(70,66,60)'; g.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 46; k++) {
      const x = r() * 256, y = r() * 256, w = 24 + r() * 34, h = 16 + r() * 22, tone = 0.62 + r() * 0.4;
      for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) {
        const gr = g.createLinearGradient(x + dx, y + dy, x + dx + w, y + dy + h);
        gr.addColorStop(0, `rgb(${Math.round(210 * tone)},${Math.round(205 * tone)},${Math.round(196 * tone)})`); gr.addColorStop(1, `rgb(${Math.round(150 * tone)},${Math.round(146 * tone)},${Math.round(140 * tone)})`);
        g.fillStyle = gr; g.beginPath(); g.ellipse(x + dx + w / 2, y + dy + h / 2, w / 2, h / 2, 0, 0, 6.2832); g.fill();
      }
    }
    const img = g.getImageData(0, 0, 256, 256), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const n = 0.88 + r() * 0.24; d[i] *= n; d[i + 1] *= n; d[i + 2] *= n; }
    g.putImageData(img, 0, 0);
  });
}

// (step 97, town stages) lime plaster: soft mottled render with a faint trowel grain, white-ish so the vertex colour carries the paint
function plasterTexture() {
  return canvasTex(256, 256, (g) => {
    const r = rngFor(97);
    g.fillStyle = 'rgb(228,226,220)'; g.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 260; k++) {
      const x = r() * 256, y = r() * 256, rr = 6 + r() * 26, t = 0.9 + r() * 0.12;
      for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { g.fillStyle = `rgba(${Math.round(236 * t)},${Math.round(232 * t)},${Math.round(224 * t)},0.18)`; g.beginPath(); g.arc(x + dx, y + dy, rr, 0, 6.2832); g.fill(); }
    }
    const img = g.getImageData(0, 0, 256, 256), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const n = 0.93 + r() * 0.1; d[i] *= n; d[i + 1] *= n; d[i + 2] *= n; }
    g.putImageData(img, 0, 0);
  });
}

// (step 97) a town building's row of windows: one bay per tile (a tall two-sash window with a white frame, a moulded lintel and a sill),
// transparent between them, so ONE quad per floor and wall carries all its windows (u repeats along the wall); emissive twin for night
function windowStripTextures() {
  const mk = (night) => canvasTex(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    const x0 = 70, x1 = 186, y0 = 30, y1 = 214, r = rngFor(night ? 7 : 8);
    if (night) { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, 'rgb(255,214,150)'); gr.addColorStop(1, 'rgb(190,130,70)'); g.fillStyle = gr; g.fillRect(x0, y0, x1 - x0, y1 - y0); return; }
    g.fillStyle = 'rgb(236,233,226)'; g.fillRect(x0 - 14, y0 - 22, x1 - x0 + 28, 14); g.fillRect(x0 - 10, y1 + 2, x1 - x0 + 20, 10); // lintel moulding, sill
    g.fillStyle = 'rgb(238,236,230)'; g.fillRect(x0 - 9, y0 - 8, x1 - x0 + 18, y1 - y0 + 12); // frame
    const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgb(58,70,82)'); gr.addColorStop(0.55, 'rgb(30,36,44)'); gr.addColorStop(1, 'rgb(70,82,92)');
    g.fillStyle = gr; g.fillRect(x0, y0, x1 - x0, y1 - y0); // glass with the sky's reflection
    g.fillStyle = 'rgba(200,215,230,0.16)'; g.beginPath(); g.moveTo(x0, y0 + 40); g.lineTo(x0 + 50, y0); g.lineTo(x0 + 80, y0); g.lineTo(x0, y0 + 90); g.fill();
    if (r() < 2) { g.fillStyle = 'rgba(232,226,210,0.55)'; g.fillRect(x0 + 4, y0 + 4, 22, y1 - y0 - 8); g.fillRect(x1 - 26, y0 + 4, 22, y1 - y0 - 8); } // curtains
    g.fillStyle = 'rgb(238,236,230)'; g.fillRect((x0 + x1) / 2 - 4, y0, 8, y1 - y0); g.fillRect(x0, y0 + 58, x1 - x0, 7); // mullion + transom
  });
  return { color: mk(false), emissive: mk(true) };
}

// window atlas, 4 tiles of 256: 0 plain, 1 curtains, 2 warm interior, 3 door. Emissive twin lights the interiors at night.
function windowTextures() {
  const T = 256;
  const glass = (g, ox, interior) => {
    const gx = ox + 26, gy = 22, gw = T - 52, gh = T - 66;
    const gr = g.createLinearGradient(0, gy, 0, gy + gh);
    if (interior) { gr.addColorStop(0, 'rgb(96,82,66)'); gr.addColorStop(1, 'rgb(52,42,34)'); } else { gr.addColorStop(0, 'rgb(86,108,128)'); gr.addColorStop(1, 'rgb(24,30,38)'); }
    g.fillStyle = gr; g.fillRect(gx, gy, gw, gh);
    g.fillStyle = 'rgba(255,255,255,0.1)'; g.beginPath(); g.moveTo(gx, gy + gh * 0.55); g.lineTo(gx + gw * 0.55, gy); g.lineTo(gx + gw * 0.8, gy); g.lineTo(gx, gy + gh * 0.85); g.closePath(); g.fill();
    return [gx, gy, gw, gh];
  };
  const frame = (g, ox) => {
    g.fillStyle = 'rgb(246,244,238)'; g.fillRect(ox, 0, T, T - 18);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(ox, 0, T, 2); g.fillRect(ox, 0, 2, T - 18); g.fillRect(ox + T - 2, 0, 2, T - 18);
    g.fillStyle = 'rgb(214,208,198)'; g.fillRect(ox - 4, T - 18, T + 8, 18); // sill
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(ox - 4, T - 4, T + 8, 4);
  };
  const muntins = (g, ox, [gx, gy, gw, gh]) => {
    g.fillStyle = 'rgb(246,244,238)';
    g.fillRect(gx + gw / 2 - 5, gy, 10, gh); g.fillRect(gx, gy + gh / 2 - 5, gw, 10);
    g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 3; g.strokeRect(gx, gy, gw, gh);
  };
  const color = canvasTex(T * 4, T, (g) => {
    for (let v = 0; v < 3; v++) {
      const ox = v * T;
      frame(g, ox);
      const box = glass(g, ox, v === 2);
      if (v === 1) { // lace curtains
        g.fillStyle = 'rgba(244,240,230,0.82)';
        g.beginPath(); g.moveTo(box[0], box[1]); g.lineTo(box[0] + box[2] * 0.42, box[1]); g.quadraticCurveTo(box[0] + box[2] * 0.2, box[1] + box[3] * 0.4, box[0], box[1] + box[3] * 0.62); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(box[0] + box[2], box[1]); g.lineTo(box[0] + box[2] * 0.58, box[1]); g.quadraticCurveTo(box[0] + box[2] * 0.8, box[1] + box[3] * 0.4, box[0] + box[2], box[1] + box[3] * 0.62); g.closePath(); g.fill();
      }
      muntins(g, ox, box);
    }
    { // door: painted boards with two raised panels and a small light
      const ox = 3 * T;
      g.fillStyle = 'rgb(150,112,80)'; g.fillRect(ox, 0, T, T);
      for (let k = 0; k < 10; k++) { g.fillStyle = `rgba(0,0,0,${0.03 + (k % 3) * 0.03})`; g.fillRect(ox + k * 26, 0, 3, T); }
      g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 3; g.strokeRect(ox + 2, 2, T - 4, T - 4);
      g.fillStyle = 'rgb(28,34,40)'; g.fillRect(ox + 70, 20, 116, 50);
      g.strokeStyle = 'rgba(246,244,238,0.9)'; g.lineWidth = 6; g.strokeRect(ox + 70, 20, 116, 50);
      for (const py of [92, 164]) { g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(ox + 48, py, 160, 56); g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(ox + 52, py + 4, 152, 6); g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 2; g.strokeRect(ox + 48, py, 160, 56); }
      g.fillStyle = 'rgb(210,190,120)'; g.fillRect(ox + 200, 108, 18, 26);
    }
  }, { clamp: true });
  const emissive = canvasTex(T * 4, T, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, T * 4, T);
    for (const v of [1, 2]) {
      const ox = v * T, gx = ox + 26, gy = 22, gw = T - 52, gh = T - 66;
      const gr = g.createLinearGradient(0, gy, 0, gy + gh);
      gr.addColorStop(0, 'rgb(255,214,140)'); gr.addColorStop(1, 'rgb(230,150,70)');
      g.fillStyle = gr; g.fillRect(gx, gy, gw, gh);
      g.fillStyle = '#000'; g.fillRect(gx + gw / 2 - 5, gy, 10, gh); g.fillRect(gx, gy + gh / 2 - 5, gw, 10);
    }
  }, { clamp: true });
  return { color, emissive };
}

// ---------------- geometry buffers ----------------
class MB {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  get empty() { return this.p.length === 0; }
  v(p, n, u, v, c) { const k = this.p.length / 3; this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.u.push(u, v); this.c.push(c[0], c[1], c[2]); return k; }
  // (step 121) a face whose corners run the other way than its normal says was lit from behind (double-sided material): every second roof slope was
  // nearly black. The order is turned round (rally stages; the open world keeps its look)
  back(a, b, c) {
    if (!MB.fix) return false; const p = this.p, n = this.n, ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2], vx = p[c * 3] - p[a * 3], vy = p[c * 3 + 1] - p[a * 3 + 1], vz = p[c * 3 + 2] - p[a * 3 + 2];
    return (uy * vz - uz * vy) * n[a * 3] + (uz * vx - ux * vz) * n[a * 3 + 1] + (ux * vy - uy * vx) * n[a * 3 + 2] < 0;
  }
  quad(a, b, c, d) { if (this.back(a, b, c)) this.i.push(a, c, b, a, d, c); else this.i.push(a, b, c, a, c, d); }
  tri(a, b, c) { if (this.back(a, b, c)) this.i.push(a, c, b); else this.i.push(a, b, c); }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    return g;
  }
}

const WALLS = [0xe2d8c0, 0x9a4a38, 0xdcc57a, 0x9b8a72, 0x86a0ae, 0xece8de, 0x6f7f5a];
const TILE_ROOFS = [0x3f3c3c, 0x8b3a2a, 0x5a4a3a];
const METAL_ROOFS = [0x6a3a2c, 0x4a5058, 0x32373b, 0x5a6b50];

export function createHouses(world) {
  MB.fix = !!world.stage;
  const strip = windowStripTextures(), plaster = plasterTexture(), plank = plankTexture(), roofT = roofTileTexture(), roofM = roofMetalTexture(), stone = stoneTexture(), win = windowTextures();
  const std = (map, extra) => new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.88, metalness: 0, side: THREE.DoubleSide, ...extra });
  const wallMat = std(plank, { bumpMap: plank, bumpScale: 1.6 });
  const tileMat = std(roofT, { bumpMap: roofT, bumpScale: 2.2, roughness: 0.8 });
  const metalMat = std(roofM, { roughness: 0.42, metalness: 0.35 });
  const stoneMat = std(stone, { bumpMap: stone, bumpScale: 2.0, roughness: 0.95 });
  const plasterMat = std(plaster, { bumpMap: plaster, bumpScale: 0.6, roughness: 0.92 });
  for (const t of [strip.color, strip.emissive]) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; }
  const stripMat = std(strip.color, { roughness: 0.35, alphaTest: 0.5, emissiveMap: strip.emissive, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const winMat = std(win.color, { roughness: 0.3, emissiveMap: win.emissive, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

  const wallB = new MB(), tileB = new MB(), metalB = new MB(), stoneB = new MB(), winB = new MB(), plasterB = new MB(), stripB = new MB();
  // (27 Nov) a map-data stage has a thousand buildings: the small parts (trim boards, porch, chimney cap, attic windows, mailbox, firewood)
  // go into their own builders, so the pieces far from the camera can be drawn without them (scene.js swaps a piece's full / plain copy at LOD_D)
  const lod = !!(world.stage && world.stage.geo);
  const wallD = lod ? new MB() : wallB, tileD = lod ? new MB() : tileB, metalD = lod ? new MB() : metalB, stoneD = lod ? new MB() : stoneB, winD = lod ? new MB() : winB, plasterD = lod ? new MB() : plasterB;

  for (const h of world.houses) {
    if (h.glb || h.lib) continue; // (step 93: h.lib = a library block, drawn by stagefx.js) // (step 81: his downloaded barn / brick house: drawn by stagefx.js from the models)
    const rnd = rngFor(Math.floor(h.x * 13 + h.z * 7) % 2147483646 + 1);
    const c = Math.cos(h.rot), s = Math.sin(h.rot);
    const W = (lx, ly, lz) => [h.x + lx * c + lz * s, h.y + ly, h.z - lx * s + lz * c];
    const NR = (nx, ny, nz) => [nx * c + nz * s, ny, -nx * s + nz * c];
    const hp = hash2(Math.floor(h.x), Math.floor(h.z), 3);
    const paintIdx = h.barn || hp < 0.45 ? 1 : (h.style + (hp > 0.75 ? 3 : 0)) % WALLS.length; // Falu red is the most common farm colour
    const jit = () => 0.94 + rnd() * 0.12;
    // (rally stages: h.kind 'start' = the start house, 'flats' = two-storey brick apartment block, 'shed' = a plain woodshed; h.paint / h.roof override colours)
    // (step 97) 'town' = a plastered town building (Rally Tartu SS6): h.floors storeys of 3.2 m, low hip roof, windows on every wall and floor,
    // a string course over the ground floor, the door flush in the wall; Tartu's pastel render colours
    const K = h.kind || 'house', flats = K === 'flats', startH = K === 'start', town = K === 'town', hip = flats || town, hipR = h.rk ? h.rk === 'h' : hip, flatR = h.rk === 'f'; // (step 120: hipR / flatR = the real roof, where it is known)
    const TOWNC = [0xe6d49a, 0xd9be80, 0xebe6da, 0xdcb7a2, 0xbcc6c8, 0xcfd5b4, 0xd8a878, 0xe4dcc6, 0xc9b9a0];
    const paint = lin(h.paint !== undefined ? h.paint : town ? TOWNC[Math.floor(hp * 997) % TOWNC.length] : flats ? 0x8e4632 : startH ? 0xd6b65a : K === 'shed' ? 0x6a4a38 : WALLS[paintIdx]).map((v) => v * jit());
    const trim = lin(0xefece4);
    const dirt = (k) => paint.map((v) => v * k);
    const metalRoof = h.barn || h.style >= 2;
    const roofHex = h.roof !== undefined ? h.roof : startH ? 0x8a5546 : flats ? 0x9a5a4c : town ? 0x4a4e52 : null;
    const metalR = startH ? true : hip ? true : metalRoof;
    const roofCol = (roofHex !== null ? lin(roofHex) : metalR ? lin(METAL_ROOFS[h.barn ? 2 : h.style - 2 + (rnd() < 0.5 ? 0 : 1)]) : lin(TILE_ROOFS[h.style % 3])).map((v) => v * jit());
    const RB = metalR ? metalB : tileB, RBD = metalR ? metalD : tileD, rt = metalR ? 1.5 : 1.4;

    // which long wall faces the road
    let r = world.nearestRoad(h.x, h.z);
    if (!r) { let bd = 1e18, bi = 0; for (let i = 0; i < world.M; i += 2) { const d = (world.road.rx[i] - h.x) ** 2 + (world.road.rz[i] - h.z) ** 2; if (d < bd) { bd = d; bi = i; } } r = { idx: bi }; } // (farther than the lookup grid reaches)
    const dxr = world.road.rx[r.idx] - h.x, dzr = world.road.rz[r.idx] - h.z;
    const front = dxr * s + dzr * c >= 0 ? 1 : -1;

    const floors = h.floors || 1;
    const base = 0.5, w = h.w, d = h.d, hw = w / 2, hd = d / 2, wallH = h.rk ? h.h : town ? floors * 3.2 + 0.5 : flats ? floors * 2.9 : h.h, fh = h.rk ? (wallH - 0.5) / floors : 3.2;
    const o = town ? 0.3 : 0.4, hx = hw + o, hz = hd + o, rh = h.rk ? h.rh : startH ? d * 0.8 : town ? 0.9 + Math.min(d, 16) * 0.13 : flats ? 1.2 + d * 0.16 : 1.4 + d * 0.28;
    const yEdge = rh * o / hz;
    const top = base + wallH + yEdge;

    // generic local-space panel with plank UVs (u along the wall, v up)
    const panel = (B, x0, z0, x1, z1, y0, y1, n, cB, cT, tile = 1.2, uOff = 0) => {
      const len = Math.hypot(x1 - x0, z1 - z0), nw = NR(n[0], n[1], n[2]);
      const a = B.v(W(x0, y0, z0), nw, uOff / tile, y0 / tile, cB), b = B.v(W(x1, y0, z1), nw, (uOff + len) / tile, y0 / tile, cB);
      const cc = B.v(W(x1, y1, z1), nw, (uOff + len) / tile, y1 / tile, cT), dd = B.v(W(x0, y1, z0), nw, uOff / tile, y1 / tile, cT);
      B.quad(a, b, cc, dd);
    };
    const box = (B, cx, y0, cz, sx, sy, sz, col, tile = 1.2) => { // open-bottom local box
      const x0 = cx - sx / 2, x1 = cx + sx / 2, z0 = cz - sz / 2, z1 = cz + sz / 2, y1 = y0 + sy;
      panel(B, x0, z1, x1, z1, y0, y1, [0, 0, 1], col, col, tile);
      panel(B, x1, z0, x0, z0, y0, y1, [0, 0, -1], col, col, tile);
      panel(B, x1, z1, x1, z0, y0, y1, [1, 0, 0], col, col, tile);
      panel(B, x0, z0, x0, z1, y0, y1, [-1, 0, 0], col, col, tile);
      const nw = NR(0, 1, 0);
      const a = B.v(W(x0, y1, z1), nw, x0 / tile, z1 / tile, col), b = B.v(W(x1, y1, z1), nw, x1 / tile, z1 / tile, col), cc = B.v(W(x1, y1, z0), nw, x1 / tile, z0 / tile, col), dd = B.v(W(x0, y1, z0), nw, x0 / tile, z0 / tile, col);
      B.quad(a, b, cc, dd);
    };
    const sheet = (B, lx, ly, lz, ex, ey, ez, fx, fy, fz, n, col, uv) => { // free quad: origin, edge a, edge b
      const nw = NR(n[0], n[1], n[2]);
      const p0 = [lx, ly, lz], p1 = [lx + ex, ly + ey, lz + ez], p3 = [lx + fx, ly + fy, lz + fz], p2 = [p1[0] + fx, p1[1] + fy, p1[2] + fz];
      const a = B.v(W(...p0), nw, uv[0], uv[1], col), b = B.v(W(...p1), nw, uv[2], uv[1], col), cc = B.v(W(...p2), nw, uv[2], uv[3], col), dd = B.v(W(...p3), nw, uv[0], uv[3], col);
      B.quad(a, b, cc, dd);
    };

    if (h.farm) { if (h.farm !== 'skip') drawUru(h, { W, NR, lin, world, box, B: { wallB, plasterB, metalB, stoneB, winB, wallD, metalD, stoneD } }); continue; } // (step 121) the farm at the Uru start
    // foundation: rubble plinth
    box(stoneB, 0, -1.4, 0, w + 0.24, base + 1.4, d + 0.24, lin(0x8a847a), 1.0);

    // walls: darker toward the ground (splash and dirt)
    const cLow = dirt(0.62), cMid = dirt(0.9), cHi = paint;
    const WB = town || h.plas ? plasterB : wallB, wt = town || h.plas ? 3.0 : 1.2; // (step 121: h.plas = plaster or brick, no boards)
    const wallPanel = (x0, z0, x1, z1, n, uOff) => {
      panel(WB, x0, z0, x1, z1, base, base + 1.0, n, town ? dirt(0.78) : cLow, cMid, wt, uOff);
      panel(WB, x0, z0, x1, z1, base + 1.0, top, n, cMid, cHi, wt, uOff);
    };
    wallPanel(-hw, hd, hw, hd, [0, 0, 1], 0);
    wallPanel(hw, -hd, -hw, -hd, [0, 0, -1], 0);
    // gable ends: trapezoid walls up to the ridge, planks continue
    for (const sx of [1, -1]) {
      const nw = NR(sx, 0, 0), x = sx * hw;
      const cs = [cLow, cMid];
      const q0 = WB.v(W(x, base, -hd * sx), nw, 0, base / wt, cs[0]), q1 = WB.v(W(x, base, hd * sx), nw, d / wt, base / wt, cs[0]);
      const q2 = WB.v(W(x, top, hd * sx), nw, d / wt, top / wt, cHi), q3 = WB.v(W(x, top, -hd * sx), nw, 0, top / wt, cHi);
      WB.quad(q0, q1, q2, q3);
      const cG = startH ? lin(0x4a3426) : cHi; // the start house: dark brown boards in the gables over the yellow plaster
      const t0 = WB.v(W(x, top, -hd * sx), nw, 0, top / wt, cG), t1 = WB.v(W(x, top, hd * sx), nw, d / wt, top / wt, cG), t2 = WB.v(W(x, base + wallH + rh, 0), nw, d / wt / 2, (base + wallH + rh) / wt, cG);
      if (!hipR) WB.tri(t0, t1, t2); // (the brick blocks and town buildings have hip roofs: no gable)
    }

    // roof: two slopes, white fascia boards and rake boards
    for (const sz of [1, -1]) {
      const n = [0, hz, sz * rh], l = Math.hypot(n[1], n[2]); n[1] /= l; n[2] /= l;
      const slope = Math.hypot(hz, rh), y0 = base + wallH;
      const nw = NR(n[0], n[1], n[2]);
      const cE = roofCol.map((v) => v * 0.92), cR = roofCol;
      const a = RB.v(W(-hx, y0, sz * hz), nw, 0, 0, cE), b = RB.v(W(hx, y0, sz * hz), nw, (2 * hx) / rt, 0, cE);
      const rx2 = hipR ? Math.max(0.3, hx - hz) : hx; // hip roof: the ridge is shorter by the roof's depth at each end
      const cc = RB.v(W(rx2, y0 + rh, 0), nw, (hx + rx2) / rt, slope / rt, cR), dd = RB.v(W(-rx2, y0 + rh, 0), nw, (hx - rx2) / rt, slope / rt, cR);
      RB.quad(a, b, cc, dd);
      // fascia along the eave
      panel(wallD, -hx, sz * hz, hx, sz * hz, y0 - 0.14, y0 + 0.04, [0, 0, sz], trim, trim, 1.2);
      // rake boards on both gable ends (follow the slope)
      if (!hipR) for (const sx of [1, -1]) {
        const nr = NR(sx, 0, 0);
        const r0 = wallD.v(W(sx * hx, y0, sz * hz), nr, 0, 0, trim), r1 = wallD.v(W(sx * hx, y0 + rh, 0), nr, slope / 1.2, 0, trim);
        const r2 = wallD.v(W(sx * hx, y0 + rh - 0.16, 0), nr, slope / 1.2, 0.13, trim), r3 = wallD.v(W(sx * hx, y0 - 0.16, sz * hz), nr, 0, 0.13, trim);
        wallD.quad(r0, r1, r2, r3);
      }
    }
    if (hipR) for (const sx of [1, -1]) { // the two hipped ends
      const y0 = base + wallH, rx2 = Math.max(0.3, hx - hz), n = [sx * rh, hx - rx2, 0], l = Math.hypot(n[0], n[1]), nw = NR(n[0] / l, n[1] / l, 0);
      const a = RB.v(W(sx * hx, y0, -sx * hz), nw, 0, 0, roofCol), b = RB.v(W(sx * hx, y0, sx * hz), nw, (2 * hz) / rt, 0, roofCol), cc = RB.v(W(sx * rx2, y0 + rh, 0), nw, hz / rt, Math.hypot(hx - rx2, rh) / rt, roofCol);
      RB.tri(a, b, cc);
      panel(wallD, sx * hx, -sx * hz, sx * hx, sx * hz, y0 - 0.14, y0 + 0.04, [sx, 0, 0], trim, trim, 1.2);
    }
    // ridge cap
    if (!flatR) box(RBD, 0, base + wallH + rh - 0.04, 0, hipR ? 2 * Math.max(0.3, hx - hz) + 0.3 : w + 2 * o + 0.1, 0.12, 0.34, roofCol.map((v) => v * 0.8), 1.4);

    // chimney
    if (!h.barn && !hip) {
      const cx = -hw * 0.5, cy0 = base + wallH + rh * 0.35;
      box(stoneB, cx, cy0, 0, 0.8, rh * 0.65 + 1.5, 0.8, lin(0xa4553d), 1.0);
      box(stoneD, cx, cy0 + rh * 0.65 + 1.5, 0, 1.0, 0.14, 1.0, lin(0x6a6660), 1.0);
    }

    // windows
    const wy = town ? base + 1.0 : h.rk ? base + Math.min(0.9 + fh * 0.16, wallH - 1.4) : base + 0.9 + wallH * 0.16;
    const winQuad = (lx, lz, nz, ww, wh, y, variant, col) => {
      const nw = NR(0, 0, nz), z = lz + nz * 0.025;
      const u0 = variant / 4 + 0.001, u1 = (variant + 1) / 4 - 0.001;
      const a = winB.v(W(lx - ww / 2, y, z), nw, u0, 0, col), b = winB.v(W(lx + ww / 2, y, z), nw, u1, 0, col);
      const cc = winB.v(W(lx + ww / 2, y + wh, z), nw, u1, 1, col), dd = winB.v(W(lx - ww / 2, y + wh, z), nw, u0, 1, col);
      winB.quad(a, b, cc, dd);
    };
    const white = [1, 1, 1];
    if (town) { // (step 97) every wall, every floor; a string course over the ground floor and a cornice band under the eaves
      const band = paint.map((v) => Math.min(1, v * 1.12)), dx = w * 0.3;
      // one quad per floor and wall (stripB: the window row texture repeats along u, a bay of ~3.1 m per tile); around the street door on the ground floor
      const stripQ = (alongX, side, fixed, t0, t1, y, hgt, uPer) => {
        const n = alongX ? NR(0, 0, side) : NR(side, 0, 0), P = (t, yy) => alongX ? W(side > 0 ? t : -t, yy, side * (fixed + 0.03)) : W(side * (fixed + 0.03), yy, side > 0 ? -t : t);
        const ua = (t0 + uPer.off) / uPer.bay, ub = (t1 + uPer.off) / uPer.bay, q0 = stripB.v(P(t0, y), n, ua, 0, white), q1 = stripB.v(P(t1, y), n, ub, 0, white);
        const q2 = stripB.v(P(t1, y + hgt), n, ub, 1, white), q3 = stripB.v(P(t0, y + hgt), n, ua, 1, white); stripB.quad(q0, q1, q2, q3);
      };
      for (const [len, fixed, alongX] of [[w, hd, true], [d, hw, false]]) {
        const nW = Math.max(1, Math.round(len / 3.1)), uPer = { bay: len / nW, off: len / 2 };
        for (let fl = 0; fl < floors; fl++) for (const side of [1, -1]) {
          const y = base + fl * fh + (fl === 0 ? 0.55 : 0.75), hgt = fl === 0 ? 2.25 : 1.95;
          const dl = side > 0 ? dx : -dx; // (the door's position along this wall as stripQ counts it)
          if (fl === 0 && alongX && side === front) { if (dl - 1.2 > -len / 2) stripQ(true, side, fixed, -len / 2, dl - 1.2, y, hgt, uPer); if (dl + 1.2 < len / 2) stripQ(true, side, fixed, dl + 1.2, len / 2, y, hgt, uPer); }
          else stripQ(alongX, side, fixed, -len / 2, len / 2, y, hgt, uPer);
        }
      }
      for (const yb of floors > 1 ? [base + fh + 0.15, base + wallH - 0.35] : [base + wallH - 0.35]) box(plasterD, 0, yb, 0, w + 0.16, 0.22, d + 0.16, band, 3.0);
      winQuad(dx, front * hd, front, 1.3, 2.3, base, 3, white); // the street door, flush
      box(stoneD, dx, 0, front * (hd + 0.35), 1.9, base, 0.7, lin(0x8a847a), 1.0);
    } else if (!h.barn) {
      const nWin = Math.max(2, Math.round(w / (flats ? 2.4 : 3)));
      for (let fl = 0; fl < floors; fl++) for (const side of [1, -1]) {
        for (let k = 0; k < nWin; k++) {
          const lx = -hw + (w / (nWin + 1)) * (k + 1);
          if (fl === 0 && side === front && Math.abs(lx - w * 0.3) < 1.4) continue;
          const rr = rnd(), variant = rr < 0.35 ? 0 : rr < 0.68 ? 1 : 2;
          winQuad(lx, side * hd, side, 1.0, 1.25, wy + fl * (flats && !h.rk ? 2.9 : wallH / floors), variant, white);
        }
      }
      if (startH) { // a dormer on the front slope
        const dz = front * hd * 0.42, dy = base + wallH + rh * 0.42, dc = lin(0x4a3426);
        box(wallB, w * 0.18, dy - 0.3, dz, 2.2, 1.5, 1.2, dc);
        box(metalB, w * 0.18, dy + 1.2, dz + front * 0.1, 2.6, 0.12, 1.6, roofCol);
        winQuad(w * 0.18, dz + front * 0.6, front, 1.0, 0.95, dy - 0.05, 1, white);
      }
      // door and porch
      const dx = w * 0.3, fz = front * hd;
      winQuad(dx, fz, front, 1.05, 2.1, base, 3, white);
      box(stoneD, dx, 0, front * (hd + 0.75), 2.4, base - 0.15, 1.5, lin(0x8a847a), 1.0);
      for (const px of [-1.05, 1.05]) box(wallD, dx + px, base, front * (hd + 1.35), 0.12, 2.2, 0.12, trim);
      // mono-pitch canopy
      sheet(RBD, dx - 1.35, base + (h.rk ? Math.min(2.62, wallH) : 2.62), front * hd, 2.7, 0, 0, 0, -0.35, front * 1.9, [0, 0.95, front * 0.3], roofCol, [0, 0, 2.7 / rt, 1.9 / rt]);
      // attic windows in the gable ends
      if (h.rk ? !hipR && rh > 1.6 : !flats) for (const sx of [1, -1]) {
        const nw = NR(sx, 0, 0), x = sx * (hw + 0.025), y = base + wallH + 0.25, a = winD.v(W(x, y, -0.35), nw, 0.001, 0, white), b = winD.v(W(x, y, 0.35), nw, 0.249, 0, white);
        const cc = winD.v(W(x, y + 0.8, 0.35), nw, 0.249, 1, white), dd = winD.v(W(x, y + 0.8, -0.35), nw, 0.001, 1, white);
        if (sx > 0) winD.quad(a, b, cc, dd); else winD.quad(b, a, dd, cc);
      }
    } else { // barn: big door on the road side and a hayloft hatch
      const dw = h.rk ? Math.min(1.5, hw * 0.6) : 1.5, dhB = h.rk ? Math.min(3.1, wallH - 0.1) : 3.1, bx = -hw * 0.2, nz = front, z = front * hd + nz * 0.03;
      const nw = NR(0, 0, nz), dk = [0.55, 0.5, 0.45];
      const a = winB.v(W(bx - dw, base, z), nw, 0.751, 0, dk), b = winB.v(W(bx + dw, base, z), nw, 0.999, 0, dk);
      const cc = winB.v(W(bx + dw, base + dhB, z), nw, 0.999, 1, dk), dd = winB.v(W(bx - dw, base + dhB, z), nw, 0.751, 1, dk);
      winB.quad(a, b, cc, dd);
      if (!h.rk || (!hipR && rh > 1.9)) for (const sx of [1, -1]) {
        const nx = NR(sx, 0, 0), x = sx * (hw + 0.025), y = base + wallH + 0.2;
        const q0 = winB.v(W(x, y, -0.5), nx, 0.751, 0, dk), q1 = winB.v(W(x, y, 0.5), nx, 0.999, 0, dk), q2 = winB.v(W(x, y + 1.1, 0.5), nx, 0.999, 1, dk), q3 = winB.v(W(x, y + 1.1, -0.5), nx, 0.751, 1, dk);
        if (sx > 0) winB.quad(q0, q1, q2, q3); else winB.quad(q1, q0, q3, q2);
      }
    }

    // white corner boards (classic on red farmhouses)
    if (!hip && !startH && !h.plas) for (const cx of [-hw, hw]) for (const cz of [-hd, hd]) box(wallD, cx, base, cz, 0.14, wallH + yEdge, 0.14, trim);
    // (27 Nov) a stage from map data (h.geo): the real fences are drawn from the data, so no made-up farm fence; mailbox and firewood only
    // at the houses by the road (h.near), so the hundreds of houses behind the first row stay light
    const extras = !h.geo || (h.near && !h.tight); // (step 100: h.tight = its wall is within ~4.5 m of the stage road: no porch or steps, one stood in the road in Suure-Jaani)
    // mailbox on a post by the gate
    if (!h.barn && !hip && extras) {
      const mx = w * 0.3 + 1.3, mz = front * (hd + 3.1), mc = lin([0x2f5d8a, 0x8a2a22, 0x3b6b3a, 0x6a6a64][Math.floor(rnd() * 4)]);
      box(wallD, mx, -0.3, mz, 0.09, 1.35, 0.09, lin(0x6a5a48));
      box(metalD, mx, 1.02, mz, 0.42, 0.24, 0.26, mc, 1.5);
      box(metalD, mx, 1.26, mz, 0.42, 0.05, 0.3, mc.map((v) => v * 0.8), 1.5);
    }
    // firewood stack against a gable wall, under a little lean-to
    if (!hip && rnd() < (h.geo ? 0.35 : 0.6) && extras) {
      const sx = (rnd() < 0.5 ? -1 : 1), x0 = sx * (hw + 0.45), len = Math.min(d * 0.7, 4.2), log = lin(0x9a7650), end = lin(0xc8a876);
      const nk = Math.round(len / 0.24);
      for (let row = 0; row < 4; row++) for (let k = 0; k < nk; k++) {
        const z = -len / 2 + 0.12 + k * 0.24 + (row % 2) * 0.06, y = base - 0.3 + row * 0.22, j = 0.85 + rnd() * 0.3, col = (k + row) % 3 ? log.map((v) => v * j) : end.map((v) => v * j);
        // (27 Nov) a log inside the stack shows only its outer end (the rest is against the wall or between other logs): one quad, not a box
        if (row === 3 || k === 0 || k === nk - 1) box(wallD, x0, y, z, 0.62, 0.21, 0.21, col, 1.2);
        else { const X = x0 + sx * 0.31; if (sx > 0) panel(wallD, X, z + 0.105, X, z - 0.105, y, y + 0.21, [1, 0, 0], col, col, 1.2); else panel(wallD, X, z - 0.105, X, z + 0.105, y, y + 0.21, [-1, 0, 0], col, col, 1.2); }
      }
      sheet(RBD, sx * hw, base + 1.5, -len / 2 - 0.2, 0, 0, len + 0.4, sx * 0.85, -0.25, 0, [sx * 0.3, 0.95, 0], roofCol, [0, 0, (len + 0.4) / rt, 0.9 / rt]);
    }
    // farm fence along the road side
    if (!h.barn && !hip && !startH && !h.geo && hash2(Math.floor(h.x), Math.floor(h.z), 9) > 0.35) {
      const fzz = front * (hd + 2.4), post = lin(0x7a6a58).map((v) => v * jit()), dx = w * 0.3;
      const x0 = -hw - 2.5, x1 = hw + 2.5, seg = 2.0, n = Math.ceil((x1 - x0) / seg);
      for (let k = 0; k <= n; k++) {
        const px = x0 + k * seg;
        box(wallB, px, -0.4, fzz, 0.12, 1.5, 0.12, post, 1.2);
      }
      for (let k = 0; k < n; k++) {
        const ax = x0 + k * seg + 0.06, bx = ax + seg - 0.12;
        if (ax < dx + 0.9 && bx > dx - 0.9) continue; // gate gap in front of the door
        for (const ry of [0.38, 0.8]) panel(wallB, ax, fzz, bx, fzz, ry, ry + 0.09, [0, 0, front], post, post, 1.2);
      }
      if (world.stage && world.addWall) { // (rally stages) solid: two runs, one each side of the gate gap (house-local -> world, the same turn as the collider of the house)
        const c = Math.cos(h.rot), sn = Math.sin(h.rot), W = (lx, lz) => [h.x + lx * c + lz * sn, h.z - lx * sn + lz * c];
        for (const [a0, a1] of [[x0, Math.min(x1, dx - 0.9)], [Math.max(x0, dx + 0.9), x1]]) if (a1 - a0 > 0.3) { const p = W(a0, fzz), q = W(a1, fzz); world.addWall(p[0], p[1], q[0], q[1], 0.09); }
      }
    }
  }


  // ---------- a few old post windmills on rises near the villages ----------
  world.villages.forEach((v, vi) => {
    if (vi % 2 || v.noMill) return;
    const r = world.nearestRoad(v.x, v.z), i = r.idx, tx = world.road.tx[i], tz = world.road.tz[i];
    const side = vi % 4 ? 1 : -1, x = v.x - tz * side * 46 + tx * 25, z = v.z + tx * side * 46 + tz * 25;
    if (world.nearestRoad(x, z, world.halfW + 12)) return;
    const y = world.heightAt(x, z) - 0.3, rot = Math.atan2(tz * side, -tx * side);
    const c = Math.cos(rot), s2 = Math.sin(rot);
    const W = (lx, ly, lz) => [x + lx * c + lz * s2, y + ly, z - lx * s2 + lz * c];
    const NR = (nx, ny, nz) => [nx * c + nz * s2, ny, -nx * s2 + nz * c];
    const shingle = lin(0x7d6a56), dark = lin(0x4a3c30), white = lin(0xe8e2d6);
    // eight-sided tapering tower with shingled walls
    const N = 8, h0 = 9.5, rb = 3.2, rt2 = 2.0;
    for (let k = 0; k < N; k++) {
      const a0 = (k / N) * 6.2832, a1 = ((k + 1) / N) * 6.2832, am = (a0 + a1) / 2, nw = NR(Math.cos(am), 0.12, Math.sin(am));
      const p = (a, r0, yy) => W(Math.cos(a) * r0, yy, Math.sin(a) * r0);
      const q0 = wallB.v(p(a0, rb, 0), nw, 0, 0, shingle), q1 = wallB.v(p(a1, rb, 0), nw, rb * 0.77 / 1.2, 0, shingle);
      const q2 = wallB.v(p(a1, rt2, h0), nw, rt2 * 0.77 / 1.2, h0 / 1.2, shingle), q3 = wallB.v(p(a0, rt2, h0), nw, 0, h0 / 1.2, shingle);
      wallB.quad(q0, q1, q2, q3);
      // cap: a pointed roof
      const t0 = metalB.v(p(a0, rt2 + 0.4, h0), NR(Math.cos(am), 0.7, Math.sin(am)), 0, 0, dark), t1 = metalB.v(p(a1, rt2 + 0.4, h0), NR(Math.cos(am), 0.7, Math.sin(am)), 1, 0, dark), t2 = metalB.v(W(0, h0 + 2.6, 0), [0, 1, 0], 0.5, 2, dark);
      metalB.tri(t0, t1, t2);
    }
    // stone base ring
    for (let k = 0; k < N; k++) {
      const a0 = (k / N) * 6.2832, a1 = ((k + 1) / N) * 6.2832, am = (a0 + a1) / 2, nw = NR(Math.cos(am), 0, Math.sin(am)), g = lin(0x8a847a);
      const p = (a, yy) => W(Math.cos(a) * (rb + 0.15), yy, Math.sin(a) * (rb + 0.15));
      const q0 = stoneB.v(p(a0, -0.5), nw, 0, 0, g), q1 = stoneB.v(p(a1, -0.5), nw, 2.5, 0, g), q2 = stoneB.v(p(a1, 0.9), nw, 2.5, 1.4, g), q3 = stoneB.v(p(a0, 0.9), nw, 0, 1.4, g);
      stoneB.quad(q0, q1, q2, q3);
    }
    // door and a small window facing the road
    const nwF = NR(0, 0, 1), dz = rb * 0.92 + 0.05, white4 = [1, 1, 1];
    const dq = [winB.v(W(-0.55, 0.3, dz), nwF, 0.751, 0, white4), winB.v(W(0.55, 0.3, dz), nwF, 0.999, 0, white4), winB.v(W(0.55, 2.4, dz), nwF, 0.999, 1, white4), winB.v(W(-0.55, 2.4, dz), nwF, 0.751, 1, white4)];
    winB.quad(...dq);
    // four lattice sails on a hub in front of the cap, frozen at a jaunty angle
    const hub = [0, h0 - 0.4, rt2 + 0.9], ang0 = 0.35 + vi;
    for (let k = 0; k < 4; k++) {
      const a = ang0 + k * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a), L = 8.2, wd = 1.25;
      const along = [ca, sa], across = [-sa, ca];
      const P = (t, u, zz) => W(hub[0] + along[0] * t + across[0] * u, hub[1] + along[1] * t + across[1] * u, hub[2] + zz);
      const n = NR(0, 0, 1);
      // stock (beam)
      const b0 = wallB.v(P(0, -0.09, 0.08), n, 0, 0, dark), b1 = wallB.v(P(L, -0.09, 0.08), n, L / 1.2, 0, dark), b2 = wallB.v(P(L, 0.09, 0.08), n, L / 1.2, 0.15, dark), b3 = wallB.v(P(0, 0.09, 0.08), n, 0, 0.15, dark);
      wallB.quad(b0, b1, b2, b3);
      // lattice: rails and cross bars
      for (const u of [0.12, wd]) { const r0 = wallB.v(P(1.6, u, 0.1), n, 0, 0, white), r1 = wallB.v(P(L, u, 0.1), n, 5, 0, white), r2 = wallB.v(P(L, u + 0.07, 0.1), n, 5, 0.06, white), r3 = wallB.v(P(1.6, u + 0.07, 0.1), n, 0, 0.06, white); wallB.quad(r0, r1, r2, r3); }
      for (let t = 1.6; t <= L; t += 0.55) { const r0 = wallB.v(P(t, 0.12, 0.1), n, 0, 0, white), r1 = wallB.v(P(t + 0.06, 0.12, 0.1), n, 0.05, 0, white), r2 = wallB.v(P(t + 0.06, wd + 0.07, 0.1), n, 0.05, 1, white), r3 = wallB.v(P(t, wd + 0.07, 0.1), n, 0, 1, white); wallB.quad(r0, r1, r2, r3); }
    }
  });


  // ---------- village name signs at both ends and a bus shelter in the middle ----------
  const VNAMES = ['Kuusiku', 'Männiku', 'Soodla', 'Lepiku', 'Kivisaare', 'Tammiku'];
  const signGroup = [];
  const frame = (x, y, z, rot) => {
    const c = Math.cos(rot), s2 = Math.sin(rot);
    const W = (lx, ly, lz) => [x + lx * c + lz * s2, y + ly, z - lx * s2 + lz * c];
    const NR = (nx, ny, nz) => [nx * c + nz * s2, ny, -nx * s2 + nz * c];
    const box = (B, cx, y0, cz, sx, sy, sz, col, tile = 1.2) => {
      const x0 = cx - sx / 2, x1 = cx + sx / 2, z0 = cz - sz / 2, z1 = cz + sz / 2, y1 = y0 + sy;
      const face = (p0, p1, p2, p3, n, uw, vh) => { const nw = NR(...n); const a = B.v(W(...p0), nw, 0, 0, col), b = B.v(W(...p1), nw, uw / tile, 0, col), cc = B.v(W(...p2), nw, uw / tile, vh / tile, col), dd = B.v(W(...p3), nw, 0, vh / tile, col); B.quad(a, b, cc, dd); };
      face([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], sx, sy);
      face([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], sx, sy);
      face([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], sz, sy);
      face([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], sz, sy);
      face([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], sx, sz);
    };
    return { W, NR, box };
  };
  const { rx: RX, rz: RZ, tx: TX, tz: TZ, ry: RY } = world.road, MM = world.M, HW = world.halfW;
  world.villages.forEach((v, vi) => {
    const i0 = Math.round(v.s / world.DS) % MM;
    // name signs, one at each end, on the right-hand verge facing oncoming cars
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
    const g = cv.getContext('2d');
    g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#111'; g.lineWidth = 10; g.strokeRect(10, 10, 492, 108);
    g.fillStyle = '#111'; g.font = 'bold 74px "Arial Narrow","Roboto Condensed",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((v.name || VNAMES[vi % VNAMES.length]).toUpperCase(), 256, 68);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const smat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.1 });
    for (const dir of [1, -1]) {
      const i = (i0 - dir * 60 + MM * 4) % MM, fx = TX[i] * dir, fz = TZ[i] * dir; // travel direction
      const rxn = fz, rzn = -fx; // right-hand side
      const x = RX[i] - rxn * (HW + 1.8), z = RZ[i] - rzn * (HW + 1.8), y = world.heightAt(x, z);
      const yaw = Math.atan2(-fx, -fz);
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.43), smat);
      plate.position.set(x, y + 1.95, z); plate.rotation.y = yaw; signGroup.push(plate);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.43), new THREE.MeshStandardMaterial({ color: 0x8a8e92, roughness: 0.5, metalness: 0.4 }));
      back.position.set(x - fx * 0.01, y + 1.95, z - fz * 0.01); back.rotation.y = yaw + Math.PI; signGroup.push(back);
      const F = frame(x, y, z, yaw);
      for (const px of [-0.6, 0.6]) F.box(metalB, px, -0.3, -0.03, 0.06, 2.45, 0.06, lin(0x9aa0a6), 1.5);
    }
    // bus shelter with a bench and the blue stop sign
    {
      const i = (i0 + 12) % MM, nx = -TZ[i], nz = TX[i];
      const x = RX[i] + nx * (HW + 3.4), z = RZ[i] + nz * (HW + 3.4), y = world.heightAt(x, z);
      const F = frame(x, y - 0.05, z, Math.atan2(nx, nz) + Math.PI);
      const wood = lin(0x8c6a48), roof = lin(0x4a4f55);
      box0(F, stoneB, 0, -0.4, 0, 3.4, 0.5, 1.9, lin(0x8a8680));
      F.box(wallB, 0, 0.1, 0.85, 3.2, 2.2, 0.08, wood); // back wall
      for (const sx of [-1.6, 1.6]) F.box(wallB, sx, 0.1, 0.25, 0.08, 2.2, 1.3, wood);
      F.box(metalB, 0, 2.3, 0.25, 3.5, 0.08, 1.8, roof, 1.5);
      F.box(wallB, 0, 0.5, 0.6, 2.6, 0.06, 0.38, wood); // bench seat
      for (const sx of [-1.1, 1.1]) F.box(wallB, sx, 0.1, 0.6, 0.06, 0.4, 0.3, wood);
      F.box(metalB, 2.3, -0.3, -0.5, 0.05, 2.6, 0.05, lin(0x9aa0a6), 1.5);
      const bs = document.createElement('canvas'); bs.width = bs.height = 128; const bg = bs.getContext('2d');
      bg.fillStyle = '#1f5fb0'; bg.fillRect(0, 0, 128, 128); bg.fillStyle = '#ffd400'; bg.fillRect(14, 14, 100, 100); bg.fillStyle = '#111'; bg.font = 'bold 64px Arial'; bg.textAlign = 'center'; bg.textBaseline = 'middle'; bg.fillText('A', 64, 68);
      const bt = new THREE.CanvasTexture(bs); bt.colorSpace = THREE.SRGBColorSpace;
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshStandardMaterial({ map: bt, roughness: 0.5, side: THREE.DoubleSide }));
      const p = F.W(2.3, 2.15, -0.53); sign.position.set(p[0], p[1], p[2]); sign.rotation.y = Math.atan2(nx, nz) + Math.PI; signGroup.push(sign);
    }
  });
  function box0(F, B, cx, y0, cz, sx, sy, sz, col) { F.box(B, cx, y0, cz, sx, sy, sz, col, 1.0); }

  const group = new THREE.Group();
  const add = (B, mat, cast) => { if (B.empty) return; const m = new THREE.Mesh(B.build(), mat); m.castShadow = cast; m.receiveShadow = true; group.add(m); };
  for (const m of signGroup) { m.castShadow = true; group.add(m); }
  let lite = null;
  if (!lod) { add(wallB, wallMat, true); add(tileB, tileMat, true); add(metalB, metalMat, true); add(stoneB, stoneMat, true); add(winB, winMat, false); add(plasterB, plasterMat, true); add(stripB, stripMat, false); }
  else { // full = plain + small parts (near the camera), lite = plain only (far); both share the plain geometry
    lite = new THREE.Group();
    for (const [B, D, mat, cast] of [[wallB, wallD, wallMat, true], [tileB, tileD, tileMat, true], [metalB, metalD, metalMat, true], [stoneB, stoneD, stoneMat, true], [winB, winD, winMat, false], [plasterB, plasterD, plasterMat, true], [stripB, stripB, stripMat, false]]) {
      const gb = B.empty ? null : B.build(), gd = D.empty ? null : D.build(), full = gb && gd ? joinGeometries([gb, gd]) : gb || gd;
      if (full) { const m = new THREE.Mesh(full, mat); m.castShadow = cast; m.receiveShadow = true; group.add(m); }
      if (gb) { const m = new THREE.Mesh(gb, mat); m.castShadow = cast; m.receiveShadow = true; lite.add(m); }
    }
  }

  return {
    group, lite,
    mats: [wallMat, tileMat, metalMat, stoneMat, winMat, plasterMat, stripMat],
    setNight(night) { winMat.emissiveIntensity = stripMat.emissiveIntensity = Math.max(0, night - 0.25) * 2.4; },
  };
}
