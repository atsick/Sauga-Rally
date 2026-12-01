// (20 Nov) mid-stage Esc menu: Repair car, the quit confirmation (No keeps driving, Yes goes to the main menu), menu music on / off.
// node test/menu3.mjs [out]
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [out = '/tmp/m3'] = process.argv.slice(2);
const html = process.env.HTML || fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1280,720', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 720 });
const logs = []; page.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) logs.push(m.text().slice(0, 200)); });
await page.evaluateOnNewDocument(() => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.clear(); localStorage.setItem('rally_driver', 'Ats'); } } catch (e) { /* */ } });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const key = async (k, ms = 900) => { await page.keyboard.press(k); await wait(ms); };
const tab = (t) => page.evaluate((t) => [...document.querySelectorAll('#menu .tab')].find((b) => b.dataset.t === t).click(), t);
const act = (a) => page.evaluate((a) => document.querySelector(`#menu [data-act="${a}"]`).click(), a);
const res = {};
await page.goto('file://' + html + '?q=low&hour=15&weather=sun'); await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
await page.mouse.click(640, 700); await wait(1500);
res.musicMain = await page.evaluate(() => window.__game.music.playing);
await key('Enter'); await Promise.all([page.waitForNavigation({ timeout: 900000 }), page.keyboard.press('Enter')]); // rally (+ season, 28 Nov: Enter loads SS1 again) -> car
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 }); await wait(1500);
res.musicAfterLoad = await page.evaluate(() => window.__game.music.playing);
await key('Enter'); await key('Enter', 1500); // car -> service -> grid
await key('Enter'); await page.waitForFunction(() => window.__game.rally.state === 'run', { timeout: 300000, polling: 300 });
res.musicRun = await page.evaluate(() => window.__game.music.playing);
await page.evaluate(() => { const c = window.__game.car; c.dmg.front = 0.8; c.engineHealth = 0.4; });
await key('Escape', 1000);
res.tabs = await page.evaluate(() => [...document.querySelectorAll('#menu .tab')].map((b) => b.dataset.t));
await tab('Roadside repair (+60 s)'); await wait(500);
res.repaired = await page.evaluate(() => { const c = window.__game.car; return { front: c.dmg.front, engine: c.engineHealth, menu: document.getElementById('menu').classList.contains('open') }; });
await key('Escape', 800); await tab('Main menu'); await wait(500);
res.confirm = await page.evaluate(() => document.querySelector('#menu .body h3').textContent + ' | ' + document.querySelector('#menu .note').textContent);
await page.screenshot({ path: out + '_confirm.png' });
await act('stay'); await wait(500);
res.afterNo = await page.evaluate(() => ({ state: window.__game.rally.state, menu: document.getElementById('menu').classList.contains('open') }));
await key('KeyF', 300); res.fKey = 'ok';
await key('Escape', 800); await tab('Main menu'); await wait(300); await act('quit'); await wait(1500);
res.afterYes = await page.evaluate(() => ({ state: window.__game.rally.state, page: window.__game.rally.page, event: !!window.__game.rally.event, music: window.__game.music.playing }));
await key('Escape', 800); await tab('Settings'); await wait(300); await act('music'); await wait(300);
res.musicOff = await page.evaluate(() => ({ on: window.__game.musicOn, saved: localStorage.getItem('rally_music') }));
await key('Escape', 800); res.playingAfterOff = await page.evaluate(() => window.__game.music.playing);
res.logs = logs;
console.log(JSON.stringify(res, null, 1));
await browser.close();
