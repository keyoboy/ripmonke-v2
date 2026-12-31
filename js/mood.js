// The skin and its damage geometry stay in rest space. Each Mesh has its own
// expression weights, even when the renderer shares the head's buffers.
import { BufferAttribute } from '../vendor/three.module.js';

export function faceTargets(geometry, list) {
  const face = list.find(m => m.geo.morphs);
  if (!face) return geometry;
  const offset = list.slice(0, list.indexOf(face)).reduce((n, m) => n + m.geo.pos.length, 0);
  geometry.morphTargetsRelative = true;
  for (const [key, field] of [['position', 'pos'], ['normal', 'nor']]) {
    geometry.morphAttributes[key] = face.geo.morphs.map(target => {
      const values = new Float32Array(geometry.attributes[key].array.length);
      values.set(target[field], offset);
      const attribute = new BufferAttribute(values, 3);
      attribute.name = target.name;
      return attribute;
    });
  }
  return geometry;
}

const smooth = t => t * t * (3 - 2 * t);
const nextBlink = () => 2.1 + Math.random() * 3.6;

// A quick close, a short pause, then a slower release. Death preserves the
// NPC's last grimace, with no further blinking or voice movement.
export function setMood(view, dt, level, kind) {
  const face = view.parts.get(1)?.fur, keys = face?.morphTargetDictionary;
  if (!keys) return;
  const state = view.expression ||= { wait: nextBlink(), open: 0 };
  const alive = view.model.alive, weights = face.morphTargetInfluences;
  if (alive) state.wait -= dt;
  const t = -state.wait;
  if (t >= .19) state.wait = nextBlink();
  const blink = !alive || t <= 0 || t >= .19 ? 0 : smooth(Math.min(1, t / .065, (.19 - t) / .10));
  const cry = kind === 'cry', scream = kind === 'scream';
  // Ignore room noise, then compress the range from soft to loud voices.
  const target = level > .012 ? Math.min(1, Math.sqrt((level - .012) * 9)) : 0;
  state.open = alive ? target + (state.open - target) * Math.exp(-dt * (target > state.open ? 36 : 19)) : 0;
  weights[keys.jaw] = scream ? .97 : cry ? .18 : state.open < .005 ? 0 : state.open;
  weights[keys.blink] = blink;
  weights[keys.cry] = cry ? 1 - blink : 0;
  weights[keys.scream] = scream ? 1 : 0;
}
