// Contexto efímero. Solo se guarda la selección que la persona acepta.
let talk;
const musclesInChat={piernas:'piernas?',pecho:'pecho|pectorales?',espalda:'espalda',core:'core|abdomen|abdominales',hombros:'hombros?',biceps:'biceps',triceps:'triceps',gluteos:'gluteos?'};
const gearInChat={poleas:'poleas?|cables?',mancuernas:'mancuernas?',banco:'bancos?',trx:'trx',kettlebell:'kettlebells?|pesas? rusas?',body:'peso corporal|calistenia'};
function readChat(text,prior){
  const prefs=structuredClone(prior);
  const words=plain(text).replace(/[.,;!?¿¡]/g,' ').replace(/\s+/g,' ').trim();
  const duration=words.match(/\b(\d+)\s*(?:minutos?|min|m)\b/)||words.match(/^(\d+)$/);
  if(duration)prefs.minutes=Number(duration[1]);
  if(words.includes('media hora'))prefs.minutes=30;
  else if(words.includes('una hora'))prefs.minutes=60;
  const want=[];
  for(const [key,name] of Object.entries(musclesInChat)){
    const hit=new RegExp('\\b(?:'+name+')\\b').exec(words);
    if(!hit)continue;
    const prefix=words.slice(0,hit.index).split(/\b(?:pero|hoy|quiero|ahora)\b/).pop();
    if(/\b(ayer|sin|evita\w*|excepto|no|omite|descan\w*|ya hice|ya entrene)\b/.test(prefix)){
      if(!prefs.skip.includes(key))prefs.skip.push(key);
      prefs.focus=prefs.focus.filter(g=>g!==key);
    }else{
      want.push(key);prefs.skip=prefs.skip.filter(g=>g!==key);
    }
  }
  if(want.length)prefs.focus=want;
  if(prefs.skip.includes('piernas')&&!prefs.skip.includes('gluteos')&&!want.includes('gluteos'))prefs.skip.push('gluteos');
  if(want.includes('piernas')&&!words.includes('gluteo'))prefs.skip=prefs.skip.filter(k=>k!=='gluteos');
  if(/cuerpo completo|todos los grupos/.test(words))prefs.focus=[];
  if(/todo el equipo|cualquier equipo/.test(words)){prefs.only=[];prefs.block=[]}
  const allowed=[];
  for(const [key,name] of Object.entries(gearInChat)){
    const hit=new RegExp('\\b(?:'+name+')\\b').exec(words);
    if(!hit)continue;
    const prefix=words.slice(0,hit.index).split(/\b(?:pero|con|ahora)\b/).pop();
    const after=words.slice(hit.index+hit[0].length);
    if(/\b(sin|no tengo|evita|ocupad\w*)\b/.test(prefix)||/^ (?:estan? )?(ocupad|no (hay|esta))/.test(after)){
      if(!prefs.block.includes(key))prefs.block.push(key);
    }else{
      allowed.push(key);prefs.block=prefs.block.filter(g=>g!==key);
    }
  }
  if(allowed.length)prefs.only=allowed;
  prefs.only=prefs.only.filter(k=>!prefs.block.includes(k));
  if(/sin equipo|sin material/.test(words))prefs.only=['body'];
  if(/con video/.test(words))prefs.video=true;
  if(/sin filtro de video/.test(words))prefs.video=false;
  return prefs;
}
function coachTalk(reset=false){
  const ex=active?.exercises[workoutIndex];
  if(reset)pendingAI?.abort();
  if(reset||!talk||talk.context!==(ex?.id||'home')){
    talk={context:ex?.id||'home',prefs:{minutes:timeBudget(state.duration||45,reducedDay()),focus:[],skip:[],block:[],only:[],video:false},rows:[],ids:[]};
  }
  const samples=ex?['¿Cómo lo hago?','¿Qué sigue?','¿Qué hice antes?','Cambiar ejercicio']:['25 min sin poleas','Solo mancuernas','Sin piernas','¿Cómo voy esta semana?'];
  openSheet('Hablar con Coach',`<div class="detail-body talk">
    <div class="talk-tag">${inferenceKey?'COACH · IA EN LÍNEA':'COACH LOCAL · FUNCIONA SIN CONEXIÓN'}</div>
    ${aiControls()}
    <div id="thread" role="log" aria-live="polite"></div>
    <div class="talk-options">${samples.map(q=>`<button onclick="chatAnswer(this.textContent)">${q}</button>`).join('')}</div>
    <div class="mic-row"><button onclick="dictate(detail.querySelector('.talk input[name=words]'),document.getElementById('talkStatus'))">Dictar</button><button aria-pressed="${readReplies}" onclick="readReplies=!readReplies;this.setAttribute('aria-pressed',readReplies);if(!readReplies)hush()">Leer respuestas</button></div>
    <small role="status" id="talkStatus">El navegador puede procesar el audio en línea.</small>
    <form onsubmit="event.preventDefault();chatAnswer(this.words.value);this.reset()"><input name="words" aria-label="Mensaje para Coach" maxlength="240" placeholder="Escribe a Coach…" autocomplete="off"><button aria-label="Enviar mensaje">↑</button></form>
    <button class="talk-clear" onclick="coachTalk(true)">Nueva conversación</button></div>`);
  if(!talk.rows.length)talk.rows.push([false,ex?'Estamos en '+ex.n+'. Pregúntame por la técnica, la serie o el ejercicio siguiente.':'¿Cuánto tiempo tienes y qué quieres entrenar? Puedo preparar una rutina libre y ajustarla con cada mensaje.']);
  drawChat();
}
function drawChat(){
  const log=document.getElementById('thread');
  log.innerHTML=talk.rows.slice(-14).map(([mine,text])=>`<div class="${mine?'mine':'reply'}">${escapeHtml(text)}</div>`).join('');
  if(talk.action)log.insertAdjacentHTML('beforeend',`<button class="btn accent wide" onclick="useChat()">${talk.action}</button>`);
  log.scrollTop=log.scrollHeight;
}
function chatAnswer(raw){
  cancelMic();
  const text=raw.trim();if(!text||pendingAI)return;
  if(/(?:hf_|github_pat_|ghp_|sk-)[a-z0-9_]{8,}/i.test(text)){
    talk.rows.push([false,'No compartas claves en el chat. Usa el campo de configuración.']);drawChat();return;
  }
  talk.rows.push([true,text]);talk.action='';
  const reply=answerCoach(plain(text));
  const useAI=inferenceKey&&navigator.onLine&&!/dolor|lesion|mareo|me duele/.test(plain(text));
  if(!useAI||talk.action||!reply.startsWith('Prueba con'))talk.rows.push([false,reply]);
  if(inferenceKey&&!navigator.onLine)talk.rows.push([false,'Sin conexión · respuesta local.']);
  drawChat();
  if(readReplies&&!useAI)say(reply,true);
  if(useAI){
    document.querySelectorAll('.talk form input,.talk form button,.talk-options button').forEach(b=>b.disabled=true);
    askModel(text,reply.startsWith('Prueba con')?'':reply);
  }
}
function answerCoach(q){
  if(/dolor|lesion|mareo|me duele/.test(q))return 'No puedo evaluar síntomas ni adaptar una rutina por una lesión. Consulta a un profesional antes de continuar.';
  if(/semana|progreso|cuanto llevo/.test(q)){
    const s=weekStats();return 'Esta semana llevas '+s.days.size+' de '+s.goal+' días, '+s.minutes+' minutos y '+s.sets+' series registradas.';
  }
  if(active){
    const ex=active.exercises[workoutIndex],def=byId(ex.id);
    if(/tecnica|como|ejecut|hago/.test(q))return def.steps.join(' ');
    if(/sigue|siguiente|falta/.test(q)){
      const next=nextStep(active,workoutIndex);
      return next?'Sigue '+active.exercises[next.index].n+' · serie '+next.series+'. Quedan '+active.exercises.reduce((n,e)=>n+e.sets.filter(s=>!s.done).length,0)+' series sin registrar.':'Revisa el resumen de la sesión.';
    }
    if(/cambi|sustit|alternativa/.test(q)){
      if(ex.sets.some(s=>s.done))return 'Ya registraste series. Conservaré este ejercicio y tus datos.';
      talk.action='Ver alternativas';return 'Te mostraré sustituciones disponibles para '+ex.n+'. Elige la que prefieras.';
    }
    if(/antes|peso|serie|carga|repet/.test(q)){
      const last=coachHistory(ex.id)[0]?.sets.filter(s=>s.done);
      const review=liveReview(ex);
      return (last?'Última sesión · '+last.map(s=>(s.w?displayWeight(s.w)+' '+state.unit+' × ':'')+Number(s.r)).join(' / '):'Aún no tienes una sesión anterior para comparar.')+'\n'+(review?.[1]||suggestion(ex)?.text||'');
    }
    return 'Puedo revisar técnica, carga anterior, alternativas o qué sigue. Para preparar otra rutina, termina primero la actual.';
  }
  const prefs=readChat(q,talk.prefs);
  if(prefs.minutes<10||prefs.minutes>120)return 'Indica entre 10 y 120 minutos para la rutina.';
  if(JSON.stringify(prefs)===JSON.stringify(talk.prefs)&&!/(rutina|entren|otra|plan|min|equipo|video|hora|tren superior|tren inferior|^\d+$)/.test(q))return 'Prueba con «30 min de espalda», «sin poleas» o «¿cómo voy esta semana?».';
  talk.prefs=prefs;
  if(/tren superior/.test(q))prefs.focus=['pecho','espalda','hombros','biceps','triceps'];
  if(/tren inferior/.test(q))prefs.focus=['piernas','gluteos'];
  const exclude=ROTATION.filter(g=>prefs.skip.includes(g)||prefs.focus.length&&!prefs.focus.includes(g));
  const filter=e=>(!prefs.skip.includes('piernas')||!['mountain','trx-burpee'].includes(e.id))&&(!prefs.video||clips[e.id])&&e.eq.every(k=>!prefs.block.includes(k)&&(!prefs.only.length||prefs.only.includes(k)));
  talk.noWarm=!!prefs.only.length||prefs.skip.includes('piernas');
  const ids=generateIds(prefs.minutes,'auto',exclude,state.profile?.goal,filter,talk.noWarm);
  talk.ids=ids;
  if(!ids.length)return 'No encontré una combinación con ese tiempo y equipo. Prueba «todo el equipo», amplía el tiempo o inicia otra conversación.';
  talk.action='Revisar rutina';
  const tags=[...prefs.skip.map(k=>'Sin '+GROUPS[k][0]),...prefs.block.map(k=>'Sin '+EQUIPMENT[k][0]),...prefs.only.map(k=>EQUIPMENT[k][0]),prefs.video?'Con video':''].filter(Boolean);
  return [(talk.noWarm?Math.round(ids.reduce((n,id)=>n+exerciseMinutes(byId(id)),0)):planMinutes(ids))+' min aprox. · '+ids.length+' ejercicios',tags.join(' · '),talk.noWarm?'Sin cardio inicial':'',!talk.noWarm&&warmupFor(ids)?'Calentamiento · '+warmupFor(ids).n:'',...ids.map((id,i)=>(i+1)+'. '+byId(id).n)].filter(Boolean).join('\n');
}
function useChat(){
  if(active){
    if(talk.action==='Ver alternativas'&&!active.exercises[workoutIndex].sets.some(s=>s.done))openSwap('workout',workoutIndex);
    return;
  }
  if(!talk.ids.length||talk.ids.some(id=>!isFree(byId(id))||restingGroups().includes(byId(id).g)))return chatAnswer('Otra rutina');
  if(selected.length&&!confirm('¿Reemplazar tu selección actual por esta rutina libre?'))return;
  state.noWarmupPlan=talk.noWarm;selected=talk.ids.slice();state.planExcluded=talk.prefs.skip.slice();delete state.courseDraft;
  save();refreshPage();openPlan();
}

