// (step 30) the podium after a top-3 rally (a rally seeded to its last stage with fast times): node test/podium.mjs outPrefix
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/pod'] = process.argv.slice(2);
const html = fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 720 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) logs.push(m.text().slice(0, 200)); });
await page.evaluateOnNewDocument(() => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('rally_driver', 'Ats'); sessionStorage.setItem('rally_event_v1', JSON.stringify({ car: 'ridgeN', legs: [{ id: 'sauga1', t: 236 }, { id: 'sauga2', t: 326 }, { id: 'sauga3', t: 207 }], next: 3, season: 'summer', seed: 5, rv: [] })); sessionStorage.setItem('rally_page', 'grid'); } } catch (e) { /* */ } });
await page.goto('file://' + html + '?q=low&stage=3&police=0&traffic=0');
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const R = await page.evaluate(() => { const r = window.__game.rally, ev = r.event; for (let k = 0; k < 3; k++) ev.rv[k] = ev.rv[3].map((x) => Object.assign({}, x, { t: x.t ? x.t * [0.76, 1.05, 0.67][k] : x.t })); ev.legs.push({ id: 'sauga4', t: 309 }); ev.next = 4; const tot = r.totalsAfter(4); r.go('podium'); return { page: r.page, top: tot.slice(0, 4).map((x) => x.name + ' ' + x.t.toFixed(1)) }; });
await wait(9000); await page.screenshot({ path: out + '_1podium.jpg', type: 'jpeg', quality: 86 });
await wait(5000); await page.screenshot({ path: out + '_2podium.jpg', type: 'jpeg', quality: 86 });
await page.keyboard.press('Enter'); await wait(2500); await page.screenshot({ path: out + '_3final.jpg', type: 'jpeg', quality: 86 });
R.after = await page.evaluate(() => window.__game.rally.page);
console.log(JSON.stringify(R), JSON.stringify(logs)); await browser.close();
