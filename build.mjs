import { build } from 'esbuild';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';

// Two games from one source: the open world (gravel-road.html) and the rally stages (gravel-road-rally.html, __RALLY__ = true).
mkdirSync('dist', { recursive: true });
for (const rally of [false, true]) {
const out = await build({
  entryPoints: ['src/main.js'], bundle: true, minify: !process.env.NOMIN, format: 'iife', write: false,
  target: 'es2020', legalComments: 'none', logLevel: 'warning', define: { __RALLY__: String(rally) },
});
const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const HELP = rally ? `<h2>Sauga Rally</h2>
  <div><kbd>Enter</kbd> start the stage (and run it again after the finish) &nbsp; <kbd>V</kbd> change car at the start</div>
  <div><kbd>W</kbd><kbd>&uarr;</kbd> throttle &nbsp; <kbd>S</kbd><kbd>&darr;</kbd> brake / reverse &nbsp; <kbd>A</kbd><kbd>D</kbd> steer &nbsp; <kbd>Space</kbd> handbrake &nbsp; <kbd>R</kbd> back on the road (the clock keeps running)</div>
  <div><kbd>Esc</kbd> menu &nbsp; <kbd>M</kbd> map &nbsp; <kbd>C</kbd> camera &nbsp; <kbd>B</kbd> look back &nbsp; <kbd>E</kbd> rain &nbsp; <kbd>[</kbd><kbd>]</kbd> time of day &nbsp; <kbd>1</kbd>&ndash;<kbd>4</kbd> graphics &nbsp; <kbd>N</kbd> sound &nbsp; <kbd>H</kbd> help</div>
  <div class="dim">Sauga Rally: the Uru Rally (Viljandimaa, six stages) and Rally Tartu, with championship points.</div>` : null;

// (step 101) the rally's own fonts, inside the file (SIL Open Font License, src/fonts/OFL.txt): Barlow for text, Barlow Condensed for titles, numbers and the HUD
const FONTS = rally ? [['Barlow', 500, 'barlow'], ['Barlow', 700, 'barlow'], ['Barlow Condensed', 600, 'barlow-condensed'], ['Barlow Condensed', 700, 'barlow-condensed']].map(([n, w, f]) =>
  `@font-face{font-family:"${n}";font-weight:${w === 500 ? '400 599' : w === 600 ? '400 699' : f === 'barlow' ? '600 900' : '700 900'};src:url(data:font/woff2;base64,${readFileSync(`src/fonts/${f}-latin-${w}-normal.woff2`).toString('base64')}) format("woff2")}`).join('') : '';

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${rally ? 'Sauga Rally' : 'Gravel Road'}</title>
<style>${FONTS}
  html,body{margin:0;height:100%;background:#0b0f14;overflow:hidden;font-family:${rally ? 'Barlow,' : ''}-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#fff;user-select:none}
  #view{position:fixed;inset:0;width:100%;height:100%;display:block}
  .hide{display:none!important}
  #fps{position:fixed;z-index:20;left:50%;bottom:6px;transform:translateX(-50%);font-size:11px;opacity:.45;pointer-events:none}
  #help{position:fixed;z-index:35;left:50%;top:50%;transform:translate(-50%,-50%);background:rgba(10,14,20,.82);padding:22px 30px;border-radius:14px;line-height:1.8;font-size:15px;backdrop-filter:blur(4px)}
  #help h2{margin:0 0 8px;font-size:20px}#help kbd{background:#2a3340;border-radius:4px;padding:1px 7px;font-size:13px;margin-right:4px}
  #help .dim{opacity:.65;font-size:13px;margin-top:8px}
  #paused,#loading{position:fixed;z-index:60;inset:0;display:flex;align-items:center;justify-content:center;font-size:30px;background:rgba(5,8,12,.55)}
  #loading{background:#0b0f14;font-size:20px}
  #loading.snap{background:#0b0f14 center/cover no-repeat;align-items:flex-end}
  #loading .ldBox{margin-bottom:8vh;padding:13px 26px 11px;background:rgba(10,14,20,.8);border:1px solid rgba(255,255,255,.14);border-radius:11px;min-width:340px;text-align:center;font:600 19px Barlow,system-ui,sans-serif}
  #loading .ldBar{height:5px;background:rgba(255,255,255,.14);border-radius:3px;margin-top:11px;overflow:hidden}
  #loading .ldBar i{display:block;height:100%;width:0;background:#f2c14e;animation:ldFill linear forwards}
  #loading .ldS{font:500 13px Barlow,system-ui,sans-serif;opacity:.7;margin-top:6px}
  @keyframes ldFill{0%{width:0}70%{width:80%}100%{width:96%}}
  #tune{position:fixed;z-index:40;left:0;top:0;bottom:0;width:300px;overflow-y:auto;background:rgba(10,14,20,.88);padding:12px 14px;font-size:12.5px;font-family:Barlow,system-ui,sans-serif;transform:translateX(-102%);transition:transform .2s;backdrop-filter:blur(4px)}
  #tune.open{transform:none}
  #tune .ttl{font-size:16px;font-weight:700;margin-bottom:4px}#tune .ttl small{font-weight:400;opacity:.6;font-size:11px}
  #tune h4{margin:14px 0 4px;font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:#f2c14e}
  #tune label{display:grid;grid-template-columns:1fr auto;gap:0 8px;margin:6px 0;align-items:center}
  #tune label input[type=range]{grid-column:1/3;width:100%;margin:2px 0 0}
  #tune label b{font-weight:600;font-variant-numeric:tabular-nums}
  #tune select{background:#1d2530;color:#fff;border:1px solid #394555;border-radius:4px;padding:2px 4px}
  #tune .btns{display:flex;gap:8px;margin:14px 0 30px}#tune button{font:inherit;flex:1;background:#27415f;color:#fff;border:0;border-radius:6px;padding:8px;cursor:pointer}
</style></head><body>
<canvas id="view"></canvas>
<div id="fps"></div>
<div id="help"${rally ? ' class="hide"' : ''}>
  ${HELP || `<h2>Gravel Road</h2>
  <div><kbd>W</kbd><kbd>&uarr;</kbd> throttle &nbsp; <kbd>S</kbd><kbd>&darr;</kbd> brake / reverse &nbsp; <kbd>A</kbd><kbd>D</kbd> steer &nbsp; <kbd>Space</kbd> handbrake</div>
  <div><kbd>Esc</kbd> menu &nbsp; <kbd>M</kbd> map + waypoints &nbsp; <kbd>R</kbd> back on the road &nbsp; <kbd>F</kbd> repair</div>
  <div><kbd>G</kbd> take a nearby car (pull up next to one) &nbsp; <kbd>V</kbd> next car &nbsp; <kbd>C</kbd> camera &nbsp; drag mouse / <kbd>Q</kbd><kbd>Z</kbd> look around the car &nbsp; <kbd>B</kbd> look back &nbsp; <kbd>X</kbd> mirror &nbsp; <kbd>O</kbd> photo mode</div>
  <div><kbd>E</kbd> rain &nbsp; <kbd>[</kbd><kbd>]</kbd> time of day &nbsp; <kbd>1</kbd>&ndash;<kbd>4</kbd> graphics (4 = Ultra) &nbsp; <kbd>N</kbd> sound &nbsp; <kbd>T</kbd> tuning &nbsp; <kbd>H</kbd> help</div>
  <div class="dim">An 8 km loop through six villages, plus forest roads across the middle, a lake and a gravel quarry. Press M to find them.</div>`}
</div>
<div id="paused" class="hide">Paused</div>
<div id="loading">Building the countryside&hellip;</div>
${rally ? `<script>/* (step 38) between stages: the garage as it was when the last page left, with the stage's name and a bar for the usual loading time */
(function () { try { var s = sessionStorage.getItem('rally_snap'); if (!s) return; var L = document.getElementById('loading'), t = sessionStorage.getItem('rally_snap_txt') || '', ms = Math.max(3000, Math.min(60000, +localStorage.getItem('rally_load_ms') || 9000));
  L.className = 'snap'; L.style.backgroundImage = 'url(' + s + ')';
  L.innerHTML = '<div class="ldBox"><div class="ldT">Loading ' + t.replace(/</g, '') + '&hellip;</div><div class="ldBar"><i style="animation-duration:' + ms + 'ms"></i></div><div class="ldS">about ' + Math.round(ms / 1000) + ' s</div></div>'; } catch (e) { /* no storage */ } })();</script>` : ''}
<div id="tune"></div>
<script>${js}</script>
</body></html>`;
const file = rally ? 'dist/gravel-road-rally.html' : 'dist/gravel-road.html';
writeFileSync(file, html);
console.log('wrote', file, (html.length / 1024).toFixed(0) + ' KB');
}
