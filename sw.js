// Cachea la app para que funcione sin internet.
// Al cambiar cualquier archivo, sube la versión para forzar la actualización.
const CACHE = 'gastos-v16';
const FILES = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png',
  'shortcut-gasto.png', 'shortcut-ahorro.png', 'css/estilos.css',
  'js/base.js', 'js/datos.js', 'js/mes.js', 'js/movimiento.js', 'js/ahorros.js',
  'js/plan.js', 'js/analisis.js', 'js/resumen.js', 'js/opciones.js', 'js/excel.js',
  'js/bloqueo.js', 'js/app.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Red primero (para recibir actualizaciones), caché si no hay conexión.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
      // ignoreSearch: los atajos abren "./?nuevo=gasto" y deben funcionar sin internet
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
