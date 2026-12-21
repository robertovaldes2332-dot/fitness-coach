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
  const guided=document.querySelector('#backupCenter.guided-cloud');
  if(guided){
    const label=guided.querySelector('#backupPass').parentElement;
    label.hidden=label.nextElementSibling.hidden=!!cloudId;
  }
  const opt=document.getElementById('cloudPersonal');
  opt.checked=syncPersonal();opt.disabled=cloudRunning;
  status.textContent=message||(cloudId?'Conectado':'Desactivada');
  document.getElementById('cloudControls').hidden=!cloudId;
  document.getElementById('gitSetup').hidden=!!cloudId;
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
  cloudHistory=cloudFingerprint();
  cloudOK();
  scheduleCloud(300000);
  document.querySelectorAll('#backupCenter input').forEach(el=>{el.value='';el.checked=false});
}
async function forgetCloud(){
  if(!confirm('¿Desactivar la sincronización en este navegador y borrar sus claves guardadas? El archivo remoto se conserva.'))return;
  localStorage.removeItem(settingsKey());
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
  const next=cloudFingerprint();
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
    const result=args.provider==='github'?await syncGitHub(args,guard,true):await syncDav(...args,guard,true);
    if(id!==cloudId)return;
    if(!result)return scheduleCloud(15000);
    cloudOK();
    scheduleCloud(revision===cloudRevision?300000:1500);
  }catch(error){
    if(id!==cloudId)return;
    cloudStatus('Pendiente · '+error.message);
    scheduleCloud(Math.min(300000,10000*2**Math.min(5,cloudAttempt++)));
  }finally{cloudRunning=false;resolveCloud=false;cloudStatus()}
}
window.addEventListener('online',()=>scheduleCloud());
window.addEventListener('offline',()=>scheduleCloud());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleCloud()});
document.addEventListener('DOMContentLoaded',async()=>{
  try{
    const record=await deviceCloud();
    if(record){cloudId=record.id;cloudHistory=cloudFingerprint();cloudStatus();scheduleCloud(100)}
  }catch{cloudStatus('Almacenamiento local de claves no disponible.')}
});

// El destino se obtiene de la cuenta autenticada. Nunca se aceptan URLs para el token.
async function syncGitHub(config,host,automatic=false){
  const {token,password}=config;
  if(!/^github_pat_[a-zA-Z0-9_]+$/.test(token))throw Error('Usa un token de acceso detallado de GitHub limitado a fitness-coach-cloud.');
  if(!automatic&&!confirm('¿Combinar el historial cifrado con tu repositorio privado fitness-coach-cloud y recordar las claves en este dispositivo?'))return;
  const request=async(path,body)=>{
    const res=await fetch('https://api.github.com/'+path,{
      method:body?'PUT':'GET',headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json',...(body?{'Content-Type':'application/json'}:{})},
      body:body?JSON.stringify(body):undefined,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000)
    });
    if(res.status===409||res.status===422)throw Error('El archivo cambió. Vuelve a sincronizar.');
    if(!res.ok&&res.status!==404)throw Error('GitHub · '+res.status+'. Revisa la conexión, la vigencia del token y los permisos de Contenido.');
    return res.status===404?null:res.json();
  };
  const account=await request('user');
  if(!account?.login)throw Error('No se pudo verificar la cuenta.');
  const repo='repos/'+encodeURIComponent(account.login)+'/fitness-coach-cloud';
  const meta=await request(repo);
  if(!meta?.private||meta.owner.id!==account.id||meta.fork)throw Error('Se requiere un repositorio propio y privado llamado fitness-coach-cloud. Comprueba el acceso del token.');
  const file=repo+'/contents/historial.cifrado.json';
  const item=await request(file);
  let incoming;
  if(item){
    if(!item.sha||item.type!=='file')throw Error('El archivo remoto no es válido.');
    const blob=item.content?item:await request(repo+'/git/blobs/'+item.sha);
    if(blob?.encoding!=='base64'||!blob.content)throw Error('No se pudo leer el archivo remoto.');
    incoming=await unprotect(new TextDecoder().decode(decode64(blob.content)),password);
    if(incoming.scope!=='history'||!Array.isArray(incoming.sessions))throw Error('Formato de historial incompatible.');
  }
  if(!host.isConnected)return;
  const merged=incoming?combineHistory(historyOnly(state),incoming):historyOnly(state);
  const transfer=personalTransfer(incoming,automatic);
  if(!incoming||!sameHistory(historyOnly(incoming),merged)||!equalSetting(incoming.personal,transfer.payload)){
    const ciphertext=await protect({...merged,personal:transfer.payload,scope:'history'},password);
    if(!host.isConnected)return;
    const saved=await request(file,{message:'Actualizar historial cifrado',content:encode64(utf8.encode(ciphertext)),...(item?{sha:item.sha}:{})});
    if(!saved)throw Error('GitHub no confirmó la escritura. Comprueba el acceso al repositorio.');
  }
  if(!host.isConnected)return;
  if(incoming&&!sameHistory(historyOnly(state),merged))applyCopy(incoming);
  transfer.finish();
  return 'GitHub privado · historial sincronizado con '+account.login+'.';
}

