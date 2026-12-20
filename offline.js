// Fuera del prefijo de las cachés de versión para conservar las descargas al actualizar.
const routineCache='routine-fitcoach-media';
const shellVersion=new URL(document.currentScript.src||location.href).searchParams.get('v');
let downloadJob=null, downloadError='', downloadCheck=0;
function routineMedia(){
  const ids=active?active.exercises.map(e=>e.id):[...(selected.length?selected:todayIds)];
  const warmup=!active&&warmupFor(ids);
  const all=warmup?[warmup.id,...ids]:ids;
  const takes=[...new Set(all.flatMap(id=>clips[id]||[]))];
  const files=takes.flatMap(n=>['mp4','jpg'].map((ext,i)=>({
    url:new URL(filmPath(n,ext),location.href).href,size:filmBytes[n][i],
    type:i?'image/jpeg':'video/mp4'
  })));
  return {ids,files,missing:all.filter(id=>!clips[id]).map(id=>byId(id).n)};
}
function offlinePanel(){
  if(location.protocol==='file:')return '';
  queueMicrotask(refreshDownloads);
  return '<section class="offline-panel"></section>';
}
async function validMedia(response,file){
  return response?.status===200 && response.headers.get('content-type')?.split(';')[0]===file.type
    && (await response.blob()).size===file.size;
}
async function refreshDownloads(){
  const check=++downloadCheck, panels=document.querySelectorAll('.offline-panel');
  if(!panels.length)return;
  const {ids,files,missing}=routineMedia();
  let controls='',status='',hasFiles=false;
  const count=files.length/2, mb=(files.reduce((sum,f)=>sum+f.size,0)/1e6).toFixed(1);
  const info=count+' video'+(count===1?'':'s')+' · '+mb+' MB';
  if(downloadJob){
    const {done,total}=downloadJob;
    status='Descargando · '+Math.floor(done/2)+' de '+total/2+' videos';
    controls='<progress max="'+total+'" value="'+done+'"></progress><small>Mantén la app abierta hasta terminar.</small>';
  }else try{
    const cache=await caches.open(routineCache);
    const keys=await cache.keys();
    hasFiles=keys.length>0;
    const shell=await caches.open('mi-coach-v'+shellVersion);
    const enabled=navigator.serviceWorker?.controller && await shell.match(new URL('./',location.href).href);
    let saved=0;
    if(hasFiles)for(const file of files){
      if(await validMedia(await cache.match(file.url),file))saved++;
      if(check!==downloadCheck)return;
    }
    const pinned=active||selected.length;
    if(!count)status='Sin videos para esta selección';
    else if(!enabled)status=navigator.serviceWorker?'Preparando uso sin conexión… Si tarda, recarga con internet.':'Descarga no disponible en este navegador';
    else if(saved===files.length&&pinned)status='Videos listos sin conexión';
    else {
      status=saved&&saved<files.length?'Descarga incompleta':'Videos sin conexión';
      controls='<button class="btn secondary small" onclick="downloadRoutine()">'+(saved===files.length?'Guardar selección':saved?'Completar descarga':'Descargar videos')+'</button>';
      if(!pinned)controls+='<small>Se guardará esta rutina como tu selección.</small>';
      if(keys.some(k=>!files.some(f=>f.url===k.url)))controls+='<small>Al terminar se reemplazará la descarga anterior.</small>';
    }
    if(hasFiles)controls+='<button class="remove-media" onclick="removeRoutineMedia()">Eliminar descarga</button>';
    if(downloadError)controls+='<small role="alert">'+downloadError+'</small>';
  }catch{
    status='Descarga no disponible en este navegador';
  }
  if(check!==downloadCheck)return;
  const note=missing.length?'<details><summary>Sin video · '+missing.length+'</summary>'+missing.map(escapeHtml).join(' · ')+'<br>Las fotos pueden requerir conexión.</details>':'';
  for(const panel of panels)panel.innerHTML=ids.length||hasFiles||downloadJob?
    '<div class="media-box"><strong role="status">'+status+'</strong>'+(count&&!downloadJob?'<span>'+info+'</span>':'')+controls+note+'</div>':'';
}
async function downloadRoutine(){
  if(downloadJob)return;
  const {ids,files}=routineMedia();
  if(!files.length)return;
  downloadJob={done:0,total:files.length};
  downloadError='';
  try{
    if(!active&&!selected.length){
      selected=ids;pinCourse();
      if(!save()){selected=[];delete state.courseDraft;throw new Error('selection')}
      refreshPage();
    }
    refreshDownloads();
    const cache=await caches.open(routineCache);
    for(const file of files){
      if(!await validMedia(await cache.match(file.url),file)){
        const res=await fetch(file.url,{headers:{'X-Coach-Download':'1'},cache:'reload',signal:AbortSignal.timeout?.(45000)});
        if(!await validMedia(res.clone(),file))throw new Error('media');
        await cache.put(file.url,res);
        if(!await validMedia(await cache.match(file.url),file))throw new Error('storage');
      }
      downloadJob.done++;
      refreshDownloads();
    }
    for(const key of await cache.keys())if(!files.some(f=>f.url===key.url))await cache.delete(key);
  }catch(err){
    downloadError=err.name==='QuotaExceededError'||['selection','storage'].includes(err.message)?
      'No se pudo guardar. Revisa el espacio disponible.':'Descarga interrumpida. Revisa tu conexión y vuelve a intentarlo.';
  }finally{
    downloadJob=null;
    refreshDownloads();
  }
}
async function removeRoutineMedia(){
  if(downloadJob||!confirm('¿Eliminar los videos descargados? Tu rutina e historial se conservarán.'))return;
  try{await caches.delete(routineCache);downloadError=''}
  catch{downloadError='No se pudo eliminar la descarga.'}
  refreshDownloads();
}
navigator.serviceWorker?.addEventListener('controllerchange',refreshDownloads);
window.addEventListener('pageshow',refreshDownloads);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDownloads()});
