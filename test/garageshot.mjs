// (28 Nov, step 25) the garage turntable with a car on it, close to the wheels: node test/garageshot.mjs out.jpg [car] [html]
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/garage.jpg', car = '', htmlArg = ''] = process.argv.slice(2);
const html = htmlArg || fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=960,540'] });
const page = await browser.newPage(); await page.setViewport({ width: 960, height: 540 });
await page.goto('file://' + html + '?q=low&weather=sun&stage=0&police=0&traffic=0');
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
if (car) await page.evaluate((n) => window.__game.setBody(n), car);
await page.evaluate(() => { for (const id of ['rallyCard', 'rallyBig', 'rallyBar', 'ui', 'rallyMenu', 'menu']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; } document.querySelectorAll('body > div').forEach((d) => { if (d.id !== 'loading' && getComputedStyle(d).position === 'fixed') d.style.visibility = 'hidden'; }); });
await wait(6000);
await page.screenshot({ path: out, type: 'jpeg', quality: 88 });
await browser.close();
