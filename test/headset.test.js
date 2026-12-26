import test from 'node:test';
import assert from 'node:assert/strict';
import { findHeadset, headsetHelp } from '../js/headset.js';
test('finds a headset, and says why when it cannot', async () => {
  assert.deepEqual(await findHeadset({ isSessionSupported: async () => true }), { ok: true, why: '' });
  assert.equal((await findHeadset({ isSessionSupported: async () => false })).why, 'unsupported');
  assert.equal((await findHeadset(undefined)).why, 'no-webxr');
  assert.equal((await findHeadset({ isSessionSupported: async () => { throw new DOMException('no', 'SecurityError'); } })).why, 'SecurityError');
});
test('the help fits the device', () => {
  assert.match(headsetHelp('Mozilla/5.0 (X11; Linux x86_64; Quest 3S) AppleWebKit/537.36 OculusBrowser/40.0 Chrome/138 VR Safari/537.36', 'unsupported'), /restart your headset.*unsupported, browser 40\.0/);
  assert.match(headsetHelp('Mozilla/5.0 (Linux; Android 14; Quest 3S; wv) Chrome/138 Mobile', 'no-webxr'), /This app cannot/);
  assert.match(headsetHelp('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)', 'no-webxr'), /phone/);
  assert.match(headsetHelp('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/138', 'unsupported'), /Quest Link/);
});
