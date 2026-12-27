// The notice itself says nothing, so this asks our own server what happened. Logged out or offline it stays general.
const news = async () => {
  let title = 'Ripmonke: a moderator is needed', body = 'Open the notifier to see why.', tab = 'reports';
  try {
    const s = await (await fetch('/mod/state', { cache: 'no-store' })).json(), r = s.reports.find(x => !x.done), a = s.access.find(x => x.state === 'ask');
    if (a && !(r?.at > a.at)) { title = `Ripmonke: ${a.name} asks for the mod menu`; body = 'Open the Authorizer to allow or deny it.'; tab = 'authorizer'; } else if (r) { title = 'Ripmonke: a player was reported'; body = 'Open the notifier to see who and why.'; }
  } catch { /* see above */ }
  await registration.showNotification(title, { body, icon: 'icon.png', tag: tab, renotify: true, data: tab });
};
addEventListener('push', e => e.waitUntil(news()));
addEventListener('notificationclick', e => { e.notification.close(); const tab = e.notification.data || 'reports'; e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async l => { if (!l[0]) return clients.openWindow('/#' + tab); l[0].postMessage(tab); return l[0].focus(); })); });
