/* Service worker : jeu complet hors ligne.
   À CHAQUE mise à jour du jeu, change VERSION : les joueurs recevront les nouveaux fichiers. */
const VERSION = 'defans-te-2.1.0';
const FICHIERS = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css', 'lib/three.min.js',
  'js/config.js', 'js/save.js', 'js/audio.js', 'js/ads.js', 'js/leaderboard.js', 'js/models.js', 'js/game.js', 'js/effets.js', 'js/world.js', 'js/gamepad.js', 'js/ui.js',
  'icons/icone-192.png', 'icons/icone-512.png', 'icons/icone-masque-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('defans-te-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
