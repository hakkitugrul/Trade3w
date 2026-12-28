const CACHE='btc-danisman-v4';
const CORE=['./','./index.html','./manifest.webmanifest','./icon.svg','./engine.js','./journal.js'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(url.origin===location.origin && event.request.method==='GET'){
  event.respondWith(caches.match(event.request).then(hit=>hit||fetch(event.request).then(resp=>{
   const copy=resp.clone(); caches.open(CACHE).then(c=>c.put(event.request,copy)); return resp;
  }).catch(()=>caches.match('./index.html'))));
 }
});
