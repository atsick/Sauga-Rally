// (step 32) the service-park questions: unfixed damage that fits in the time left, and tyres that no longer suit a turning forecast.
// node test/svcask.mjs outPrefix (weather forced sunny for SS1, the SS2 forecast set to rain)
// node test/rivals.mjs outPrefix
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/rv'] = process.argv.slice(2);
const html = fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 720 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) logs.push(m.text().slice(0, 200)); });
await page.evaluateOnNewDocument(() => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.clear(); localStorage.setItem('rally_driver', 'Ats'); } } catch (e) { /* */ } });
const loaded = () => page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), key = async (k, ms = 700) => { await page.keyboard.press(k); await wait(ms); };
const R = {};
await page.goto('file://' + html + '?q=low&police=0&traffic=0&weather=sun'); await loaded(); await wait(1500);
await page.evaluate(() => window.__game.rally.startRally()); await wait(1200);
await Promise.all([page.waitForNavigation({ timeout: 900000 }), key('Enter', 0)]); await loaded(); await wait(1500); // summer > SS1 reloads > car page
await key('Enter', 1200); // > service (SS1)
await key('Enter', 1200); // > start line
R.order = await page.evaluate(() => window.__game.rally.startOrder());
await key('Enter', 300); // countdown
await page.waitForFunction(() => window.__game.rally.state === 'count', { timeout: 60000, polling: 100 });
await page.keyboard.down('Space'); await page.keyboard.down('ArrowUp'); await wait(2500);
R.revHeld = await page.evaluate(() => { const r = window.__game.rally.rev; return r && Math.round(r.rpm); });
R.movedOnHandbrake = await page.evaluate(() => window.__game.car.speed);
await page.keyboard.up('Space');
await page.waitForFunction(() => window.__game.rally.state === 'run', { timeout: 300000, polling: 100 });
await wait(6000); await page.keyboard.up('ArrowUp');
R.bubbles = await page.evaluate(() => [...document.querySelectorAll('#rallyBar [data-rvs] > div')].filter((e) => e.style.display === 'block').length);
await page.screenshot({ path: out + '_1run.jpg', type: 'jpeg', quality: 85 });
R.t0 = await page.evaluate(() => window.__game.rally.time);
await page.evaluate(() => { const c = window.__game.car; c.applyDamage(0.22, 1.2, 0.3, 0.3, 1, 9); c.applyDamage(0.2, -0.2, -0.9, -1, 0, 7); });
await key('KeyR', 800);
R.afterR = await page.evaluate(() => window.__game.rally.time);
await page.evaluate(() => { const g = window.__game, W = g.world, Rd = W.road, s = W.stage.finishS - 35, i = Math.round(s / W.DS); g.car.reset(Rd.rx[i], Rd.rz[i], Math.atan2(-Rd.tx[i], -Rd.tz[i])); });
await page.keyboard.down('ArrowUp');
try { await page.waitForFunction(() => window.__game.rally.state === 'done', { timeout: 240000, polling: 100 }); } catch (e) { console.log('NOT DONE', await page.evaluate(() => JSON.stringify({ st: window.__game.rally.state, prog: window.__game.rally.progress, L: window.__game.world.stage.finishS, sp: window.__game.car.speed, px: window.__game.car.px, eh: window.__game.car.engineHealth }))); throw e; }
await page.keyboard.up('ArrowUp');
await wait(500); await page.screenshot({ path: out + '_2finish.jpg', type: 'jpeg', quality: 85 });
await page.waitForFunction(() => window.__game.rally.resultsShown, { timeout: 120000, polling: 200 }); await wait(500);
await page.screenshot({ path: out + '_3results.jpg', type: 'jpeg', quality: 85 });
R.results = await page.evaluate(() => document.getElementById('rallyCard').innerText.slice(0, 900));
await key('Enter', 800); // name
if (await page.evaluate(() => window.__game.rally.state === 'done')) await key('Enter', 1500); // > service park
R.dmgBefore = await page.evaluate(() => JSON.stringify(window.__game.car.dmg));
R.items = await page.evaluate(() => [...document.querySelectorAll('[data-fix]')].map((b) => b.innerText.replace(/\s+/g, ' ')));
R.lastWx = await page.evaluate(() => { const e = window.__game.rally.event; e.wx = { start: 'rain', rainK: 0.9, alt: null, p: 0 }; e.wxFor = e.next; e.legs[e.legs.length - 1].wx = 'sun'; return e.legs[e.legs.length - 1].wx + ' tyre ' + e.tyre; });
await page.evaluate(() => window.__game.rally.go('service')); await wait(800);
await key('Enter', 900); // > the repairs question
R.ask1 = await page.evaluate(() => { const b = document.querySelector('[data-ask]'); return b ? b.closest('div[style*="fixed"]').innerText.replace(/\s+/g, ' ') : null; });
await page.screenshot({ path: out + '_ask1.jpg', type: 'jpeg', quality: 85 });
await key('Enter', 900); // fix these and go > the tyres question
R.chosen = await page.evaluate(() => [...document.querySelectorAll('[data-fix]')].filter((b) => /#f2c14e|242, 193, 78/.test(b.getAttribute('style'))).length);
R.ask2 = await page.evaluate(() => { const b = document.querySelector('[data-ask]'); return b ? b.closest('div[style*="fixed"]').innerText.replace(/\s+/g, ' ') : null; });
await page.screenshot({ path: out + '_ask2.jpg', type: 'jpeg', quality: 85 });
await Promise.all([page.waitForNavigation({ timeout: 900000 }), key('Enter', 0)]); await loaded(); await wait(2000); // fit and go > SS2 loads
R.after = await page.evaluate(() => ({ page: window.__game.rally.page, stage: window.__game.world.stage.short, tyre: window.__game.tyre, svc: window.__game.rally.event.svc, dmg: JSON.stringify(window.__game.car.dmg) }));
R.logs = logs;
console.log(JSON.stringify(R, null, 1));
await browser.close();
