// Solo para un dispositivo personal. La clave local nunca se exporta con el historial.
let cloudId='',cloudTimer,cloudRunning=false,cloudMessage='',cloudHistory='',cloudAttempt=0,cloudRevision=0;
function deviceCloud(record){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('fitcoach-cloud',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('device');
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result,tx=db.transaction('device',record===undefined?'readonly':'readwrite');
      const store=tx.objectStore('device');
      const op=record===undefined?store.get('dav'):record?store.put(record,'dav'):store.delete('dav');
      tx.oncomplete=()=>{db.close();resolve(op.result)};
      tx.onabort=()=>{db.close();reject(tx.error)};
    };
  });
}
function cloudStatus(message=cloudMessage){
  cloudMessage=message;
  const status=document.getElementById('cloudStatus');
  if(!status)return;
  document.getElementById('backupCount').textContent='Historial · '+sessionCount(state.sessions.length);
  status.textContent=message||(cloudId?'Conectado':'Desactivada');
  document.getElementById('cloudControls').hidden=!cloudId;
  document.getElementById('cloudSetup').hidden=!!cloudId;
}
function cloudOK(){
  cloudAttempt=0;
  cloudStatus('Última sincronización · '+new Date().toLocaleString('es'));
}
async function rememberCloud(args){
  const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const box=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,utf8.encode(JSON.stringify(args)));
  const id=crypto.randomUUID();
  await deviceCloud({id,iv,key,box});
  cloudId=id;
  cloudHistory=JSON.stringify(historyOnly(state));
  cloudOK();
  document.querySelectorAll('#backupCenter input').forEach(el=>{el.value='';el.checked=false});
}
async function forgetCloud(){
  if(!confirm('¿Desactivar la sincronización en este navegador y borrar sus claves guardadas? El archivo remoto se conserva.'))return;
  cloudId='';
  clearTimeout(cloudTimer);
  try{await deviceCloud(null);cloudStatus('Desactivada en este dispositivo')}
  catch{cloudId=(await deviceCloud().catch(()=>null))?.id||'';cloudStatus('No se pudo borrar la conexión. Revisa el almacenamiento del sitio.')}
}
function scheduleCloud(delay=700){
  if(!cloudId)return;
  clearTimeout(cloudTimer);
  if(!navigator.onLine){cloudStatus('Sin conexión · pendiente');return}
  cloudTimer=setTimeout(runCloud,delay);
}
function checkCloudChanges(){
  if(!cloudId)return;
  const next=JSON.stringify(historyOnly(state));
  if(cloudHistory!==next){cloudHistory=next;cloudRevision++;scheduleCloud()}
}
async function runCloud(){
  const id=cloudId,revision=cloudRevision;
  if(!id)return;
  if(cloudRunning||backupBusy||active||cardio||document.hidden){
    cloudStatus('Pendiente · se reanudará al volver a la app sin un entrenamiento en curso');
    return scheduleCloud(15000);
  }
  cloudRunning=true;
  cloudStatus('Sincronizando…');
  try{
    const record=await deviceCloud();
    if(record?.id!==id){cloudId='';cloudStatus('Conexión modificada · recarga la app');return}
    const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:record.iv},record.key,record.box);
    const args=JSON.parse(new TextDecoder().decode(raw));
    const guard={get isConnected(){return cloudId===id&&!active&&!cardio}};
    const result=await syncDav(...args,guard,true);
    if(id!==cloudId)return;
    if(!result)return scheduleCloud(15000);
    cloudOK();
    scheduleCloud(revision===cloudRevision?300000:1500);
  }catch(error){
    if(id!==cloudId)return;
    cloudStatus('Pendiente · '+error.message);
    scheduleCloud(Math.min(300000,10000*2**Math.min(5,cloudAttempt++)));
  }finally{cloudRunning=false}
}
window.addEventListener('online',()=>scheduleCloud());
window.addEventListener('offline',()=>scheduleCloud());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleCloud()});
document.addEventListener('DOMContentLoaded',async()=>{
  try{
    const record=await deviceCloud();
    if(record){cloudId=record.id;cloudHistory=JSON.stringify(historyOnly(state));cloudStatus();scheduleCloud(100)}
  }catch{cloudStatus('Almacenamiento local de claves no disponible.')}
});
