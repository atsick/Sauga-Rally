import { createWorld } from '/home/claude/src_in/rally/src/world.js';
import { STAGES } from '/home/claude/src_in/rally/src/stages.js';
for (let k = 0; k < 4; k++) {
  const W = createWorld(11, { stage: STAGES[k] }), hw = W.halfW, R = W.road;
  const hist = {}; const odd = [];
  for (const T of W.tracks) for (const e of [0, T.n - 1]) {
    const r = W.nearestRoad(T.x[e], T.z[e], 40); if (!r) continue;
    const d = Math.abs(r.lat !== undefined ? r.lat : r.d), b = Math.floor(d);
    hist[b] = (hist[b] || 0) + 1; if (d > hw - 1 && d < 20) odd.push([Math.round(r.s), +d.toFixed(1), T.name]);
  }
  console.log(STAGES[k].short, 'hw', hw, JSON.stringify(hist), 'odd', odd.length, JSON.stringify(odd.slice(0, 12)));
}
