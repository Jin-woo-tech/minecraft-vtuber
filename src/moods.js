// Cute faces (heart eyes, pink cheeks, ...): each one changes the designed face (facerig.js) while its key
// has it on. Its name goes into the pose stream, so OBS overlays show it too. They are built from the
// skin's own designed face, so the eyes keep their colour and place.
import { sprite, RES } from './facerig.js';

// short: one word, for the touch-screen bar.
export const MOODS = [
  { id: 'heart', short: 'Hearts', label: 'Heart eyes', key: 'q' },
  { id: 'shy', short: 'Shy', label: 'Pink cheeks', key: 'w' },
  { id: 'happy', short: 'Happy', label: 'Happy eyes', key: 'e' },
  { id: 'laugh', short: 'Laugh', label: 'Big laugh', key: 'r' },
  { id: 'shock', short: 'Gasp', label: 'Shocked', key: 't' },
];

const COLORS = { '#': '#3a2723', p: '#ff3f74', w: '#ffffff', d: '#5a1420', t: '#ff7f95' };
const HAPPY = sprite(['...##...', '..####..', '.##..##.', '##....##', '#......#'], COLORS);
const HEART = sprite(['.pp.pp.', 'pwppppp', 'ppppppp', '.ppppp.', '..ppp..', '...p...'], COLORS);
const LASH = sprite(['.........', '#.......#', '#########', '.#######.'], COLORS);
const GRIN = sprite(['dddddddddd', 'dwwwwwwwwd', 'dddddddddd', '.ddttttdd.', '..dttttd..', '...dddd...'], COLORS);
const OH = sprite(['.dddd.', 'dddddd', 'dddddd', 'ddttdd', '.dttd.'], COLORS);

const shiny = new Map();
/** A pupil in this colour with two highlights. */
function shinyPupil(color) {
  if (!shiny.has(color)) shiny.set(color, sprite(['ww###', 'ww###', '#####', '###w#', '#####'], { '#': color, w: '#ffffff' }));
  return shiny.get(color);
}

/** The designed face changed into this mood. t: seconds, for the ones that move. Leaves rig as it is. */
export function moodRig(rig, mood, t) {
  const out = { ...rig, useEyes: true, useMouth: true, mouth: { ...rig.mouth }, sides: {} };
  const smiling = mood === 'happy' || mood === 'laugh';
  for (const s of ['R', 'L']) {
    const eye = { ...rig.sides[s].eye }, pupil = { ...rig.sides[s].pupil }, brow = { ...rig.sides[s].brow };
    let closed = { ...rig.sides[s].closed, h: 0.5, sprite: LASH };
    if (smiling || mood === 'heart') closed = { w: eye.w * 0.95, h: Math.max(1, eye.h * 0.7), sprite: HAPPY };
    if (mood === 'shy' || mood === 'shock') {   // bigger eyes, growing upwards
      const more = mood === 'shy' ? 0.25 : 0.5;
      eye.y -= more / 2; eye.h += more;
      brow.dy -= more / 2;
      if (mood === 'shy') Object.assign(pupil, { w: pupil.w * 1.15, h: pupil.h + more, dx: pupil.dx * 0.6, sprite: shinyPupil(pupil.sprite.px.find(Boolean) || COLORS['#']) });
      else Object.assign(pupil, { w: pupil.w * 0.7, h: pupil.h * 0.8, dx: 0 });
    }
    if (mood === 'heart') {
      const beat = 1 + 0.1 * Math.sin(t * 14);
      Object.assign(pupil, { show: true, sprite: HEART, clip: false, dx: 0, dy: -0.18, w: eye.w * 0.82 * beat, h: eye.w * 0.72 * beat, rangeX: 0, rangeY: 0 });
      eye.show = false;
      brow.dy -= 0.35;
    }
    out.sides[s] = { eye, pupil, brow, closed };
  }
  if (smiling || mood === 'heart') { out.blink = 'swap'; out.browBlink = -0.25; }   // the eyebrows rise with a smile
  if (mood !== 'shock') out.blush = mood === 'shy' ? 1.25 : 1;
  // Wide open mouths, kept on the face; talking opens them a little more.
  const height = { laugh: 0.86 + 0.1 * Math.sin(t * 22), heart: 0.84, shock: 0.92 }[mood];
  if (height) {
    Object.assign(out.mouth, { style: 'paint', w: mood === 'shock' ? 0.8 : 1.35, y: Math.min(8 - 1 / RES - (height + 0.15) / 2, rig.mouth.y),
      widen: 0, widenTalk: 0, openMin: height, openMax: height + 0.15, shapes: { ...rig.mouth.shapes, open: OH, openSmile: GRIN, openFrown: OH } });
  }
  return out;
}

/** The face-tracking values (facerig.js rigInput) as this mood uses them. */
export function moodInput(input, mood) {
  const I = { ...input };
  if (mood === 'happy' || mood === 'laugh') I.lidL = I.lidR = 1;
  if (mood === 'happy' || mood === 'laugh' || mood === 'heart') I.smile = 1;
  if (mood === 'laugh' || mood === 'heart' || mood === 'shock') I.level = 2;
  if (mood === 'heart' || mood === 'shock') I.browL = I.browR = mood === 'heart' ? 0.5 : 1;
  if (mood === 'shy') { I.gx = -0.9; I.gy = -0.4; I.smile = Math.max(0.5, I.smile); I.browL = I.browR = 0.5; }
  if (mood === 'shock') { I.gx = 0; I.smile = 0; }
  return I;
}

const HALF = 0.07;      // seconds the eyes take to close, then to open again, when the face changes
const STEPS = 30;       // redraws a second for the faces that move
const isMood = (id) => MOODS.some((m) => m.id === id);

/** Changes from one face to the next behind a quick blink. */
export class MoodFace {
  constructor() { this.shown = this.want = ''; this.at = -1; this.key = ''; }

  /** The designed face and its inputs to draw now. mood: a MOODS id, anything else = the normal face. */
  update(rig, input, mood, t, edits) {
    const want = isMood(mood) ? mood : '';
    if (want !== this.want) { this.want = want; this.at = t; }
    const d = t - this.at;
    if (d < 0 || d >= HALF) this.shown = this.want;
    const lid = d < 0 || d >= 2 * HALF ? 0 : 1 - Math.abs(d - HALF) / HALF;
    const moves = this.shown === 'heart' || this.shown === 'laugh';
    // The same object until something changed: FaceRig redraws when it gets a new one.
    const key = `${this.shown}|${moves ? Math.floor(t * STEPS) : ''}|${edits}`;
    if (key !== this.key || rig !== this.from) { this.key = key; this.from = rig; this.rig = this.shown ? moodRig(rig, this.shown, t) : rig; }
    if (this.shown) input = moodInput(input, this.shown);
    if (lid) input = { ...input, lidL: Math.max(input.lidL, lid), lidR: Math.max(input.lidR, lid) };
    return { rig: this.rig, input };
  }
}
