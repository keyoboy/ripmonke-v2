// The monster a player turns into. It shares the ape's skeleton, so it follows the player's own head, body and arms.
import * as T from '../vendor/three.module.js';
import { PARTS } from './ape.js';
import { Fingers, pieces, turnClaws } from './fingers.js';
import { plain, SKIN } from './meanwhile.js';
export async function loadMonster(base = 'assets/') {
  return parseMonster(...await Promise.all(['monster.json', 'monster.bin'].map(async f => { const r = await fetch(base + f); if (!r.ok) throw new Error(`${base + f} did not load (error ${r.status})`); return f.endsWith('json') ? r.json() : r.arrayBuffer(); })));
}
/** own: this much of the index is the ape's own body, the rest is what grows on it. */
export function parseMonster(m, b) {
  const n = m.verts, i = m.index; if (b.byteLength !== n * (12 + 12 + 8 + 4 + 2) + i * 4) throw new Error('assets/monster.bin is damaged. Upload it again as a binary file');
  const w = new Float32Array(b, n * 24, n * 2), raw = new Uint8Array(b, n * 32 + i * 4, n * 4), two = new Uint8Array(b, n * 36 + i * 4, n * 2), col = new Float32Array(n * 3), kind = new Float32Array(n), W = new Float32Array(n * 4), I = new Uint16Array(n * 4);
  for (let k = 0; k < n; k++) { for (let j = 0; j < 3; j++) col[k * 3 + j] = (raw[k * 4 + j] / 255) ** 2.2; kind[k] = raw[k * 4 + 3]; for (let j = 0; j < 2; j++) { W[k * 4 + j] = w[k * 2 + j]; I[k * 4 + j] = two[k * 2 + j]; } }
  const pos = new Float32Array(b, 0, n * 3), nor = new Float32Array(b, n * 12, n * 3), idx = new Uint32Array(b, n * 32, i);
  const hands = ['HandL', 'HandR'].map((name, k) => { const list = [], side = k ? -1 : 1; for (let v = 0; v < n; v++) if (I[v * 4 + (W[v * 4] >= W[v * 4 + 1] ? 0 : 1)] === PARTS.indexOf(name)) list.push(v); const part = pieces(pos, idx, side, { list }); turnClaws(pos, nor, idx, part, side); return part; });
  return { hands, pos, nor, idx, col, kind, W, I, own: m.own };
}
function skin() {
  const m = new T.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: 0x5a4040 }); m.meanwhile = plain(SKIN);
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float kind; varying float vKind; varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = kind; vRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying float vKind; varying vec3 vRest;
float h3(vec3 p){ p = fract(p*.3183+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y), mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
 if (vKind > .5 && vKind < 1.5) { float a = n3(vRest*22.)*.55 + n3(vRest*47.)*.3 + n3(vRest*150.)*.15; diffuseColor.rgb = mix(diffuseColor.rgb*vec3(.13,.03,.18), diffuseColor.rgb, smoothstep(.3,.68,a)); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if (vKind > 1.5) totalEmissiveRadiance += diffuseColor.rgb * .9;');
  };
  return m;
}
export class Suit {
  constructor(scene, A) {
    const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', A.pos, 3], ['normal', A.nor, 3], ['color', A.col, 3], ['kind', A.kind, 1], ['skinWeight', A.W, 4], ['skinIndex', A.I, 4]]) g.setAttribute(k, new T.BufferAttribute(a, s)); g.setIndex(new T.BufferAttribute(A.idx, 1));
    const p0 = A.pos.slice(), n0 = A.nor.slice(); this.fingers = A.hands.map((part, k) => new Fingers(g, k ? -1 : 1, { part, p0, n0 }));
    this.bones = PARTS.map(() => { const b = new T.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; }); this.skel = new T.Skeleton(this.bones, PARTS.map(() => new T.Matrix4()));
    this.mesh = new T.SkinnedMesh(g, skin()); this.mesh.frustumCulled = false; this.mesh.bind(this.skel, new T.Matrix4()); this.mesh.visible = false; scene.add(this.mesh);
  }
  /** avatar: the player wearing it, or null. own: leave the head out, because the camera is in there. gone: which hands it lost. */
  wear(avatar, own, gone = []) {
    this.mesh.visible = !!avatar; if (!avatar) return; this.fingers.forEach((f, i) => f.set(avatar.curl[i])); const neck = avatar.parts.Body;
    PARTS.forEach((p, i) => { const o = avatar.parts[p], v = o.userData.pivot, head = own && p === 'Head', off = (p === 'HandL' && gone[0]) || (p === 'HandR' && gone[1]); this.skel.boneInverses[i].makeTranslation(-v.x, -v.y, -v.z); this.bones[i].matrixWorld.compose(head ? neck.position : o.position, o.quaternion, head || off ? new T.Vector3(1e-4, 1e-4, 1e-4) : o.scale); });
  }
}
