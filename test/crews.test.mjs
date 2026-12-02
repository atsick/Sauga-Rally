// (step 44) the crews' tags follow their numbers, and the title-race notes name the leader and the crews around you
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RIVALS, traitsOf, bioOf, titleNotes } from '../src/rivals.js';
test('every crew has a card and at least one tag; the crashers and the gravel men are tagged', () => {
  for (const r of RIVALS) { assert.ok(bioOf(r).length > 10, r.id); assert.ok(traitsOf(r).length >= 1, r.id); }
  assert.ok(traitsOf(RIVALS.find((r) => r.id === 'gatsuta')).includes('crashes on nearly every stage'));
  assert.ok(traitsOf(RIVALS.find((r) => r.id === 'zolberg')).includes('gravel specialist'));
});
test('title race: leader, the crew ahead and behind, what the stage means for them', () => {
  const rows = [{ id: 'ogier', name: 'Thebastian Sogier', t: 500 }, { id: 'zolberg', name: 'Uliver Zolberg', t: 510.2 }, { id: 'me', name: 'Ats', t: 512.0, me: true }, { id: 'wourmaux', name: 'Edrien Wourmaux', t: 514.5 }];
  const L = titleNotes(rows, 0.95, 'sun', 'SS3');
  assert.match(L[0], /Sogier leads; you are P3, 12.0 s behind/);
  assert.match(L.join(' '), /Zolberg 1.8 s ahead: gravel suits them, may crash on SS3/);
  assert.match(L.join(' '), /Wourmaux 2.5 s behind: not at home on gravel/);
  assert.match(titleNotes([{ id: 'me', name: 'Ats', t: 400, me: true }, { id: 'evans', name: 'Olfyn Ovans', t: 403 }], 0.5, 'rain', 'SS2')[0], /You lead the rally by 3.0 s from Olfyn Ovans/);
});
