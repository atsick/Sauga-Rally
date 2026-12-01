import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1280,720'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
const logs = [];
page.on('console', (m) => { if (!/GL Driver|GPU stall/.test(m.text())) logs.push(m.type() + ': ' + m.text()); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
const q = process.argv[2] || 'medium';
await page.goto('file:///home/claude/rally/dist/gravel-road.html?q=' + q);
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 120000 });
await page.keyboard.press('KeyH');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function shot(name) { await page.screenshot({ path: `/tmp/${name}.png` }); }
async function tp(frac, kmh, side) { await page.evaluate((f, k, s) => window.__game.teleport(f, k, s), frac, kmh, side || 0); }
async function hold(keys, ms) { for (const k of keys) await page.keyboard.down(k); await sleep(ms); for (const k of keys) await page.keyboard.up(k); }
const scenario = process.argv[3] || 'all';

if (scenario === 'all' || scenario === 'tarmac') { await tp(0.1, 90); await hold(['KeyW'], 1800); await shot('s_tarmac'); }
if (scenario === 'all' || scenario === 'gravel') {
  await tp(0.4, 80); await page.keyboard.down('KeyW'); await sleep(600);
  await page.keyboard.down('KeyD'); await sleep(900); await page.keyboard.down('Space'); await sleep(900);
  await shot('s_gravel_drift');
  await page.keyboard.up('Space'); await page.keyboard.up('KeyD'); await page.keyboard.up('KeyW');
}
if (scenario === 'all' || scenario === 'mud') { await tp(0.67, 50); await hold(['KeyW'], 1500); await shot('s_mud'); }
if (scenario === 'all' || scenario === 'crash') {
  // aim the car straight at the first house
  await page.evaluate(() => {
    const g = window.__game, h = g.world.houses[2];
    const yaw = Math.atan2(-(h.x - 40 * Math.sin(0)), 0);
    const dx = 35, ang = Math.atan2(-1, 0);
    g.car.reset(h.x + 0, h.z + 40, Math.atan2(0, 1)); // facing -z: heading yaw=0 means forward (0,-1)
    const dxh = h.x - g.car.px, dzh = h.z - g.car.pz;
    g.car.yaw = Math.atan2(-dxh, -dzh);
    const v = 110 / 3.6; g.car.vx = dxh / Math.hypot(dxh, dzh) * v; g.car.vz = dzh / Math.hypot(dxh, dzh) * v;
    for (const w of g.car.wheels) w.omega = v / 0.31; g.car.gear = 3; g.setCam(1);
  });
  await sleep(5500); await shot("s_crash");
  const dmg = await page.evaluate(() => ({ dmg: window.__game.car.dmg, parts: window.__game.car.parts, speed: window.__game.car.speed }));
  console.log('crash result', JSON.stringify(dmg));
}
if (scenario === 'all' || scenario === 'night') {
  await page.evaluate(() => { window.__game.sc.setTimeOfDay(22); window.__game.setCam(0); });
  await tp(0.05, 70); await hold(['KeyW'], 1500); await shot('s_night');
}
console.log(logs.slice(0, 12).join('\n') || 'no console errors');
await browser.close();
