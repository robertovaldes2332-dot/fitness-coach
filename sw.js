// Al publicar cambios: subir VERSION aquí y los ?v= de index.html (deben coincidir).
const VERSION='8-3',CACHE='mi-coach-v'+VERSION;
const SHELL=['./','./index.html',`./appearance.js?v=${VERSION}`,`./appearance.css?v=${VERSION}`,`./modern.css?v=${VERSION}`,`./demo.js?v=${VERSION}`,`./session.js?v=${VERSION}`,`./guided.js?v=${VERSION}`,`./coach.js?v=${VERSION}`,`./cardio.js?v=${VERSION}`,`./planner.js?v=${VERSION}`,`./training.js?v=${VERSION}`,`./progress.js?v=${VERSION}`,`./modern.js?v=${VERSION}`,'./manifest.webmanifest','./icon-192.png','./icon-512.png',...['biceps','triceps','pecho','espalda','hombros','piernas','gluteos','core','cardio'].map(name=>`./assets/muscles/${name}.webp`)];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('mi-coach-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin && !['raw.githubusercontent.com','ik.imagekit.io'].includes(url.hostname))return;
  event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request).then(response=>{
    if(response.ok||response.type==='opaque'){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(event.request,copy));}
    return response;
  })));
});
