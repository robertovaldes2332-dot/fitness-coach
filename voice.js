// El reconocimiento solo arranca tras pulsar el micrófono y termina tras una frase.
let listener=null,voiceDraft=null,readReplies=false;
function cancelMic(){
  const prev=listener;listener=null;
  if(prev)prev.abort();
}
function dictate(field,status){
  cancelMic();hush();
  const Engine=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Engine){status.textContent='Usa el micrófono del teclado o escribe aquí.';field.focus();return}
  let mic;
  try{mic=new Engine()}catch{status.textContent='Usa el dictado del teclado.';field.focus();return}
  listener=mic;mic.lang='es-US';mic.continuous=false;mic.interimResults=false;
  const fail=()=>{if(listener===mic){listener=null;status.textContent='No se pudo escuchar. Revisa el permiso o usa el micrófono del teclado.'}};
  mic.onerror=fail;
  mic.onend=()=>{if(listener===mic){listener=null;status.textContent='No recibí una frase. Inténtalo otra vez.'}};
  mic.onresult=event=>{
    if(listener!==mic||!field.isConnected)return;
    listener=null;
    field.value=event.results[0][0].transcript.trim().slice(0,240);
    field.dispatchEvent(new Event('input'));
    status.textContent='Revisa el texto antes de confirmar.';
  };
  try{mic.start();status.textContent='Escuchando…'}catch{fail()}
}
document.getElementById('detail').addEventListener('close',()=>{cancelMic();voiceDraft=null});
function parseSeries(text,weighted){
  const names='cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiuno veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve'.split(' ');
  const tens={treinta:30,cuarenta:40,cincuenta:50,sesenta:60,setenta:70,ochenta:80,noventa:90};
  const q=plain(text).replace(/\s+/g,' ').replace(/(\d)\s+(?:con|y)\s+medio\b/g,'$1.5').replace(/(\d),(\d)/g,'$1.$2').replace(/[a-z]+/g,s=>names.includes(s)?String(names.indexOf(s)):tens[s]||s)
    .replace(/\b([3-9])0 y ([1-9])\b/g,'$1$2').replace(/(\d+) (?:coma|punto) (\d+)/g,'$1.$2');
  if(/-\s*\d|menos|negativ|\bno\b/.test(q))return null;
  const reps=q.match(/\b(\d+)\s*(?:reps?|repeticiones|repeticion)\b/);
  const weight=q.match(/\b(\d+(?:\.\d+)?)\s*(kg|kilos?|kilogramos?|lbs?|libras?)\b/);
  const effort=q.match(/\b(?:esfuerzo|rpe)\s*(?:de|del|:)?\s*(\d+)\b/);
  if(!reps||+reps[1]<1||+reps[1]>200||weighted!==!!weight||(/esfuerzo|rpe/.test(q)&&!effort)||effort&&(+effort[1]<1||+effort[1]>10))return null;
  if((q.match(/\d+(?:\.\d+)?/g)||[]).length!==1+Number(!!weight)+Number(!!effort))return null;
  const kg=weight&&weight[2].startsWith('k');
  const w=weight?Number(weight[1])*(kg?LB_PER_KG:1):'';
  if(weight&&(!Number.isFinite(w)||w>2000))return null;
  return {w,r:Number(reps[1]),effort:effort?Number(effort[1]):''};
}
function voiceSeries(){
  const e=active.exercises[workoutIndex],i=e.sets.findIndex(s=>!s.done);
  if(i<0||restTick)return;
  const weighted=usesWeight(byId(e.id));
  const example='12 repeticiones'+(weighted?' con 35 '+(state.unit==='kg'?'kilos':'libras'):'')+' y esfuerzo 8';
  openSheet('Registrar por voz',`<div class="detail-body account voice-log"><div class="eyebrow">Serie ${i+1} de ${e.sets.length}</div><h2>${escapeHtml(e.n)}</h2>
    <p>Di «${example}». El esfuerzo es opcional. El navegador puede enviar audio a su servicio de reconocimiento.</p>
    <button class="btn secondary wide" id="listenSet">Iniciar micrófono</button><p role="status" id="micStatus"></p>
    <label>Tu dictado<textarea id="spokenSet" maxlength="240" rows="3" placeholder="Habla o escribe aquí"></textarea></label>
    <p id="setReview" aria-live="polite"></p><button class="btn accent wide" id="confirmSet" disabled>Confirmar serie</button></div>`);
  const field=document.getElementById('spokenSet'),confirm=document.getElementById('confirmSet'),review=document.getElementById('setReview');
  document.getElementById('listenSet').onclick=()=>{confirm.disabled=true;voiceDraft=null;review.textContent='';dictate(field,document.getElementById('micStatus'))};
  field.oninput=()=>{
    cancelMic();
    voiceDraft=parseSeries(field.value,weighted);
    confirm.disabled=!voiceDraft;
    if(!voiceDraft){review.textContent='Indica las repeticiones'+(weighted?' y el peso en kilos o libras':'')+'. Usa esfuerzo de 1 a 10.';return}
    const {w,r,effort}=voiceDraft;
    review.textContent=(weighted?displayWeight(w)+' '+state.unit+' × ':'')+r+' reps · '+(effort?'Esfuerzo '+effort+'/10':'Sin esfuerzo indicado');
  };
  confirm.onclick=()=>{
    if(!voiceDraft||!detail.open||restTick||active?.exercises[workoutIndex]!==e||e.sets[i].done)return;
    Object.assign(e.sets[i],voiceDraft);voiceDraft=null;confirm.disabled=true;detail.close();markSet(i,true);
  };
}
function connections(){
  openSheet('Nube y entrenador',`<div class="detail-body account setup95">
    <h3>1 · Nube privada</h3><p>${cloudId?escapeHtml(cloudMessage||'Conectada'):'Guarda el historial cifrado en tu GitHub. El perfil y el programa son opcionales.'}</p>
    <button class="btn accent wide" onclick="simpleCloud()">${cloudId?'Gestionar nube':'Configurar GitHub'}</button>
    <h3>2 · Inteligencia artificial</h3><p>${inferenceKey?'Activa en esta pestaña.':'Opcional. Coach local funciona sin cuenta ni conexión.'}</p>
    <button class="btn secondary wide" onclick="coachTalk();detail.querySelector('.ai-config').open=true">${inferenceKey?'Gestionar IA':'Configurar IA'}</button>
    <button class="btn secondary wide" onclick="backupView()">Copias locales y WebDAV</button></div>`);
}
function simpleCloud(){
  backupView();
  const box=document.getElementById('backupCenter');
  box.classList.add('guided-cloud');
  const git=box.querySelector('#gitSetup');
  git.open=true;
  const keep=['#cloudStatus','#cloudControls','#gitSetup','#backupMessage','#backupCount'];
  const label=box.querySelector('#backupPass').parentElement;
  for(const el of box.children)if(el!==label&&el!==label.nextElementSibling&&!keep.some(s=>el.matches(s)))el.hidden=true;
  label.firstChild.textContent='1 · Elige una clave de copia';
  box.querySelector('#gitToken').parentElement.firstChild.textContent='3 · Pega tu token de GitHub';
  git.querySelector('a').textContent='2 · Crear token en GitHub ↗';
  git.querySelector('summary').textContent='Autorizar GitHub';
  git.querySelector('p').textContent='Usa la misma clave de copia en todos tus dispositivos. GitHub conserva versiones cifradas. Después de conectar, elige si quieres incluir perfil y programa.';
}
