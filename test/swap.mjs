import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1280,720'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
const logs = [];
page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || m.type() === 'warning') logs.push(m.type() + ': ' + t.slice(0, 300)); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await page.goto('file:///home/claude/rally/dist/gravel-road.html?q=medium');
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hide'), { timeout: 150000 });
const info = () => page.evaluate(() => ({ hour: window.__game.sc.state.hour, wheels: window.__game.carMesh.wheels.length, saved: localStorage.getItem('rally_body'), kids: window.__game.carMesh.root.parent ? window.__game.carMesh.root.parent.children.length : -1 }));
console.log('start', JSON.stringify(await info()));
await page.keyboard.press('v'); await new Promise((r) => setTimeout(r, 1500));
console.log('after V', JSON.stringify(await info()));
await page.keyboard.press('v'); await new Promise((r) => setTimeout(r, 1500));
console.log('after V2', JSON.stringify(await info()));
await page.screenshot({ path: '/tmp/claude-0/shots/swap.png' });
console.log(logs.slice(0, 10).join('\n') || 'no errors');
await browser.close();
