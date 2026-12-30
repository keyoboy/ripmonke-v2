// The browser won't draw in 3D. This finds out which of its few reasons it has, says what gets this player going again, and goes on by itself as soon as it can.
// Chrome and Edge let a website lose its picture once. The second time within two minutes the whole website may not draw until those minutes are over. The browser's own reload button lifts that at once, a button in the page can't.
// After three times they switch 3D off everywhere, until the browser itself starts again. Closing its windows is often not enough for that, because it keeps running in the background.
export const BREAK = 120000, nap = ms => new Promise(r => setTimeout(r, ms));
/** said: what the browser answered when it was asked for a picture. */
export const kindOf = said => (/context loss|was blocked/i.test(said) ? 'break' : /polic|command ?line/i.test(said) ? 'policy' : 'off');
/** Asks for a very small picture. @returns {string} '' when that works, or what the browser says */
export function ask() {
  const c = document.createElement('canvas'); c.width = c.height = 1; let said = ''; c.addEventListener('webglcontextcreationerror', e => { said = e.statusMessage || said; }); return c.getContext('webgl2') ? '' : said || 'The browser gave no reason.';
}
/** Drawn by the processor, because the browser leaves the graphics card alone. */
export const byHand = card => /SwiftShader|Basic Render|llvmpipe|Software/i.test(card || '');
const NAMES = [[/Edg\//, 'Edge', 'edge'], [/OPR\//, 'Opera', 'opera'], [/Vivaldi\//, 'Vivaldi', 'vivaldi'], [/Firefox\//, 'Firefox', ''], [/Chrome\//, 'Chrome', 'chrome']];
/** at: what its own pages start with, if it can be restarted from its address bar. */
export const browserOf = ua => { const [, name, at] = NAMES.find(([re]) => re.test(ua)) || [0, 'Your browser', '']; return { name, at }; };
/** steps: a text, or [before, something to type, after]. */
export function advice(kind, ua) {
  const { name, at } = browserOf(ua), other = name === 'Firefox' ? 'Chrome or Edge' : 'Firefox', driver = `Update the driver of your graphics card (NVIDIA, AMD or Intel), or play in another browser, such as ${other}.`;
  if (/OculusBrowser|Quest/.test(ua)) return { title: "Your browser won't let the game use the graphics card.", why: '', steps: ['Close your other browser tabs, then try again.', 'Still stuck? Hold the power button, restart the headset and open the game again.'] };
  if (kind === 'break') return { title: 'Your browser has stopped 3D for two minutes.', why: 'It does that when the picture is lost twice in a short time. The game goes on by itself as soon as it can.', steps: ["Don't want to wait? Press F5, or click the reload button next to the address. A button in this page can't do it."] };
  if (kind === 'policy') return { title: '3D is switched off on this computer.', why: 'A setting of the browser or of the computer forbids it.', steps: [`Open the game in another browser, such as ${other}.`, 'Is it a computer from school or work? Then only the people who look after it can change this.'] };
  if (!at) return { title: `${name} won't let the game use the graphics card.`, why: '', steps: ['Close every window of your browser, open it again and try again.', 'Restart the computer.', driver] };
  return { title: `${name} has switched 3D off.`, why: 'Most of the time that is because the picture was lost a few times. Only restarting the whole browser switches it back on, and closing the windows is often not enough.', steps: [['Click the address at the top, type ', `${at}://restart`, ` and press Enter. ${name} closes and opens again.`], 'Open the game again. If the picture was lost before, it starts with lighter graphics now.', `Still the same? Search the settings of ${name} for “graphics acceleration” and switch it on. Then restart the computer.`, driver] };
}
/** Everything somebody needs who is asked for help. It only leaves this computer when the player sends it. */
export function details(said, { card = '', level = 0, lost = [] } = {}, { ua = navigator.userAgent, size = `${innerWidth} x ${innerHeight} at ${devicePixelRatio}` } = {}) {
  return ['Ripmonke: no picture', `Browser: ${ua}`, `It says: ${said}`, `Graphics card: ${card || 'not known'}`, `Lighter graphics: step ${level}`, `Window: ${size}`, `Picture lost: ${lost.map(([t, where, more]) => `${new Date(t).toISOString().slice(0, 19).replace('T', ' ')} (${where}${more ? '; ' + more : ''})`).join(', ') || 'never before'}`].join('\n');
}
const copy = async (b, text, box) => { const was = b.textContent; try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; setTimeout(() => { b.textContent = was; }, 1500); } catch { let t = box.querySelector('textarea'); if (!t) { t = box.appendChild(document.createElement('textarea')); t.readOnly = true; t.rows = 7; t.style.cssText = 'width:min(34em,90%)'; } t.value = text; t.select(); } };
/** Starts the game again, but not over and over. */
export function again() { try { if (Date.now() - (+sessionStorage.getItem('rm2-again') || 0) < 60000) return false; sessionStorage.setItem('rm2-again', Date.now()); } catch { return false; } location.reload(); return true; }
/** Fills `box` with help until the browser draws again. about: the Power of the game. @returns false when the box went away first */
export async function wait(box, said, about) {
  let kind = '', clock = null, until = 0; const build = () => {
    const { title, why, steps } = advice(kind, navigator.userAgent), add = (tag, text, to = box) => to.appendChild(Object.assign(document.createElement(tag), { textContent: text })); box.replaceChildren(); box.dataset.why = kind; add('strong', title); if (why) add('p', why);
    const second = about.lost.at(-2)?.[0] || 0, end = second + BREAK; until = end > Date.now() ? end : Date.now() + BREAK; clock = kind === 'break' ? add('p', '') : null; if (clock) clock.className = 'clock';
    const list = steps.length > 1 ? add('ol', '') : null; for (const s of steps) { const li = add(list ? 'li' : 'p', '', list || box); if (typeof s === 'string') { li.textContent = s; continue; } li.append(s[0]); const code = add('kbd', s[1], li); code.style.userSelect = 'all'; li.append(s[2] + ' '); const b = add('button', 'Copy ' + s[1], li); b.onclick = () => copy(b, s[1], box); }
    const row = add('p', ''); if (kind !== 'break') add('button', 'Try again', row).onclick = () => location.reload(); const b = add('button', 'Copy details', row); b.onclick = () => copy(b, details(said, about), box); add('small', `The browser says: ${said.length > 160 ? said.slice(0, 160) + '…' : said}`);
  };
  const tick = () => { if (!clock) return; const s = Math.ceil((until - Date.now()) / 1000); clock.textContent = s > 0 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : 'Any moment now…'; }, timer = setInterval(tick, 250);
  try { for (let first = true; ; first = false) { const now = first ? said : ask(); if (!box.isConnected) return false; if (!now) { box.replaceChildren(); delete box.dataset.why; return true; } said = now; if (kindOf(now) !== kind) { kind = kindOf(now); build(); tick(); } await nap(2500); } } finally { clearInterval(timer); }
}
