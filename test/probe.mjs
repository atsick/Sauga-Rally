import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1280,720'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
page.on('console', (m) => { if (!/GL Driver|GPU stall/.test(m.text())) console.log('console', m.type(), m.text().slice(0, 300)); });
await page.goto('file:///home/claude/rally/dist/gravel-road.html?q=medium');
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 120000 });
await new Promise((r) => setTimeout(r, 1500));
console.log(await page.evaluate(() => {
  const g = window.__game;
  try { g.sc.refreshEnvironment(); } catch (e) { return 'ERR ' + e.message; }
  const c = g.sc.scene.fog.color;
  return JSON.stringify({ r: c.r, g: c.g, b: c.b });
}));
await browser.close();
