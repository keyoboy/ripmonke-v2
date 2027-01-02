// The seven rib pairs in the source model share one mesh with the sternum.
// These are the gaps between pairs in rest-space metres (also fit Giga).
import { clipGeometry, mergeGeometry } from './slice.js';
import { cutFace, cutLook } from './meat.js';

export const isRib = name => /^rib[LR][1-7]$/.test(name);
const gaps = [.292, .261, .231, .201, .171, .145, 0];
export function ribAt(x, y) {
  if (Math.abs(x) < .022 || y < .1 || y > .327) return null;
  return 'rib' + (x > 0 ? 'L' : 'R') + (1 + gaps.findIndex(h => y > h));
}

// Copy only referenced vertices. Otherwise picking and convex hulls would
// still include the missing portion of the cage.
function select(g, indices) {
  if (!indices.length) return null;
  const remap = new Map(), idx = new Uint32Array(indices.length);
  indices.forEach((i, k) => {
    if (!remap.has(i)) remap.set(i, remap.size);
    idx[k] = remap.get(i);
  });
  const copy = (a, n) => {
    const out = new a.constructor(remap.size * n);
    for (const [i, j] of remap) out.set(a.subarray(i*n, i*n+n), j*n);
    return out;
  };
  return { idx, pos: copy(g.pos,3), nor: copy(g.nor,3), col: copy(g.col,4), uv: copy(g.uv,2) };
}

// Partition only the triangles crossing the chosen rib. Re-clipping the
// entire cage would also split adjacent pairs and their old fracture caps.
function split(g, test, axis, sign, plane) {
  const rib = [], rest = [], p = g.pos;
  for (let i=0; i<g.idx.length; i+=3) {
    const tri = g.idx.subarray(i,i+3);
    const take = tri.some(k => test(p[3*k],p[3*k+1],p[3*k+2]));
    (take ? rib : rest).push(...tri);
  }
  if (!rib.length) return null;
  const piece = select(g,rib), keep = select(g,rest);
  if (plane == null) return { keep, piece };
  const n = [0,0,0];
  n[axis] = sign;
  const cut = clipGeometry(piece,n,plane);
  if (!cut?.pos || !cut.neg) return null;
  const rim = cut.cap.flat(), look = cutLook('ribs');
  const cap = cutFace(rim,n,look), tip = cutFace(rim,n.map(x=>-x),look);
  if (!cap || !tip) return null;
  // Matching irregular cortical edges. Move both lips and the interior of
  // the cap together so the fracture never opens into a hollow shell.
  for (const part of [cut.neg,cut.pos,cap,tip]) {
    const a = part.pos;
    for (let i=0; i<a.length; i+=3) {
      if (Math.abs(a[i+axis]*sign-plane) > .000002) continue;
      const u = a[i+1], v = a[i+2-axis];
      a[i+axis] += .0019*Math.sin(u*1170+v*550) + .0009*Math.sin(v*2130);
    }
  }
  return { keep:mergeGeometry([keep,cut.neg,cap]), piece:mergeGeometry([cut.pos,tip]) };
}

export function fracture(g, name, back) {
  const side = name[3] === 'L' ? 1 : -1, tier = Number(name[4]);
  // The back half shares a frame with the pelvis and collarbones. Its ribs
  // slope upwards toward the spine. Exclude the tip of the collarbone.
  const rear = back && split(back, (x,y,z) => {
    if (z <= -.009 || x*side < .056 || y < .107 || (y>.296 && Math.abs(x)>.104)) return false;
    return ribAt(x,y-.009) === name;
  }, 2, 1, -.009);
  // The bottom two pairs have free ends instead of meeting the sternum.
  const free = tier > 5 && rear, plane = free ? 0 : tier > 5 ? .072 : .032+tier*.001;
  const front = split(g, (x,y)=>x*side>plane && ribAt(x,y)===name, 0, side, free ? null : plane);
  if (!front) return null;
  const loose = mergeGeometry([front.piece, rear?.piece]);
  // A displaced fragment stays in the chest until someone pulls it.
  for (let i=0; i<loose.pos.length; i+=3) {
    const bend = Math.max(0,1-(side*loose.pos[i]-(free ? .048 : plane))/.048);
    loose.pos[i] += bend*side*.004;
    loose.pos[i+1] -= bend*.006;
    loose.pos[i+2] += bend*.009 + (rear ? .003 : 0);
  }
  return { cage:front.keep, back:rear?.keep, loose };
}
