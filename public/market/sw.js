const shell = 'qitaf-shell-7';
const assets = [
  './', 'market.js', 'catalog-controls.js', 'spreadsheet.js', '../qitaf-en.svg', 'store.js', 'commerce.js', 'market.css', 'storefront.css',
  'hero.css', 'qitaf-produce-hero.webp', 'header.js', 'footer.js', 'products.js', 'hero.js', 'cart.js',
  '../broccoli.png', '../carrot.png', '../avocado.png', '../tomato.png',
  '../strawberry.png', 'leaflet.css', 'leaflet.js', '../style.css', '../qitaf.svg',
  '../cairo.woff2', '../500.woff2', '../700.woff2', '../900.woff2'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(shell).then(cache => cache.addAll(assets)));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('qitaf-shell-') && key !== shell)
      .map(key => caches.delete(key))
  )));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method === 'GET' && url.origin === location.origin && !url.pathname.endsWith('.php')) {
    event.respondWith(fetch(event.request).catch(() => caches.match(event.request, {cacheName:shell})));
  }
});
