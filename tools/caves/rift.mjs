// The Nerite Rift (LEVEL=4). Unlike the other levels it is not put together out of halls and tunnels: it is a finished map. RIFT=folder says where the numbers are that
// rift_export.py took out of its Blender file. This file reads them and answers what world.mjs asks; riftrock.mjs makes the level out of them.
import { readFileSync } from 'node:fs'; import { MOVE, STILL, surface } from '../../js/riftplan.js'; import { build, Rays } from './rays.mjs'; import { tube, beyond } from './tube.mjs';
const dir = process.env.RIFT; let B = null, wall = null;
export const head = JSON.parse(readFileSync(`${dir}/head.json`));
const cut = (K, [at, n]) => { B ||= (b => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))(readFileSync(`${dir}/mesh.bin`)); return new K(B.slice(at, at + n * K.BYTES_PER_ELEMENT)); };
/** The meshes whose name has this in it. */
export const named = s => head.meshes.filter(m => m.name.replace(/\s+/g, ' ').includes(s));
/** One of them where it is in the caves: { pos, nor, idx, mat }. mat: which of its materials (m.mats) every triangle has. */
export function mesh(m) { const p = cut(Float32Array, m.pos), n = cut(Float32Array, m.nor); for (let i = 0; i < p.length; i += 3) { const [x, y, z] = [p[i], p[i + 1], p[i + 2]], [a, b, c] = [n[i], n[i + 1], n[i + 2]]; p[i] = x + MOVE[0]; p[i + 1] = z + MOVE[1]; p[i + 2] = MOVE[2] - y; n[i] = a; n[i + 1] = c; n[i + 2] = -b; } return { pos: p, nor: n, idx: cut(Uint32Array, m.idx), mat: cut(Uint8Array, m.mat) }; }
/** The skin of the rock is closed, and its front looks into the caves: so the first of it that is seen from a point tells whether that point is in the open. */
export function hollow(x, y, z) { if (!wall) { const m = mesh(named('continuous rock interior')[0]); wall = new Rays(build(m.pos, m.idx)); } return wall.cast(x, y, z, .3104, .2217, .9244, 900, false) && !wall.back; }

export const BOUNDS = { lo: [-124, -272, -374], hi: [98, -86, -32] }, ALL = BOUNDS, SIDE = 24, TRIS = 0, ROOF = 1e3, ROOMS = [], SEAS = [], LAND = [];
export const near = () => [[1], []], plain = (x, y, z) => (hollow(x, y, z) ? -1 : 1), field = plain, onFloor = () => false, gone = () => false, level = surface, arid = () => false, cracks = () => 0;
/** The tunnel is not in that skin. */
export const HOLLOW = (x, y, z) => y > STILL - 3 && z > -100 && beyond(x, z) > -.6 && tube(x, y, z) < -.4;
