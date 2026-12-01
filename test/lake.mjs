import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1364,768'] });
const page = await browser.newPage();
await page.setViewport({ width: 1364, height: 768 });
const logs = [];
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await page.goto('file:///home/claude/rally/dist/gravel-road.html?q=high&hour=17&car=van');
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 400000 });
await page.keyboard.press('h');
await page.evaluate(() => {
  const g = window.__game, w = g.world, f = w.features.find((x) => x.kind === 'lake'), t = w.tracks.find((x) => x.name === 'Järve tee');
  const k = t.n - 6, x = t.x[k], z = t.z[k], dx = f.x - x, dz = f.z - z, l = Math.hypot(dx, dz);
  g.car.reset(x, z, Math.atan2(-dx, -dz)); g.sc.prime(x, z);
  const cy = w.heightAt(x - dx / l * 7, z - dz / l * 7) + 2.6;
  window.__camOverride = { pos: [x - dx / l * 7 + dz / l * 3, cy, z - dz / l * 7 - dx / l * 3], target: [x + dx / l * 30, f.waterY + 1, z + dz / l * 30] };
});
await new Promise((r) => setTimeout(r, 6000));
await page.screenshot({ path: '/tmp/claude-0/shots/lake2.png' });
console.log(logs.join('\n') || 'no errors');
await browser.close();
