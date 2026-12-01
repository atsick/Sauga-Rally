import { createWorld } from '/home/claude/src_in/rally/src/world.js';
import { STAGES } from '/home/claude/src_in/rally/src/stages.js';
const k = +process.argv[2], S = +process.argv[3];
const W = createWorld(11, { stage: STAGES[k] });
for (const T of W.tracks) for (const e of [0, T.n - 1]) { const r = W.nearestRoad(T.x[e], T.z[e], 40); if (r && Math.abs(r.s - S) < 15) {
  const out = []; for (let i = 0; i < Math.min(T.n, 8); i++) { const j = e === 0 ? i : T.n - 1 - i; const q = W.nearestRoad(T.x[j], T.z[j], 60); out.push(q ? [Math.round(q.s), +q.d.toFixed(1)] : null); }
  console.log(T.name, T.n, e, JSON.stringify(out), !!T.wk); } }
