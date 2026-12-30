// Your own face -> cute faces (moods.js). A face held for a moment turns the matching one on, and it goes off a
// moment after you stop. It takes more to start one than to keep it, so talking or a passing smile doesn't flicker.

const STEADY_S = 0.3;    // a face has to last this long before it counts
const RELEASE_S = 0.45;  // the cute face stays on this long after yours ended

// First match wins. on: just being shown already (easier to keep than to start).
const RULES = [
  ['shock', (f, on) => f.brow > (on ? 0.25 : 0.5) && f.jaw > (on ? 0.2 : 0.38) && f.smile < 0.4],
  ['laugh', (f, on) => f.smile > (on ? 0.35 : 0.55) && f.jaw > (on ? 0.18 : 0.35)],
  ['shy', (f, on) => f.smile > (on ? 0.15 : 0.3) && f.tilt > (on ? 0.17 : 0.27)],   // radians: about 10 and 15 degrees
  ['happy', (f, on) => f.smile > (on ? 0.45 : 0.7)],
];

export class MoodWatcher {
  constructor() { this.reset(); }

  reset() { this.shown = ''; this.cand = ''; this.since = 0; this.lastSeen = -Infinity; }

  /**
   * face: { smile, brow (-1..1, from your calibrated face), jaw (0..1), tilt (radians) }, or null when no face is seen.
   * sensitivity: 1 = normal, higher = smaller expressions are enough. t: seconds. Returns the mood id to show, or ''.
   */
  update(face, sensitivity, t) {
    let want = '';
    if (face) {
      const k = sensitivity;
      const f = { smile: face.smile * k, brow: face.brow * k, jaw: face.jaw * k, tilt: Math.abs(face.tilt) * k };
      want = RULES.find(([id, test]) => test(f, id === this.shown))?.[0] || '';
    }
    if (want !== this.cand) { this.cand = want; this.since = t; }
    if (want && want === this.shown) this.lastSeen = t;
    else if (want && t - this.since >= STEADY_S) { this.shown = want; this.lastSeen = t; }
    else if (!want && t - this.lastSeen > RELEASE_S) this.shown = '';
    return this.shown;
  }
}
