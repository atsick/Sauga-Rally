// Road facts of a stage: length, finish, places where the road passes within 50 m of itself 90+ m further on: ST=1 node test/roadnear.mjs
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const html = process.env.HTML || fileURLToPath(new URL('../dist/gravel-road-rally.html', import.meta.url));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=960,540'] });
const page = await browser.newPage(); await page.setViewport({ width: 960, height: 540 });
page.on('pageerror', (e) => console.log('PAGEERROR: ' + e.message));
await page.goto('file://' + html + '?q=low&stage=' + (process.env.ST || 0) + '&weather=sun');
await page.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 1000 });
const r = await page.evaluate(() => {
  const g = window.__game, W = g.world, R = W.road, st = W.stage, N = R.rx.length;
  const out = { N, L: N * W.DS, fin: st.finishS, splits: st.splits };
  let d = 0; for (let i = 1; i < N; i++) d += Math.hypot(R.rx[i] - R.rx[i - 1], R.rz[i] - R.rz[i - 1]);
  out.realLen = d;
  // places where the road comes near itself (> 150 m of road apart, < 60 m in space)
  const near = [];
  for (let i = 0; i < N; i += 2) { let best = 1e9, bj = -1; for (let j = i + 30; j < N; j++) { const dd = Math.hypot(R.rx[i] - R.rx[j], R.rz[i] - R.rz[j]); if (dd < best) { best = dd; bj = j; } } if (best < 50) near.push([i * 3, bj * 3, Math.round(best)]); }
  out.near = near.length > 40 ? near.filter((_, k) => k % Math.ceil(near.length / 40) === 0) : near;
  // where the road ends / what's near the last 400 m
  out.end = [R.rx[N - 1], R.rz[N - 1]];
  out.arch = [R.rx[Math.round(st.finishS / 3)], R.rz[Math.round(st.finishS / 3)]];
  out.tracks = (W.tracks || []).map((t) => [t.name, t.x[0] | 0, t.z[0] | 0, t.x.length]);
  return out;
});
console.log(JSON.stringify(r));
await browser.close();
