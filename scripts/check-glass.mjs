// node scripts/check-glass.mjs: the lenses mirror each other, and glints come once per interval.
import assert from 'node:assert/strict';
import fs from 'node:fs';

// The package is CommonJS for Node, so load a .mjs copy of the browser module.
const copy = new URL('./.glass-check.mjs', import.meta.url);
fs.copyFileSync(new URL('../src/glass.js', import.meta.url), copy);
const { lensRects, glintAt, Lenses } = await import(copy).finally(() => fs.rmSync(copy));

assert.deepEqual(lensRects({ x: 0, y: 0, w: 2, h: 2 }), [[0, 0, 2, 2], [6, 0, 2, 2]]);
assert.deepEqual(lensRects({ x: 1, y: 3, w: 2.5, h: 1 }), [[1, 3, 2.5, 1], [4.5, 3, 2.5, 1]]);

for (const every of [2, 5, 20]) for (let n = 0; n < 30; n++) {
  let glints = 0, before = -1;
  for (let t = n * every; t < (n + 1) * every; t += 1 / 60) {
    const p = glintAt(t, every);
    if (p >= 0 && before < 0) glints++;
    before = p;
  }
  assert.equal(glints, 1, `${glints} glints in interval ${n} of ${every} s`);
}
assert.ok([0, 1, 7.3].every((t) => glintAt(t, 0) === -1), '0 should mean no glints');

const lenses = new Lenses(), s = { show: true, x: 0, y: 0, w: 2, h: 2, color: '#5fb8b2', tint: 0.6, shine: 1, glintEvery: 5 };
lenses.update(1, s);
assert.deepEqual(lenses.meshes.map((m) => m.position.toArray().slice(0, 2)), [[-3, 7], [3, 7]]);
lenses.update(1, { ...s, show: false });
assert.equal(lenses.group.visible, false);
console.log('ok: glass lenses');
