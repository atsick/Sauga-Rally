// (step 31) the sounds run without errors: audio started by a click, the car driven over SS1's jumps and past its crowds, lifts and gears;
// counts the one-shot sounds made (sources started) per second. node test/soundtest.mjs [stage] [car]
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [stage = '0', carId = 'ridgeN'] = process.argv.slice(2);
const html = fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage(); await page.setViewport({ width: 480, height: 270 });
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errs.push(m.text().slice(0, 200)); });
await page.evaluateOnNewDocument((car) => {
  try { localStorage.setItem('rally_body', car); } catch (e) { /* */ }
  window.__snd = { osc: 0, buf: 0 };
  const P = (window.AudioContext || window.webkitAudioContext).prototype, o = P.createOscillator, b = P.createBufferSource;
  P.createOscillator = function () { window.__snd.osc++; return o.call(this); }; P.createBufferSource = function () { window.__snd.buf++; return b.call(this); };
}, carId);
await page.goto('file://' + html + '?q=low&stage=' + stage + '&weather=sun&police=0&traffic=0');
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
await page.mouse.click(5, 5);
await page.evaluate(() => window.__game.rally.start()); await page.waitForFunction(() => window.__game.rally.state === 'run', { timeout: 300000, polling: 200 });
const base = await page.evaluate(() => ({ ...window.__snd }));
const t0 = Date.now(); let crowdMax = 0, airN = 0;
for (const J of await page.evaluate(() => window.__game.world.jumps.map((j) => j.s))) {
  await page.evaluate((s) => { const g = window.__game, W = g.world; g.teleport((s - 120) / (W.M * W.DS), 115); window.__input.up = true; }, J);
  for (let k = 0; k < 16; k++) { await new Promise((r) => setTimeout(r, 300)); crowdMax = Math.max(crowdMax, await page.evaluate(() => window.__game.crowdSound.k)); airN += await page.evaluate(() => (window.__game.car.airborne ? 1 : 0)); if (k % 5 === 4) await page.evaluate(() => { window.__input.up = !window.__input.up; }); }
  await page.evaluate(() => { window.__input.up = false; });
}
const n = await page.evaluate(() => ({ ...window.__snd, hour: window.__game.sc ? window.__game.sc.state.hour : null, body: localStorage.getItem('rally_body') }));
const sec = (Date.now() - t0) / 1000;
console.log(JSON.stringify({ car: n.body, hour: n.hour, sec: +sec.toFixed(1), oscPerSec: +((n.osc - base.osc) / sec).toFixed(1), bufPerSec: +((n.buf - base.buf) / sec).toFixed(1), crowdMax: +crowdMax.toFixed(2), airSamples: airN, errors: errs }));
// every one-shot by hand
console.log(await page.evaluate(() => { const a = window.__game.audio; try { for (const k of [0, 1, 2, 3, 4]) a.impact(15, k); for (const n of ['glassF', 'lightL', 'bumperR', 'mirrorL', 'doorL', 'hood']) a.part(n, 2); a.beep(false); a.beep(true); a.cheer(1, 3); for (const id of ['ridgeN', 'cubN', 'sapphireN', 'trioN', 'solarN', 'savannaN']) { a.setCar(id, 7000); a.update({ rpm: 6900, thr: 1, speed: 30, skid: 0.5, skidSurf: 1, rough: 0.03, gear: 3, eh: 0.5, dmg: 0.5, air: false, vy: 0, loose: 1, snow: false, wet: 0.6, rain: 0.5, hour: 7, windK: 1, crowd: 1, crowdPan: 0.5 }); a.update({ rpm: 6000, thr: 0, speed: 30, skid: 0, skidSurf: 1, rough: 0.03, gear: 4, eh: 0.5, dmg: 0.5, air: false, vy: 0, loose: 1, hour: 7, crowd: 1 }); } return 'one-shots ok ' + JSON.stringify(window.__snd); } catch (e) { return 'ERR ' + e.message; } }));
await browser.close();