// Consentimiento y base de comparación independientes para cada conexión.
const settingsKey=()=> 'fitcoach-cloud-settings-'+cloudId;
const syncPersonal=()=>!!cloudId&&!!localStorage.getItem(settingsKey());
const localPersonal=()=>({
  profile:state.profile??null,weekGoal:state.weekGoal||3,unit:state.unit||'lb',
  duration:state.duration||45,course:state.course??null
});
const cloudFingerprint=()=>JSON.stringify([historyOnly(state),syncPersonal()?localPersonal():null]);
function togglePersonal(input){
  if(cloudRunning||!cloudId){input.checked=syncPersonal();return}
  if(input.checked)localStorage.setItem(settingsKey(),'{}');
  else localStorage.removeItem(settingsKey());
  checkCloudChanges();
}
const equalSetting=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function mergePersonal(local,remote,base,choose){
  if(!remote)return local;
  const keys=['profile','weekGoal','unit','duration','course'];
  const p=remote.profile,c=remote.course;
  if(!keys.every(k=>Object.hasOwn(remote,k))||
    (p!==null&&(!p||typeof p.name!=='string'||p.name.length>28||!['new','regular','advanced'].includes(p.level)||!['auto','strength','muscle','fitness'].includes(p.goal)||typeof p.film!=='boolean'))||
    (c!==null&&(!c||typeof c.id!=='string'||!['muscle','strength','fitness'].includes(c.goal)||![4,6,8].includes(c.weeks)))||
    ![20,30,45,60].includes(remote.duration)||!['lb','kg'].includes(remote.unit)||!Number.isInteger(remote.weekGoal)||remote.weekGoal<1||remote.weekGoal>7)
    throw Error('Revisa el perfil o programa remoto. No se aplicaron cambios.');
  const merged={};
  for(const k of keys){
    const l=local[k],r=remote[k];
    if(equalSetting(l,r)||equalSetting(r,base[k]))merged[k]=l;
    else if(equalSetting(l,base[k]))merged[k]=r;
    else if(!Object.hasOwn(base,k)&&(l===null||(!local.profile&&k!=='course'&&l===({unit:'lb',duration:45,weekGoal:3})[k])))merged[k]=r;
    else if(!Object.hasOwn(base,k)&&r===null)merged[k]=l;
    else merged[k]=choose(k,l,r);
  }
  return merged;
}
function personalTransfer(incoming,automatic){
  const remote=incoming?.personal;
  if(!automatic||!syncPersonal())return {payload:remote,finish(){}};
  if(selected.length||active)throw Error('Finaliza la rutina o quita la selección para sincronizar perfil y programa.');
  const local=structuredClone(localPersonal()),key=settingsKey();
  const payload=mergePersonal(local,remote,JSON.parse(localStorage.getItem(key)),(k,l,r)=>{
    const label={course:'programa',profile:'perfil',weekGoal:'días semanales',duration:'duración',unit:'unidad'}[k];
    const summary=x=>k==='course'?(x?programs[x.goal].name+' · '+x.weeks+' semanas':'Sin programa'):k==='profile'?(x?[x.name,x.goal,x.level,x.film?'con video':''].join(' '):'Sin perfil'):String(x);
    const pending=Error('Hay dos versiones de '+label+'. Pulsa Actualizar ahora para elegir.');
    if(!document.getElementById('backupCenter')||!detail.open||!resolveCloud)throw pending;
    const answer=prompt('Elige '+label+' escribiendo 1 o 2. Cancelar deja ambas copias intactas.\n1 · Este dispositivo · '+summary(l)+'\n2 · Nube · '+summary(r));
    if(answer!=='1'&&answer!=='2')throw pending;
    return answer==='1'?l:r;
  });
  return {payload,finish(){
    if(key!==settingsKey()||!syncPersonal()||active||selected.length||!equalSetting(local,localPersonal()))throw Error('El plan cambió. Vuelve a sincronizar.');
    if(!equalSetting(payload,local)){
      const old=state;
      state={...state,...payload};
      if(!state.course)delete state.course;
      delete state.courseDraft;
      if(!save()){state=old;throw Error('No se pudo guardar el perfil.')}
      todayKey='';go(page);
    }
    localStorage.setItem(key,JSON.stringify(payload));
  }};
}
let resolveCloud=false;
function resolveNow(){
  if(cloudRunning)return;
  resolveCloud=true;scheduleCloud(0);
}
