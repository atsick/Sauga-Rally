// (step 108) every pace note text and gap the stages use, for tools/codriver.py. usage: node tools/codriver_phrases.mjs > /tmp/phrases.json
import { createWorld } from '../src/world.js';
import { STAGES } from '../src/stages.js';
import { makePaceNotes } from '../src/pacenotes.js';
// (the last ones come from the stage furniture, main.js: the ford and the hidden crest; the browser's list: __game.paceNotes)
const T = new Set(['water splash', 'caution hidden crest', 'caution over hidden crest left 5', 'caution over hidden crest left 2 opens']);
for (const S of STAGES) { const W = createWorld(11, { stage: S }); for (const n of makePaceNotes(W, W.stage.startS || 0, W.stage.finishS)) T.add(n.text); }
console.log(JSON.stringify([...T].sort()));
