// Is there a headset? And if not, what should this player do about it?
/** @returns {Promise<{ok: boolean, why: string}>} why: '', 'no-webxr', 'unsupported' or the browser's error name */
export async function findHeadset(xr) {
  if (!xr?.isSessionSupported) return { ok: false, why: 'no-webxr' };
  try { return await xr.isSessionSupported('immersive-vr') ? { ok: true, why: '' } : { ok: false, why: 'unsupported' }; } catch (e) { return { ok: false, why: e?.name || 'error' }; }
}
export const onQuest = ua => /OculusBrowser/i.test(ua);
/** What to tell someone whose browser cannot start VR. */
export function headsetHelp(ua, why) {
  const code = ` (Code: ${why}${ua.match(/OculusBrowser\/[\d.]+/i)?.[0].replace(/^\D+/, ', browser ') ?? ''})`;
  if (onQuest(ua)) return 'VR is not answering. Press Try VR again. If that fails, close other games, restart your headset, update the Browser app, then open this page again.' + code;
  if (/Quest/i.test(ua)) return 'This app cannot start VR. Open the Browser app on your Quest and go to keyoboy.github.io/ripmonke-v2 there.' + code;
  if (/Android|iPhone|iPad|Mobile/i.test(ua)) return 'This is a phone or tablet. Put on your Quest, open its Browser app and go to keyoboy.github.io/ripmonke-v2 there.' + code;
  return 'This is a computer. The easy way: put on your Quest, open its Browser app and go to keyoboy.github.io/ripmonke-v2 there. To play through this computer, start Quest Link first, then press Try VR again.' + code;
}
