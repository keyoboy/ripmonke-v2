import { readFileSync } from 'node:fs'; import { parseApe, amethyst } from '../js/assets.js'; import { parseMonster } from '../js/monster.js'; import { shapes } from '../js/models.js';
export function loadTestApe() {
  const load = name => {
    const b = readFileSync(new URL(`../assets/${name}.bin`, import.meta.url));
    return parseApe(JSON.parse(readFileSync(new URL(`../assets/${name}.json`, import.meta.url))), b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  };
  return amethyst(load('ape'), load('amethyst'));
}
/** The same, with every other body loaded as well. */
export function loadTestBodies() {
  const read = (n, text) => { const b = readFileSync(new URL('../assets/' + n, import.meta.url)); return text ? JSON.parse(b) : b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, a = loadTestApe();
  a.shapes = shapes(a, parseMonster(read('monster.json', true), read('monster.bin')), { meta: read('robot.json', true), buf: read('robot.bin') }, { meta: read('giga.json', true), buf: read('giga.bin') }, { meta: read('thragg.json', true), buf: read('thragg.bin') }); return a;
}
