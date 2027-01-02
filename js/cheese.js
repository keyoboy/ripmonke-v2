// One uniform per browser tab. No player, room, or physics state lives here.
import * as T from '../vendor/three.module.js';
import { MADE } from './meat.js';
import { plain, RAW } from './meanwhile.js';

export const cheese = { value:false };
const key = 'rm2-cheese';
export function setCheese(on, store) {
  cheese.value = !!on;
  // The low-cost placeholder also appears while a headset compiles a shader.
  plain(RAW).color.set(on ? 0xffbe32 : RAW);
  try { store?.setItem(key, on ? '1' : '0'); } catch { /* ephemeral tab */ }
}

export function cheeseControls(store, buttons, changed) {
  let saved = false;
  try { saved = store?.getItem(key)==='1'; } catch { /* storage is optional */ }
  setCheese(saved);
  function paint() {
    for (const b of buttons) {
      b.setAttribute('aria-pressed', String(cheese.value));
      b.querySelector('span').textContent = cheese.value ? 'On' : 'Off';
    }
  }
  function toggle() {
    setCheese(!cheese.value,store);
    paint();
    changed();
  }
  for (const b of buttons) { b.onclick = toggle; b.disabled = false; }
  paint();
  return toggle;
}

// Tiny curved beads, the cloud of spray, and stretchy attachment threads.
// Hook after vertex colours, so even red instanced fibres turn into mozzarella.
export function melted(material, color) {
  const base = material.onBeforeCompile, cacheKey = material.customProgramCacheKey();
  material.customProgramCacheKey = () => cacheKey + '-melt-' + color;
  material.onBeforeCompile = (s,r) => {
    base.call(material,s,r);
    s.uniforms.uCheese = cheese;
    s.uniforms.uMelt = { value:new T.Color(color) };
    s.fragmentShader = 'uniform bool uCheese; uniform vec3 uMelt;\n' +
      s.fragmentShader.replace('#include <alphamap_fragment>',
        '#include <alphamap_fragment>\nif(uCheese) diffuseColor.rgb = uMelt;');
  };
  return material;
}

// Mottled cheddar in object space. Staggered cells hold round air pockets of
// varying depths. A recessed centre and raised lip catch light as a piece spins.
export const CHEDDAR = `
uniform bool uCheese;
float cheeseCell(vec3 p) {
  vec3 id=floor(p);
  vec3 h=fract(id*vec3(.1031,.11369,.13787));
  h+=dot(h,h.yzx+19.19);
  h=fract((h.xxy+h.yzz)*h.zyx);
  vec3 offset=fract(p)-.5-(h-.5)*.31;
  return length(offset)/(.17+.156*h.y);
}
vec3 cheddar(vec3 p,float tint,out float high) {
  float d=min(cheeseCell(p*24.+.36),cheeseCell(p*43.+.73));
  float edge=clamp(fwidth(d),.06,.72);
  float hole=1.-smoothstep(.70-edge,.96+edge,d);
  float lip=1.-smoothstep(.0,.19+edge,abs(d-1.04));
  float fade=1.-smoothstep(.003,.013,max(length(dFdx(p)),length(dFdy(p))));
  high=(lip*.0005-hole*.0025)*fade;
  vec3 base=mix(vec3(1.,.365,.012),vec3(1.,.73,.125),tint);
  base+=vec3(.12,.21,.085)*lip*fade;
  return mix(base,vec3(.51,.14,.003)+vec3(.16,.13,.011)*min(1.,d),hole*fade);
}`;

// Reuse a single bevelled sector of a cheese wheel. The curved edge is the
// rind, the two flat faces are cut. Scale only the visual, never the collider.
let template;
function wedge() {
  if (template) return template;
  const outline = new T.Shape();
  outline.moveTo(-.48,-.45);
  outline.lineTo(.36,-.45);
  outline.quadraticCurveTo(.58,-.03,.34,.44);
  outline.lineTo(-.48,-.39);
  outline.closePath();
  const g = new T.ExtrudeGeometry(outline, { depth:.92, bevelSize:.026,
    bevelThickness:.04, bevelSegments:3, curveSegments:8 });
  g.center();
  g.computeBoundingBox();
  const size = g.boundingBox.getSize(new T.Vector3());
  g.scale(1/size.x,1/size.y,1/size.z);
  const n = g.attributes.position.count;
  const col = new Uint8Array(n*4).fill(255);
  const uv = new Float32Array(n*2);
  for (let i=0;i<n;i++) {
    uv[i*2]=1;
    // The rounded side of the wheel has the darker golden rind.
    uv[i*2+1]=g.attributes.normal.getX(i)>.53 ? MADE.belly : MADE.organ;
  }
  template = { pos:g.attributes.position.array, nor:g.attributes.normal.array,
    uv, col, idx:Uint32Array.from({length:n},(_,i)=>i) };
  return template;
}

// Fit to the rest-space bounds. In a long limb align the wheel with the bone
// so that its narrow end stays within easy reach of the grabbable part.
export function cheesePiece(meshes, axis, inside=false) {
  const q = new T.Quaternion(), v = new T.Vector3();
  if (axis) q.setFromUnitVectors(new T.Vector3(...axis),new T.Vector3(1,0,0));
  const bounds = new T.Box3();
  for (const m of meshes) {
    const p=m.geo.pos;
    for (let i=0;i<p.length;i+=3) bounds.expandByPoint(v.fromArray(p,i).applyQuaternion(q));
  }
  const size=bounds.getSize(new T.Vector3()), center=bounds.getCenter(new T.Vector3());
  size.multiplyScalar(inside ? .84 : 1).max(v.setScalar(.012));
  q.invert();
  const g=wedge(), pos=g.pos.slice(), nor=g.nor.slice();
  for (let i=0;i<pos.length;i+=3) {
    v.fromArray(pos,i).multiply(size).add(center).applyQuaternion(q).toArray(pos,i);
    v.fromArray(nor,i).divide(size).normalize().applyQuaternion(q).toArray(nor,i);
  }
  return { ...g, pos, nor };
}

const sounds = new Map([['rip','pop'],['smash','bubble'],['slice','pop'],
  ['squelch','bubble'],['crack','pop'],['snap','pop'],['stretch','squeak'],
  ['drip','bubble'],['die','pop'],['slam','thump'],['punch','thump']]);
export const localSound = k => cheese.value ? sounds.get(k) || k : k;
