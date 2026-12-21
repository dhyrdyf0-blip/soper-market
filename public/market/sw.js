const release = '';
const shell = 'qitaf-shell-' + (release || '8-dev');
const assets = [
  './', 'market.js', 'catalog-controls.js', 'spreadsheet.js', '../qitaf-en.svg', 'store.js', 'commerce.js', 'market.css', 'storefront.css',
  'hero.css', 'qitaf-produce-hero.webp', 'header.js', 'footer.js', 'products.js', 'hero.js', 'cart.js',
  '../broccoli.png', '../carrot.png', '../avocado.png', '../tomato.png',
  '../strawberry.png', 'leaflet.css', 'leaflet.js', '../style.css', '../qitaf.svg',
  '../cairo.woff2', '../500.woff2', '../700.woff2', '../900.woff2', 'manifest.webmanifest'
];
const releaseAsset = path => release && /\.(?:css|js|webmanifest)$/.test(path) ? path+'?v='+release : path;
self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const cache=await caches.open(shell);
    await cache.addAll(assets.map(path=>new Request(new URL(releaseAsset(path),self.location.href),{cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async()=>{
    await Promise.all((await caches.keys()).filter(key=>key.startsWith('qitaf-shell-')&&key!==shell).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin||url.pathname.endsWith('.php'))return;
  if(request.mode==='navigate'){
    event.respondWith(fetch(request,{cache:'no-cache'}).catch(async()=>{
      if(url.searchParams.get('portal')==='management')return Response.error();
      return await caches.match(new URL('./',self.location.href),{cacheName:shell})||Response.error();
    }));
    return;
  }
  const unversionedCode=!url.searchParams.has('v')&&/\.(?:css|js)$/.test(url.pathname);
  event.respondWith(fetch(request,unversionedCode?{cache:'no-cache'}:undefined)
    .catch(async()=>await caches.match(request,{cacheName:shell})||Response.error()));
});
