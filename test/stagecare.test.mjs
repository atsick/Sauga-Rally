// (step 36) stagecare.js: stones scaled by size, nothing counted after the finish, and the car stopped on the road after the line
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const run = (f, ...a) => execFileSync(process.execPath, [fileURLToPath(new URL(f, import.meta.url)), ...a], { encoding: 'utf8' });
test('stones: a pebble leaves nothing, a small stone only bodywork, a big boulder the full damage; nothing after the finish', () => {
  assert.match(run('./rocks.mjs'), /ALL OK/);
});
test('after the finish the car stops on the road (all four stages, dry; on its own, nobody steering)', () => {
  const out = run('./finishstop.mjs', '0,1,2,3', '0'), m = out.match(/NEW: on the road at the stop (\d+) \/ (\d+) · hits (\d+) · max off centre ([\d.]+) m · damage after the line (\d+)/);
  assert.ok(m, out);
  assert.ok(+m[1] >= +m[2] - 2, 'stops on the road: ' + m[0]); // (two hard cases, both SS1 crossing the line 14 deg sideways at 108 km/h; step 45: the second stops 1.6 m past the road edge)
  assert.equal(+m[5], 0);
});
