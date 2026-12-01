import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1280,720'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto('file:///home/claude/rally/dist/gravel-road.html?q=' + (process.argv[2] || 'medium'));
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 120000 });
await page.keyboard.press('KeyH');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await sleep(1500);
console.log(await page.evaluate(() => { const s = window.__game.sc.scene; return JSON.stringify({ fog: s.fog.color, envI: s.environmentIntensity, near: s.fog.near, far: s.fog.far }); }));
for (const e of (process.argv[3] || '0.25,0.4,0.6').split(',')) {
  await page.evaluate((v) => { window.__game.renderer.toneMappingExposure = Number(v); }, e);
  await sleep(1200);
  await page.screenshot({ path: `/tmp/expo_${e}.png` });
}
await browser.close();
