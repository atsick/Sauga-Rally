// (28 Nov) draws every advert of src/adverts.js onto one page and saves a picture: node test/adatlas.mjs out.png
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const out = process.argv[2] || '/tmp/adatlas.png';
const src = readFileSync(new URL('../src/adverts.js', import.meta.url), 'utf8').replace(/^export /gm, '');
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage(); await page.setViewport({ width: 1600, height: 1400 });
await page.setContent('<html><body style="margin:0;background:#556"><canvas id=c width=1600 height=1400></canvas></body></html>');
await page.addScriptTag({ content: src + `
  const g = document.getElementById('c').getContext('2d'); let n = 0;
  for (const k in ADS) { const b = ADS[k].style === 'banner', w = 512, h = b ? 128 : 256, x = (n % 3) * 530 + 8, y = Math.floor(n / 3) * 270 + 8; drawAd(g, k, x, y, w, h); n++; }` });
await page.screenshot({ path: out });
await browser.close();
