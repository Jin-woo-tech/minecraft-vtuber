// Glass lenses: goggles or glasses painted on the skin get tinted glass with a shine that slides
// across as the head turns, and a glint now and then. Drawn over the skin's own pixels, as small pixels.
import * as THREE from 'three';

const DETAIL = 8;          // glass pixels per skin pixel
const GLINT_TIME = 0.7;    // seconds a glint takes to cross a lens

/** Both lenses as [x, y, w, h] in skin pixels on the 8×8 face (from the viewer's left, from the top). The second mirrors the first. */
export function lensRects({ x, y, w, h }) {
  return [[x, y, w, h], [8 - x - w, y, w, h]];
}

/** How far a glint has crossed the lens at time t (0..1), or -1 when there is none. every: seconds between glints, 0 = never. */
export function glintAt(t, every) {
  if (!(every > 0) || t < 0) return -1;
  const n = Math.floor(t / every), r = Math.sin(n * 12.9898) * 43758.5453;
  const late = (r - Math.floor(r)) * Math.max(0, every - GLINT_TIME) * 0.6;   // not like clockwork
  const p = (t - n * every - late) / GLINT_TIME;
  return p >= 0 && p <= 1 ? p : -1;
}

/** A short id for a skin, from its pixels. */
export function skinId({ data }) {
  let h = 0x811c9dc5;
  for (const v of data.data) h = Math.imul(h ^ v, 0x01000193);
  return (h >>> 0).toString(36);
}

/** Lenses are fitted to one skin, so each skin keeps its own: remember the old skin's, bring back the new one's, or none. */
export function changeGlassSkin(glass, from, to) {
  const { skins: old, ...look } = glass, skins = { ...old };
  if (from) { delete skins[from]; if (look.show) skins[from] = look; }
  Object.assign(glass, skins[to] || { show: false }, { skins });
}

const vertexShader = `
varying vec2 vUv;
varying float vTurn;
void main() {
  vUv = uv;
  // Which way the glass faces, as the camera sees it: this is what moves the shine.
  vec3 n = normalize(normalMatrix * normal), across = normalize(normalMatrix * vec3(1.0, 0.0, 0.0));
  vTurn = n.x * 1.3 - n.y * 1.1 + across.y * 0.6;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const fragmentShader = `
uniform vec3 tint;
uniform float amount, shine, glint;
uniform vec2 cells;
varying vec2 vUv;
varying float vTurn;
float band(float d, float at, float width) { return 1.0 - smoothstep(width, width + 0.05, abs(d - at)); }
void main() {
  vec2 cell = min(floor(vUv * cells), cells - 1.0), p = (cell + 0.5) / cells;
  vec3 color = mix(tint * 0.22, tint * 1.15, smoothstep(0.0, 1.0, p.y * 0.8 + (1.0 - p.x) * 0.2));
  float alpha = amount;
  // Rim: lit along the top and left, dark along the bottom and right.
  float lit = max(step(cells.y - 1.5, cell.y), step(cell.x, 0.5)), dark = max(step(cell.y, 0.5), step(cells.x - 1.5, cell.x));
  color = mix(color, vec3(1.0), 0.45 * lit * (1.0 - dark));
  color *= 1.0 - 0.5 * dark;
  // Shine: a wide and a thin slanted streak.
  float d = (p.x - p.y) * 0.5 + 0.5, at = mod(0.75 + vTurn, 1.7) - 0.35;
  float light = (band(d, at, 0.07) * 0.7 + band(d, at + 0.2, 0.015) * 0.5) * shine;
  if (glint >= 0.0) {
    light += band(d, glint * 1.5 - 0.25, 0.05) * min(shine, 1.0);
    // ...and a small star in the upper left corner as it passes.
    vec2 s = abs(cell - vec2(floor(cells.x * 0.25), floor(cells.y * 0.75)));
    float size = 3.5 * sin(3.14159 * clamp(glint * 1.4, 0.0, 1.0));
    light += (1.0 - step(0.5, min(s.x, s.y))) * (1.0 - step(size, max(s.x, s.y))) * step(0.5, size) * min(shine, 1.0);
  }
  light = clamp(light, 0.0, 0.95);
  gl_FragColor = vec4(mix(color, vec3(1.0), light), max(alpha, light));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Lenses {
  constructor() {
    this.group = new THREE.Group();   // add to the head: its pivot is at the bottom of the head
    this.key = '';
    this.meshes = [0, 1].map(() => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
        vertexShader, fragmentShader, transparent: true, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,   // never flickers against the face
        uniforms: {
          tint: { value: new THREE.Color() }, amount: { value: 0 }, shine: { value: 0 }, glint: { value: -1 }, cells: { value: new THREE.Vector2() },
        },
      }));
      this.group.add(mesh);
      return mesh;
    });
    this.group.visible = false;
  }

  update(t, s) {
    this.group.visible = !!s?.show;
    if (!this.group.visible) return;
    lensRects(s).forEach(([x, y, w, h], i) => {
      const mesh = this.meshes[i], u = mesh.material.uniforms;
      mesh.position.set(x + w / 2 - 4, 8 - y - h / 2, 4.004);   // the head's front is at z = 4
      mesh.scale.set(w, h, 1);
      u.cells.value.set(Math.max(1, Math.round(w * DETAIL)), Math.max(1, Math.round(h * DETAIL)));
      u.tint.value.set(s.color);
      u.amount.value = s.tint;
      u.shine.value = s.shine;
      u.glint.value = glintAt(t - i * 0.12, s.glintEvery);      // the second lens just after the first
    });
  }
}
