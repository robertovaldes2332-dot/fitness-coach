// Cardio guiado: programas por intervalos con objetivos por máquina, cuenta regresiva y voz.
// Se carga antes de modern.js (como coach.js) y usa sus globales al ejecutarse.
// Zonas 0-4: recuperar, suave, medio, fuerte, máximo. Los valores son puntos de partida; la persona los ajusta con − y +.
const ZONES=[['Recupera',2,'Respira y baja el ritmo'],['Suave',4,'Deberías poder conversar'],['Ritmo medio',6,'Solo frases cortas'],['Rápido',8,'Solo unas pocas palabras'],['A tope',9,'Casi al máximo, sin perder la postura']];
const CARDIO_PROGRAMS={
  suave:['Suave','Cambios ligeros para calentar o soltar.',[[1,120],[2,60]]],
  intervalos:['Intervalos','Rápido y descanso, por turnos.',[[3,60],[1,60]]],
  hiit:['HIIT','Esfuerzos cortos a tope con descanso.',[[4,30],[0,60]]],
  subida:['Subida','Sube la carga por escalones y vuelve a bajar.',[[1,60],[2,60],[3,60],[2,60]]]
};
const LEVELS={1:'Principiante',2:'Intermedio',3:'Avanzado'};
const TREADMILL={walk:{speed:[2.4,2.9,3.2,3.5,3.8],incline:[0,1,3,5,7]},jog:{speed:[2.8,3.5,4.8,5.8,6.5],incline:[0,0,1,1,1]},run:{speed:[2.8,3.8,5.2,6.5,7.5],incline:[0,0,1,1,1]}};
const PEDAL={bike:{pace:[60,70,80,90,100],load:[2,3,5,6,7]},elliptical:{pace:[100,115,130,145,155],load:[2,3,5,6,7]}};
let cardioSetup=null,cardio=null,cardioTick=null;

const clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const spokenTime=s=>{const m=Math.floor(s/60),r=s%60;return[m?(m===1?'un minuto':m+' minutos'):'',r?r+' segundos':''].filter(Boolean).join(' y ')};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const hasIntervals=p=>p==='intervalos'||p==='hiit';

function cardioTarget(id,zone,cfg){
  if(TREADMILL[id]){const t=TREADMILL[id],hill=cfg.program==='subida';
    const factor=[0,.87,1,1.12][cfg.level],base=hill?Math.min(t.speed[zone],t.speed[2]):t.speed[zone];
    const speed=clamp(Math.round((base*factor+cfg.adj*.2)*10)/10,1,12),incline=hill?[0,1,3,5,7][zone]:t.incline[zone];
    return[{label:'Velocidad',value:speed.toFixed(1),unit:'mph',say:`velocidad ${speed.toFixed(1).replace('.0','').replace('.',' punto ')}`},{label:'Inclinación',value:incline,unit:'%',say:`inclinación ${incline}`}]}
  const bike=id==='bike',t=PEDAL[id]||PEDAL.elliptical,load=clamp(t.load[zone]+cfg.level-2+cfg.adj,1,10);
  return[{label:bike?'Pedaleo':'Ritmo',value:t.pace[zone],unit:bike?'rpm':'pasos/min',say:bike?`pedalea a ${t.pace[zone]} vueltas por minuto`:`${t.pace[zone]} pasos por minuto`},{label:'Resistencia',value:load,unit:'de 10',say:`resistencia ${load}`}];
}
function cardioSegments(cfg){
  const total=cfg.minutes*60,short=cfg.minutes<=10,cool=short?60:120;let warm=short?60:180;
  let cycle=CARDIO_PROGRAMS[cfg.program][2];if(hasIntervals(cfg.program))cycle=[[cycle[0][0],cfg.work],[cycle[1][0],cfg.rest]];
  const length=cycle.reduce((n,x)=>n+x[1],0),rounds=Math.max(1,Math.floor((total-warm-cool)/length));
  warm=Math.max(60,total-cool-rounds*length); // lo que sobra se suma al calentamiento
  const segs=[{z:0,s:60,name:'Arranca'}];if(warm>60)segs.push({z:1,s:warm-60,name:'Calienta'});
  for(let i=0;i<rounds;i++)cycle.forEach(([z,s])=>segs.push({z,s,name:ZONES[z][0],round:i+1}));
  segs.push({z:0,s:cool,name:'Enfría'});return{segs,rounds};
}
function cardioTimeline(segs,current=-1){return`<div class="cardio-line" aria-hidden="true">${segs.map((s,i)=>`<i class="z${s.z} ${i<current?'past':i===current?'now':''}" style="flex:${s.s}"></i>`).join('')}</div>`}

