// (rally step 93) node tools/libview.mjs [name ...]: pictures of the src/models/lib models as the game decodes and lights them
// (src/libmodel.js), two views each -> /tmp/lib_<name>_<k>.jpg. Bundles a small page with esbuild, renders headless (SwiftShader).
import { build } from 'esbuild'; import fs from 'node:fs'; import { createRequire } from 'node:module';
const puppeteer = createRequire(import.meta.url)('puppeteer-core');
const names = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync('src/models/lib').filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3));
// (a name 'panel5@52@13.4@0' = libCut(panel5, 52 m, period 13.4, joint 0): the shortened block)
const entry = `import * as THREE from 'three'; import { libGeometries, libMaterials, libCut } from '../src/libmodel.js';
${names.map((n, i) => `import * as M${i} from '../src/models/lib/${n.split('@')[0]}.js';`).join('\n')}
const MODELS = { ${names.map((n, i) => { const c = n.split('@'); return `'${n}': ${c.length > 1 ? `libCut(M${i}, ${c.slice(1).join(', ')})` : `M${i}`}`; }).join(', ')} };
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.setSize(900, 450); R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; document.body.appendChild(R.domElement);
window.shot = async (name) => { const S = new THREE.Scene(); S.background = new THREE.Color(0xa9bfd2); S.add(new THREE.HemisphereLight(0xdfe9ff, 0x5b6146, 1.3)); const D = new THREE.DirectionalLight(0xfff1dc, 2.6); D.position.set(30, 40, 25); S.add(D);
  const m = MODELS[name], G = new THREE.Group(); libGeometries(m).forEach((g, k) => G.add(new THREE.Mesh(g, libMaterials(m)[k]))); S.add(G);
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x6b7a4a })); gr.rotation.x = -Math.PI / 2; gr.position.y = -0.02; S.add(gr);
  await new Promise((r) => setTimeout(r, 1500)); // (the textures load from data URIs)
  const [sx, sy, sz] = m.H.size, r = Math.hypot(sx, sy, sz) * 0.75, out = [];
  for (const a of (${JSON.stringify(process.env.ANG || '0.6,3.5')}).split(',').map(Number)) { const cam = new THREE.PerspectiveCamera(40, 2, 0.05, r * 30); cam.position.set(Math.sin(a) * r * 1.5, sy * 0.45 + r * 0.35, Math.cos(a) * r * 1.5); cam.lookAt(0, sy * 0.4, 0); R.render(S, cam); out.push(R.domElement.toDataURL('image/jpeg', 0.85)); }
  return out; };
window.ready = true;`;
fs.mkdirSync('/tmp/libview', { recursive: true }); fs.writeFileSync('/tmp/libview/entry.js', entry.replace(/\.\.\/src\//g, process.cwd() + '/src/'));
const out = await build({ entryPoints: ['/tmp/libview/entry.js'], bundle: true, format: 'iife', write: false, nodePaths: [process.cwd() + '/node_modules'], logLevel: 'error' });
fs.writeFileSync('/tmp/libview/index.html', '<!doctype html><body style="margin:0"><script>' + out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script') + '</script></body>');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 600000, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); await p.setViewport({ width: 900, height: 450 });
await p.goto('file:///tmp/libview/index.html'); await p.waitForFunction(() => window.ready);
for (const n of names) { const imgs = await p.evaluate((n) => window.shot(n), n); imgs.forEach((u, k) => fs.writeFileSync(`/tmp/lib_${n}_${k}.jpg`, Buffer.from(u.split(',')[1], 'base64'))); console.log(n); }
await b.close();
