// Hair and clothes motion: how the outer layer trails the part it hangs from. Every pixel row has its
// own spring, stiff at the top and softer towards the edge, so a move runs down it as a wave.

const STEP = 1 / 120;                        // small steps keep the springs stable at low FPS
const HANG_LENGTH = 8;                       // skin pixels: turns a sideways move into a lean

// stiff: spring stiffness (rad/s) at the top and the edge. damping: ratio, < 1 overshoots a little.
// gain, max: the edge's lean per radian of trail, and its limit, at amount 1. air: how much the breeze moves it.
export const HAIR = { stiff: [14, 6.5], damping: 0.42, gain: 0.65, max: 0.3, air: 1 };
// Clothes lie on the body: more than a small lean would push them through it.
export const JACKET = { stiff: [14, 7], damping: 0.4, gain: 1.2, max: 0.065, air: 0.8 };
export const SLEEVE = { stiff: [9, 9], damping: 0.4, gain: 0.3, max: 0.03, air: 0 };

/**
 * What hair or a jacket follows, as [pitch, yaw, roll]. pitch / yaw / roll: the rotation of what it hangs from.
 * x, z: how far that has moved from rest (skin pixels), so leaning moves it too.
 */
export function swayTarget({ pitch, yaw, roll, x = 0, z = 0 }) {
  const c = Math.cos(yaw), s = Math.sin(yaw);   // the move as seen from the turned head or body
  return [pitch - (s * x + c * z) / HANG_LENGTH, yaw, roll + (c * x - s * z) / HANG_LENGTH];
}

export class Sway {
  constructor(rows, cloth = HAIR) {
    this.cloth = cloth;
    const [top, edge] = cloth.stiff;
    this.rows = Array.from({ length: rows }, (_, j) => {
      const d = (j + 1) / rows;                 // 0 = the top .. 1 = the edge
      return { d, w: top + (edge - top) * d, x: [0, 0, 0], v: [0, 0, 0] };
    });
    this.t = null;
    this.last = [0, 0, 0];
  }

  /** Follow target at time t (s). Returns each row's own bend [pitch, yaw, roll], relative to the row above. */
  update(t, target, amount, sway = 0) {
    const dt = this.t === null ? -1 : t - this.t, from = this.last, { damping, gain } = this.cloth;
    this.t = t;
    this.last = [...target];
    if (dt < 0 || dt >= 0.25) {   // first frame, or back after a pause: at rest
      for (const r of this.rows) { r.x = [...target]; r.v = [0, 0, 0]; }
    } else if (dt > 0) {
      const n = Math.ceil(dt / STEP), s = dt / n;
      for (let i = 1; i <= n; i++) for (const r of this.rows) for (let a = 0; a < 3; a++) {
        const goal = from[a] + (target[a] - from[a]) * (i / n);   // no jumps between frames
        r.v[a] += (r.w ** 2 * (goal - r.x[a]) - 2 * damping * r.w * r.v[a]) * s;
        r.x[a] += r.v[a] * s;
      }
    }
    const max = this.cloth.max * amount, wind = this.cloth.air * sway;
    let above = [0, 0, 0];
    return this.rows.map((r) => {
      // A light breeze with the breathing, so it is never frozen.
      const air = [Math.sin(t * 1.6 - r.d * 1.5) * 0.012 * wind, 0, Math.sin(t * 1.1 - r.d * 2) * 0.016 * wind];
      const lean = r.x.map((x, a) => (max > 0
        ? r.d ** 1.3 * (max * Math.tanh((gain * amount * (x - target[a])) / max) + air[a] * amount) : 0));   // eases into its limit
      const bend = lean.map((v, a) => v - above[a]);
      above = lean;
      return bend;
    });
  }
}
