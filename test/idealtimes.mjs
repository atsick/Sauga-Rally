// (step 29) the ideal time of each stage and the rivals drawn for it (single-stage seed, sun): node test/idealtimes.mjs
import puppeteer from 'puppeteer-core';
const html = '/home/claude/src_in/rally/dist/gravel-road-rally.html';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const st of [0, 1, 2, 3]) {
  const page = await browser.newPage(); await page.setViewport({ width: 640, height: 360 });
  await page.goto('file://' + html + '?q=low&stage=' + st + '&weather=sun&police=0&traffic=0');
  await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
  console.log(await page.evaluate(() => { const r = window.__game.rally, L = window.__game.world.stage.finishS; return JSON.stringify({ jumps: (window.__game.world.jumps || []).map((j) => Math.round(j.s) + (j.tar ? 't' : 'g')), L, ideal: r.ideal.toFixed(1), kmh: (L / r.ideal * 3.6).toFixed(1), field: r.field.map((x) => (x.dnf ? 'DNF' : x.t.toFixed(1) + (x.d ? '(+' + x.d + ')' : ''))).join(' ') }); }));
  await page.close();
}
await browser.close();