// ---------- Elegir programa ----------
function openCardioPicker(){openSheet('Cardio guiado',`<div class="detail-body"><h2>¿En qué máquina?</h2><div class="plan">${CAT.filter(e=>e.g==='cardio'&&isFree(e)).map(e=>planRow(e,e.summary,`<button class="btn small" onclick="openCardio('${e.id}')">Elegir</button>`)).join('')||'<div class="empty">Marca una máquina de cardio como libre en Equipo.</div>'}</div></div>`)}
function openCardio(id){
  const warm=active?.exercises.find(e=>e.id===id)?.r===WARMUP_REPS,key=id+(warm?'-warm':'');
  cardioSetup={id,key,cfg:{program:warm?'suave':id==='walk'?'subida':'intervalos',minutes:warm?8:20,level:1,work:60,rest:60,adj:0,...(state.cardio||{})[key]}};
  drawCardioSetup();
}
function setCardio(k,v){const c=cardioSetup.cfg;c[k]=v;if(k==='program'&&v==='hiit'){c.work=30;c.rest=60}if(k==='program'&&v==='intervalos'){c.work=60;c.rest=60}if(k==='level')c.adj=0;drawCardioSetup()}
function drawCardioSetup(){
  const{id,cfg}=cardioSetup,e=byId(id),{segs,rounds}=cardioSegments(cfg),zones=[...new Set(segs.map(s=>s.z))].sort();
  const chips=(k,list)=>`<div class="chips tight">${list.map(([v,l])=>`<button class="chip ${cfg[k]===v?'on':''}" aria-pressed="${cfg[k]===v}" onclick="setCardio('${k}',${typeof v==='string'?`'${v}'`:v})">${l}</button>`).join('')}</div>`;
  const top=detail.open?detail.scrollTop:0,seconds=x=>x<60?x+' s':clock(x);
  openSheet('Cardio guiado',`<div class="detail-body"><h2>${e.n}</h2><h3>Programa</h3>${chips('program',Object.entries(CARDIO_PROGRAMS).map(([k,v])=>[k,v[0]]))}<p class="hint">${CARDIO_PROGRAMS[cfg.program][1]}</p><h3>Duración</h3>${chips('minutes',[8,15,20,30].map(m=>[m,m+' min']))}<h3>Nivel</h3>${chips('level',Object.entries(LEVELS).map(([k,v])=>[Number(k),v]))}${hasIntervals(cfg.program)?`<h3>Tiempo rápido</h3>${chips('work',[20,30,45,60,90].map(s=>[s,seconds(s)]))}<h3>Tiempo de descanso</h3>${chips('rest',[30,60,90,120].map(s=>[s,seconds(s)]))}`:''}<div class="cardio-preview">${cardioTimeline(segs)}<small>${cfg.minutes} min · ${rounds} ${rounds===1?'ronda':'rondas'}</small><table>${zones.map(z=>`<tr><th>${ZONES[z][0]}</th>${cardioTarget(id,z,cfg).map(t=>`<td>${t.value} ${t.unit}</td>`).join('')}<td>Esfuerzo ${ZONES[z][1]}/10</td></tr>`).join('')}</table></div><p class="notice">Son valores de partida. Si tu máquina usa otra escala, guíate por el esfuerzo. Durante el cardio puedes subir o bajar con − y +.</p><button class="btn accent wide" onclick="startCardio()">Empezar cardio</button></div>`);
  detail.scrollTop=top;
}

