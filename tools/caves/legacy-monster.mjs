// Original Fleshbound skin used for static lab specimens in the cave builder.
import { PARTS } from '../../js/ape.js';
import { pieces, turnClaws } from '../../js/fingers.js';

/** own: this much of the index is the ape's own body, the rest is what grows on it. */
export function parseMonster(m, b) {
  const n = m.verts, i = m.index; if (b.byteLength !== n * (12 + 12 + 8 + 4 + 2) + i * 4) throw new Error('assets/monster.bin is damaged. Upload it again as a binary file');
  const w = new Float32Array(b, n * 24, n * 2), raw = new Uint8Array(b, n * 32 + i * 4, n * 4), two = new Uint8Array(b, n * 36 + i * 4, n * 2), col = new Float32Array(n * 3), kind = new Float32Array(n), W = new Float32Array(n * 4), I = new Uint16Array(n * 4);
  for (let k = 0; k < n; k++) { for (let j = 0; j < 3; j++) col[k * 3 + j] = (raw[k * 4 + j] / 255) ** 2.2; kind[k] = raw[k * 4 + 3]; for (let j = 0; j < 2; j++) { W[k * 4 + j] = w[k * 2 + j]; I[k * 4 + j] = two[k * 2 + j]; } }
  const pos = new Float32Array(b, 0, n * 3), nor = new Float32Array(b, n * 12, n * 3), idx = new Uint32Array(b, n * 32, i);
  const hands = ['HandL', 'HandR'].map((name, k) => { const list = [], side = k ? -1 : 1; for (let v = 0; v < n; v++) if (I[v * 4 + (W[v * 4] >= W[v * 4 + 1] ? 0 : 1)] === PARTS.indexOf(name)) list.push(v); const part = pieces(pos, idx, side, { list }); turnClaws(pos, nor, idx, part, side); return part; });
  return { hands, pos, nor, idx, col, kind, W, I, own: m.own };
}
