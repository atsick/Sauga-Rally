// (28 Nov, step 25) in the garage (menu pages): each tyre's lowest point minus the turntable's top. node test/garagewheels.mjs [html] [cars]
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [htmlArg = '', cars = 'ridgeN,cubN,sapphireN,trioN,solarN,savannaN', stage = '0'] = process.argv.slice(2);
const html = htmlArg || fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=640,360'] });
const page = await browser.newPage(); await page.setViewport({ width: 640, height: 360 });
await page.goto('file://' + html + '?q=low&weather=sun&stage=' + stage + '&police=0&traffic=0');
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (const n of cars.split(',')) {
  await page.evaluate((n) => window.__game.setBody(n), n); await wait(1500);
  console.log(n, JSON.stringify(await page.evaluate(() => {
    const g = window.__game, A = g.car, M = g.carMesh, fY = A.wheels.reduce((a, w) => a + w.h, 0) / 4, v = { x: 0, y: 0, z: 0 }; M.root.updateMatrixWorld(true);
    return M.wheels.map((wm) => { let minY = 1e9; wm.group.updateMatrixWorld(true); wm.group.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position, V = new o.position.constructor(); for (let k = 0; k < p.count; k += 2) { V.fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld); if (V.y < minY) minY = V.y; } }); return +((minY - fY) * 100).toFixed(1); });
  })));
}
await browser.close();
