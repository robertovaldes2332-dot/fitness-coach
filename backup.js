// Las copias de sesión se guardan aparte del almacenamiento principal, en este navegador.
function snapshotStore(write){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('fitcoach-restore',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('copies',{keyPath:'time'});
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result,tx=db.transaction('copies',write?'readwrite':'readonly'),store=tx.objectStore('copies');
      if(write)store.put(write);
      const list=store.getAll();
      list.onsuccess=()=>{if(write)for(const item of list.result.slice(0,-3))store.delete(item.time)};
      tx.oncomplete=()=>{db.close();resolve(list.result.slice(-3).reverse())};
      tx.onabort=()=>{db.close();reject(tx.error)};
    };
  });
}
function autoSnapshot(){
  snapshotStore({time:Date.now(),data:state}).catch(()=>toast('Sesión guardada. No se pudo crear la copia local.'));
}
const encode64=bytes=>{
  let text='';
  for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(text);
};
const decode64=value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
const utf8=new TextEncoder();
async function backupKey(password,salt){
  const key=await crypto.subtle.importKey('raw',utf8.encode(password),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},key,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function protect(data,password){
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const key=await backupKey(password,salt);
  const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,utf8.encode(JSON.stringify(data)));
  return JSON.stringify({format:'coach-backup-v1',salt:encode64(salt),iv:encode64(iv),body:encode64(new Uint8Array(bytes))});
}
async function unprotect(raw,password){
  try{
    const pack=JSON.parse(raw);
    if(pack.format!=='coach-backup-v1')throw Error();
    const key=await backupKey(password,decode64(pack.salt));
    const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode64(pack.iv)},key,decode64(pack.body));
    const data=JSON.parse(new TextDecoder().decode(bytes));
    if(!validBackup(data))throw Error();
    return data;
  }catch{throw Error('La clave es incorrecta o la copia está dañada. No se modificaron los datos.')}
}
function historyOnly(data){
  return {sessions:data.sessions||[],history:data.history,weights:data.weights,logs:data.logs};
}
function combineHistory(local,other){
  const result=structuredClone(local);
  result.sessions=mergeById(result.sessions,other.sessions).sort((a,b)=>String(a.date).localeCompare(String(b.date))||(a.finishedAt||0)-(b.finishedAt||0));
  result.history=mergeById(result.history,other.history).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  for(const [name,list] of Object.entries(other.weights)){
    if(Object.hasOwn(Object.prototype,name))continue;
    result.weights[name]=mergeById(result.weights[name],list).sort((a,b)=>String(a.d).localeCompare(String(b.d)));
  }
  result.logs={...other.logs,...result.logs};
  return result;
}
function applyCopy(data,settings=false){
  if(!validBackup(data)||!Array.isArray(data.sessions))throw Error('No se reconoce el formato de la copia.');
  const original=state,updated=combineHistory(original,data);
  if(settings){
    if(active||selected.length)throw Error('Termina la sesión o quita la selección antes de restaurar los ajustes.');
    for(const key of ['profile','weekGoal','unit','duration','voiceTechnique','voiceCountdown','voiceRate','motivation','cueStyle','strengthVoice','voice','strengthMode','gymMode','immersive','rest','warmup','favorites','avoid','course','agenda','checkIn','recovery','cardio','custom']){
      if(Object.hasOwn(data,key))updated[key]=data[key];else delete updated[key];
    }
    updated.unit=updated.unit==='kg'?'kg':'lb';
    updated.favorites||=[];updated.avoid||=[];
    if(!Number.isInteger(updated.weekGoal)||updated.weekGoal<1||updated.weekGoal>7)updated.weekGoal=3;
    if(updated.recovery&&!Array.isArray(updated.recovery.groups))delete updated.recovery;
  }
  try{
    localStorage.setItem('fitcoach-before-import',JSON.stringify(original));
    state=updated;
    if(!save())throw Error();
  }catch{state=original;save();throw Error('No se pudo guardar. Revisa el espacio disponible.')}
  todayKey='';
  go(page);
  return updated.sessions.length-original.sessions.length;
}
function sessionCount(n){return n===1?'1 sesión':n+' sesiones'}
async function backupView(){
  openSheet('Sincronización y respaldo',`<div class="detail-body account" id="backupCenter">
    <h3 id="backupCount">Historial · ${sessionCount(state.sessions.length)}</h3>
    <p>Transfiere tu historial con una copia cifrada. Incluye perfil, programa, calendario y preferencias. No incluye videos, sesiones en curso ni selecciones pendientes.</p>
    <label>Clave de la copia<input id="backupPass" autocomplete="new-password" type="password" placeholder="Mínimo 12 caracteres"></label>
    <small>Usa la misma clave en ambos dispositivos. Guárdala en un lugar seguro. Solo se recuerda en este navegador si activas la nube automática.</small>
    <button class="btn accent wide" onclick="backupRun('download')">Descargar copia cifrada</button>
    <p>En iPhone puedes guardar el archivo en Archivos o iCloud Drive. Ábrelo aquí desde el otro dispositivo para combinar sesiones.</p>
    <label class="account-check"><input id="restoreOptions" type="checkbox">Reemplazar también perfil, programa y preferencias</label>
    <button class="btn secondary wide" onclick="document.getElementById('sealedFile').click()">Importar copia cifrada</button>
    <input id="sealedFile" type="file" hidden accept=".json,application/json" onchange="backupRun('upload',this.files[0]);this.value=''">
    <details><summary>Copias automáticas locales</summary><p>Últimos tres guardados de sesión en este navegador. Se pierden si borras sus datos. Al recuperar se combinan los registros.</p><div id="restorePoints">Consultando…</div></details>
    <h3>Nube automática</h3>
    <p id="cloudStatus" role="status"></p>
    <div id="cloudControls" hidden>
    <label class="account-check"><input type="checkbox" id="cloudPersonal" onchange="togglePersonal(this)">Sincronizar perfil y programa</label>
    <small>Incluye nombre, nivel, objetivo, video preferente, días, duración, unidad y programa activo. Actívalo en cada dispositivo. Los avances se calculan a partir del historial. Si hay conflictos, pulsa Actualizar ahora. Desactivarlo no borra la copia remota.</small>
    <button class="btn secondary wide" onclick="resolveNow()">Actualizar ahora</button>
    <button class="btn secondary wide" onclick="forgetCloud()">Desconectar y borrar claves</button></div>
    <details id="gitSetup"><summary>Conectar GitHub privado</summary>
    <p>Usa la clave de copia de arriba en todos tus dispositivos. El historial se guarda cifrado en fitness-coach-cloud. GitHub conserva versiones anteriores. Tras conectar, puedes activar el perfil y el programa. No se replican eliminaciones del historial ni videos.</p>
    <p><a rel="noopener noreferrer" target="_blank" href="https://github.com/settings/personal-access-tokens/new?name=Mi%20Coach&amp;contents=write">Crear token en GitHub ↗</a> · Elige Only select repositories → fitness-coach-cloud y Contents → Read and write. Usa una fecha de caducidad.</p>
    <label>Token de GitHub<input id="gitToken" type="password" autocomplete="off" autocapitalize="none" spellcheck="false"></label>
    <small>Solo para dispositivos personales. Este navegador recordará las claves cifradas para sincronizar al abrir, al guardar y al recuperar conexión. Puedes revocar el token en GitHub.</small>
    <button class="btn accent wide" onclick="backupRun('git')">Conectar y sincronizar</button></details>
    <details id="cloudSetup"><summary>Sincronizar historial con WebDAV</summary>
    <p>Opcional. Requiere un servidor privado HTTPS que admita CORS, GET, PUT, ETag y escrituras condicionales. Usa la dirección de un archivo exclusivo para la beta. Se combina el historial. No se replican eliminaciones.</p>
    <label>Archivo WebDAV<input type="url" id="davUrl" placeholder="https://…/coach-beta.json" autocomplete="off"></label>
    <label>Usuario<input id="davUser" autocomplete="off"></label>
    <label>Contraseña de aplicación<input id="davPass" type="password" autocomplete="off"></label>
    <label class="account-check"><input type="checkbox" id="autoDav">Activar sincronización automática</label>
    <small>Solo en un dispositivo personal. Este navegador recordará las claves cifradas y podrá usarlas sin pedirlas. Se actualiza al abrir, al guardar, al recuperar la red y cada 5 minutos con la app visible y sin sesión en curso.</small>
    <button class="btn secondary wide" onclick="backupRun('sync')">Sincronizar ahora</button>
    <p>La clave de la copia se indica arriba. Las credenciales se envían solo al servidor elegido.</p></details>
    <p role="status" id="backupMessage" aria-live="polite"></p>
    <small>El respaldo JSON de Historial se mantiene para versiones anteriores y se descarga sin cifrar.</small></div>`);
  cloudStatus();
  const target=document.getElementById('restorePoints');
  try{
    const copies=await snapshotStore();
    target.innerHTML=copies.map(item=>`<button class="btn secondary wide" onclick="backupRun('local',${item.time})">${new Date(item.time).toLocaleString('es')} · ${sessionCount(item.data.sessions.length)}</button>`).join('')||'<p>Tendrás una copia cuando termines una sesión.</p>';
  }catch{target.textContent='Las copias locales no están disponibles.'}
}
let backupBusy=false;
async function backupRun(action,input){
  if(backupBusy||cloudRunning){toast('Sincronización en curso. Vuelve a intentarlo.');return}
  const host=document.getElementById('backupCenter'),msg=host.querySelector('#backupMessage');
  const get=id=>host.querySelector('#'+id).value;
  const pass=get('backupPass'),settings=host.querySelector('#restoreOptions').checked;
  const show=text=>{msg.textContent=text;msg.scrollIntoView({block:'nearest'})};
  backupBusy=true;
  try{
    if(action!=='local'&&pass.length<12)throw Error('Indica una clave de al menos 12 caracteres.');
    show('Procesando…');
    if(action==='download'){
      const content=await protect(state,pass);
      if(!host.isConnected)return;
      const a=document.createElement('a');
      a.download='coach-cifrado-'+localDate()+'.json';
      a.href=URL.createObjectURL(new Blob([content],{type:'application/json'}));a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      show('Descarga solicitada. Comprueba que el archivo está en Archivos.');
    }else if(action==='git'){
      const config={provider:'github',token:get('gitToken').trim(),password:pass};
      const result=await syncGitHub(config,host);
      if(!result)return show('Operación cancelada.');
      try{await rememberCloud(config);show(result)}
      catch{show('Historial sincronizado. No se pudo recordar la conexión.')}
    }else if(action==='sync'){
      const args=[get('davUrl'),get('davUser'),get('davPass'),pass];
      const remember=host.querySelector('#autoDav').checked;
      const result=await syncDav(...args,host,false,remember);
      if(result&&remember&&host.isConnected){
        try{await rememberCloud(args)}
        catch{show('Historial sincronizado. No se pudo activar la conexión automática.');return}
      }
      if(result)show(result);else show('Operación cancelada.');
    }else{
      const data=action==='local'?(await snapshotStore()).find(x=>x.time===input)?.data:await unprotect(await input.text(),pass);
      if(!host.isConnected)return;
      if(!data)throw Error('La copia ya no está disponible.');
      if(!confirm('¿Combinar '+sessionCount(data.sessions.length)+' sin borrar el historial?'+(settings?' Se sustituirán los ajustes y el programa actuales.':'')))return show('Operación cancelada.');
      const n=applyCopy(data,settings);
      show('Importación completa · '+sessionCount(n)+(n===1?' nueva.':' nuevas.'));
    }
  }catch(err){show(err.message||'Operación incompleta. Revisa la conexión.')}
  finally{
    backupBusy=false;
    host.querySelector('#backupCount').textContent='Historial · '+sessionCount(state.sessions.length);
  }
}
function sameHistory(a,b){
  // Un cambio de orden entre dispositivos no debe producir escrituras continuas.
  const normalize=(_,v)=>{
    if(Array.isArray(v)&&v.length&&v.every(x=>x?.id!=null))return [...v].sort((x,y)=>String(x.id).localeCompare(String(y.id)));
    return v;
  };
  return JSON.stringify(a,normalize)===JSON.stringify(b,normalize);
}
async function syncDav(raw,user,secret,password,host,automatic=false,remember=false){
  let url;
  try{url=new URL(raw)}catch{throw Error('Indica la dirección HTTPS de un archivo WebDAV.')}
  if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname.endsWith('/')||url.origin===location.origin||!user||!secret)throw Error('Revisa el archivo HTTPS privado, el usuario y la contraseña de aplicación.');
  if(!automatic&&!confirm('¿Combinar y enviar el historial cifrado a '+url.host+'? '+(remember?'Este navegador guardará las claves para sincronizar automáticamente.':'Usa solo tu servidor de confianza.')))return;
  const options={cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'};
  const headers={Authorization:'Basic '+encode64(utf8.encode(user+':'+secret))};
  const request=async args=>{
    try{return await fetch(url,{...options,...args,signal:AbortSignal.timeout(30000)})}
    catch{throw Error('No se pudo conectar al servidor. Comprueba HTTPS, la red y CORS.')}
  };
  const res=await request({headers});
  let incoming=null,condition={'If-None-Match':'*'};
  if(res.status===200){
    const tag=res.headers.get('ETag');
    if(!tag||!/^"[^"]*"$/.test(tag))throw Error('No hay ETag fuerte visible. El archivo remoto se conserva.');
    condition={'If-Match':tag};
    incoming=await unprotect(await res.text(),password);
    if(incoming.scope!=='history'||!Array.isArray(incoming.sessions))throw Error('Elige un archivo de sincronización separado de la copia personal.');
  }else if(res.status!==404)throw Error('No se pudo leer el historial · HTTP '+res.status);
  const merged=incoming?combineHistory(historyOnly(state),incoming):historyOnly(state);
  if(!host.isConnected)return;
  const transfer=personalTransfer(incoming,automatic);
  if(automatic&&incoming&&sameHistory(historyOnly(incoming),merged)&&equalSetting(incoming.personal,transfer.payload)){
    if(JSON.stringify(historyOnly(state))!==JSON.stringify(merged))applyCopy(incoming);
    transfer.finish();return 'Al día';
  }
  const body=await protect({...merged,personal:transfer.payload,scope:'history'},password);
  if(!host.isConnected)return;
  const put=await request({method:'PUT',headers:{...headers,...condition,'Content-Type':'application/json'},body});
  if(put.status===412)throw Error('Otro dispositivo cambió el archivo. Vuelve a sincronizar.');
  if(!put.ok)throw Error('No se pudo guardar el historial · HTTP '+put.status);
  if(!host.isConnected)return;
  const added=incoming&&JSON.stringify(historyOnly(state))!==JSON.stringify(merged)?applyCopy(incoming):0;
  transfer.finish();
  return 'Sincronización completa · '+sessionCount(merged.sessions.length)+' en el servidor · '+added+(added===1?' nueva aquí.':' nuevas aquí.');
}

document.getElementById('detail').addEventListener('close',()=>{
  document.querySelectorAll('#backupCenter input').forEach(field=>{field.value=''});
});
