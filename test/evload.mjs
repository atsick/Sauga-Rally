// (28 Nov, step 19) loads a stage page in the middle of a rally (event in sessionStorage, as the service park leaves it) and prints
// what the rally made of it: node test/evload.mjs [html] [car]
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [html = fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url)), car = 'cub'] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(); await page.setViewport({ width: 800, height: 450 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message)); page.on('console', (m) => { if (m.type() !== 'debug') logs.push(m.type() + ': ' + m.text().slice(0, 300)); });
await page.evaluateOnNewDocument((car) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.clear(); localStorage.setItem('rally_driver', 'Ats'); localStorage.setItem('rally_body', car);
  sessionStorage.setItem('rally_event_v1', JSON.stringify({ car, legs: [{ id: 'sauga1', t: 262, tyre: 'gravel', wx: 'sun' }], next: 1, tyre: 'gravel' })); sessionStorage.setItem('rally_page', 'grid'); } }, car);
await page.goto('file://' + (await import('node:path')).resolve(html) + '?q=low&stage=1&police=0&traffic=0');
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
await new Promise((r) => setTimeout(r, 2000));
console.log(JSON.stringify(await page.evaluate(() => ({ page: window.__game.rally.page, ev: !!window.__game.rally.event, car: window.__game.body, sess: sessionStorage.getItem('rally_event_v1') }))));
console.log(logs.filter((l) => !/GL Driver|GPU stall|WebGL|warning: THREE/.test(l)).slice(0, 12).join('\n'));
await browser.close();
