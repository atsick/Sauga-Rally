// (step 101) pictures of the menu pages. usage: node tools/menushots.mjs <html> <out prefix> [w] [h] [stage]; STEPS='name:Key,Key;name2:...' or 'name:js(...)'
import { createRequire } from 'node:module'; const puppeteer = createRequire('/home/claude/sauga-rally/package.json')('puppeteer-core');
const [html, pre, w = '1440', h = '790', stage = '0'] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1800000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); await p.setViewport({ width: +w, height: +h }); p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await p.evaluateOnNewDocument((ls) => { try { localStorage.setItem('rally_radio', 'loop'); if (!localStorage.getItem('rally_driver')) localStorage.setItem('rally_driver', 'Ats'); for (const [k, v] of Object.entries(JSON.parse(ls || '{}'))) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); } catch (e) { /**/ } }, process.env.LS || '');
const ready = () => p.waitForFunction(() => window.__game && window.__game.rally && document.getElementById('loading').classList.contains('hide'), { timeout: 900000, polling: 500 });
await p.goto('file://' + html + '?q=low&weather=sun&wchange=none&stage=' + stage); await ready(); await new Promise((r) => setTimeout(r, 4000));
for (const st of (process.env.STEPS || 'main:').split(';')) {
  const k = st.indexOf(':'), name = st.slice(0, k), act = st.slice(k + 1);
  if (act.startsWith('js ')) { await p.evaluate(act.slice(3)); } else for (const key of act.split(',').filter(Boolean)) { await p.keyboard.press(key); await new Promise((r) => setTimeout(r, 350)); }
  await new Promise((r) => setTimeout(r, 1800)); try { await ready(); } catch (e) { /**/ }
  await new Promise((r) => setTimeout(r, 1500)); await p.screenshot({ path: `${pre}_${name}.png` });
  const o = await p.evaluate(() => [...document.querySelectorAll('.fitIn')].filter((e) => e.offsetParent).map((e) => [e.parentElement.id, e.style.zoom || '1', Math.round(e.getBoundingClientRect().height)].join(' ')).join(' | ')); console.log(name, o);
}
await b.close();
