import { readFileSync } from 'node:fs'; import { parseApe } from '../js/assets.js'; import { parseMonster } from '../js/monster.js'; import { shapes } from '../js/models.js';
export function loadTestApe() {
  const b = readFileSync(new URL('../assets/ape.bin', import.meta.url));
  return parseApe(JSON.parse(readFileSync(new URL('../assets/ape.json', import.meta.url))), b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
}
/** The same, with the monster and the robot loaded as well. */
export function loadTestBodies() {
  const read = (n, text) => { const b = readFileSync(new URL('../assets/' + n, import.meta.url)); return text ? JSON.parse(b) : b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, a = loadTestApe();
  a.shapes = shapes(a.meshes, parseMonster(read('monster.json', true), read('monster.bin')), { meta: read('robot.json', true), buf: read('robot.bin') }); return a;
}
