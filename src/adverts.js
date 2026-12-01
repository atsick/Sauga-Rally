// The made-up local companies (Ats's list, his spelling and wording, all fictional) and the painter that draws their boards,
// banners and wall signs onto a canvas. Used by stagefx.js (roadside boards in the one sign atlas), garage.js (the service-park banners)
// and carglb.js (the stickers). Text is drawn with canvas fillText, so õ ä ö ü come from the system font (Arial / Georgia have them).

export const ADS = {
  // roadside boards (name + slogan). style: wood = old painted plank board, ply = plywood sign at a farm gate, print = newer printed
  // board, warn = a yellow warning-style board
  sillaehitus: { name: 'TOHVRI SILLAEHITUS', slogan: 'Sild nagu sild. Seni on kandnud.', style: 'wood', bg: '#2d5a86', fg: '#f1ece0', wear: 0.8 },
  summuti: { name: 'SUURE-JAANI SUMMUTI', slogan: 'Kõlab nagu kirikuorel. Ainult valjemini.', style: 'print', bg: '#161616', fg: '#f2c230', ac: '#e8e6de', wear: 0.15 },
  moisamotor: { name: 'OLUSTVERE MÕISAMOTOR', slogan: 'Mõisniku kvaliteet, moonaka hind.', style: 'wood', bg: '#6a2420', fg: '#efe2c0', wear: 0.6 },
  saeveski: { name: 'KÕIDAMA SAEVESKI', slogan: 'Saeme kõike. Ka oksa, millel istume.', style: 'ply', fg: '#7a1f14', wear: 0.5 },
  uuskruus: { name: 'UUS KRUUS', slogan: 'Tolm on hinna sees.', style: 'print', bg: '#ebe6d8', fg: '#3a3328', ac: '#c8822e', wear: 0.35 },
  kartul: { name: 'URU KARTUL', slogan: 'Kartul ei küsi, kui kiiresti sa sõitsid.', style: 'ply', fg: '#2a2820', wear: 0.7 },
  veetorn: { name: 'TOHVRI VEETORN', slogan: 'Vesi tuleb ülevalt. Arve ka.', style: 'wood', bg: '#e6e2d4', fg: '#1f4f8a', wear: 0.9 },
  podrakindlustus: { name: 'REEGOLDI PÕDRAKINDLUSTUS', slogan: 'Põder ei tea, mis on pidur. Meie teame.', style: 'warn', wear: 0.3 },
  lembitu: { name: 'LEMBITU TURVA', slogan: 'Kaitseme Lõhaveret aastast 1211. Enamasti edukalt.', style: 'print', bg: '#1c2a3a', fg: '#ffffff', ac: '#c8a03a', wear: 0.2 },
  vastemoisa: { name: 'VASTEMÕISA VASTUTUS OÜ', slogan: 'Võtame vastutuse. Homme.', style: 'print', bg: '#f4f2ea', fg: '#1b3d99', ac: '#1b3d99', wear: 0.1 },
  kraaviabi: { name: 'LÕHAVERE KRAAVIABI', slogan: 'Kraavist välja 24/7. Kraavi sisse ka.', style: 'wood', bg: '#e39a1c', fg: '#141414', wear: 0.55 },
  saun: { name: 'SAUGA SAUN', slogan: '', style: 'wood', bg: '#7a4a2a', fg: '#f4e6c8', wear: 0.4, steam: true },
  // garage banners (name + slogan)
  rehvivahetus: { name: 'Tohvri Rehvivahetus', slogan: 'Kiirem, kui Kildul', style: 'vinyl', bg: '#141414', fg: '#ffffff', ac: '#e8b21c' },
  pank: { name: 'Mulgi Pank', slogan: 'Laenu me ei anna. Sellepärast meil raha ongi.', style: 'vinyl', bg: '#0f5a3a', fg: '#ffffff', ac: '#d8c070' },
  kraaviabiG: { name: 'LÕHAVERE KRAAVIABI', slogan: 'Kraavist välja 24/7. Kraavi sisse ka.', style: 'vinyl', bg: '#e39a1c', fg: '#141414', ac: '#141414' },
  lembituG: { name: 'LEMBITU TURVA', slogan: 'Kaitseme Lõhaveret aastast 1211. Enamasti edukalt.', style: 'vinyl', bg: '#1c2a3a', fg: '#ffffff', ac: '#c8a03a' },
  vastemoisaG: { name: 'VASTEMÕISA VASTUTUS OÜ', slogan: 'Võtame vastutuse. Homme.', style: 'vinyl', bg: '#f4f2ea', fg: '#1b3d99', ac: '#c8102e' },
  saeveskiG: { name: 'KÕIDAMA SAEVESKI', slogan: 'Saeme kõike. Ka oksa, millel istume.', style: 'ply', fg: '#7a1f14', wear: 0.25 },
  podrakindlustusG: { name: 'REEGOLDI PÕDRAKINDLUSTUS', slogan: 'Põder ei tea, mis on pidur. Meie teame.', style: 'vinyl', bg: '#f2c230', fg: '#141414', ac: '#141414', moose: true },
  saunG: { name: 'SAUGA SAUN', slogan: '', style: 'wood', bg: '#7a4a2a', fg: '#f4e6c8', wear: 0.3, steam: true },
  // banners with the name only (fence tape banners, the start / finish arches)
  pankB: { name: 'Mulgi Pank', style: 'banner', bg: '#0f5a3a', fg: '#ffffff', ac: '#d8c070' },
  uruB: { name: 'RAADIO URU', style: 'banner', bg: '#c8102e', fg: '#ffffff', ac: '#ffffff' },
  raudnaB: { name: 'Raudna Oil', style: 'banner', bg: '#141414', fg: '#f2c230', ac: '#c8102e' },
};

