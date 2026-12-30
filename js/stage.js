// The first thing that runs: the picture, and for the Store app an early start into VR with a loading screen,
// because the forest, the apes and the physics take a while to arrive.
import * as T from '../vendor/three.module.js';
import { launchInfo } from './account.js';
import { C, words, wet, ink } from './theme.js';
import { Power } from './power.js';
import { Mirror } from './mirror.js';
import { Keep } from './keep.js';
import { onPC } from './headset.js';
import { Patience } from './patience.js';
import { again, kindOf, nap, wait } from './refusal.js';

export const launch = launchInfo();
export const power = new Power((() => { try { return localStorage; } catch { return null; } })());
/** The browser can refuse the graphics card: for a moment after it crashed, or only for the demanding settings. So ask again, for less each time. When nothing helps, the title page says what does, and the game goes on as soon as the browser lets it. */
async function graphics() {
  const note = document.getElementById('note'), load = document.getElementById('load'); for (;;) {
    let said = '', why; for (const [ms, o] of [[0, { antialias: true, powerPreference: 'high-performance' }], [0, { antialias: true }], [400, { antialias: false }], [1500, { antialias: false, powerPreference: 'low-power' }], [2500, { antialias: false }]].slice(power.now.smooth ? 0 : 2)) {
      if (ms) await nap(ms); const canvas = document.createElement('canvas'); canvas.style.display = 'block'; canvas.addEventListener('webglcontextcreationerror', e => { said = e.statusMessage || said; }); try { return new T.WebGLRenderer({ canvas, ...o }); } catch (e) { why = e; if (kindOf(said) === 'break') break; }
    } load.hidden = true; await wait(note, said || why.message, power); load.hidden = false;
  }
}
const pc = onPC(navigator.userAgent), soon = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
/** Copies of everything painted, for when a computer restarts its graphics. */
export const keep = pc ? new Keep().start() : null;
export const scene = new T.Scene(), renderer = await graphics();
power.apply = () => { if (pc && !again()) keep.back(); }; power.watch(renderer); renderer.domElement.addEventListener('webglcontextlost', () => keep?.gone()); // while the game loads it starts from the beginning, later main.js knows better
// Browser 159 can crash when a page asks for something new while it is still busy with a shader. Three.js asks for these when it needs them, so ask before there is any shader.
if (pc) for (const x of ['KHR_parallel_shader_compile', 'EXT_texture_filter_anisotropic', 'WEBGL_multi_draw', 'EXT_clip_control']) renderer.extensions.has(x);
/** Keeps the picture going while the browser gets shaders ready. */
export const patience = new Patience(renderer, pc ? { strict: true } : { most: 15000, silent: 6000 }); renderer.debug.checkShaderErrors = /[?&]debug\b/.test(location.search); // every question has to wait for the graphics card
power.more = () => `${Math.round(performance.now()/1000)} s after the start, ${patience.made} shaders, ${patience.refused.size} refused${patience.refused.size ? ': ' + [...patience.refused.values()][0] : ''}`;
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(1); document.getElementById('view').append(renderer.domElement);
export const camera = new T.PerspectiveCamera(78, 1, .04, 200);
/** What the window shows while a PC headset is on. */
export const watch = new Mirror(renderer, scene); renderer.xr.addEventListener('sessionend', () => watch.close());

let ready = null;
/** A laptop can have its headset on another graphics card than the browser uses. Moving there takes a moment and wipes the page, so do it before VR starts, but only for somebody who wants to go into VR: whoever plays with the mouse never needs it. */
export const adapt = () => (!pc ? Promise.resolve() : ready ??= (async () => {
  try { if (!await soon(navigator.xr?.isSessionSupported('immersive-vr'), 2500)) { ready = null; return; } power.moving = true; await soon(renderer.getContext().makeXRCompatible(), 12000); } catch { ready = null; } finally { power.moving = false; }
})());

/** Pitch black, the name in blood, and something that watches while the forest grows. */
function loadingRoom() {
  const s = new T.Scene(); s.background = new T.Color('#050101'); const c = document.createElement('canvas'); c.width = 1024; c.height = 400; const x = c.getContext('2d'), map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
  ink(() => { x.clearRect(0, 0, 1024, 400); wet(x, 'RIPMONKE', 512, 130, 170, C.blood, { glow: 34, max: 960 }); words(x, 'SOMETHING IS WAKING UP IN THE FOREST…', 512, 330, 46, C.text, { max: 960 }); map.needsUpdate = true; });
  const flat = o => new T.MeshBasicMaterial({ transparent: true, toneMapped: false, ...o }), sign = new T.Mesh(new T.PlaneGeometry(1.6, .625), flat({ map })); sign.position.set(0, 1.55, -2); s.add(sign);
  const g = document.createElement('canvas'); g.width = 128; g.height = 80; const y = g.getContext('2d'); y.shadowColor = '#ff2a10'; y.shadowBlur = 22; y.fillStyle = '#ff4a22'; for (let i = 0; i < 3; i++) { y.beginPath(); y.moveTo(24, 34); y.quadraticCurveTo(66, 18, 104, 48); y.quadraticCurveTo(60, 66, 24, 34); y.fill(); } y.shadowBlur = 0; y.fillStyle = '#120200'; y.beginPath(); y.ellipse(66, 41, 5, 14, 0, 0, 7); y.fill(); const glow = new T.CanvasTexture(g); glow.colorSpace = T.SRGBColorSpace;
  const eyes = [-1, 1].map(k => { const m = new T.Mesh(new T.PlaneGeometry(.17, .106), flat({ map: glow, side: T.DoubleSide })); m.position.set(k * .13, 2.06, -2.1); m.scale.x = k < 0 ? 1 : -1; s.add(m); return m; });
  const ring = new T.Mesh(new T.TorusGeometry(.11, .016, 8, 40, Math.PI * 1.5), new T.MeshBasicMaterial({ color: '#c9160c', toneMapped: false })); ring.position.set(0, 1.06, -2); s.add(ring);
  return { s, tick(t) { ring.rotation.z = -t / 300; const k = t / 1000 % 4.6, shut = k < .22 ? Math.abs(k - .11) / .11 : 1; for (const e of eyes) { e.scale.y = Math.max(.04, shut); e.position.x = Math.sign(e.position.x) * .13 + Math.sin(t / 2600) * .02; } } };
}
/** Starts VR. The caller decides what to draw. */
export async function openVR() {
  const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] }); power.moving = true; // a laptop with two graphics cards moves the picture to the one of the headset now
  try { await renderer.xr.setSession(s); } catch (e) { s.end().catch(() => {}); throw e; } finally { power.moving = false; } watch.open(); return s;
}
/** Draws the loading screen over everything that was drawn before: curtain.draw(ms). There is none in a browser. */
export const curtain = { draw: null };
/** The Store app's session, already showing the loading screen; null in a browser or when it could not start. */
export const early = !launch.app ? Promise.resolve(null) : (async () => {
  try {
    if (!await navigator.xr?.isSessionSupported('immersive-vr')) return null; const s = await openVR(), room = loadingRoom(), cam = new T.PerspectiveCamera(78, 1, .04, 50);
    renderer.setAnimationLoop(curtain.draw = t => { room.tick(t); renderer.render(room.s, cam); }); document.body.dataset.loadingvr = '1'; return s;
  } catch { return null; }
})();
