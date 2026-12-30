// node scripts/check-keys.mjs: shortcuts can be changed, never clash, and the panel can always be brought back.
import assert from 'node:assert/strict';
import { register } from 'node:module';

// The package is CommonJS for Node: load the browser modules as ES modules.
register('data:text/javascript,' + encodeURIComponent(`export async function load(url, ctx, next) {
  return next(url, url.includes('/src/') ? { ...ctx, format: 'module' } : ctx); }`));
const { keyActions, keyName, actionFor, setKey, resetKeys } = await import('../src/keys.js');
const { DEFAULTS } = await import('../src/settings.js');

const s = DEFAULTS(), act = (id, type) => keyActions(s).find((a) => a.id === id && (!type || a.type === type));
const all = keyActions(s).map((a) => a.keys[a.id]);
assert.equal(new Set(all).size, all.length, 'no default key is used twice');
assert.ok(all.every((k) => k && keyName(k) === k));
assert.equal(actionFor(s, 'H').id, 'hide');
assert.equal(setKey(s, act('happy'), 'G'), '');
assert.equal(actionFor(s, 'g').id, 'happy');
assert.equal(actionFor(s, 'e'), undefined, 'the old key is free');
assert.match(setKey(s, act('shy'), 'g'), /already used \(Happy eyes\)/);
assert.equal(s.moods.keys.shy, 'w', 'a refused key changes nothing');
assert.match(setKey(s, act('heart', 'mood'), s.poses.keys.heart), /already used/, 'the heart pose and heart eyes are different actions');
assert.equal(setKey(s, act('shy'), 'w'), '', 'its own key again is fine');
assert.equal(setKey(s, act('calibrate'), 'F2'), '');
assert.equal(actionFor(s, 'F2').id, 'calibrate');
assert.equal(setKey(s, act('shock'), ''), '');
assert.equal(s.moods.keys.shock, '');
assert.match(setKey(s, act('hide'), ''), /needs a key/);
for (const k of [' ', 'Enter', 'Tab', 'Shift', 'F5', 'F11', 'F12', 'ArrowUp']) { assert.equal(keyName(k), ''); assert.ok(setKey(s, act('shy'), k)); }
assert.equal(actionFor(s, ''), undefined, 'no key matches an action without one');
resetKeys(s);
assert.deepEqual(keyActions(s).map((a) => a.keys[a.id]), all);
console.log(`ok: ${all.length} keybinds`);
