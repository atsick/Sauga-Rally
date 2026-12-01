// (28 Nov, step 27) the garage behind the main menu, six pictures round the orbit (the sponsors' banners): node test/garagebanners.mjs outPrefix
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/gb'] = process.argv.slice(2);
const html = fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 720 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message));
await page.goto('file://' + html + '?q=low&police=0&traffic=0');
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (let k = 0; k < 6; k++) { await wait(k ? 15000 : 4000); await page.screenshot({ path: `${out}_${k}.jpg`, type: 'jpeg', quality: 85 }); }
console.log(JSON.stringify(logs));
await browser.close();
