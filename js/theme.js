// What every menu, sign and label is made of: something dark and stained, painted on with blood.
// The fonts are declared in index.html. Everything here is drawn once per size and kept.
import { cheese } from './cheese.js';
export const C = { bg: '#0a0403', panel: '#210e0b', line: '#8a1a14', get blood() { return cheese.value ? '#ffc634' : '#ff3a26'; }, text: '#f1e6cc', dim: '#b89d84', off: '#120706', bad: '#ff8142', good: '#aede52', gold: '#f5bf3f', main: '#74110c', pick: '#a8170f', kill: '#b81810', hole: '#050101' };
export const FONT = 'RipText, "Arial Narrow", Roboto, system-ui, sans-serif', BLOOD = 'RipBlood, Impact, "Arial Black", Roboto, system-ui, sans-serif';
export const CURL = 'RipCurl, Georgia, serif'; // the community manager menu
const web = typeof document !== 'undefined'; let here = !web || !document.fonts, waiting = [];
/** Both fonts have arrived, or never will. */
export const inked = here ? Promise.resolve() : Promise.allSettled(['700 40px RipText', '400 40px RipBlood', '400 40px RipCurl'].map(f => document.fonts.load(f))).then(() => { here = true; tall.clear(); const w = waiting; waiting = []; for (const f of w) f(); });
/** Draws now, and once more if the fonts were still on their way. */
export function ink(draw) { draw(); if (!here) waiting.push(draw); }

export const rand = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, tall = new Map();
/** Text whose capitals are centred on y, whatever font it ends up in. */
export function words(x, s, X, y, size, col, { align = 'center', max, face = FONT, weight = 700, edge, thick = 0 } = {}) {
  if (!tall.has(face)) { x.font = `${weight} 100px ${face}`; tall.set(face, (x.measureText('H').actualBoundingBoxAscent || 72) / 200); }
  x.font = `${weight} ${size}px ${face}`; x.textAlign = align; x.textBaseline = 'alphabetic'; y += size * tall.get(face);
  if (thick) { x.lineJoin = 'round'; x.lineWidth = thick; x.strokeStyle = edge; x.strokeText(s, X, y, max); } x.fillStyle = col; x.fillText(s, X, y, max);
}

const mix = (hex, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - Math.abs(k)) + (k > 0 ? 255 * k : 0)).toString(16).padStart(2, '0')).join('');
/** Big letters in fresh paint: lit from above, dark where it gathers, with a dim glow around it. */
export function wet(x, s, X, y, size, col, { max, glow = 14, back = 0 } = {}) {
  const o = { max, face: BLOOD, weight: 400 }; x.save(); x.shadowColor = col; x.shadowBlur = glow; words(x, s, X, y + size * .04, size, mix(col, -.72), { ...o, edge: '#050201', thick: back }); x.restore();
  const g = x.createLinearGradient(0, y - size * .42, 0, y + size * .62); g.addColorStop(0, mix(col, .22)); g.addColorStop(.3, col); g.addColorStop(.66, mix(col, -.30)); g.addColorStop(1, mix(col, -.52)); words(x, s, X, y, size, g, o);
}

