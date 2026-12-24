// The first thing that runs: the picture, and for the Store app an early start into VR with a loading screen,
// because the forest, the apes and the physics take a while to arrive.
import * as T from '../vendor/three.module.js';
import { launchInfo } from './account.js';

export const launch = launchInfo();
export const scene = new T.Scene(), renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(1); document.getElementById('view').append(renderer.domElement);
export const camera = new T.PerspectiveCamera(78, 1, .04, 200);

function loadingRoom() {
  const s = new T.Scene(); s.background = new T.Color('#05070d'); const c = document.createElement('canvas'); c.width = 1024; c.height = 320; const x = c.getContext('2d');
  x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '900 150px system-ui, sans-serif'; x.fillText('RIPMONKE', 512, 150); x.fillStyle = '#9fb4d0'; x.font = '700 52px system-ui, sans-serif'; x.fillText('Growing the forest…', 512, 260);
  const sign = new T.Mesh(new T.PlaneGeometry(1.6, .5), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, toneMapped: false })); sign.position.set(0, 1.55, -2); s.add(sign);
  const ring = new T.Mesh(new T.TorusGeometry(.13, .018, 8, 40, Math.PI * 1.5), new T.MeshBasicMaterial({ color: '#19b5ff', toneMapped: false })); ring.position.set(0, 1.12, -2); s.add(ring);
  return { s, ring };
}
/** Starts VR. The caller decides what to draw. */
export async function openVR() { const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] }); await renderer.xr.setSession(s); return s; }
/** The Store app's session, already showing the loading screen; null in a browser or when it could not start. */
export const early = !launch.app ? Promise.resolve(null) : (async () => {
  try {
    if (!await navigator.xr?.isSessionSupported('immersive-vr')) return null; const s = await openVR(), room = loadingRoom(), cam = new T.PerspectiveCamera(78, 1, .04, 50);
    renderer.setAnimationLoop(t => { room.ring.rotation.z = -t / 300; renderer.render(room.s, cam); }); document.body.dataset.loadingvr = '1'; return s;
  } catch { return null; }
})();
