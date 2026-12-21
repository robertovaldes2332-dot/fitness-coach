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
  if(reset||!talk||talk.context!==(ex?.id||'home')){
    talk={context:ex?.id||'home',prefs:{minutes:timeBudget(state.duration||45,reducedDay()),focus:[],skip:[],block:[],only:[],video:false},rows:[],ids:[]};
  }
  const samples=ex?['¿Cómo lo hago?','¿Qué sigue?','¿Qué hice antes?','Cambiar ejercicio']:['25 min sin poleas','Solo mancuernas','Sin piernas','¿Cómo voy esta semana?'];
  openSheet('Hablar con Coach',`<div class="detail-body talk">
    <div class="talk-tag">EN ESTE DISPOSITIVO · SIN CONEXIÓN NECESARIA</div>
    <div id="thread" role="log" aria-live="polite"></div>
    <div class="talk-options">${samples.map(q=>`<button onclick="chatAnswer(this.textContent)">${q}</button>`).join('')}</div>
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
  const text=raw.trim();if(!text)return;
  talk.rows.push([true,text]);talk.action='';
  const reply=answerCoach(plain(text));
  talk.rows.push([false,reply]);drawChat();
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
