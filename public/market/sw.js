self.addEventListener('install',event=>event.waitUntil(caches.open('qitaf-shell-2').then(c=>c.addAll(['./','market.js','store.js','commerce.js','market.css','leaflet.css','leaflet.js','../style.css','../qitaf.svg']))));
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method==='GET' && url.origin===location.origin && !url.pathname.endsWith('.php'))
    event.respondWith(fetch(event.request).catch(()=>caches.match(event.request)));
});
