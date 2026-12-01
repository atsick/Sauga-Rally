// (step 31) the car over each jump of a stage at a set speed: airborne time and height: node test/jumptest.mjs stage kmh
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const [stage = '0', kmh = '110'] = process.argv.slice(2);
const html = fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage(); await page.setViewport({ width: 480, height: 270 });
await page.goto('file://' + html + '?q=low&stage=' + stage + '&weather=sun&police=0&traffic=0');
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
await page.evaluate(() => window.__game.rally.start()); await page.waitForFunction(() => window.__game.rally.state === 'run', { timeout: 300000, polling: 200 });
const out = [];
for (const J of await page.evaluate(() => window.__game.world.jumps.map((j) => ({ s: j.s, h: j.h })))) {
  await page.evaluate((s, v) => { const g = window.__game, W = g.world; g.teleport((s - 90) / (W.M * W.DS), v); window.__input.up = true; window.__jt = { air: 0, maxH: 0, land: 0, t0: performance.now() }; }, J.s, Number(kmh));
  for (let k = 0; k < 60; k++) {
    await new Promise((r) => setTimeout(r, 250));
    const st = await page.evaluate((s) => { const g = window.__game, c = g.car, r = g.world.nearestRoad(c.px, c.pz, 40); const air = c.wheels.every((w) => w.N < 1); const h = c.y - g.world.heightAt(c.px, c.pz); return { s: r ? r.s : 0, air, h, v: c.speed * 3.6 }; }, J.s);
    if (st.air) out.push(st);
    if (st.s > J.s + 80) break;
  }
  await page.evaluate(() => { window.__input.up = false; });
  console.log(JSON.stringify({ jump: Math.round(J.s), h: J.h, airborneSamples: out.length, maxClear: out.reduce((a, x) => Math.max(a, x.h), 0).toFixed(2), speeds: out.map((x) => Math.round(x.v)) }));
  out.length = 0;
}
await browser.close();
