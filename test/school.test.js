import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Euler, Quaternion, Vector3 } from '../vendor/three.module.js';
import { DOORS, ROOMS, roomAt, seen } from '../js/schoolplan.js';
import { posture } from '../tools/doll.js';

const all = Object.values(ROOMS), dice = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647, inside = (x, z) => !(Math.abs(x) < .1 && z < -1.9) && !(Math.abs(x - 4) < .1 && z > 1.9) && all.some(({ box: [a, b, c, d] }) => x >= a && x <= b && z >= c && z <= d); // two walls stand on the line between two boxes
const gap = (x, z) => DOORS.some(d => { const [u, v] = d.along === 'x' ? [x, z] : [z, x]; return Math.abs(u - d.mid) < d.half && Math.abs(v - d.at) <= .1001; });
/** Is there anything between two points? Found out by walking there. */
const clear = (x, z, X, Z) => { const n = Math.ceil(Math.hypot(X - x, Z - z) / .02); for (let i = 1; i < n; i++) { const u = x + (X - x) * i / n, v = z + (Z - z) * i / n; if (!inside(u, v) && !gap(u, v)) return false; } return true; };

test('the rooms of the school do not overlap, and every point belongs to the room it is in', () => {
  const rnd = dice(3); for (const [i, { box: [a, b, c, d] }] of all.entries()) for (const { box: [e, f, g, h] } of all.slice(i + 1)) assert.ok(b <= e || f <= a || d <= g || h <= c);
  for (const R of all) for (let i = 0; i < 200; i++) { const [a, b, c, d] = R.box; assert.equal(roomAt(a + (b - a) * rnd(), c + (d - c) * rnd()).name, R.name); }
});
test('every door of the school joins the two rooms it says', () => {
  for (const d of DOORS) for (const u of [-.8, 0, .8]) for (const [s, R] of [[-1, d.a], [1, d.b]]) { const at = d.at + s * .15, mid = d.mid + u * d.half; assert.equal((d.along === 'x' ? roomAt(mid, at) : roomAt(at, mid)).name, R.name, `${d.a.name} | ${d.b.name}`); }
  const known = new Set([ROOMS.lobby]); for (const R of known) for (const d of R.doors) known.add(d.a === R ? d.b : d.a); assert.equal(known.size, all.length, 'every room can be reached');
});
test('no room that somebody can see through the open doors is ever left out', () => {
  const rnd = dice(11); let far = 0; while (far < 3000) {
    const { box: [a, b, c, d] } = all[rnd() * all.length | 0], D = DOORS[rnd() * DOORS.length | 0], door = rnd() < .8, u = D.mid + (rnd() - .5) * 2 * D.half, v = D.at; let x = a + (b - a) * rnd(), z = c + (d - c) * rnd(), t = rnd() * 6.2832; const w = .02 + rnd() * .9, r = Math.min(70, .5 / (rnd() + .007));
    if (door) { const k = rnd() * 7; [x, z] = D.along === 'x' ? [u, v] : [v, u]; x -= Math.cos(t) * k; z -= Math.sin(t) * k; } const X = x + Math.cos(t) * r, Z = z + Math.sin(t) * r; if (!inside(x, z) || !inside(X, Z) || !clear(x, z, X, Z)) continue; const R = roomAt(X, Z);
    const k = rnd() * w, view = [Math.cos(t - k), Math.sin(t - k), Math.cos(t + w - k), Math.sin(t + w - k)]; assert.ok(seen(x, z).has(R), `${R.name} from ${x} ${z}`); assert.ok(seen(x, z, view).has(R), `${R.name} from ${x} ${z}, looking there`); if (R !== roomAt(x, z)) far++;
  }
});
test('rooms that cannot be seen are left out, and the view into the others has a width', () => {
  const S = seen(-32.2, 8); assert.ok(!S.has(ROOMS.maths) && !S.has(ROOMS.gym) && !S.has(ROOMS.lobby)); assert.equal(S.get(ROOMS.girls), 9); assert.ok(S.get(ROOMS.hall2) > .02 && S.get(ROOMS.hall2) < 1);
  assert.deepEqual([...seen(-32.2, 8, [Math.cos(.8), Math.sin(.8), Math.cos(1.6), Math.sin(1.6)]).keys()].map(R => R.name), ['girls'], 'looking at the back wall'); assert.equal(seen(-32, 40), null); assert.equal(seen(0, 0).get(ROOMS.hall), 9);
  let n = 0, rnd = dice(5); for (let i = 0; i < 400; i++) { const { box: [a, b, c, d] } = all[rnd() * all.length | 0], t = rnd() * 6.2832; n += seen(a + (b - a) * rnd(), c + (d - c) * rnd(), [Math.cos(t), Math.sin(t), Math.cos(t + 1.7), Math.sin(t + 1.7)]).size; } assert.ok(n / 400 < 5, `${n / 400} rooms on average`);
});
test('there are no apes in the school, and no pieces of them', async () => {
  for (const f of ['school', 'schoolkit', 'schoolwest', 'schoolarts', 'schoolplan']) { const bad = readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8').match(/\b(ape|part|skull|eye|limb|posture)\(|handbones|humerus|asset|doll\.js|\bBONE\b/); assert.equal(bad, null, `${f}: ${bad?.[0]}`); }
  const pictures = readFileSync(new URL('../js/schoolart2.js', import.meta.url), 'utf8'), names = [...pictures.matchAll(/["']?(\w+)["']?: ?\[/g)].map(m => m[1]); assert.ok(names.length > 100, names.length); assert.deepEqual(names.filter(n => /^(face|fur|belly|palm|hand|skull|eye|organ|limb|noarm|bodyart|anatomy)(_|\d|$)/.test(n)), []);
});
test('an ape that sits somewhere holds its hands where it should and stays in one piece', () => {
  const body = new Quaternion().setFromEuler(new Euler(.2, 0, .1)), hands = [[.3, .15, .3], [-.28, .3, .25]], P = posture({ body, hands, head: new Quaternion().setFromEuler(new Euler(.3, .2, 0)), point: [[0, -.2, 1], null] }), put = (k, v) => v.clone().sub(P[k].from).applyQuaternion(P[k].q).add(P[k].at);
  for (const [i, s] of ['L', 'R'].entries()) { assert.ok(P['Hand' + s].at.distanceTo(new Vector3(...hands[i])) < .03, 'hand ' + s); for (const [a, b] of [['Body', 'UpperArm'], ['UpperArm', 'Forearm'], ['Forearm', 'Hand']]) { const A = P[a === 'Body' ? a : a + s], B = P[b + s]; assert.ok(A && put(a === 'Body' ? a : a + s, B.from).distanceTo(B.at) < 1e-6, `${a} and ${b}${s}`); } }
  assert.ok(put('Body', P.Head.from).distanceTo(P.Head.at) < 1e-6); const far = posture({ hands: [[2, 0, 0], [-2, 0, 0]] }); assert.ok(far.HandL.at.length() < 1, 'arms do not get longer');
});
