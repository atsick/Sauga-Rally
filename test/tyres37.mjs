// (step 37) headless, Low, a summer rally on SS1: the spare wheels at the service park (2 chosen) and on the start line; in the run a
// puncture on the rear right (made by hand), the HUD tyre panel, the car stopped -> the J prompt -> the wheel change (crew out, the wheel
// off, clock running on), the wheel back and one spare fewer; a wheel on the rim (sparks on tarmac); the finish with the 'Roadside' line;
// the service park before SS2 with the tyre jobs (worn set, the punctured wheel) and a new compound forcing a new set.
// node test/tyres37.mjs outPrefix
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/ty37'] = process.argv.slice(2);
const html = fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 720 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) logs.push(m.text().slice(0, 200)); });
await page.evaluateOnNewDocument(() => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.clear(); localStorage.setItem('rally_driver', 'Ats'); localStorage.setItem('rally_records_epoch', '2'); localStorage.setItem('rally_season', 'summer'); } } catch (e) { /* */ } });
const loaded = () => page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), key = async (k, ms = 900) => { await page.keyboard.press(k); await wait(ms); };
const R = {};
const put = (s, v) => page.evaluate((s, v) => { const g = window.__game, W = g.world, Rd = W.road, i = Math.round(s / W.DS); g.car.reset(Rd.rx[i], Rd.rz[i], Math.atan2(-Rd.tx[i], -Rd.tz[i])); g.car.vx = Rd.tx[i] * v; g.car.vz = Rd.tz[i] * v; for (const w of g.car.wheels) w.omega = v / g.car.P.wheelR; g.car.gear = v > 25 ? 5 : v > 12 ? 3 : 1; }, s, v);
const hop = async (s1, v) => { let p = await page.evaluate(() => window.__game.rally.progress); while (s1 - p > 700) { p += 600; await put(p, 20); await wait(4000); } await put(s1, v); };
const tyreState = () => page.evaluate(() => { const t = window.__game.tyres; return { T: t.T.map((x) => x.state + ' ' + x.air.toFixed(2) + ' w' + x.wear.toFixed(3)), spares: t.spares, left: t.sparesLeft, extraMass: window.__game.car.P.extraMass, change: t.change && { k: t.change.k, t: +t.change.t.toFixed(1), dur: +t.change.dur.toFixed(1) }, clock: +window.__game.rally.time.toFixed(1), msg: [...document.querySelectorAll('div')].filter((d) => d.style.bottom === '21%')[0]?.innerText.replace(/\s+/g, ' ') || '', hud: document.getElementById('tyreTxt').textContent }; });
await page.goto('file://' + html + '?q=low&police=0&traffic=0&weather=sun'); await loaded(); await wait(1500);
await page.evaluate(() => window.__game.rally.startRally()); await wait(1200);
await Promise.all([page.waitForNavigation({ timeout: 900000 }), key('Enter', 0)]); await loaded(); await wait(1500); // season > SS1 reloads > car
await key('Enter', 1500); // > service (SS1)
await key('Digit2', 1200);
R.svc1 = await page.evaluate(() => ({ page: window.__game.rally.page, spares: window.__game.rally.spares, cards: [...document.querySelectorAll('[data-spares]')].map((b) => b.innerText.replace(/\s+/g, ' ')), nextBottom: Math.round(document.querySelector('[data-next]').getBoundingClientRect().bottom) }));
await page.screenshot({ path: out + '_1service_spares.jpg', type: 'jpeg', quality: 84 });
await key('Enter', 1500); // > start line
R.grid = await page.evaluate(() => document.getElementById('rallyCard') ? '' : [...document.querySelectorAll('div')].map((d) => d.innerText).find((t) => /spare wheel/.test(t || ''))?.match(/[^\n]*spare wheel[^\n]*/)?.[0] || '');
await key('Enter', 300); // countdown
await page.waitForFunction(() => window.__game.rally.state === 'run', { timeout: 900000, polling: 500 });
R.atStart = await tyreState();
// a burst on the rear right at 70 km/h on the straight
await page.keyboard.down('ArrowUp'); await hop(2650, 19); await wait(2000);
await page.evaluate(() => { const t = window.__game.tyres; t.T[3].air = 0; t.T[3].state = 'flat'; t.T[3].rimAt = 3000; t.events.push({ type: 'puncture', k: 3, slow: false, why: 'test' }); t.apply(); });
await wait(6000);
R.flat = await tyreState();
await page.screenshot({ path: out + '_2flat_driving.jpg', type: 'jpeg', quality: 84 });
await page.screenshot({ path: out + '_2flat_hud.png', clip: { x: 860, y: 520, width: 420, height: 200 } });
await page.keyboard.up('ArrowUp');
await page.evaluate(() => { const c = window.__game.car; c.vx = c.vz = 0; for (const w of c.wheels) w.omega = 0; });
await page.keyboard.down('Space'); await wait(4000); await page.keyboard.up('Space'); await wait(2500);
R.stopped = await tyreState();
await page.screenshot({ path: out + '_3prompt.jpg', type: 'jpeg', quality: 84 });
const c0 = await page.evaluate(() => window.__game.rally.time);
await key('KeyJ', 1500);
R.changeStart = await tyreState();
await page.waitForFunction(() => { const c = window.__game.tyres.change; return !c || c.t > c.dur * 0.35; }, { timeout: 600000, polling: 300 });
await page.screenshot({ path: out + '_4change_mid.jpg', type: 'jpeg', quality: 84 });
await page.evaluate(() => window.__game.setCam(1)); await wait(2500);
await page.screenshot({ path: out + '_4change_mid_cam1.jpg', type: 'jpeg', quality: 84 });
await page.evaluate(() => window.__game.setCam(0));
R.changeMid = await tyreState();
await page.waitForFunction(() => !window.__game.tyres.change, { timeout: 600000, polling: 300 }); await wait(1500);
R.changed = await tyreState(); R.clockAdded = +(R.changed.clock - c0).toFixed(1);
await page.screenshot({ path: out + '_5changed.jpg', type: 'jpeg', quality: 84 });
// on the rim (front left) on tarmac
await page.keyboard.down('ArrowUp'); await hop(3300, 18); await wait(1500);
await page.evaluate(() => { const t = window.__game.tyres; t.T[0].air = 0; t.T[0].state = 'rim'; t.T[0].wear = 1.6; t.events.push({ type: 'rim', k: 0 }); t.apply(); });
await wait(5000);
R.rim = await tyreState();
await page.screenshot({ path: out + '_6rim.jpg', type: 'jpeg', quality: 84 });
// the finish
const F = await page.evaluate(() => window.__game.world.stage.finishS);
await hop(F - 40, 25); await page.waitForFunction(() => window.__game.rally.state === 'done', { timeout: 300000, polling: 200 }); await page.keyboard.up('ArrowUp');
await page.waitForFunction(() => window.__game.rally.resultsShown, { timeout: 300000, polling: 300 }); await wait(800);
R.results = await page.evaluate(() => (document.getElementById('rallyCard') || document.body).innerText.match(/Roadside[^\n]*/)?.[0] || [...document.querySelectorAll('div')].map((d) => d.innerText).find((t) => /Roadside/.test(t || ''))?.match(/Roadside[^\n]*/)?.[0] || 'none');
await page.screenshot({ path: out + '_7results.jpg', type: 'jpeg', quality: 84 });
for (let k = 0; k < 4 && await page.evaluate(() => window.__game.rally.state === 'done'); k++) await key('Enter', 1500); // name > service park
R.svc2 = await page.evaluate(() => ({ page: window.__game.rally.page, jobs: [...document.querySelectorAll('[data-fix]')].map((b) => b.innerText.replace(/\s+/g, ' ')) }));
await page.screenshot({ path: out + '_8service_tyres.jpg', type: 'jpeg', quality: 84 });
await key('ArrowRight', 1200); // another compound
R.svc2compound = await page.evaluate(() => [...document.querySelectorAll('[data-fix]')].map((b) => b.innerText.replace(/\s+/g, ' ')));
await page.evaluate(() => { const b = document.querySelector('[data-fix="tyres"]'); if (b) b.click(); }); await wait(800);
R.svc2forced = await page.evaluate(() => [...document.querySelectorAll('[data-fix]')].filter((b) => b.innerText.includes('✓')).map((b) => b.dataset.fix));
await page.screenshot({ path: out + '_9service_newset.jpg', type: 'jpeg', quality: 84 });
console.log(JSON.stringify(R, null, 1)); console.log('LOGS', JSON.stringify(logs));
await browser.close();