// ---------- Sesión guiada ----------
function startCardio(){
  const{id,key,cfg}=cardioSetup;state.cardio={...(state.cardio||{}),[key]:{...cfg}};
  if(!active)active={id:crypto.randomUUID(),date:localDate(),routine:'Cardio guiado',startedAt:Date.now(),finished:false,exercises:[]};
  let i=active.exercises.findIndex(e=>e.id===id);if(i<0){active.exercises.push(makeExercise(id));i=active.exercises.length-1}
  resumeClock(active);workoutIndex=i;active.exercises[i].run={key,cfg:{...cfg},segs:cardioSegments(cfg).segs,elapsed:0};
  save();detail.close();refreshPage();renderWorkout();openCardioPlayer(true);
}
function resumeCardio(){openCardioPlayer(true)}
function openCardioPlayer(play){const e=active.exercises[workoutIndex];if(!e?.run)return;stopRest();unlockAudio();cardio={e,run:e.run,from:null,seg:-1,warned:-1,count:0,half:-1,saved:0};document.getElementById('cardio').classList.remove('hidden');keepAwake();if(play)cardio.from=Date.now();clearInterval(cardioTick);cardioTick=setInterval(tickCardio,200);tickCardio();drawCardio()}
const cardioElapsed=()=>cardio.run.elapsed+(cardio.from?(Date.now()-cardio.from)/1000:0);
function cardioPosition(t){let start=0;const segs=cardio.run.segs;for(let i=0;i<segs.length;i++){if(t<start+segs[i].s)return{i,start,left:start+segs[i].s-t};start+=segs[i].s}return null}
function tickCardio(){
  if(!cardio)return;const t=cardioElapsed(),p=cardioPosition(t);if(!p){finishCardio(true);return}
  const seg=cardio.run.segs[p.i],next=cardio.run.segs[p.i+1],left=Math.ceil(p.left);
  if(cardio.seg!==p.i){const first=cardio.seg===-1;cardio.seg=p.i;cardio.count=0;drawCardio();if(cardio.from){if(!first)tone(1040,.45);say(`${seg.name}. ${cardioSpeech(seg)}. ${first&&p.left<seg.s-1?'Quedan '+spokenTime(left):'Durante '+spokenTime(seg.s)}.`)}}
  if(cardio.from){
    if(next&&left===10&&seg.s>=30&&cardio.warned!==p.i){cardio.warned=p.i;say(`En diez segundos: ${next.name}, ${cardioSpeech(next)}.`)}
    if(seg.s>=120&&p.left<=seg.s/2&&p.left>seg.s/2-2&&cardio.half!==p.i){cardio.half=p.i;say('Vas por la mitad. Mantén el ritmo.')}
    if(left<=3&&left>0&&cardio.count!==left){cardio.count=left;tone(700,.12)}
    if(t-cardio.saved>5){cardio.saved=t;storeCardio()}
  }
  const el=document.getElementById('cardioTime');if(el){el.textContent=clock(left);document.getElementById('cardioTotal').textContent=clock(Math.ceil(cardio.run.segs.reduce((n,s)=>n+s.s,0)-t))}
}
function storeCardio(){const t=cardioElapsed();cardio.run.elapsed=t;if(cardio.from)cardio.from=Date.now();save()}
const cardioSpeech=seg=>cardioTarget(cardio.e.id,seg.z,cardio.run.cfg).map(t=>t.say).join(', ');
function drawCardio(){
  const{run,e}=cardio,p=cardioPosition(cardioElapsed());if(!p)return;const seg=run.segs[p.i],next=run.segs[p.i+1],zone=ZONES[seg.z],rounds=Math.max(...run.segs.map(s=>s.round||0)),targets=s=>cardioTarget(e.id,s.z,run.cfg),paused=!cardio.from,tread=!!TREADMILL[e.id];
  document.getElementById('cardio').innerHTML=`<div class="cardio-in z${seg.z}"><div class="cardio-top"><button class="exit" onclick="leaveCardio()" aria-label="Pausar y salir">‹ Salir</button><span>${e.n}</span><button class="cardio-voice" aria-pressed="${state.voice!==false}" onclick="toggleVoice()">Voz ${state.voice===false?'no':'sí'}</button></div>${cardioTimeline(run.segs,p.i)}<div class="cardio-main"><div class="eyebrow">${paused?'En pausa':seg.round?`Ronda ${seg.round} de ${rounds}`:'Cardio guiado'}</div><h1>${seg.name}</h1><strong class="cardio-time" id="cardioTime" role="timer">${clock(Math.ceil(p.left))}</strong><div class="cardio-targets">${targets(seg).map(t=>`<div><small>${t.label}</small><b>${t.value}</b><span>${t.unit}</span></div>`).join('')}<div><small>Esfuerzo</small><b>${zone[1]}</b><span>de 10</span></div></div><p>${zone[2]}</p></div><div class="cardio-next">${next?`<small>Después · ${clock(next.s)}</small><b>${next.name}</b> ${targets(next).map(t=>`${t.value} ${t.unit}`).join(' · ')}`:'<b>Último tramo.</b> Ya casi terminas.'}</div><div class="cardio-adjust"><button onclick="adjustCardio(-1)" aria-label="Bajar ${tread?'velocidad':'resistencia'}">−</button><span>${tread?'Velocidad':'Resistencia'}<small>Ajusta todo el programa</small></span><button onclick="adjustCardio(1)" aria-label="Subir ${tread?'velocidad':'resistencia'}">+</button></div><div class="cardio-actions"><button class="btn secondary" onclick="skipCardio()">Saltar tramo</button><button class="btn accent" onclick="pauseCardio()">${paused?'Continuar':'Pausar'}</button></div><button class="cardio-end" onclick="endCardio()">Terminar · quedan <span id="cardioTotal"></span></button></div>`;
  document.getElementById('cardioTotal').textContent=clock(Math.ceil(run.segs.reduce((n,s)=>n+s.s,0)-cardioElapsed()));
}
function pauseCardio(){if(cardio.from){storeCardio();cardio.from=null;pauseClock(active);hush();save()}else{resumeClock(active);unlockAudio();cardio.from=Date.now();keepAwake()}drawCardio()}
function adjustCardio(d){const c=cardio.run.cfg;c.adj=clamp(c.adj+d,-8,8);const saved=(state.cardio||={})[cardio.run.key];if(saved)saved.adj=c.adj;storeCardio();drawCardio()}
function skipCardio(){const p=cardioPosition(cardioElapsed());if(!p)return;const segs=cardio.run.segs;const spent=Math.round(segs[p.i].s-p.left);if(p.i===segs.length-1){segs[p.i].s=spent;finishCardio(true);return}segs[p.i].s=spent; // solo cuenta el tiempo hecho
  if(spent===0){segs.splice(p.i,1);cardio.seg=-2}cardio.run.elapsed=segs.slice(0,spent===0?p.i:p.i+1).reduce((n,s)=>n+s.s,0);if(cardio.from)cardio.from=Date.now();save();tickCardio();drawCardio()}
