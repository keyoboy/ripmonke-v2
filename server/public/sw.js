addEventListener('push', e => e.waitUntil(registration.showNotification('Ripmonke: a player was reported', { body: 'Open the notifier to see who and why.', icon: 'icon.png', tag: 'report', renotify: true })));
addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(clients.matchAll({ type: 'window' }).then(l => (l[0] ? l[0].focus() : clients.openWindow('/')))); });
