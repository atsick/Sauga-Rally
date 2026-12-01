// (step 32) triangles per person and a build check in node: node test/peoplechk.mjs
import { Mesher } from '../src/mesher.js';
import { human, randomLook } from '../src/people.js';
let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
const m = new Mesher({ uv: [0.9, 0.9], anim: true }); const N = 200;
for (let i = 0; i < N; i++) human(m, Object.assign(randomLook(rnd), { x: i, y: 0, z: 0, face: 0 }));
const g = m.build(); console.log('tris/person', Math.round((g.index ? g.index.count : g.attributes.position.count) / 3 / N));
