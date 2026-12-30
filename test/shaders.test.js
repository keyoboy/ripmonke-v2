// Microsoft's shader compiler, which every browser on Windows uses, gives up on a `discard` inside a loop as soon as the loop calls a function ("internal error: invalid access of unbound variable").
// Nobody else complains, and even the browser calls it a success. So this looks at the text of the shaders themselves.
import test from 'node:test'; import assert from 'node:assert'; import { readFileSync, readdirSync } from 'node:fs';
/** What a loop repeats, from the place where it starts. */
export function body(s, at) {
  let i = s.indexOf('(', at), n = 0; for (; i < s.length; i++) { if (s[i] === '(') n++; else if (s[i] === ')' && !--n) { i++; break; } } const from = i; // behind for (…)
  for (n = 0; i < s.length; i++) { if (s[i] === '{' || s[i] === '(') n++; else if (s[i] === ')') n--; else if (s[i] === '}' && --n <= 0) return s.slice(from, i + 1); else if (s[i] === ';' && !n) return s.slice(from, i + 1); } return s.slice(from);
}
const loops = s => [...s.matchAll(/\bfor\s*\(\s*(?:int|float)\b/g)].map(m => body(s, m.index));
test('it finds what a loop repeats', () => { assert.deepEqual(loops('for (int i = 0; i < 3; i++) if (a(i)) { b(); if (c) discard; } discard;'), [' if (a(i)) { b(); if (c) discard; }']); assert.deepEqual(loops('for(int i=0;i<3;i++) x += y(i); discard;'), [' x += y(i);']); });
test('no shader throws a pixel away inside a loop', () => {
  let n = 0; for (const f of readdirSync(new URL('../js/', import.meta.url)).filter(f => f.endsWith('.js'))) for (const l of loops(readFileSync(new URL('../js/' + f, import.meta.url), 'utf8'))) { n++; assert.ok(!/\bdiscard\b/.test(l), `${f}: ${l.slice(0, 120)}`); } assert.ok(n > 0, 'there are loops to look at');
});
