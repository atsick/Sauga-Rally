// Built-in benchmark: ?bench=1 (all presets) or ?bench=medium,high. Each preset gets the same scripted ~20 s drive (the car is
// moved along the road by the clock, so every machine sees the same views however fast it renders), and the numbers go on screen.
// Options: ?benchsecs=20, ?dres=1 to let the adaptive resolution work during the run (it is held at 100 % otherwise, so runs compare).
import { flagSummary } from './flags.js';

export function createBench(o) {
  const { world, car, renderer, sc, post, traffic, police, params } = o;
  const arg = params.get('bench') || '1';
  const list = /^(1|true|all)$/.test(arg) ? ['low', 'medium', 'high', 'ultra'] : arg.split(',').filter((q) => ['low', 'medium', 'high', 'ultra'].includes(q));
  const SECS = Math.max(2, Number(params.get('benchsecs')) || 20), WARM = 3, V = 30; // m/s
  const M = world.M, DS = world.DS, L = M * DS, rd = world.road;
  // the stretch with the most forest along it (the heaviest scenery), found once from the world itself
  let s0 = 0;
  {
    const span = Math.round((SECS + WARM) * V / DS), f = new Float32Array(M);
    for (let i = 0; i < M; i += 4) f[i] = world.forestAt(rd.rx[i] - rd.tz[i] * 30, rd.rz[i] + rd.tx[i] * 30) + world.forestAt(rd.rx[i] + rd.tz[i] * 30, rd.rz[i] - rd.tx[i] * 30);
    let best = -1;
    for (let a = 0; a < M; a += 40) { let sum = 0; for (let k = 0; k < span; k += 4) sum += f[((a + k) % M) & ~3]; if (sum > best) { best = sum; s0 = a * DS; } }
  }
  const gl = renderer.getContext();
  const tq = gl.getExtension ? gl.getExtension('EXT_disjoint_timer_query_webgl2') : null;
  let query = null, pendingQ = null;
  const B = { running: false, done: false, results: [], idx: -1, t: 0, phase: 'idle' };
  let st = null, el = null, saved = null, cpu0 = 0;

  function box() {
    if (el) return el;
    el = document.createElement('div');
    el.style.cssText = 'position:fixed;z-index:80;left:50%;top:12px;transform:translateX(-50%);background:rgba(8,11,16,.9);color:#fff;font:12px/1.5 ui-monospace,Menlo,monospace;padding:12px 16px;border-radius:10px;white-space:pre;max-width:96vw;overflow:auto;user-select:text';
    document.body.appendChild(el);
    return el;
  }
  const pad = (v, n) => String(v).padStart(n);
  function table() {
    let dbg = ''; try { const e = gl.getExtension('WEBGL_debug_renderer_info'); if (e) dbg = gl.getParameter(e.UNMASKED_RENDERER_WEBGL); } catch (x) { /* not exposed */ }
    const head = 'Gravel Road benchmark  ' + SECS + ' s drive at ' + Math.round(V * 3.6) + ' km/h, forest stretch\n' + 'window ' + innerWidth + 'x' + innerHeight + ' @' + (window.devicePixelRatio || 1) + 'x   ' + dbg + '\nflags: ' + flagSummary() + '   scene buffer: ' + (post.hdr || 'rgba16f') + '\n\n' +
      'preset   avg fps  1% low  worst ms  hitches  cpu ms  gpu ms   calls     tris   pixels  scale  geom  tex  heap MB\n';
    return head + B.results.map((r) => r.q.padEnd(7) + pad(r.fps.toFixed(1), 9) + pad(r.low.toFixed(1), 8) + pad(r.worst.toFixed(0), 10) + pad(r.hitches, 9) + pad(r.cpu.toFixed(1), 8) + pad(r.gpu === null ? 'n/a' : r.gpu.toFixed(1), 8) + pad(r.calls, 8) + pad(r.tris, 9) + pad(r.px, 9) + pad(r.scale.toFixed(2), 7) + pad(r.geo, 6) + pad(r.tex, 5) + pad(r.heap === null ? 'n/a' : r.heap.toFixed(0), 9)).join('\n');
  }
  function show(extra) { box().textContent = table() + (extra ? '\n\n' + extra : ''); }

  function pose(s) {
    const u = ((s % L) + L) % L / DS, i = Math.floor(u) % M, j = (i + 1) % M, t = u - Math.floor(u);
    const x = rd.rx[i] + (rd.rx[j] - rd.rx[i]) * t, z = rd.rz[i] + (rd.rz[j] - rd.rz[i]) * t;
    const tx = rd.tx[i] + (rd.tx[j] - rd.tx[i]) * t, tz = rd.tz[i] + (rd.tz[j] - rd.tz[i]) * t, l = Math.hypot(tx, tz) || 1;
    return { x: x + (-tz / l) * 1.6, z: z + (tx / l) * 1.6, tx: tx / l, tz: tz / l }; // right-hand lane
  }
  function place(s) {
    const p = pose(s), yaw = Math.atan2(-p.tx, -p.tz);
    car.reset(p.x, p.z, yaw);
    car.vx = p.tx * V; car.vz = p.tz * V; car.speed = V; car.u = V;
    for (const w of car.wheels) w.omega = V / car.P.wheelR;
    car.gear = 4;
    car.step(1 / 240, o.noInput); // one step so the wheels and suspension sit right; the pose is set again next frame
    car.vx = p.tx * V; car.vz = p.tz * V;
  }
  function next() {
    B.idx++;
    if (B.idx >= list.length) return finish();
    const q = list[B.idx];
    o.setQuality(q);
    post.adaptive = params.get('dres') === '1';
    if (post.setScale) post.setScale(1);
    if (traffic) {
      traffic.clear(); traffic.cfg.count = 0;
      const names = o.bodyNames;
      for (let k = 0; k < 6; k++) traffic.place(names[k % names.length], s0 + 260 + k * 170, -1, 14); // oncoming
      traffic.place('sedan', s0 + 70, 1, V - 2); traffic.place('van', s0 + 190, 1, V - 4); // ahead, same way
    }
    place(s0 - WARM * V);
    o.resetCamera();
    sc.prime(car.px, car.pz);
    B.t = -WARM; B.phase = 'warm';
    st = { q, n: 0, time: 0, dts: [], worst: 0, calls: 0, tris: 0, cpu: 0, gpu: 0, gpuN: 0, heap: 0 };
    show('running ' + q + ' (' + (B.idx + 1) + '/' + list.length + ') ...');
  }
  function finish() {
    B.running = false; B.done = true; B.phase = 'idle';
    renderer.info.autoReset = true;
    if (traffic) { traffic.cfg.count = saved.count; traffic.clear(); traffic.populate(); }
    if (police && saved.police) police.setEnabled(true);
    o.setQuality(saved.quality);
    post.adaptive = saved.adaptive;
    o.onDone();
    const txt = table();
    console.log(txt);
    show('done. Press Esc for the menu, or reload without ?bench.');
    const b = document.createElement('button');
    b.textContent = 'Copy results'; b.style.cssText = 'display:block;margin-top:10px;background:#27415f;color:#fff;border:0;border-radius:6px;padding:7px 14px;cursor:pointer;font:inherit';
    b.onclick = () => { (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => (b.textContent = 'Copied!'), () => window.prompt('Copy:', txt)); };
    el.appendChild(b);
    window.__bench = { results: B.results, text: txt };
  }
  B.start = () => {
    if (!list.length) return;
    saved = { quality: sc.quality, count: traffic ? traffic.cfg.count : 0, police: police ? police.enabled : false, adaptive: post.adaptive };
    if (police) police.setEnabled(false);
    sc.setTimeOfDay(16.5); sc.setWet(0, true);
    renderer.info.autoReset = false;
    B.running = true; B.results = [];
    next();
  };
  // called instead of the physics while the benchmark runs
  B.drive = (dt) => { B.t += dt; place(s0 + B.t * V); };
  B.frameStart = () => {
    cpu0 = performance.now();
    renderer.info.reset();
    if (tq && !pendingQ && B.phase === 'run') { query = gl.createQuery(); gl.beginQuery(tq.TIME_ELAPSED_EXT, query); }
  };
  // rawDt: seconds since the previous frame as the browser reported it (not clamped)
  B.frameEnd = (rawDt) => {
    if (query) { gl.endQuery(tq.TIME_ELAPSED_EXT); pendingQ = query; query = null; }
    else if (pendingQ && gl.getQueryParameter(pendingQ, gl.QUERY_RESULT_AVAILABLE)) {
      if (!gl.getParameter(tq.GPU_DISJOINT_EXT) && st) { st.gpu += gl.getQueryParameter(pendingQ, gl.QUERY_RESULT) / 1e6; st.gpuN++; }
      gl.deleteQuery(pendingQ); pendingQ = null;
    }
    if (!B.running || !st) return;
    if (B.phase === 'warm') { if (B.t >= 0) B.phase = 'run'; return; }
    st.n++; st.time += rawDt; st.dts.push(rawDt * 1000);
    st.calls += renderer.info.render.calls; st.tris += renderer.info.render.triangles;
    st.cpu += performance.now() - cpu0;
    if (performance.memory) st.heap = Math.max(st.heap, performance.memory.usedJSHeapSize / 1048576);
    if (B.t >= SECS) {
      const d = st.dts.slice().sort((a, b) => a - b), n = d.length, p99 = d[Math.min(n - 1, Math.floor(n * 0.99))], med = d[Math.floor(n / 2)];
      const cv = renderer.domElement;
      B.results.push({ q: st.q, fps: st.n / st.time, low: 1000 / p99, worst: d[n - 1], hitches: d.filter((x) => x > Math.max(50, med * 2.5)).length, cpu: st.cpu / st.n, gpu: st.gpuN ? st.gpu / st.gpuN : null,
        calls: Math.round(st.calls / st.n), tris: Math.round(st.tris / st.n), px: (cv.width * cv.height * (post.scale || 1) ** 2 / 1e6).toFixed(2) + 'M', scale: post.scale || 1, geo: renderer.info.memory.geometries, tex: renderer.info.memory.textures, heap: performance.memory ? st.heap : null });
      st = null;
      next();
    }
  };
  return B;
}
