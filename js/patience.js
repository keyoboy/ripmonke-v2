// A browser on Windows turns every shader into Direct3D code, which can take a second for each. Three.js asks for the result right after it handed one over,
// so the whole page stands still until it is there, and with dozens of them one after another the browser says that the page isn't responding.
// So nobody asks before the browser says that a shader is done. Until then whatever needs it is left out of the picture, or drawn with `material.meanwhile` if it has one (see meanwhile.js), and the page stays awake.
const DONE = 0x91B1 /* COMPLETION_STATUS_KHR */, LATER = new Error('this shader is not ready yet'), NEW = 3, FIRST = 3, GIVE_UP = 40000; // so many are handed over, and used for the first time, in one picture. After so many ms it waits after all
export class Patience {
  constructor(renderer) {
    const gl = renderer.getContext(), open = new Map(); Object.assign(this, { r: renderer, gl, open, on: !!gl.getExtension('KHR_parallel_shader_compile'), made: 0, late: 0, inside: false, no: new Set(), given: 0, used: 0, shade: false, quiet: 0, missing: new Set() }); if (!this.on) return;
    const create = gl.createProgram, link = gl.linkProgram, log = gl.getProgramInfoLog, ask = gl.getProgramParameter; this.ask = p => ask.call(gl, p, DONE);
    gl.createProgram = () => { if (this.inside && this.given >= NEW) throw LATER; return create.call(gl); };
    gl.linkProgram = p => { link.call(gl, p); open.set(p, performance.now()); this.made++; this.given++; };
    gl.getProgramInfoLog = p => { this.mind(p); return log.call(gl, p); }; gl.getProgramParameter = (p, k) => { if (k !== DONE) this.mind(p); return ask.call(gl, p, k); }; // three.js starts with one of these two when it uses a program for the first time
    const draw = renderer.renderBufferDirect, can = a => { try { draw.apply(renderer, a); return true; } catch (e) { if (e !== LATER) throw e; return false; } };
    renderer.renderBufferDirect = (...a) => {
      this.inside = true; try { if (can(a)) return; this.late++; if (a[1] === null) { this.shade = true; return; } const b = [...a]; b[3] = a[3].meanwhile; if (!b[3] || !can(b)) this.missing.add(a[4]); } finally { this.inside = false; }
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
    const t = this.open.get(p); if (t === undefined) return; if (this.inside && (this.no.has(p) || this.used >= FIRST || !(this.ask(p) || performance.now() - t > GIVE_UP))) { this.no.add(p); throw LATER; } this.used++; this.open.delete(p);
  }
  /** Waits until pictures are complete, but no longer than `most` ms. tell(done, of) says how far it is. */
  async settle(most = 60000, tell = () => {}) {
    const end = performance.now() + most; let was = ''; while (!this.calm) { if (performance.now() > end) return false; const n = this.made - this.open.size, now = `${n} ${this.made}`; if (now !== was && this.made) { was = now; tell(n, this.made); } await new Promise(r => setTimeout(r, 60)); } return true;
  }
}
