// (28 Nov, step 26) pictures of the rally pages after the menu rework: rally + season, car + simple setup, service park (tyres), the
// single-stage start line. node test/menushots.mjs outPrefix [w] [h] [season]
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/ms', W = '1280', H = '720', SEASON = 'winter'] = process.argv.slice(2);
const html = fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', `--window-size=${W},${H}`] });
const page = await browser.newPage(); await page.setViewport({ width: Number(W), height: Number(H) });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message));
await page.evaluateOnNewDocument(() => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.clear(); localStorage.setItem('rally_driver', 'Ats'); } } catch (e) { /* */ } });
const loaded = () => page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), key = async (k, ms = 700) => { await page.keyboard.press(k); await wait(ms); };
await page.goto('file://' + html + '?q=low&police=0&traffic=0'); await loaded(); await wait(1500);
await page.evaluate(() => window.__game.rally.startRally()); await wait(1200);
if (SEASON === 'winter') await key('ArrowRight', 800);
await page.screenshot({ path: out + '_1season.jpg', type: 'jpeg', quality: 85 });
await Promise.all([page.waitForNavigation({ timeout: 900000 }), key('Enter', 0)]); await loaded(); await wait(1500);
await key('KeyT', 1200); await page.screenshot({ path: out + '_2car_setup.jpg', type: 'jpeg', quality: 85 });
const tune = await page.evaluate(() => [...document.querySelectorAll('#tune label span')].map((e) => e.textContent));
await page.evaluate(() => [...document.querySelectorAll('#tune button')].find((b) => b.textContent === 'Advanced').click()); await wait(600);
const adv = await page.evaluate(() => document.querySelectorAll('#tune label').length);
await page.evaluate(() => [...document.querySelectorAll('#tune button')].find((b) => b.textContent === 'Simple').click()); await wait(600);
await key('KeyT', 800); await key('Enter', 1500);
await page.screenshot({ path: out + '_3service.jpg', type: 'jpeg', quality: 85 });
const vis = await page.evaluate(() => { const p = document.getElementById('rallyCard') || document.querySelector('[data-next]').closest('div[style*="position:fixed"]'); const nb = document.querySelector('[data-next]').getBoundingClientRect(), tb = [...document.querySelectorAll('[data-tyre]')].map((b) => b.getBoundingClientRect().bottom); return { nextBtnBottom: Math.round(nb.bottom), lastTyreBottom: Math.round(Math.max(...tb)), viewport: innerHeight, tyres: document.querySelectorAll('[data-tyre]').length }; });
console.log(JSON.stringify({ simpleControls: tune, advancedRows: adv, service: vis, plan: await page.evaluate(() => window.__game.wxPlan), logs }));
await browser.close();
