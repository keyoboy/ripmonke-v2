// Is there a headset? And if not, what should this player do about it?
/** @returns {Promise<{ok: boolean, why: string}>} why: '', 'no-webxr', 'unsupported' or the browser's error name */
export async function findHeadset(xr) {
  if (!xr?.isSessionSupported) return { ok: false, why: 'no-webxr' };
  try { return await xr.isSessionSupported('immersive-vr') ? { ok: true, why: '' } : { ok: false, why: 'unsupported' }; } catch (e) { return { ok: false, why: e?.name || 'error' }; }
}
export const onQuest = ua => /OculusBrowser/i.test(ua);
/** A computer that can have a headset: Windows, or perhaps Linux. */
export const onPC = ua => /Windows NT|Linux x86_64/.test(ua) && !/Quest|OculusBrowser|Android|Mobile/i.test(ua);
/** What to tell someone whose browser cannot start VR. */
export function headsetHelp(ua, why) {
  const code = ` (Code: ${why}${ua.match(/OculusBrowser\/[\d.]+/i)?.[0].replace(/^\D+/, ', browser ') ?? ''})`;
  if (onQuest(ua)) return 'VR is not answering. Press Try VR again. If that fails, close other games, restart your headset, update the Browser app, then open this page again.' + code;
  if (/Quest/i.test(ua)) return 'This app cannot start VR. Open the Browser app on your Quest and go to keyoboy.github.io/ripmonke-v2 there.' + code;
  if (/Android|iPhone|iPad|Mobile/i.test(ua)) return 'This is a phone or tablet. Put on your Quest, open its Browser app and go to keyoboy.github.io/ripmonke-v2 there.' + code;
  if (!onPC(ua)) return 'VR headsets do not work with this computer. Put on your Quest, open its Browser app and go to keyoboy.github.io/ripmonke-v2 there.' + code;
  if (why === 'no-webxr') return 'This browser cannot do VR. Open this page in Chrome or Edge.' + code;
  return 'No headset found yet. Start Quest Link, Steam Link, Virtual Desktop or SteamVR and put your headset on: this page notices it by itself. The steps are below.' + code;
}
/** VR did not start, although there is a headset. e: what the browser said. */
export function vrTrouble(e, ua) {
  const name = e?.name || 'Error', code = ` (Code: ${name}: ${e?.message || 'no reason given'})`; if (!onPC(ua)) return `VR didn't start: ${e?.message || name}`;
  if (/NotAllowed|Security/.test(name)) return 'Your browser did not allow VR. Click the icon next to the address of this page, allow virtual reality and try again.' + code;
  if (name === 'InvalidStateError') return 'Something else is using your headset. Close other VR pages and games, then try again.' + code;
  return 'Your headset did not answer. Put it on, look whether Quest Link, Steam Link, Virtual Desktop or SteamVR is still connected, close other VR games and try again.' + code;
}