// La clave de inferencia vive solo en esta pestaña y no se mezcla con la nube.
let inferenceKey='',pendingAI;
function aiControls(){
  return `<details class="ai-config"><summary>${inferenceKey?'IA activa · Qwen':'Activar IA generativa'}</summary>
    <p>Hugging Face y su proveedor recibirán tus mensajes desde la activación, respuestas recientes, objetivo, nivel, resumen semanal, ejercicios y la respuesta local, que puede incluir tus últimas cargas. No adjuntamos el nombre del perfil ni el historial completo. Evita datos sensibles. Puede haber costes según tu cuenta.</p>
    ${inferenceKey?'<button onclick="stopAI()">Desactivar IA y olvidar token</button>':`<a href="https://huggingface.co/settings/tokens/new?tokenType=fineGrained" target="_blank" rel="noopener noreferrer">1 · Crear token de Hugging Face ↗</a>
    <p>Elige Fine-grained y únicamente Make calls to Inference Providers. La clave se olvida al recargar.</p>
    <input id="aiToken" type="password" autocomplete="off" aria-label="Token de inferencia" placeholder="2 · Pega tu token hf_…" spellcheck="false" autocapitalize="none">
    <button onclick="startAI()">Aceptar y activar IA</button><small role="status"></small>`}
    </details>`;
}
function startAI(){
  const field=document.getElementById('aiToken');
  if(!/^hf_[a-zA-Z0-9]{10,}$/.test(field.value.trim())){
    field.parentElement.querySelector('small').textContent='Revisa el token de inferencia.';return;
  }
  inferenceKey=field.value.trim();field.value='';
  talk.aiTurns=[];coachTalk();
}
function stopAI(){
  pendingAI?.abort();inferenceKey='';talk.aiTurns=[];coachTalk();
}
document.getElementById('detail').addEventListener('close',()=>{
  pendingAI?.abort();
  const input=document.getElementById('aiToken');if(input)input.value='';
});
async function askModel(text,local){
  const chat=talk,thread=document.getElementById('thread');
  const pending=document.createElement('div');
  pending.className='reply';pending.textContent='Consultando a Coach…';
  thread.append(pending);thread.scrollTop=thread.scrollHeight;
  const req=new AbortController();pendingAI=req;
  const timeout=setTimeout(()=>req.abort(),30000);
  const s=weekStats(),ex=active?.exercises[workoutIndex];
  const context={objetivo:state.profile?.goal,nivel:state.profile?.level,
    semana:{dias:s.days.size,meta:s.goal,minutos:s.minutes,series:s.sets},
    actual:ex?{nombre:byId(ex.id).n,pasos:byId(ex.id).steps,series:ex.sets.length,hechas:ex.sets.filter(set=>set.done).length}:null,
    propuesta:chat.ids.map(id=>byId(id).n),respuestaLocal:local};
  const messages=[
    {role:'system',content:'Eres Coach, asistente de entrenamiento. Habla en español natural, en menos de 85 palabras. Explica y responde a la pregunta con los datos adjuntos. Si existe una propuesta local, respétala y explica su lógica sin repetir la lista. Nunca digas que has cambiado registros. No inventes cargas ni datos. No diagnostiques, no prescribas tratamientos ni aconsejes seguir con dolor. Si hay síntomas deriva a un profesional. No solicites secretos.'},
    ...(chat.aiTurns||[]).slice(-6),{role:'user',content:JSON.stringify({pregunta:text,contexto:context})}];
  try{
    const res=await fetch('https://router.huggingface.co/v1/chat/completions',{
      method:'POST',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:req.signal,
      headers:{Authorization:'Bearer '+inferenceKey,'Content-Type':'application/json'},
      body:JSON.stringify({model:'Qwen/Qwen3-30B-A3B-Instruct-2507',messages,temperature:0.35,max_tokens:360})
    });
    if(!res.ok)throw Error(String(res.status));
    const reply=(await res.json()).choices?.[0]?.message?.content?.trim();
    if(!reply)throw Error();
    if(!inferenceKey||req.signal.aborted||talk!==chat)return;
    chat.aiTurns=[...(chat.aiTurns||[]),{role:'user',content:text},{role:'assistant',content:reply}].slice(-6);
    if(readReplies&&detail.open&&thread.isConnected)say(reply.slice(0,900),true);
    chat.rows.push([false,'IA · '+reply.slice(0,1800)]);
  }catch(error){
    if(thread.isConnected&&detail.open&&inferenceKey&&talk===chat){
      const issue=['401','403'].includes(error.message)?'Revisa el permiso del token.':['402','429'].includes(error.message)?'Revisa la cuota del proveedor.':'Comprueba la conexión o inténtalo después.';
      chat.rows.push([false,'IA no disponible. '+issue+' Sigo en modo local.']);
      inferenceKey='';
    }
  }finally{
    clearTimeout(timeout);if(pendingAI===req)pendingAI=null;
    if(thread.isConnected&&detail.open&&talk===chat)coachTalk();
  }
}