let sd = 7;
const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;

// write `text` centred at (x, y), shrunk to fit maxW; returns the size used
export function fitText(g, text, x, y, maxW, px, font) {
  let s = px; g.font = font.replace('#', s);
  const w = g.measureText(text).width; if (w > maxW) { s = Math.floor(px * maxW / w); g.font = font.replace('#', s); }
  g.fillText(text, x, y); return s;
}
// split a slogan into at most `n` lines that fit maxW at size px
function wrap(g, text, maxW, n) {
  const words = text.split(' '), out = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; }
  if (cur) out.push(cur);
  while (out.length > n) { const last = out.pop(); out[out.length - 1] += ' ' + last; }
  return out;
}
const SANS = '900 #px "Arial Black","Arial Bold",Arial,sans-serif', NARROW = 'bold #px "Arial Narrow","Roboto Condensed",Arial,sans-serif';
const SERIF = 'bold #px Georgia,"Times New Roman",serif', ITAL = 'italic bold #px Georgia,"Times New Roman",serif', SLOG = 'bold #px Arial,sans-serif';

// a little moose in a red-rimmed triangle (the warning-board look), centred at (cx, cy), height h
function moose(g, cx, cy, h, tri) {
  g.save(); g.translate(cx, cy);
  if (tri) { g.fillStyle = '#c8102e'; g.beginPath(); g.moveTo(0, -h * 0.55); g.lineTo(h * 0.6, h * 0.45); g.lineTo(-h * 0.6, h * 0.45); g.closePath(); g.fill(); g.fillStyle = '#f7f3e6'; g.beginPath(); g.moveTo(0, -h * 0.36); g.lineTo(h * 0.44, h * 0.35); g.lineTo(-h * 0.44, h * 0.35); g.closePath(); g.fill(); }
  const k = h / 100; g.scale(k, k); g.translate(0, 12); g.fillStyle = '#111';
  g.beginPath(); g.ellipse(0, 0, 22, 10, 0, 0, Math.PI * 2); g.fill(); // body
  for (const x of [-16, -9, 11, 18]) g.fillRect(x, 4, 3.4, 18); // legs
  g.beginPath(); g.moveTo(-18, -4); g.lineTo(-28, -14); g.lineTo(-36, -12); g.lineTo(-38, -6); g.lineTo(-30, -6); g.lineTo(-22, 2); g.closePath(); g.fill(); // neck and head
  g.fillRect(-30, -22, 3, 9); g.fillRect(-36, -24, 12, 3); g.fillRect(-27, -26, 3, 5); g.fillRect(-35, -28, 3, 5); // antlers
  g.restore();
}
function steam(g, cx, cy, h, col) {
  g.save(); g.strokeStyle = col; g.lineWidth = h * 0.07; g.lineCap = 'round';
  for (const o of [-0.25, 0, 0.25]) { g.beginPath(); for (let t = 0; t <= 1.001; t += 0.1) { const x = cx + o * h + Math.sin(t * 6.3) * h * 0.06, y = cy + h * 0.4 - t * h * 0.8; t ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  g.restore();
}
// weather a painted surface: faded patches, flakes where the paint came off, dirt rising from the bottom edge
function weather(g, x, y, w, h, k, flake) {
  if (!(k > 0)) return;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  for (let i = 0; i < 8 * k; i++) { const px = x + rnd() * w, py = y + rnd() * h, r = h * (0.15 + rnd() * 0.3), f = g.createRadialGradient(px, py, 0, px, py, r); f.addColorStop(0, `rgba(255,250,235,${0.1 * k})`); f.addColorStop(1, 'rgba(255,250,235,0)'); g.fillStyle = f; g.fillRect(px - r, py - r, 2 * r, 2 * r); } // sun-faded
  for (let i = 0; i < 90 * k; i++) { g.fillStyle = flake || `rgba(120,96,70,${0.35 + rnd() * 0.4})`; const fw = 1.5 + rnd() * 7 * k, fh = 1 + rnd() * 4; g.fillRect(x + rnd() * w, y + rnd() * h, fw, fh); }
  const d = g.createLinearGradient(0, y + h * 0.55, 0, y + h); d.addColorStop(0, 'rgba(70,56,38,0)'); d.addColorStop(1, `rgba(70,56,38,${0.25 + 0.4 * k})`); g.fillStyle = d; g.fillRect(x, y, w, h);
  if (!flake) for (let i = 0; i < 6 * k; i++) { const sx = x + rnd() * w; const s = g.createLinearGradient(0, y, 0, y + h); s.addColorStop(0, 'rgba(110,60,25,0.45)'); s.addColorStop(1, 'rgba(110,60,25,0)'); g.fillStyle = s; g.fillRect(sx, y + rnd() * h * 0.3, 2 + rnd() * 3, h * (0.2 + rnd() * 0.4)); } // rust from the nails
  g.restore();
}

// draw advert `key` into the rectangle (x, y, w, h) of the 2d context g
export function drawAd(g, key, x, y, w, h) {
  const A = ADS[key]; sd = 11 + key.length * 131 + key.charCodeAt(0) * 7;
  g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
  const cx = x + w / 2, pad = Math.round(h * 0.07);
  if (A.style === 'wood') {
    g.fillStyle = '#8a7558'; g.fillRect(x, y, w, h); // bare planks behind the paint
    const planks = 4, ph = h / planks;
    g.fillStyle = A.bg; g.fillRect(x + pad * 0.4, y + pad * 0.4, w - pad * 0.8, h - pad * 0.8);
    for (let k = 1; k < planks; k++) { g.fillStyle = 'rgba(30,22,14,0.55)'; g.fillRect(x, y + k * ph - 1.5, w, 3); }
    for (let k = 0; k < planks; k++) for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(40,28,16,${0.05 + rnd() * 0.06})`; g.fillRect(x, y + k * ph + rnd() * ph, w, 1 + rnd() * 1.5); } // grain through the paint
    g.strokeStyle = A.fg; g.lineWidth = h * 0.025; g.strokeRect(x + pad * 1.1, y + pad * 1.1, w - pad * 2.2, h - pad * 2.2);
    g.fillStyle = A.fg;
    const nameY = A.slogan ? y + h * 0.36 : y + h * 0.5;
    if (A.steam) { steam(g, x + w * 0.14, y + h * 0.5, h * 0.55, A.fg); fitText(g, A.name, x + w * 0.6, nameY, w * 0.62, h * 0.32, SERIF); }
    else fitText(g, A.name, cx, nameY, w - pad * 4, h * (A.slogan ? 0.27 : 0.34), SERIF);
    if (A.slogan) { g.font = ITAL.replace('#', Math.round(h * 0.13)); const L = wrap(g, A.slogan, w - pad * 5, 2); L.forEach((t, k) => fitText(g, t, cx, y + h * (L.length > 1 ? 0.64 + k * 0.15 : 0.7), w - pad * 5, h * 0.13, ITAL)); }
    weather(g, x, y, w, h, A.wear);
    for (const [nx, ny] of [[0.05, 0.12], [0.95, 0.12], [0.05, 0.88], [0.95, 0.88]]) { g.fillStyle = '#3a3a36'; g.beginPath(); g.arc(x + w * nx, y + h * ny, h * 0.018, 0, Math.PI * 2); g.fill(); }
  } else if (A.style === 'ply') {
    g.fillStyle = '#c9a774'; g.fillRect(x, y, w, h); // plywood
    for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(${120 + rnd() * 40},${80 + rnd() * 30},40,${0.12 + rnd() * 0.15})`; g.lineWidth = 1 + rnd() * 2; g.beginPath(); const yy = y + rnd() * h; g.moveTo(x, yy); g.bezierCurveTo(x + w * 0.3, yy + (rnd() - 0.5) * 20, x + w * 0.7, yy + (rnd() - 0.5) * 20, x + w, yy + (rnd() - 0.5) * 10); g.stroke(); }
    for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(110,70,30,0.35)'; g.beginPath(); g.ellipse(x + rnd() * w, y + rnd() * h, 6 + rnd() * 8, 3 + rnd() * 4, 0, 0, Math.PI * 2); g.fill(); } // knots
    g.fillStyle = A.fg; g.save(); g.translate(cx, y + h * 0.36); g.rotate(-0.025); fitText(g, A.name, 0, 0, w - pad * 3, h * 0.27, SANS); g.restore();
    if (A.slogan) { g.font = SLOG.replace('#', Math.round(h * 0.12)); const L = wrap(g, A.slogan, w - pad * 4, 2); g.fillStyle = '#222'; L.forEach((t, k) => fitText(g, t, cx, y + h * (L.length > 1 ? 0.66 + k * 0.15 : 0.7), w - pad * 4, h * 0.12, SLOG)); }
    weather(g, x, y, w, h, A.wear * 0.7, 'rgba(90,70,40,0.25)');
  } else if (A.style === 'warn') {
    g.fillStyle = '#f2c230'; g.fillRect(x, y, w, h); g.strokeStyle = '#141414'; g.lineWidth = h * 0.05; g.strokeRect(x + h * 0.05, y + h * 0.05, w - h * 0.1, h - h * 0.1);
    moose(g, x + h * 0.42, y + h * 0.5, h * 0.56, true);
    g.fillStyle = '#141414'; const tw = w - h * 0.85, tc = x + h * 0.78 + tw / 2;
    A.name.split(' ').forEach((t, k) => fitText(g, t, tc, y + h * (0.22 + k * 0.18), tw - h * 0.1, h * 0.18, SANS));
    g.font = SLOG.replace('#', Math.round(h * 0.115)); const L = wrap(g, A.slogan, tw - h * 0.12, 3);
    L.forEach((t, k) => fitText(g, t, tc, y + h * (0.56 + k * 0.13), tw - h * 0.12, h * 0.115, SLOG));
    weather(g, x, y, w, h, A.wear, 'rgba(60,50,30,0.3)');
  } else if (A.style === 'print' || A.style === 'vinyl') {
    g.fillStyle = A.bg; g.fillRect(x, y, w, h);
    g.fillStyle = A.ac; g.fillRect(x, y + h * 0.9, w, h * 0.1); g.fillRect(x, y, w, h * 0.035); // a band along the bottom and a thin one at the top
    if (A.moose) moose(g, x + h * 0.5, y + h * 0.48, h * 0.62, false);
    const tx = A.moose ? x + h * 0.95 + (w - h * 0.95) / 2 : cx, tw = A.moose ? w - h * 1.1 : w - pad * 3;
    g.fillStyle = A.fg; fitText(g, A.name, tx, y + h * (A.slogan ? 0.34 : 0.48), tw, h * (A.slogan ? 0.28 : 0.38), SANS);
    if (A.slogan) { g.font = SLOG.replace('#', Math.round(h * 0.13)); const L = wrap(g, A.slogan, tw, 2); g.fillStyle = A.style === 'vinyl' ? A.fg : A.ac; L.forEach((t, k) => fitText(g, t, tx, y + h * (L.length > 1 ? 0.6 + k * 0.15 : 0.66), tw, h * 0.13, SLOG)); }
    if (A.style === 'vinyl') { for (const nx of [0.025, 0.975]) for (const ny of [0.08, 0.92]) { g.fillStyle = '#d8d8d0'; g.beginPath(); g.arc(x + w * nx, y + h * ny, h * 0.022, 0, Math.PI * 2); g.fill(); g.fillStyle = '#555'; g.beginPath(); g.arc(x + w * nx, y + h * ny, h * 0.011, 0, Math.PI * 2); g.fill(); } } // eyelets
    weather(g, x, y, w, h, A.wear || 0.05, 'rgba(255,255,255,0.18)');
  } else if (A.style === 'banner') {
    g.fillStyle = A.bg; g.fillRect(x, y, w, h);
    g.fillStyle = A.ac; for (let k = 0; k < 2; k++) g.fillRect(x, y + (k ? h * 0.88 : 0), w, h * 0.12);
    g.fillStyle = A.fg; fitText(g, A.name, cx, y + h * 0.52, w * 0.9, h * 0.6, SANS);
  }
  g.restore();
}
