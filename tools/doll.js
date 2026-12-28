// Where the pieces of an ape are when it sits, lies or hangs somewhere and does not move by itself.
import { Quaternion, Vector3 } from '../vendor/three.module.js';
import { JOINTS, S } from '../js/ape.js';
import { reach } from '../js/anim.js';

const V = a => new Vector3(...a), J = n => V(JOINTS.find(j => j.name === n).anchor);
/** Which way everything points. body and head: how they are turned, as quaternions. hands: where the left and the right wrist are, seen from
 *  below the middle of the body. point: which way the fingers point, for hands that lie flat. low: 1 when the elbows hang down.
 *  Gives { Body: { at, from, q }, ... }: the point v of a piece ends up at `at + q * (v - from)`. */
export function posture({ body = new Quaternion(), head = new Quaternion(), hands = [[.32, -.2, .1], [-.32, -.2, .1]], point = [null, null], low = [0, 0] } = {}) {
  const on = v => v.clone().applyQuaternion(body), zero = V([0, 0, 0]), neck = V([0, .61 * S, -.03 * S]), out = { Body: { at: zero, from: zero, q: body }, Head: { at: on(neck), from: neck, q: body.clone().multiply(head) } };
  ['L', 'R'].forEach((s, i) => {
    const sh = J('shoulder' + s), el = J('elbow' + s), wr = J('wrist' + s), a = on(sh), [u, f, h] = reach(i, a, V(hands[i]), body, point[i] && V(point[i]).normalize(), low[i]), b = el.clone().sub(sh).applyQuaternion(u).add(a), c = wr.clone().sub(el).applyQuaternion(f).add(b);
    out['UpperArm' + s] = { at: a, from: sh, q: u }; out['Forearm' + s] = { at: b, from: el, q: f }; out['Hand' + s] = { at: c, from: wr, q: h };
  }); return out;
}
