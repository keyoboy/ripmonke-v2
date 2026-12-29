// The controllers of every headset, read the same way. Browsers list the buttons in one order: trigger, grip, touchpad, stick, and then
// A and B (X and Y on the left). Not every controller has all of them: a Vive has a touchpad and no stick, one for Windows Mixed Reality
// has a stick and a touchpad but no letters, and the grip of an Index feels how hard you squeeze.
const NEAR = .4, clean = v => (Math.abs(v) < .15 ? 0 : v);
/** What to press for something, as a hint says it. stick: what steers you. */
const NAMES = {
  touch: { menu: 'Y', heal: 'A OR B', camera: 'THE LEFT STICK IN', talk: 'THE RIGHT STICK IN', left: 'THE LEFT STICK', right: 'RIGHT STICK' },
  index: { menu: 'A ON THE LEFT', heal: 'A ON THE RIGHT', camera: 'THE LEFT STICK IN', talk: 'THE RIGHT STICK IN', left: 'THE LEFT STICK', right: 'RIGHT STICK' },
  motion: { menu: 'THE LEFT TOUCHPAD', heal: 'THE RIGHT TOUCHPAD', camera: 'THE LEFT STICK IN', talk: 'THE RIGHT STICK IN', left: 'THE LEFT STICK', right: 'RIGHT STICK' },
  wand: { menu: 'THE MIDDLE OF THE LEFT PAD', heal: 'THE MIDDLE OF THE RIGHT PAD', camera: 'THE BOTTOM OF THE LEFT PAD', talk: 'THE BOTTOM OF THE RIGHT PAD', left: 'THE LEFT PAD', right: 'RIGHT PAD, LEFT OR RIGHT' }
};
const KEYS = { menu: 'M', heal: 'H', camera: 'C', talk: 'T' }, RIGHT = ['heal', 'talk', 'right'];
/** Which kind of controller this is: 'touch' (Quest, Rift, Pico, Reverb G2, Cosmos, Focus), 'index', 'motion' or 'wand'. */
export function kindOf(G, profiles = []) {
  if (profiles.includes('valve-index')) return 'index'; const pad = G.axes.length === 2 && G.buttons.length === 3;
  return pad ? 'wand' : G.axes.length > 3 && G.buttons.length === 4 ? 'motion' : 'touch';
}
/** Which part of a Vive's touchpad is pressed. x, y: where the thumb is (y up). busy: the pad of this hand steers something right now. */
function part(h, x, y, busy) { const side = Math.abs(x) >= Math.abs(y); return Math.hypot(x, y) < NEAR ? (h ? 'heal' : 'menu') : busy ? 'steer' : h ? (side ? 'steer' : y > 0 ? 'heal' : 'talk') : side ? 'steer' : y > 0 ? 'menu' : 'camera'; }

export class Pads {
  /** changed: called when a different controller turns up, so that boards can say it the right way */
  constructor() { this.kinds = ['touch', 'touch']; this.mem = [{}, {}]; this.changed = null; }
  /** What to press for `what`, in words. vr: with a headset, otherwise it is a key. */
  name(what, vr = true) { return vr ? NAMES[this.kinds[+RIGHT.includes(what)]][what] : KEYS[what]; }
  /**
   * What hand h does. busy: its stick steers something: you fly, swim or swing (left), or hang in the air and roll (right).
   * @returns {{ squeeze: boolean, trig: boolean, feel: object, x: number, y: number, menu: boolean, camera: boolean, heal: boolean, talk: boolean }} x and y: the stick, y up
   */
  read(h, G, profiles, busy = false) {
    const M = this.mem[h], b = i => G.buttons[i], val = i => b(i)?.value || 0, on = i => !!b(i)?.pressed, kind = kindOf(G, profiles), tight = val(1), closed = kind === 'index' && on(1) ? .8 : 0; if (kind !== this.kinds[h]) { this.kinds[h] = kind; this.changed?.(); }
    const squeeze = M.squeeze = kind === 'index' ? tight > (M.squeeze ? .06 : .15) : tight > .55; // an Index only counts what goes beyond holding it
    const o = { squeeze, trig: val(0) > .6, feel: { squeeze: Math.max(tight, closed), trigger: val(0), point: !b(0)?.touched && val(0) <= .05, thumb: [2, 3, 4, 5, 6].some(i => b(i)?.touched || on(i)) }, x: 0, y: 0, menu: false, camera: false, heal: false, talk: false };
    if (kind === 'wand') {
      const x = G.axes[0] || 0, y = -(G.axes[1] || 0), l = Math.hypot(x, y); M.part = on(2) ? M.part || part(h, x, y, busy) : null; // sliding on does not turn it into something else
      if (M.part && M.part !== 'steer') o[M.part] = true; else if (h) { if (M.part) [o.x, o.y] = busy ? [x / (l || 1), y / (l || 1)] : [Math.sign(x), 0]; } else [o.x, o.y] = [clean(x), clean(y)];
      return o;
    }
    const x = G.axes[2] ?? G.axes[0] ?? 0, y = -(G.axes[3] ?? G.axes[1] ?? 0), more = on(4) || on(5) || (kind === 'motion' && on(2)); [o.x, o.y] = h ? [x, y] : [clean(x), clean(y)]; o[h ? 'heal' : 'menu'] = more; o[h ? 'talk' : 'camera'] = on(3); return o;
  }
}
export const pads = new Pads();
