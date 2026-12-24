import test from 'node:test'; import assert from 'node:assert'; import { Lock } from '../js/keypad.js';
const type = (l, s) => [...s].map(k => l.press(k)).at(-1);
test('only 80085 opens the lock', () => {
  const l = new Lock(); assert.equal(type(l, '8008'), 'more'); assert.equal(l.press('5'), 'open'); assert.equal(l.typed, '');
  for (const s of ['80086', '00000', '58008', '08008']) assert.equal(type(l, s), 'wrong', s); assert.equal(type(l, '80085'), 'open', 'a wrong try leaves nothing behind');
});
test('delete and clear', () => { const l = new Lock(); assert.equal(type(l, '809<085'), 'open'); assert.equal(type(l, '123C80085'), 'open'); assert.equal(type(l, '<<C'), 'more'); assert.equal(l.typed, ''); });
