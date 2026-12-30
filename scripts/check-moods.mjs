// node scripts/check-moods.mjs: every cute face changes the designed face, leaves the settings alone and fits on the face.
import assert from 'node:assert/strict';
import fs from 'node:fs';

// The package is CommonJS for Node, so load .mjs copies of the browser modules.
const copies = ['facerig', 'moods'].map((n) => {
  const f = new URL(`./.${n}-moods-check.mjs`, import.meta.url);
  fs.writeFileSync(f, fs.readFileSync(new URL(`../src/${n}.js`, import.meta.url), 'utf8').replace("'./facerig.js'", "'./.facerig-moods-check.mjs'"));
  return f;
});
const [{ RIG_DEFAULTS, partBox }, { MOODS, MoodFace, moodRig, moodInput }] =
  await Promise.all(copies.map((f) => import(f))).finally(() => copies.forEach((f) => fs.rmSync(f)));

const rig = RIG_DEFAULTS(), before = JSON.stringify(rig);
const rest = () => ({ gx: 0, gy: 0, browL: 0, browR: 0, smile: 0, lidL: 0, lidR: 0, level: 0, open: 0 });
for (const { id } of MOODS) {
  for (let t = 0; t < 2; t += 0.05) {
    const r = moodRig(rig, id, t);
    assert.ok(r.useEyes && r.useMouth, `${id} draws the whole face, whatever is turned on`);
    for (const s of ['R', 'L']) for (const part of ['eye', 'closed', 'pupil']) {
      const b = partBox(r, s, part);
      assert.ok(b.x - b.w / 2 >= 0 && b.x + b.w / 2 <= 8 && b.y + b.h / 2 <= 8, `${id} ${part} stays on the face`);
    }
    const m = r.mouth, open = moodInput(rest(), id).level > 0 ? m.openMax : m.h;
    assert.ok(m.y + open / 2 <= 8, `${id} mouth stays on the face: ${m.y + open / 2}`);
  }
}
assert.equal(JSON.stringify(rig), before, 'the saved face is not changed');

// A new face comes in behind a blink, then stays; the normal face comes back as it was.
const face = new MoodFace();
assert.equal(face.update(rig, rest(), '', 1, 0).rig, rig);
face.update(rig, rest(), 'shy', 2, 0);
assert.equal(face.shown, '');
assert.ok(face.update(rig, rest(), 'shy', 2.069, 0).input.lidL > 0.9, 'eyes shut before the change');
assert.ok(face.update(rig, rest(), 'shy', 2.071, 0).rig.blush);
const on = face.update(rig, rest(), 'shy', 3, 0);
assert.equal(on.input.lidL, 0);
assert.equal(face.update(rig, rest(), 'shy', 3.5, 0).rig, on.rig, 'a still face is not redrawn');
face.update(rig, rest(), 'constructor', 4, 0);   // from another page: only known names count
assert.equal(face.update(rig, rest(), 'constructor', 5, 0).rig, rig);
const keys = MOODS.map((m) => m.key);
assert.equal(new Set([...keys, ...'0123456789hc']).size, keys.length + 12, 'no key is used twice');
console.log(`ok: ${MOODS.length} cute faces`);