/** A rectangle somebody hacked out with something blunt. Leaves the path ready to fill or stroke. */
export function hacked(x, X, Y, W, H, r, seed = X * 7 + Y * 13 + W * 3 + H, step = 30) {
  const R = rand(seed | 0), j = () => (R() * 2 - 1) * r; x.beginPath(); let first = true;
  for (const [ax, ay, bx, by] of [[X, Y, X + W, Y], [X + W, Y, X + W, Y + H], [X + W, Y + H, X, Y + H], [X, Y + H, X, Y]]) { const n = Math.max(2, Math.round((Math.abs(bx - ax) + Math.abs(by - ay)) / step)); for (let i = 0; i < n; i++) { const t = (i + (i ? (R() - .5) * .7 : .12)) / n, px = ax + (bx - ax) * t + j(), py = ay + (by - ay) * t + j(); first ? x.moveTo(px, py) : x.lineTo(px, py); first = false; } }
  x.closePath();
}
/** Blood hanging off a line from X0 to X1 at height y. */
export function drips(x, X0, X1, y, { seed = X0 + X1 * 3 + y, long = 40, thick = 6, gap = 46, deep = 6, top = '#8d110b', low = '#4b0604', shine = .3 } = {}) {
  if (cheese.value && (top==='#8d110b' || top==='#9c130c')) { top='#f8ae27'; low='#ad5808'; }
  const R = rand(seed | 0), D = []; let a = X0 + gap * R(); while (a < X1 - thick * 2) { const w = thick * (.55 + R() * .75); D.push([a, w, deep + long * (.18 + .82 * R() ** 2.2)]); a += w * 4 + gap * (.35 + R() * 1.3); }
  x.beginPath(); x.moveTo(X0, y - 2); x.lineTo(X0, y + deep * .4); let at = X0;
  for (const [c, w, l] of D) { x.quadraticCurveTo((at + c - w * 2) / 2, y + deep * (.5 + R() * .9), c - w * 2, y + deep); x.quadraticCurveTo(c - w, y + deep, c - w * .8, y + deep + Math.min(12, l * .4)); x.lineTo(c - w * .62, y + l); x.bezierCurveTo(c - w * 1.25, y + l + w * 1.7, c + w * 1.25, y + l + w * 1.7, c + w * .62, y + l); x.lineTo(c + w * .8, y + deep + Math.min(12, l * .4)); x.quadraticCurveTo(c + w, y + deep, c + w * 2, y + deep); at = c + w * 2; }
  x.quadraticCurveTo((at + X1) / 2, y + deep, X1, y + deep * .4); x.lineTo(X1, y - 2); x.closePath(); const g = x.createLinearGradient(0, y, 0, y + deep + long); g.addColorStop(0, top); g.addColorStop(1, low); x.fillStyle = g; x.fill();
  if (shine) { x.save(); x.globalAlpha = shine; x.strokeStyle = '#ffb3a0'; x.lineCap = 'round'; for (const [c, w, l] of D) if (l > deep + 9) { x.lineWidth = Math.max(1, w * .26); x.beginPath(); x.moveTo(c - w * .28, y + deep + 5); x.lineTo(c - w * .2, y + l - 1); x.stroke(); } x.restore(); }
}
/** Three long cuts, the way a hand with claws leaves them. */
export function claws(x, X, Y, len, turn, { n = 3, seed = X + Y, deep = 1, wide = 24 } = {}) {
  const R = rand(seed | 0); x.save(); x.translate(X, Y); x.rotate(turn);
  for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * wide * (.85 + R() * .3), l = len * (.72 + R() * .28), s = len * .1 * R(), b = len * (.05 + R() * .05), w = 5 + R() * 4; for (const [dy, c] of [[1.6, `rgba(255,150,120,${.13 * deep})`], [0, `rgba(0,0,0,${.72 * deep})`]]) { x.beginPath(); x.moveTo(s, o + dy); x.quadraticCurveTo(l * .5, o - b - w + dy, l, o + dy); x.quadraticCurveTo(l * .5, o - b + w + dy, s, o + dy); x.fillStyle = c; x.fill(); } }
  x.restore();
}
/** An ape's hand: a thumb and two thick fingers. About 130 wide and 190 high around 0,0. */
export function paw() {
  const p = new Path2D(), add = (a, b, w, l, r) => { const f = new Path2D(); f.roundRect(-w / 2, -l, w, l + 24, w / 2); p.addPath(f, new DOMMatrix().translate(a, b).rotate(r * 57.3)); }; p.roundRect(-46, -14, 92, 92, 36); add(-23, 6, 41, 92, -.09); add(24, 6, 41, 88, .11); add(-40, 50, 35, 66, -.98); return p;
}
let dirt, print, printCheese;
/** Old stains: a red-brown and a black that never quite repeat. */
function grime() {
  if (dirt) return dirt; const n = 256; dirt = sheet(n, n); const x = dirt.getContext('2d'), d = x.createImageData(n, n), R = rand(11), L = Float32Array.from({ length: 4096 }, R), at = (a, b) => L[((b & 63) << 6) + (a & 63)], s = t => t * t * (3 - 2 * t);
  const v = (a, b) => { const i = Math.floor(a), j = Math.floor(b), u = s(a - i), w = s(b - j); return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w; };
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 4) { const a = v(i / 40, j / 40) * .48 + v(i / 16 + 9, j / 16) * .28 + v(i / 7, j / 7 + 5) * .16 + v(i / 3, j / 3) * .08, up = a > .5; d.data[k] = up ? 150 : 0; d.data[k + 1] = up ? 26 : 0; d.data[k + 2] = up ? 16 : 0; d.data[k + 3] = Math.min(255, Math.abs(a - .5) * (up ? 720 : 900)); }
  x.putImageData(d, 0, 0); return dirt;
}
/** A hand that was put down wet and dragged a little. */
export function handprint() {
  if (print && printCheese===cheese.value) return print;
  printCheese=cheese.value;
  print = sheet(300, 340); const x = print.getContext('2d'), R = rand(5); x.translate(150, 170); const p = paw(); for (let i = 0; i < 9; i++) { x.globalAlpha = i ? .10 : .9; x.fillStyle = cheese.value ? '#ffbb24' : '#a3130c'; x.save(); x.translate(i * 1.2, i * 6); x.scale(1.2, 1.2); x.fill(p); x.restore(); }
  x.globalCompositeOperation = 'destination-out'; x.globalAlpha = .8; x.drawImage(grime(), -170, -190, 340, 380); for (let i = 0; i < 70; i++) { x.globalAlpha = .25 + R() * .5; x.beginPath(); x.ellipse(-90 + R() * 180, -150 + R() * 290, 1 + R() * 3, 6 + R() * 26, .1, 0, 7); x.fill(); } return print;
}
const kept = new Map(), once = (key, w, h, draw) => { if (!kept.has(key)) { const c = sheet(w, h); draw(c.getContext('2d')); kept.set(key, c); } return kept.get(key); };
/** The graphics restarted, and what was drawn before is blank now. */
export function forget() { kept.clear(); dirt = print = null; }
/** The board behind a menu. */
export const backdrop = (w, h) => once(`board ${w} ${h} ${cheese.value}`, w, h, x => {
  const m = Math.min(w, h), R = rand(w * 31 + h); hacked(x, 9, 9, w - 18, h - 18, 7, w + h, 42); const g = x.createRadialGradient(w * .5, h * .42, m * .1, w * .5, h * .5, Math.hypot(w, h) * .56); g.addColorStop(0, '#2a100c'); g.addColorStop(.55, '#150706'); g.addColorStop(1, '#070202'); x.fillStyle = g; x.fill();
  x.save(); x.clip(); x.globalAlpha = .34; x.drawImage(grime(), 0, 0, w, h); x.globalAlpha = .16; x.drawImage(grime(), 60, 20, 90, 90, 0, 0, w, h);
  x.globalAlpha = .30; x.save(); x.translate(w - m * .17, h - m * .20); x.rotate(.42); const k = m * .40 / 300; x.scale(k, k); x.drawImage(handprint(), -150, -170); x.restore(); x.globalAlpha = 1;
  claws(x, w * .10, h * .74, m * .52, -.62, { seed: w, deep: .75, wide: m * .038 }); claws(x, w * .70, h * .20, m * .34, 1.1, { seed: h, deep: .6, wide: m * .03 });
  for (let i = 0; i < 46; i++) { const a = R() * 6.28, d = m * (.02 + .3 * R() ** 2), r = 1 + 5 * R() ** 3; x.fillStyle = `rgba(${cheese.value ? '241,157,29' : '150,16,10'},${.25 + R() * .4})`; x.beginPath(); x.ellipse(w * .06 + Math.abs(Math.cos(a)) * d, h * .95 - Math.abs(Math.sin(a)) * d, r, r * (1 + R()), a, 0, 7); x.fill(); }
  x.shadowColor = '#000'; x.shadowBlur = m * .09; x.lineWidth = 26; x.strokeStyle = '#040101'; hacked(x, 0, 0, w, h, 5, w + h, 42); x.stroke(); x.shadowBlur = 0; x.restore();
  hacked(x, 9, 9, w - 18, h - 18, 7, w + h, 42); x.lineJoin = 'round'; x.lineWidth = 9; x.strokeStyle = '#3f0906'; x.stroke(); x.lineWidth = 3; x.strokeStyle = '#a81c13'; x.stroke();
  x.save(); hacked(x, 9, 9, w - 18, h - 18, 7, w + h, 42); x.clip(); drips(x, 0, w * .24, 8, { long: m * .13, thick: 6, gap: 30, deep: 9, seed: 3 }); drips(x, w * .76, w, 8, { long: m * .16, thick: 7, gap: 28, deep: 10, seed: 8 }); drips(x, w * .22, w * .78, 8, { long: 14, thick: 4, gap: 60, deep: 5, seed: 6 }); x.restore();
});
/** A wide wipe of blood, thin at both ends. */
export function smear(x, X0, X1, y, t, col = cheese.value ? '#d98d11' : '#8f150e') { const R = rand(X0 + X1 + y | 0), n = 22, P = []; for (let i = 0; i <= n; i++) { const k = i / n; P.push([X0 + (X1 - X0) * k, t * (.25 + .75 * Math.sin(Math.PI * Math.min(1, k * 1.5 + .06)) ** .6) * (.55 + R() * .75), (R() - .5) * t * .5]); } x.beginPath(); P.forEach(([a, h, o], i) => x[i ? 'lineTo' : 'moveTo'](a, y + o - h / 2)); for (const [a, h, o] of P.reverse()) x.lineTo(a, y + o + h / 2); x.closePath(); x.fillStyle = col; x.fill(); }
/** A button: heavy, uneven and dirty. Red ones are still wet. */
export function slab(x, X, Y, W, H, { fill = C.panel, stroke = C.line, wet = false, glow = false } = {}) {
  const seed = X * 7 + Y * 13 + W * 3 + H | 0, small = H < 70; if (wet) drips(x, X + 8, X + W - 8, Y + H - 3, { seed, long: small ? 9 : 24, thick: small ? 2.4 : 4, gap: Math.max(26, W / 7), deep: 3, top: '#9c130c', low: '#5d0805' });
  hacked(x, X, Y, W, H, Math.min(3.4, H / 22), seed); x.save(); if (glow) { x.shadowColor = '#ff2a12'; x.shadowBlur = 24; } x.fillStyle = fill; x.fill(); x.restore(); x.save(); x.clip();
  x.globalAlpha = .42; const R = rand(seed + 1), u = R() * 90, v = R() * 150; x.drawImage(grime(), u, v, 160, Math.max(20, 160 * H / W), X, Y, W, H); x.globalAlpha = 1; const g = x.createLinearGradient(0, Y, 0, Y + H); g.addColorStop(0, 'rgba(255,205,180,.20)'); g.addColorStop(.12, 'rgba(255,190,160,.05)'); g.addColorStop(.6, 'rgba(0,0,0,.05)'); g.addColorStop(1, 'rgba(0,0,0,.46)'); x.fillStyle = g; x.fillRect(X - 4, Y - 4, W + 8, H + 8); x.restore();
  x.lineJoin = 'round'; x.lineWidth = small ? 3 : 4; x.strokeStyle = stroke; x.stroke();
}
/** Somewhere to type: a hole with something red around it. */
export function hole(x, X, Y, W, H, stroke = C.line) { hacked(x, X, Y, W, H, 3); x.fillStyle = C.hole; x.fill(); x.lineJoin = 'round'; x.lineWidth = 4; x.strokeStyle = stroke; x.stroke(); }
export function skull(x, X, Y, r, bone = '#e6d8b8', eye = '#180504') {
  x.fillStyle = bone; x.beginPath(); x.ellipse(X, Y - r * .16, r, r * .86, 0, 0, 7); x.fill(); x.beginPath(); x.roundRect(X - r * .56, Y + r * .3, r * 1.12, r * .66, r * .2); x.fill(); x.fillStyle = '#180504'; for (const k of [-1, 1]) { x.beginPath(); x.ellipse(X + k * r * .40, Y - r * .02, r * .28, r * .31, k * .25, 0, 7); x.fill(); } x.beginPath(); x.moveTo(X, Y + r * .20); x.lineTo(X - r * .13, Y + r * .46); x.lineTo(X + r * .13, Y + r * .46); x.fill(); for (const k of [-.26, 0, .26]) x.fillRect(X + k * r - r * .035, Y + r * .62, r * .07, r * .34);
  if (eye !== '#180504') { x.save(); x.shadowColor = eye; x.shadowBlur = r * .7; x.fillStyle = eye; for (const k of [-1, 1]) { x.beginPath(); x.arc(X + k * r * .40, Y, r * .13, 0, 7); x.fill(); } x.restore(); }
}
/** Two horns, one eye and too many teeth, coming out of the dark. */
export function lurker(x, X, Y, s) {
  x.save(); x.translate(X, Y); x.scale(s / 100, s / 100); const body = new Path2D('M-176 170C-170 84-104 66-62 44C-88 10-84-34-58-60C-112-66-150-112-118-186C-112-140-70-104-28-84C-10-92 10-92 28-84C70-104 112-140 118-186C150-112 112-66 58-60C84-34 88 10 62 44C104 66 170 84 176 170Z'), g = x.createLinearGradient(0, -190, 0, 168);
  g.addColorStop(0, '#7d140c'); g.addColorStop(.35, '#4d0b07'); g.addColorStop(.7, '#2b0604'); g.addColorStop(1, 'rgba(20,3,2,0)'); x.shadowColor = '#000'; x.shadowBlur = 40; x.fillStyle = g; x.fill(body); x.shadowBlur = 0;
  x.save(); x.clip(body); x.globalAlpha = .5; x.drawImage(grime(), -180, -190, 360, 360); x.globalAlpha = 1; const l = x.createRadialGradient(0, -22, 4, 0, -22, 120); l.addColorStop(0, 'rgba(255,150,20,.42)'); l.addColorStop(1, 'rgba(255,90,10,0)'); x.fillStyle = l; x.fillRect(-180, -190, 360, 360); x.restore();
  x.fillStyle = '#0a0201'; x.beginPath(); x.ellipse(0, -28, 41, 36, 0, 0, 7); x.fill(); x.save(); x.shadowColor = '#ff9d00'; x.shadowBlur = 36; x.fillStyle = '#ffc21f'; x.beginPath(); x.moveTo(-34, -30); x.quadraticCurveTo(0, -62, 34, -30); x.quadraticCurveTo(0, 6, -34, -30); x.fill(); x.restore(); x.strokeStyle = '#b3340c'; x.lineWidth = 1.4; for (let i = 0; i < 12; i++) { const a = i * .55 + .2; x.beginPath(); x.moveTo(Math.cos(a) * 31, -29 + Math.sin(a) * 13); x.lineTo(Math.cos(a + .15) * 14, -29 + Math.sin(a + .15) * 9); x.stroke(); } x.fillStyle = '#0a0201'; x.beginPath(); x.ellipse(0, -29, 5.5, 19, 0, 0, 7); x.fill(); x.fillStyle = '#fff4cf'; x.beginPath(); x.arc(-8, -38, 3.4, 0, 7); x.fill();
  x.fillStyle = '#0a0201'; x.beginPath(); x.moveTo(-58, 16); x.quadraticCurveTo(0, 40, 58, 16); x.quadraticCurveTo(44, 84, 0, 88); x.quadraticCurveTo(-44, 84, -58, 16); x.fill(); const R = rand(4); for (const k of [0, 1]) for (let i = 0; i < 11; i++) { const u = -46 + i * 9.2, y = k ? 85 - 40 * (u / 50) ** 2 : 20 + 9 * (1 - (u / 58) ** 2), h = (k ? -1 : 1) * (9 + R() * 15) * (k ? .8 : 1); x.fillStyle = i % 3 ? '#e6d5ad' : '#cdb78a'; x.beginPath(); x.moveTo(u - 4.6, y); x.lineTo(u + 4.6, y); x.lineTo(u + (R() - .5) * 4, y + h); x.fill(); }
  x.restore();
}
/** Broken boards for a sign, 1024 x 256. */
export const plank = () => once('plank', 1024, 256, x => {
  const R = rand(77); for (const [y, h, a, b] of [[14, 110, 14, 1002], [130, 112, 26, 1012]]) { x.beginPath(); x.moveTo(a, y); for (let i = 1; i < 14; i++) x.lineTo(a + (b - a) * i / 14, y + (R() - .5) * 5); x.lineTo(b, y); for (let i = 1; i < 7; i++) x.lineTo(b - (i % 2 ? 6 + R() * 26 : R() * 5), y + h * i / 7); x.lineTo(b - 4, y + h); for (let i = 13; i > 0; i--) x.lineTo(a + (b - a) * i / 14, y + h + (R() - .5) * 5); x.lineTo(a, y + h); for (let i = 6; i > 0; i--) x.lineTo(a + (i % 2 ? 6 + R() * 26 : R() * 5), y + h * i / 7); x.closePath();
    const g = x.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#33211a'); g.addColorStop(.1, '#1f120e'); g.addColorStop(1, '#0d0605'); x.fillStyle = g; x.fill(); x.save(); x.clip(); for (let i = 0; i < 34; i++) { const Y = y + R() * h; x.strokeStyle = i % 3 ? `rgba(0,0,0,${.25 + R() * .35})` : 'rgba(150,100,75,.16)'; x.lineWidth = 1 + R() * 2.4; x.beginPath(); x.moveTo(a, Y); x.bezierCurveTo(a + 330, Y + (R() - .5) * 18, a + 660, Y + (R() - .5) * 18, b, Y + (R() - .5) * 8); x.stroke(); } x.globalAlpha = .4; x.drawImage(grime(), 0, 0, 256, 40, a, y, b - a, h); x.restore(); x.lineWidth = 4; x.strokeStyle = '#050201'; x.stroke(); }
  for (const [a, b] of [[62, 40], [962, 44], [70, 214], [968, 210]]) { x.fillStyle = '#050201'; x.beginPath(); x.arc(a + 2, b + 3, 11, 0, 7); x.fill(); const g = x.createRadialGradient(a - 3, b - 4, 1, a, b, 10); g.addColorStop(0, '#b08a72'); g.addColorStop(1, '#43261b'); x.fillStyle = g; x.beginPath(); x.arc(a, b, 9, 0, 7); x.fill(); }
  claws(x, 700, 60, 250, .35, { deep: .7, wide: 20, seed: 4 });
});
