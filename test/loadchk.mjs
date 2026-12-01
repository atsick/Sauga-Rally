import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage(); await page.setViewport({ width: 480, height: 270 });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.log('ERR', m.text().slice(0, 300)); });
await page.goto('file:///home/claude/src_in/rally/dist/gravel-road-rally.html?q=low&stage=0&weather=sun&police=0&traffic=0');
await new Promise((r) => setTimeout(r, 60000));
console.log(await page.evaluate(() => ({ g: !!window.__game, loaded: document.getElementById('loading').className })));
await browser.close();
