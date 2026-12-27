import test from 'node:test'; import assert from 'node:assert'; import { readFileSync } from 'node:fs'; import vm from 'node:vm';
const code = readFileSync(new URL('../server/public/sw.js', import.meta.url), 'utf8');
async function push(answer, windows = []) {
  const on = {}, shown = [], did = []; vm.runInNewContext(code, { addEventListener: (k, f) => { on[k] = f; }, registration: { showNotification: async (t, o) => shown.push([t, o]) }, fetch: async () => { if (answer instanceof Error) throw answer; return { json: async () => answer }; }, clients: { matchAll: async () => windows.map(() => ({ postMessage: m => did.push(m), focus: async () => did.push('focus') })), openWindow: async u => did.push(u) } });
  let w; on.push({ waitUntil: p => { w = p; } }); await w; on.notificationclick({ notification: { close() {}, data: shown[0][1].data }, waitUntil: p => { w = p; } }); await w; return { title: shown[0][0], did, n: shown.length };
}
test('a notice says what happened and leads to the right tab', async () => {
  const rep = (at, done = 0) => ({ at, done, name: 'X' }), ask = (at, state = 'ask') => ({ at, state, name: 'MIA' });
  let r = await push({ reports: [rep(5)], access: [ask(9)] }); assert.match(r.title, /MIA asks for the mod menu/); assert.deepEqual(r.did, ['/#authorizer']); r = await push({ reports: [rep(9)], access: [ask(5)] }, [1]); assert.match(r.title, /reported/); assert.deepEqual(r.did, ['reports', 'focus']);
  r = await push({ reports: [rep(9, 1)], access: [ask(10, 'yes'), ask(2)] }); assert.match(r.title, /MIA/); for (const bad of [new Error('offline'), { error: 'log in' }, { reports: [], access: [] }]) { r = await push(bad); assert.match(r.title, /moderator is needed/); assert.equal(r.n, 1); }
});
