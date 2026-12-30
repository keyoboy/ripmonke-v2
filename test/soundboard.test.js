import test from 'node:test'; import assert from 'node:assert'; import { readFileSync, statSync } from 'node:fs'; import { Vector3 } from '../vendor/three.module.js';
import { CLIPS, Soundboard } from '../js/soundboard.js';
const wait = () => new Promise(r => setTimeout(r, 5)), par = (v = 0) => ({ value: v, setTargetAtTime(x) { this.value = x; }, setValueAtTime(x) { this.value = x; }, cancelScheduledValues() {} });
/** Just enough of the browser's sound. */
function deck(o = {}) {
  const made = [], node = more => ({ to: [], connect(n) { this.to.push(n); return n; }, ...more }), out = node(), c = { currentTime: 0, decodeAudioData: async () => ({}), createGain: () => node({ gain: par(1) }), createPanner: () => node({ positionX: par(), positionY: par(), positionZ: par() }), createBufferSource: () => { const s = node({ start(at, skip) { this.at = [at, skip]; }, stop() { this.ended = true; } }); made.push(s); return s; } };
  const heads = { 2: new Vector3(3, 0, 0) }, asked = [], b = new Soundboard({ sound: { c, out }, me: () => 1, where: id => heads[id] || null, get: async f => { asked.push(f); if (o.broken?.()) throw new Error('offline'); return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }; }, ...o }); return { b, c, out, made, heads, asked };
}
test('the sounds are there, small enough, with a name, and no personal details in the files', () => {
  assert.deepEqual(CLIPS.map(k => k.file), ['tiki', 'rake', 'blyat', 'huss', 'dunk', 'airhorn', 'hamburger', 'money', 'lego', 'ting', 'brain']); for (const k of CLIPS) { const f = new URL(`../assets/sounds/${k.file}.mp3`, import.meta.url), b = readFileSync(f); assert.ok(statSync(f).size < 4e5, k.file); assert.ok(b[0] === 0xff && (b[1] & 0xe0) === 0xe0, 'starts with sound'); assert.ok(k.name && k.secs > 1 && k.vol > 0 && k.vol < 1.7); assert.ok(!/samsung|android|isom/i.test(b.toString('latin1')), k.file + ': nothing about the phone it came from'); }
});
test('your own sound is in your head, everybody else\'s comes from theirs and goes along', async () => {
  const s = deck(); s.b.play(1, 0); s.b.play(2, 1); await wait(); assert.equal(s.made.length, 2); const [own, far] = s.made.map(m => m.to[0]); assert.equal(own.to[0], s.out); assert.equal(own.gain.value, CLIPS[0].vol); const pan = far.to[0]; assert.equal(pan.to[0], s.out); assert.equal(pan.positionX.value, 3); s.heads[2].x = 7; s.b.tick(); assert.equal(pan.positionX.value, 7);
  const p = s.heads[2]; delete s.heads[2]; s.b.tick(); assert.equal(far.gain.value, 0, 'on another map'); s.heads[2] = p; s.b.tick(); assert.equal(far.gain.value, CLIPS[1].vol, 'and back');
});
test('one at a time for every player, it can be stopped, and it ends by itself', async () => {
  let n = 0; const s = deck({ changed: () => n++ }); s.b.play(1, 0); await wait(); s.c.currentTime = CLIPS[0].secs / 2; assert.deepEqual([s.b.now(1).i, +s.b.now(1).k.toFixed(3)], [0, .5]); s.b.play(1, 2); await wait(); assert.ok(s.made[0].ended && !s.made[1].ended); s.made[0].onended(); assert.equal(s.b.now(1).i, 2, 'the old one ending changes nothing'); s.made[1].onended(); assert.equal(s.b.now(1), null);
  s.b.play(1, 1); s.b.stop(1); await wait(); assert.equal(s.made.length, 2, 'stopped before it had loaded'); s.b.play(1, 1); s.b.play(2, 1); await wait(); s.b.clear(); assert.ok(s.made.slice(2).every(m => m.ended)); assert.equal(s.b.on.size, 0); for (const x of [-1, CLIPS.length, 1.5, 'a', undefined, '__proto__']) { await s.b.play(1, x); assert.equal(s.b.now(1), null, String(x)); } assert.ok(n > 6);
});
test('muted players are silent, slow downloads start where the others are, and a lost one is tried again', async () => {
  const off = new Set([2]), s = deck({ muted: id => off.has(id) }); s.b.play(2, 0); await wait(); assert.equal(s.made[0].to[0].gain.value, 0); off.clear(); s.b.tick(); assert.equal(s.made[0].to[0].gain.value, CLIPS[0].vol);
  const slow = deck(), P = slow.b.play(1, 0); slow.c.currentTime = 5; await P; assert.equal(slow.made[0].at[1], 5); const late = deck(), Q = late.b.play(1, 1); late.c.currentTime = 9; await Q; assert.equal(late.made.length, 0); assert.equal(late.b.now(1), null, 'over before it arrived');
  let bad = true; const was = console.warn; console.warn = () => {}; const lost = deck({ broken: () => bad }); lost.b.fetch(); await lost.b.play(1, 0); assert.equal(lost.b.now(1), null); bad = false; await lost.b.play(1, 0); assert.equal(lost.made.length, 1); lost.b.fetch(); await wait(); assert.equal(lost.asked.filter(f => f.includes('tiki')).length, 2, 'and then kept'); console.warn = was;
});
