import test from 'node:test';
import assert from 'node:assert/strict';
import { findHeadset, headsetHelp, onPC, vrTrouble } from '../js/headset.js';
const WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ';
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
  assert.match(headsetHelp(WIN + 'Chrome/138', 'unsupported'), /Quest Link, Steam Link, Virtual Desktop or SteamVR/);
  assert.match(headsetHelp(WIN + 'Gecko/20100101 Firefox/145.0', 'no-webxr'), /Chrome or Edge/);
  assert.match(headsetHelp('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/138', 'unsupported'), /do not work with this computer/);
});
test('which computers can have a headset', () => {
  for (const ua of [WIN + 'Chrome/138', 'Mozilla/5.0 (X11; Linux x86_64) Chrome/138']) assert.equal(onPC(ua), true); for (const ua of ['Mozilla/5.0 (X11; Linux x86_64; Quest 3S) OculusBrowser/40.0', 'Mozilla/5.0 (Linux; Android 14) Mobile', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)']) assert.equal(onPC(ua), false);
});
test('when VR does not start, a computer says what to do about it', () => {
  const say = (n, ua = WIN) => vrTrouble(new DOMException('no', n), ua); assert.match(say('NotAllowedError'), /allow virtual reality/); assert.match(say('InvalidStateError'), /Something else is using/); assert.match(say('NotSupportedError'), /did not answer.*NotSupportedError: no/);
  assert.equal(say('NotSupportedError', 'Mozilla/5.0 (X11; Linux x86_64; Quest 3S) OculusBrowser/40.0'), "VR didn't start: no"); assert.match(vrTrouble(undefined, WIN), /no reason given/);
});
