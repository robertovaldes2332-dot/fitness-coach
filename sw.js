// Al publicar cambios: subir VERSION aquí y los ?v= de index.html (deben coincidir).
const VERSION='9-6',CACHE='mi-coach-v'+VERSION;
const SHELL=['./','./index.html',`./appearance.js?v=${VERSION}`,`./appearance.css?v=${VERSION}`,`./modern.css?v=${VERSION}`,`./demo.js?v=${VERSION}`,`./session.js?v=${VERSION}`,`./guided.js?v=${VERSION}`,`./coach.js?v=${VERSION}`,`./cardio.js?v=${VERSION}`,`./planner.js?v=${VERSION}`,`./training.js?v=${VERSION}`,`./progress.js?v=${VERSION}`,`./clips.js?v=${VERSION}`,`./studio.js?v=${VERSION}`,`./studio.css?v=${VERSION}`,`./rest.js?v=${VERSION}`,`./media-sizes.js?v=${VERSION}`,`./offline.js?v=${VERSION}`,`./adaptive.js?v=${VERSION}`,`./programs.js?v=${VERSION}`,`./calendar.js?v=${VERSION}`,`./personal.js?v=${VERSION}`,`./voice.js?v=${VERSION}`,`./dialogue.js?v=${VERSION}`,`./cloud.js?v=${VERSION}`,`./backup.js?v=${VERSION}`,`./modern.js?v=${VERSION}`,'./manifest.webmanifest','./icon-192.png','./icon-512.png',...['biceps','triceps','pecho','espalda','hombros','piernas','gluteos','core','cardio'].map(name=>`./assets/muscles/${name}.webp`)];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('mi-coach-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.href.startsWith(self.registration.scope+'assets/video/')&&/\.(mp4|jpg)$/.test(url.pathname)){
    // La descarga explícita comprueba y guarda la respuesta completa en su propia caché.
    if(event.request.headers.has('X-Coach-Download'))return;
    event.respondWith(videoResponse(event.request));
    return;
  }
  if(url.origin!==self.location.origin && !['raw.githubusercontent.com','ik.imagekit.io'].includes(url.hostname))return;
  event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request).then(response=>{
    if(response.ok||response.type==='opaque'){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(event.request,copy));}
    return response;
  })));
});

// Safari pide segmentos parciales. Se conserva solo la respuesta completa por clip.
async function videoResponse(request){
  const store=await caches.open(CACHE);
  const url=request.url;
  let full=await (await caches.open('routine-fitcoach-media')).match(url) || await store.match(url);
  if(!url.endsWith('.mp4')){
    if(full)return full;
    const response=await fetch(request);
    if(response.ok)try{await store.put(url,response.clone())}catch{}
    return response;
  }
  if(!full){
    full=await fetch(url);
    if(full.status!==200||!full.headers.get('content-type')?.startsWith('video/'))return full;
    try{await store.put(url,full.clone())}catch{/* El dispositivo puede estar sin espacio. */}
  }
  const range=request.headers.get('Range');
  if(!range)return full;
  const match=/^bytes=(\d*)-(\d*)$/i.exec(range);
  if(!match)return full;
  const blob=await full.blob();
  const start=match[1]?Number(match[1]):Math.max(0,blob.size-Number(match[2]));
  const end=match[1]&&match[2]?Math.min(blob.size-1,Number(match[2])):blob.size-1;
  if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+blob.size}});
  return new Response(blob.slice(start,end+1,'video/mp4'),{status:206,headers:{
    'Content-Type':'video/mp4','Content-Range':`bytes ${start}-${end}/${blob.size}`,
    'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'
  }});
}
