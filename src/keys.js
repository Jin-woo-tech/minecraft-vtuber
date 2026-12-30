// Keyboard shortcuts: everything a key can do, and the rules for changing them (the Keybinds section in ui.js).
import { POSES } from './poses.js';
import { MOODS } from './moods.js';

export const APP_KEYS = [
  { id: 'hide', label: 'Hide / show this panel', key: 'h', required: true },   // without it a hidden panel can't come back
  { id: 'calibrate', label: 'Calibrate', key: 'c' },
];

/** Every action: { type, id, label, key (default), required, keys (the settings object holding its key) }. */
export function keyActions(s) {
  return [['app', APP_KEYS, s.keys], ['pose', POSES, s.poses.keys], ['mood', MOODS, s.moods.keys]]
    .flatMap(([type, list, keys]) => list.map((a) => ({ type, id: a.id, label: a.label, key: a.key, required: !!a.required, keys })));
}

/** The name a key press is saved under, or '' if it can't be a shortcut (Space and Enter press buttons, F5 reloads...). */
export function keyName(key) {
  const k = String(key ?? '').toLowerCase();
  return ([...k].length === 1 && k.trim()) || /^f([1-46-9]|10)$/.test(k) ? k : '';
}

/** The action this key does, or undefined. */
export function actionFor(s, key) {
  const k = keyName(key);
  return k ? keyActions(s).find((a) => a.keys[a.id] === k) : undefined;
}

/** Give an action a key ('' = none). Returns what's wrong, or '' when it's done. */
export function setKey(s, action, key) {
  const k = keyName(key);
  if (key && !k) return 'That key can\'t be used. Try a letter, a number or F1 to F10 (not F5)';
  if (!k && action.required) return `"${action.label}" needs a key`;
  const other = k && actionFor(s, k);
  if (other && !(other.type === action.type && other.id === action.id)) return `${k.toUpperCase()} is already used (${other.label})`;
  action.keys[action.id] = k;
  return '';
}

export function resetKeys(s) { for (const a of keyActions(s)) a.keys[a.id] = a.key; }
