import puppeteer from 'puppeteer-core';
const url = 'file:///home/claude/rally/dist/gravel-road.html' + (process.argv[3] || '');
const out = process.argv[2] || '/tmp/shot.png';
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1280,720'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
const logs = [];
page.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await page.goto(url);
await page.waitForFunction(() => window.__game && !document.getElementById('loading').offsetParent === false || (window.__game && document.getElementById('loading').classList.contains('hide')), { timeout: 90000 }).catch((e) => logs.push('wait: ' + e.message));
await new Promise((r) => setTimeout(r, 1500));
await page.screenshot({ path: out });
const info = await page.evaluate(() => {
  const g = window.__game;
  return g ? { px: g.car.px, pz: g.car.pz, speed: g.car.speed, chunks: g.sc.chunkCount, calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles } : null;
});
console.log(JSON.stringify(info));
console.log(logs.slice(0, 20).join('\n') || 'no console output');
await browser.close();