function toggleVoice(){state.voice=state.voice===false;if(!state.voice)hush();save();drawCardio()}
function closeCardioPlayer(){resumeClock(active);save();clearInterval(cardioTick);cardioTick=null;cardio=null;document.getElementById('cardio').classList.add('hidden');renderWorkout()}
function leaveCardio(){storeCardio();cardio.from=null;hush();save();closeCardioPlayer()}
function endCardio(){if(cardio.from)pauseCardio();if(cardioElapsed()<30){if(confirm('Llevas menos de 30 segundos, así que no se registrará. ¿Salir?')){delete cardio.e.run;save();closeCardioPlayer()}return}if(confirm('¿Terminar el cardio y guardar el tiempo que llevas?'))finishCardio(false)}
function finishCardio(full){
  const{e,run}=cardio,total=run.segs.reduce((n,s)=>n+s.s,0),seconds=Math.min(total,cardioElapsed()),minutes=Math.max(1,Math.round(seconds/60));
  e.sets[0]={...e.sets[0],r:minutes,done:true};e.closed=false;syncExercise(e);e.program=`${CARDIO_PROGRAMS[run.cfg.program][0]} · ${LEVELS[run.cfg.level]}`;delete e.run;save();
  if(full){tone(880,.2);tone(1175,.5,.25);say(`Cardio terminado. Hiciste ${minutes===1?'un minuto':minutes+' minutos'}. ¡Buen trabajo!`)}else hush();
  closeCardioPlayer();toast(`Cardio guardado: ${minutes} min`);
}

// ---------- Sonido y voz ----------
function unlockAudio(){try{audioCtx||=new(window.AudioContext||window.webkitAudioContext)();if(audioCtx.state!=='running')audioCtx.resume()}catch(e){}}
function tone(freq,length,delay=0){if(!audioCtx)return;const o=audioCtx.createOscillator(),g=audioCtx.createGain(),at=audioCtx.currentTime+delay;o.frequency.value=freq;g.gain.setValueAtTime(.25,at);g.gain.exponentialRampToValueAtTime(.001,at+length);o.connect(g).connect(audioCtx.destination);o.start(at);o.stop(at+length)}
function hush(){if('speechSynthesis'in window)speechSynthesis.cancel()}
function say(text,strength=false){if((!strength&&state.voice===false)||!('speechSynthesis'in window))return;hush();const u=new SpeechSynthesisUtterance(text),voices=speechSynthesis.getVoices().filter(v=>/^es/i.test(v.lang));const voice=(strength&&voices.find(v=>v.voiceURI===state.voiceId))||voices.find(v=>v.localService&&/US|MX|419/.test(v.lang))||voices.find(v=>v.localService)||voices[0];if(voice)u.voice=voice;u.lang=voice?.lang||'es-US';if(strength)u.rate=state.voiceRate||1;u.onerror=event=>{if(!['interrupted','canceled'].includes(event.error))toast('Voz no disponible. Revisa la voz en español del dispositivo.')};speechSynthesis.speak(u)}
