// Every bone and organ has to fit inside the skin. If one pokes out, a patch of it shows through the fur as soon as that part is opened.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Triangle, Vector3 } from '../vendor/three.module.js';
import { GIGA } from '../js/ape.js'; import { loadTestBodies } from './util.js';

const V = (a, i) => new Vector3(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]);
const faces = m => { const { pos, idx } = m.geo, o = []; for (let i = 0; i < idx.length; i += 3) o.push(new Triangle(V(pos, idx[i]), V(pos, idx[i + 1]), V(pos, idx[i + 2]))); return o; };
/** How often a closed skin wraps around a point: 0 outside it, 1 or more inside. */
function wraps(p, skin) {
  let turns = 0; const a = new Vector3(), b = new Vector3(), c = new Vector3(), n = new Vector3();
  for (const t of skin) { a.subVectors(t.a, p); b.subVectors(t.b, p); c.subVectors(t.c, p); const x = a.length(), y = b.length(), z = c.length(); turns += 2 * Math.atan2(a.dot(n.crossVectors(b, c)), x * y * z + a.dot(b) * z + b.dot(c) * x + c.dot(a) * y); }
  return Math.abs(turns) / (4 * Math.PI);
}
const asset = loadTestBodies();
for (const [who, meshes] of [['the ape', asset.meshes], ['Gigamonk', asset.shapes[GIGA]]]) {
  const all = Object.values(meshes), skins = new Map();
  for (const m of all) if (m.fur) skins.set(m.part, [...(skins.get(m.part) || []), ...faces(m)]);
  const seen = new Map(); for (const [part, skin] of skins) seen.set(part, skin.filter(t => wraps(t.getMidpoint(new Vector3()).addScaledVector(t.getNormal(new Vector3()), 1e-4), skin) < .5)); // the root of an ear lies inside the head: nobody sees that skin
  /** The spot of a bone or organ that comes nearest to the outside, in millimetres under the skin (minus: it sticks out). */
  const least = m => {
    const skin = skins.get(m.part), top = seen.get(m.part), pts = faces(m).map(t => t.getMidpoint(new Vector3())), n = new Vector3(); for (let i = 0; i < m.geo.pos.length / 3; i++) pts.push(V(m.geo.pos, i));
    return Math.min(...pts.map(p => { let d = 1e9; for (const t of top) d = Math.min(d, t.closestPointToPoint(p, n).distanceToSquared(p)); return Math.sqrt(d) * 1000 * (d < 1.6e-5 && wraps(p, skin) < .5 ? -1 : 1); }));
  };

  test(`${who}: the skull stays well under the skin of the head`, () => {
    for (const n of ['skull', 'skullcap', 'jaw', 'brain']) { const d = least(meshes[n]); assert.ok(d > 2, `${n} comes within ${d.toFixed(2)} mm of the outside`); }
  });
  test(`${who}: no bone or organ pokes out through the skin`, () => { // the neck is not in the list: it runs down into the body
    for (const m of all) if (!m.fur && !/inner/.test(m.kind) && !['skull', 'skullcap', 'jaw', 'brain', 'neck'].includes(m.name)) { const d = least(m); assert.ok(d > -.01, `${m.name} sticks out by ${(-d).toFixed(2)} mm`); }
  });
}
