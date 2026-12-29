// node scripts/check-sway.mjs: hair and clothes trail the head, body and arms as a wave, reacts to small moves and settles.
import assert from 'node:assert/strict';
import fs from 'node:fs';

// The package is CommonJS for Node, so load a .mjs copy of the browser module.
const copy = new URL('./.sway-check.mjs', import.meta.url);
fs.copyFileSync(new URL('../src/sway.js', import.meta.url), copy);
const { Sway, swayTarget, HAIR, JACKET, SLEEVE } = await import(copy).finally(() => fs.rmSync(copy));

const ROWS = 8, rest = { pitch: 0, yaw: 0, roll: 0 };
/** Lean of every row (summed down the chain) per frame. move(t) = the head's state. */
function run(move, { fps = 60, secs = 4, amount = 1, sway = 0, cloth = HAIR, rows = ROWS } = {}) {
  const hair = new Sway(rows, cloth), out = [];
  for (let i = 0; i <= secs * fps; i++) {
    const sum = [0, 0, 0];
    out.push(hair.update(i / fps, swayTarget(move(i / fps)), amount, sway).map((b) => b.map((v, a) => (sum[a] += v))));
  }
  return out;
}
const ease = (t) => Math.min(1, Math.max(0, (t - 0.5) / 0.3));
const peakAt = (frames, row, a) => frames.reduce((best, f, i) => (Math.abs(f[row][a]) > Math.abs(frames[best][row][a]) ? i : best), 0);
const peak = (frames, row, a) => Math.abs(frames[peakAt(frames, row, a)][row][a]);

const still = run(() => rest);
assert.ok(still.every((f) => f.every((r) => r.every((v) => v === 0))), 'hair moved with nothing moving and no breeze');

const turn = run((t) => ({ ...rest, yaw: 0.4 * ease(t) }));
assert.ok(turn[Math.round(0.7 * 60)][ROWS - 1][1] < 0, 'hair should trail behind a turn');
assert.ok(peak(turn, ROWS - 1, 1) > 3 * peak(turn, 2, 1), 'the tips should move much more than the top');
assert.ok(peakAt(turn, ROWS - 1, 1) > peakAt(turn, 0, 1), 'the tips should follow later than the top');
assert.ok(Math.abs(turn.at(-1)[ROWS - 1][1]) < 0.01, 'hair did not settle');

const lean = run((t) => ({ ...rest, x: -0.6 * ease(t) }));   // the body leans a little (3 degrees)
assert.ok(peak(lean, ROWS - 1, 2) > 0.02, 'a small lean should move the hair');
assert.ok(lean[Math.round(0.7 * 60)][ROWS - 1][2] > 0, 'hair should stay behind a sideways move');

assert.ok(peak(run(() => rest, { sway: 1 }), ROWS - 1, 2) > 0.005, 'the breeze should move resting hair');
assert.ok(peak(run((t) => ({ ...rest, yaw: 8 * ease(t) })), ROWS - 1, 1) <= 0.3, 'hair leaned past its limit');
assert.ok(run(() => ({ ...rest, yaw: 1 }), { amount: 0, sway: 1 }).every((f) => f.every((r) => r.every((v) => v === 0))), 'amount 0 should stop it');
const slow = run((t) => ({ ...rest, yaw: 0.4 * ease(t) }), { fps: 20 });
assert.ok(Math.abs(peak(slow, ROWS - 1, 1) - peak(turn, ROWS - 1, 1)) < 0.02, 'motion depends on the frame rate');

// Clothes: same motion, but the edge never moves far enough to go through the body (the outer layer is 0.75 px deep).
for (const [name, cloth, rows] of [['jacket', JACKET, 12], ['sleeve', SLEEVE, 1]]) {
  const swing = run((t) => ({ ...rest, yaw: 8 * ease(t), x: -40 * ease(t) }), { cloth, rows, amount: 2 });
  const shift = Math.max(...swing.map((f) => Math.abs(f.reduce((sum, r) => sum + r[2], 0)) * (12 / rows)));
  assert.ok(shift > 0.2, `${name} hardly moves`);
  assert.ok(shift < 0.8, `${name} moves too far: ${shift.toFixed(2)} px`);
}
console.log('ok: hair and clothes motion');
