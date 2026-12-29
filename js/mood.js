// Crying and screaming faces, drawn on the same pixel grid as the ape's own face and laid over it.
import * as T from '../vendor/three.module.js';
// 16 x 15 face pixels: both eyes on top, the mouth at the bottom. '.' keeps what is there.
const EYES = {
  scream: ['X.....', '.XX...', '...XX.', '...XX.', '.XX...', 'X.....'],
  cry: ['......', '......', '....XX', '..XXX.', 'XXXbb.', '.bbbb.'],
}, MOUTH = {
  scream: ['...XXXXXX...', '..XwwwwwwX..', '..XrrrrrrX..', '..XrttttrX..', '...XXXXXX...'],
  cry: ['............', '....XXXX....', '.XXX....XXX.', 'X..........X', '............'],
}, INK = { '.': '#b0aeae', X: '#0f0708', w: '#e6e2da', r: '#5c0a10', t: '#c4525a', b: '#7cc8f0' };
const X0 = -.0664, X1 = .0664, Y1 = .5449, Y0 = .4101, mats = {}, geos = new WeakMap();

function material(kind) {
  const c = document.createElement('canvas'); c.width = 18; c.height = 17; const g = c.getContext('2d'), put = (x, y, k) => { g.fillStyle = INK[k]; g.fillRect(x + 1, y + 1, 1, 1); };
  EYES[kind].forEach((row, y) => [...row].forEach((k, x) => { put(x, y, k); put(15 - x, y, k); })); MOUTH[kind].forEach((row, y) => [...row].forEach((k, x) => put(x + 2, y + 10, k)));
  const t = new T.CanvasTexture(c); t.magFilter = t.minFilter = T.NearestFilter; t.generateMipmaps = false; t.colorSpace = T.SRGBColorSpace;
  return new T.MeshLambertMaterial({ map: t, alphaTest: .5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}
/** What such a face is painted with, to have its shader ready before anybody is in pain. */
export const grimace = () => mats.cry ||= material('cry');
function geometry(face) {
  if (geos.has(face)) return geos.get(face); const n = face.pos.length / 3, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) pos[i * 3 + k] = face.pos[i * 3 + k] + face.nor[i * 3 + k] * .0012; uv[i * 2] = ((face.pos[i * 3] - X0) / (X1 - X0) * 16 + 1) / 18; uv[i * 2 + 1] = ((face.pos[i * 3 + 1] - Y0) / (Y1 - Y0) * 15 + 1) / 17; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(face.nor, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(new T.BufferAttribute(face.idx, 1)); geos.set(face, g); return g;
}
/** Shows 'scream', 'cry' or nothing on whatever is left of an ape's face, wherever it is now. */
export function setMood(view, kind) {
  for (const [id, P] of view.parts) {
    const B = view.model.body(id), geo = kind && B?.meshes.find(x => x.name === 'face_skin')?.geo; let m = P.mood;
    if (!geo) { if (m) m.visible = false; continue; }
    if (!m) { m = P.mood = new T.Mesh(); m.receiveShadow = true; P.g.add(m); }
    if (m.src !== geo) { m.src = geo; m.geometry = geometry(geo); }
    m.visible = true; m.material = mats[kind] ||= material(kind); m.position.set(-B.center[0], -B.center[1], -B.center[2]);
  }
}
