// node scripts/check-moodwatch.mjs: your face turns the right cute face on, and talking or a quick smile doesn't.
import assert from 'node:assert/strict';
import fs from 'node:fs';

// The package is CommonJS for Node, so load an .mjs copy of the browser module.
const copy = new URL('./.moodwatch-check.mjs', import.meta.url);
fs.writeFileSync(copy, fs.readFileSync(new URL('../src/moodwatch.js', import.meta.url)));
const { MoodWatcher } = await import(copy).finally(() => fs.rmSync(copy));

const REST = { smile: 0, brow: 0, jaw: 0.03, tilt: 0 };
let w, t;
const fresh = () => { w = new MoodWatcher(); t = 0; };
/** Hold a face for some seconds at 30 fps; every mood shown on the way. */
const hold = (face, s, k = 1) => {
  const seen = new Set();
  for (const end = t + s; t < end; t += 1 / 30) seen.add(w.update(typeof face === 'function' ? face(t) : face && { ...REST, ...face }, k, t));
  return seen;
};
const FACES = {
  happy: { smile: 0.9 }, laugh: { smile: 0.8, jaw: 0.5 }, shock: { brow: 0.8, jaw: 0.5 },
  shy: { smile: 0.5, tilt: -0.35 },
};
for (const [id, face] of Object.entries(FACES)) {
  fresh();
  hold(face, 0.2); assert.equal(w.shown, '', `${id} waits a moment`);
  hold(face, 0.3); assert.equal(w.shown, id);
  hold({}, 0.3); assert.equal(w.shown, id, `${id} doesn't drop at once`);
  hold({}, 0.4); assert.equal(w.shown, '', `${id} ends`);
}
fresh();
assert.deepEqual([...hold((s) => ({ ...REST, smile: 0.2, brow: 0.2, jaw: 0.25 + 0.25 * Math.sin(s * 25) }), 5)], [''], 'talking shows nothing');
assert.deepEqual([...hold({ tilt: 0.5 }, 2)], [''], 'tilting your head alone shows nothing');
assert.deepEqual([...hold({ brow: 1 }, 2)], [''], 'raised eyebrows alone show nothing');
hold(FACES.happy, 1);
assert.deepEqual([...hold((s) => ({ ...REST, smile: 0.7 + 0.2 * Math.sin(s * 20) }), 3)], ['happy'], 'a wobbling smile stays');
hold(FACES.laugh, 1); assert.equal(w.shown, 'laugh', 'one face can follow another');
hold(null, 1); assert.equal(w.shown, '', 'ends when the face is lost');
hold({ smile: 0.5 }, 1); assert.equal(w.shown, '');
hold({ smile: 0.5 }, 1, 1.5); assert.equal(w.shown, 'happy', 'sensitivity');
console.log('ok: your face turns cute faces on');
