import { readFileSync } from 'node:fs'; import { parseApe } from '../js/assets.js';
export function loadTestApe() {
  const b = readFileSync(new URL('../assets/ape.bin', import.meta.url));
  return parseApe(JSON.parse(readFileSync(new URL('../assets/ape.json', import.meta.url))), b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
}
