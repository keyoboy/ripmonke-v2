// A browser on Windows turns every shader into Direct3D code, which can take a second for each, and a headset needs a while for one as well. Three.js asks for the result right after it handed one over,
// so the whole page stands still until it is there, and with dozens of them one after another the browser says that the page isn't responding.
// So nobody asks before the browser says that a shader is done. Until then whatever needs it is left out of the picture, or drawn with `material.meanwhile` if it has one (see meanwhile.js), and the page stays awake.
const DONE = 0x91B1 /* COMPLETION_STATUS_KHR */, LATER = new Error('this shader is not ready yet'), NEW = 3, FIRST = 3; // so many are handed over, and used for the first time, in one picture
export class Patience {
  /** most: after so many ms it waits for a shader after all. silent: when the browser has not said of any that it is done for so long, it can't tell, and nobody asks it any more (on = false). */
  constructor(renderer, { most = 40000, silent = most } = {}) {
    const gl = renderer.getContext(), open = new Map(); Object.assign(this, { r: renderer, gl, open, on: !!gl.getExtension('KHR_parallel_shader_compile'), made: 0, late: 0, inside: false, no: new Set(), given: 0, used: 0, shade: false, quiet: 0, missing: new Set(), most, silent, heard: false }); if (!this.on) return;
    const create = gl.createProgram, link = gl.linkProgram, log = gl.getProgramInfoLog, ask = gl.getProgramParameter; this.ask = p => { const done = ask.call(gl, p, DONE); if (done) this.heard = true; return done; };
    gl.createProgram = () => { if (this.inside && this.on && this.given >= NEW) throw LATER; return create.call(gl); };
    gl.linkProgram = p => { link.call(gl, p); open.set(p, performance.now()); this.made++; this.given++; };
    gl.getProgramInfoLog = p => { this.mind(p); return log.call(gl, p); }; gl.getProgramParameter = (p, k) => { if (k !== DONE) this.mind(p); return ask.call(gl, p, k); }; // three.js starts with one of these two when it uses a program for the first time
    // a thousand times a picture, so nothing here may leave rubbish behind
    const draw = renderer.renderBufferDirect, can = (camera, scene, geo, mat, thing, group) => { try { draw.call(renderer, camera, scene, geo, mat, thing, group); return true; } catch (e) { if (e !== LATER) throw e; return false; } };
    renderer.renderBufferDirect = (camera, scene, geo, mat, thing, group) => {
      this.inside = true; try { if (can(camera, scene, geo, mat, thing, group)) return; this.late++; if (scene === null) { this.shade = true; return; } const plain = mat.meanwhile; if (!plain || !can(camera, scene, geo, plain, thing, group)) this.missing.add(thing); } finally { this.inside = false; }
    };
    const render = renderer.render; renderer.render = (...a) => { this.begin(); try { render.apply(renderer, a); } finally { this.end(); } };
    renderer.domElement.addEventListener('webglcontextlost', () => { open.clear(); this.made = this.quiet = 0; });
  }
  /** The last few pictures were complete. */
  get calm() { return !this.on || this.quiet > 2; }
  begin() { this.no.clear(); this.missing.clear(); this.given = this.used = this.late = 0; this.shade = false; }
  /** Shadows are only drawn when something changed, so those that were left out are drawn again. */
  end() { this.quiet = this.late || this.gl.isContextLost() ? 0 : this.quiet + 1; if (this.shade) this.r.shadowMap.needsUpdate = true; }
  /** Somebody wants to know something about this program. */
  mind(p) {
    const t = this.open.get(p); if (t === undefined) return; if (this.inside && this.on) { const old = performance.now() - t; if (this.no.has(p) || this.used >= FIRST || !(this.ask(p) || old > (this.heard ? this.most : this.silent))) { this.no.add(p); throw LATER; } if (!this.heard) this.on = false; } this.used++; this.open.delete(p);
  }
  /** Waits until pictures are complete, but no longer than `most` ms. tell(done, of) says how far it is. left(): how many more there will be that no picture has asked for yet. */
  async settle(most = 60000, tell = () => {}, left = () => 0) {
    const end = performance.now() + most; let was = '', of = 0; while (!this.calm || left()) { if (performance.now() > end) return false; const l = left(); of = Math.max(of, this.made + l); const n = of - l - this.open.size, now = `${n} ${of}`; if (now !== was && of) { was = now; tell(n, of); } await new Promise(r => setTimeout(r, 60)); } return true;
  }
}
