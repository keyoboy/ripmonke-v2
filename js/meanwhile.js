// What a body looks like while its real look is still being prepared (see patience.js): the same shape in plain colours. All of these share one small shader,
// and a speck that nobody can see asks for it first in every map, so there is always something to draw.
import * as T from '../vendor/three.module.js';
import { COLORS, ROBOT, FLESHY } from './ape.js';

const made = new Map(); let white = null;
const blank = () => { if (!white) { white = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true; } return white; };
/** map: a picture to paint it with, or null for just the colour. */
export const plain = (color = '#ffffff', map = null) => { const k = `${color} ${map ? map.uuid : ''}`; if (!made.has(k)) made.set(k, new T.MeshLambertMaterial({ color, map: map || blank(), side: T.DoubleSide })); return made.get(k); };
export const RAW = '#6a0f10', SKIN = '#7d2b26', RUST = '#6b3a20';
/** For the fur of an ape, the skin of Fleshy or the metal of the robot. color: one of COLORS. */
export const plainFur = (map, color, shape) => (shape === ROBOT ? plain(RUST) : shape === FLESHY ? plain(SKIN) : COLORS[color] ? plain(COLORS[color]) : plain('#ffffff', map));

/** Three points in one place: everything a body has, and nothing to see. bones: for what bends with bones. see: how many numbers a colour has, 4 with how see-through it is. */
export function speck(material, bones = false, see = 4) {
  const g = new T.BufferGeometry(), zero = (n, s) => new T.BufferAttribute(new Float32Array(3 * n).fill(s), n); g.setAttribute('position', zero(3, 0)); g.setAttribute('normal', zero(3, .5)); g.setAttribute('uv', zero(2, 0)); g.setAttribute('color', new T.BufferAttribute(new Uint8Array(3 * see).fill(255), see, true)); let m;
  if (bones) { g.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array(12), 4)); g.setAttribute('skinWeight', zero(4, .25)); m = new T.SkinnedMesh(g, material); m.bind(new T.Skeleton([m.add(new T.Bone()).children[0]])); } else m = new T.Mesh(g, material);
  m.frustumCulled = false; m.receiveShadow = true; return m;
}
/** What has to be in the scene for this to work. looks: [material, bones, see] for everything a body can turn into, more: other things that only turn up later. They stay hidden, but whoever prepares what is in the scene prepares them too.
 *  They are also never thrown away. A shader goes with the last thing that uses it: without them one had to be made for every limb that comes off, in the games of everybody in the room at once, and again after every healing. */
export function meanwhile(looks = [], more = []) {
  const all = new T.Group(), first = [speck(plain()), speck(plain(), true)]; for (const m of first) m.renderOrder = -1e6; const later = new T.Group(); later.visible = false; for (const l of looks) later.add(speck(...l)); for (const o of more) later.add(o); all.add(...first, later); return all;
}
