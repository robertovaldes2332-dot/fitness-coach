// Coach: generador de entrenos, plan previo, descanso, sugerencia de carga, constancia y progreso.
// Se carga ANTES de modern.js; solo declara cosas y usa sus globales (CAT, state, active...) al ejecutarse.
const FOCUS={auto:['Recomendado',null],full:['Cuerpo completo',['piernas','espalda','pecho','gluteos','hombros','core']],push:['Empuje',['pecho','hombros','triceps']],pull:['Jalón',['espalda','biceps']],legs:['Pierna y glúteo',['piernas','gluteos']],core:['Core',['core']]};
const ROTATION=['piernas','espalda','pecho','gluteos','hombros','core','biceps','triceps'];
const COMPOUND=new Set(['bench-press','incline-press','pushup','cable-press','one-row','two-db-row','cable-row','pulldown','incline-row','trx-row','shoulder-press','arnold','db-squat','goblet','rdl','lunge','reverse-lunge','sumo-squat','swing','split-squat','pullthrough','floor-bridge']);
const WARMUP_MIN=8,WARMUP_REPS='5–10 min',LB_PER_KG=1/.45359237;
let genMinutes=45,genFocus='auto',swapTarget=null,restEnd=0,restTick=null,audioCtx=null,wakeLock=null,progressName=null;

const byId=id=>CAT.find(e=>e.id===id);
const isFree=e=>e.eq.every(k=>eqStatus[k]);
const restSeconds=()=>state.rest||60;
const usesWeight=e=>e.eq.some(k=>['hackStation','barbell','standingCurl','calfSeat','isoRow','platePull','vertical','latRaise','reverseFly','rowSeat','chestPress','preacher','abduct','adduct','prone','seated','press'].includes(k))||['mancuernas','poleas','kettlebell','medball'].some(k=>e.eq.includes(k));
const amountLabel=r=>/min/.test(r)?'Min':/\d\s*s\b/.test(r)?'Seg':'Reps';
const repRange=r=>(String(r).match(/\d+/g)||[]).map(Number);
const dayNumber=str=>{const m=String(str||'').match(/(\d{4})-(\d{1,2})-(\d{1,2})/);return m?Math.round(Date.UTC(+m[1],m[2]-1,+m[3])/864e5):null};
const shortDate=str=>{const n=dayNumber(str);return n===null?'':new Date(n*864e5).toLocaleDateString('es',{day:'numeric',month:'short',timeZone:'UTC'})};
const weekOf=n=>Math.floor((n+3)/7); // semanas de lunes a domingo
const isPlainWorkoutOpen=()=>!document.getElementById('workout').classList.contains('hidden');

function openSheet(title,html){document.getElementById('detailTitle').textContent=title;document.getElementById('detailContent').innerHTML=html;if(!detail.open)detail.showModal();detail.scrollTop=0}
function makeExercise(id,reps){const e=byId(id);return{id:e.id,n:e.n,base:e.sets,r:reps||e.reps,cat:e.g==='cardio'?'cardio':'pesas',equipment:e.eq,done:false,sets:Array.from({length:e.sets},()=>({w:'',r:'',effort:'',done:false}))}}

// ---------- Generador ----------
function lastTrained(g){let last=-1;for(const s of state.sessions){const d=dayNumber(s.date);if(d>last&&(s.exercises||[]).some(e=>e.done&&byId(e.id)?.g===g))last=d}return last}
function groupsFor(focus){return adaptiveOrder(FOCUS[focus][1]||ROTATION,signalsToday())}
function exerciseMinutes(e){return(e.sets*(45+restSeconds())+45)/60}
function planMinutes(ids){return Math.round(ids.reduce((n,id)=>{const e=byId(id);return n+(e.g==='cardio'?(repRange(e.reps)[0]||10):exerciseMinutes(e))},0)+(warmupFor(ids)?WARMUP_MIN:0))}
function warmupFor(ids){if(state.noWarmupPlan&&ids===selected)return null;if(state.warmup===''||ids.some(id=>byId(id).g==='cardio'))return null;const w=byId(state.warmup||'bike');if(w&&isFree(w)&&!state.avoid.includes(w.n))return w;return CAT.find(e=>e.g==='cardio'&&isFree(e)&&!state.avoid.includes(e.n))||null}
function generateIds(minutes,focus,excluded=[],goal=null,filter=()=>true,noWarm=false){
  const groups=groupsFor(focus).filter(g=>!excluded.includes(g));
  const today=dayNumber(localDate()),signals=signalsToday();
  const history=state.sessions.filter(s=>{
    const d=dayNumber(s.date);
    return d!==null&&d<=today&&today-d<7;
  });
  const recent=new Set(history.slice(-2).flatMap(s=>(s.exercises||[]).filter(e=>e.sets?.some(set=>set.done)).map(e=>e.id)));
  const difficult=new Set(history.flatMap(s=>(s.exercises||[]).filter(e=>e.sets?.some(set=>set.done&&
    ((set.effort>=9&&set.effort<=10)||(set.r>0&&set.r<repRange(e.r)[0])))).map(e=>e.id)));
  const avoid=new Set(state.avoid||[]),fav=new Set(state.favorites||[]);
  const picked=[],used={};
  let budget=minutes-(!noWarm&&warmupFor([])?WARMUP_MIN:0);
  const candidates=CAT.filter(e=>groups.includes(e.g)&&filter(e)&&autoEligible(e)&&isFree(e)&&!avoid.has(e.n));
  const goalBonus=e=>goal==='strength'&&COMPOUND.has(e.id)&&usesWeight(e)?2:
    goal==='fitness'&&e.eq.includes('body')?4:goal==='muscle'&&usesWeight(e)&&!COMPOUND.has(e.id)&&used[e.g]?2:0;
  const score=e=>(state.profile?.film&&clips[e.id]?2:0)+goalBonus(e)+(difficult.has(e.id)?-6:0)+(COMPOUND.has(e.id)&&!used[e.g]?3:0)+(fav.has(e.n)?2:0)-(recent.has(e.id)?2:0)+Math.random();
  // Primero se reparte el trabajo entre grupos menos recientes. Limitar las repeticiones
  // del mismo grupo evita que un filtro deje toda la sesión en un único músculo.
  for(const light of [false,true]){
    for(let round=0;round<(light?1:3);round++){
      for(const g of groups){
        if(recentGroup(signals[g])!==light)continue;
        const options=candidates.filter(e=>e.g===g&&!picked.includes(e.id)&&exerciseMinutes(e)<=budget);
        if(!options.length)continue;
        const best=options.map(e=>[score(e),e]).sort((a,b)=>b[0]-a[0])[0][1];
        picked.push(best.id);used[g]=1;budget-=exerciseMinutes(best);
      }
    }
  }
  return picked;
}
function openGenerator(){
  const chips=(list,current,fn)=>`<div class="chips">${list.map(([v,label])=>`<button class="chip ${v===current?'on':''}" aria-pressed="${v===current}" onclick="${fn}">${label}</button>`.replace('$V',v)).join('')}</div>`;
  const next=groupsFor(genFocus).filter(g=>!draftPrefs.excluded.includes(g)&&CAT.some(e=>e.g===g&&isFree(e)&&!state.avoid.includes(e.n)&&autoEligible(e))).slice(0,3).map(g=>GROUPS[g][0]).join(', ');
  const top=detail.open?detail.scrollTop:0;
  const expanded=document.getElementById('omitGroups')?.open;
  openSheet('Crear mi entreno',`<div class="detail-body"><h2>¿Cuánto tiempo tienes?</h2>${chips([20,30,45,60].map(m=>[m,m+' min']),genMinutes,"genMinutes=$V;openGenerator()")}<h3>Enfoque</h3>${chips(Object.entries(FOCUS).map(([k,v])=>[k,v[0]]),genFocus,"genFocus='$V';openGenerator()")}${formatPicker()}${preferenceFields()}<p class="notice" role="status">${next?'Prioridad según tu selección · '+next:'No hay grupos disponibles. Cambia el enfoque o los filtros.'}</p><button class="btn accent wide" ${next?'':'disabled'} onclick="createPlan()">Crear entreno</button></div>`);
  if(expanded)document.getElementById('omitGroups').open=true;
  detail.scrollTop=top;
}
function createPlan(){const ids=draftIds();if(!ids.length){detail.querySelector('[role=status]').textContent='No cabe un ejercicio con estos ajustes. Amplía el tiempo o cambia los filtros.';return}if(selected.length&&!confirm('Esto reemplaza los ejercicios que ya habías elegido. ¿Continuar?'))return;delete state.noWarmupPlan;delete state.courseDraft;state.duration=genMinutes;state.planExcluded=[...draftPrefs.excluded];selected=ids;save();refreshPage();openPlan(true)}
function refreshPage(){if(page==='explore')renderExplore();else updateBuilder()}

// ---------- Plan antes de empezar ----------
function planRow(e,meta,buttons){return`<div class="plan-row"><img src="${posterFor(e)}" alt="" loading="lazy"><div><b>${e.n}</b><small>${meta}</small></div>${buttons}</div>`}
function openPlan(generated=false){
  if(!selected.length){detail.close();return}
  const w=warmupFor(selected),hasCardio=selected.some(id=>byId(id).g==='cardio');
  const options=CAT.filter(e=>e.g==='cardio'&&isFree(e));
  openSheet('Tu entreno',`<div class="detail-body"><h2>${selected.length} ejercicio${selected.length===1?'':'s'} · unos ${planMinutes(selected)} min</h2>${hasCardio?'':`<label class="field">Cardio para empezar<select onchange="delete state.noWarmupPlan;state.warmup=this.value;save();openPlan(${generated})">${options.map(e=>`<option value="${e.id}" ${w?.id===e.id?'selected':''}>${e.n}</option>`).join('')}<option value="" ${w?'':'selected'}>Sin cardio inicial</option></select></label>`}<p class="notice">${courseDraft()?programs[courseDraft().goal].name+' · Semana '+courseDraft().week:'Formato'} · ${formats[courseDraft()?.mode||state.strengthMode]||formats.classic}</p>${offlinePanel()}<div class="plan">${selected.map((id,i)=>{const e=byId(id);return planRow(e,`${GROUPS[e.g][0]} · ${e.sets} × ${e.reps}${isFree(e)?'':' · equipo ocupado'}`,`<button class="close" aria-label="Subir ${e.n}" ${i?'':'disabled'} onclick="moveExercise(${i},-1)">↑</button><button class="btn secondary small" onclick="openSwap('plan',${i})">Cambiar</button><button class="close" aria-label="Quitar ${e.n}" onclick="removeFromPlan(${i},${generated})">×</button>`)}).join('')}</div><div class="hero-actions">${generated?'<button class="btn secondary" onclick="regenerate()">Otra opción</button>':''}<button class="btn accent" onclick="startDraft()">Empezar</button></div></div>`);
}
function regenerate(){const ids=draftIds();if(!ids.length)return;selected=ids;save();refreshPage();openPlan(true)}
function removeFromPlan(i,generated){selected.splice(i,1);save();refreshPage();openPlan(generated)}
function builderAction(){if(!active){openPlan();return}const have=new Set(active.exercises.map(e=>e.id)),add=selected.filter(id=>!have.has(id));active.exercises.push(...add.map(id=>makeExercise(id)));selected=[];save();refreshPage();toast(add.length?`${add.length} añadido${add.length===1?'':'s'} a tu sesión en curso`:'Ya estaban en tu sesión');resumeWorkout()}
function startDraft(){
  document.getElementById('toast').classList.remove('show');
  if(active){toast('Ya tienes una sesión en curso');detail.close();resumeWorkout();return}
  if(!selected.length)return;
  if(selected.some(id=>!isFree(byId(id)))&&!confirm('Hay equipo marcado como ocupado. ¿Empezar de todos modos?'))return;
  const w=warmupFor(selected),exercises=selected.map(id=>makeExercise(id));if(w)exercises.unshift(makeExercise(w.id,WARMUP_REPS));
  const course=courseDraft(),mode=course?.mode||state.strengthMode||'classic';
  active={id:crypto.randomUUID(),date:localDate(),excluded:state.planExcluded||[],mode,
    ...(course?{course:{...course}}:{}),
    routine:course?programs[course.goal].name+' · '+FOCUS[course.focus][0]:formats[state.strengthMode]||'Sesión libre',startedAt:Date.now(),finished:false,exercises};
  selected=[];workoutIndex=0;save();if(detail.open)detail.close();refreshPage();renderWorkout();speakCurrent();
}
function discardSession(){if(!confirm('Se borrará el avance de esta sesión. ¿Descartarla?'))return;active=null;save();toast('Sesión descartada');go('explore')}

// ---------- Cambiar ejercicio ----------
function openSwap(where,i){
  const list=where==='plan'?selected:active.exercises.map(e=>e.id),current=byId(list[i]);swapTarget={where,i};
  const excluded=(where==='plan'?state.planExcluded:active.excluded)||[];
  const options=substitutions(current,list).filter(e=>!excluded.includes(e.g)&&!restingGroups().includes(e.g));
  openSheet('Cambiar ejercicio',`<div class="detail-body"><h2>En lugar de ${current.n}</h2><p>Primero movimientos similares, después otras opciones del grupo.</p><div class="plan">${options.map(e=>planRow(e,(sameMovement(current,e)?'Movimiento similar · ':'Otra opción · ')+e.eq.map(k=>EQUIPMENT[k][0]).join(' · '),`<button class="btn small" onclick="applySwap('${e.id}')">Elegir</button>`)).join('')||'<div class="empty">No hay otra opción con el equipo libre ahora.</div>'}</div></div>`);
}
function applySwap(id){const{where,i}=swapTarget;if(where==='plan'){selected[i]=id;save();refreshPage();openPlan();return}const old=active.exercises[i];active.exercises[i]=makeExercise(id,old.r===WARMUP_REPS?WARMUP_REPS:null);save();detail.close();renderWorkout();toast('Ejercicio cambiado')}

// Una observación por sesión. Varias apariciones del mismo ejercicio se evalúan juntas.
function coachHistory(id){
  const rows=[];
  for(let i=state.sessions.length-1;i>=0&&rows.length<2;i--){
    const session=state.sessions[i];
    if(session.id&&rows.some(row=>row.id===session.id))continue;
    const matches=(session.exercises||[]).filter(e=>e.id===id&&e.sets?.some(s=>s.done));
    if(!matches.length)continue;
    rows.push({id:session.id,date:session.date,sets:matches.flatMap(e=>e.sets),
      partial:matches.some(e=>e.status==='parcial'||e.sets.some(s=>!s.done)||e.base>e.sets.length)});
  }
  return rows;
}
function suggestion(e,prior){
  const def=byId(e.id);
  if(!def||def.g==='cardio'||amountLabel(e.r)!=='Reps')return null;
  const rows=coachHistory(e.id);
  if(!rows.length&&prior&&(!prior.id||prior.id===e.id))rows.push({...prior,partial:prior.status==='parcial'});
  const weighted=usesWeight(def), range=repRange(e.r), top=range.at(-1), low=range[0];
  const done=row=>row?.sets.filter(s=>s.done)||[];
  const sets=done(rows[0]),older=done(rows[1]);
  const weight=Number(sets[0]?.w);
  const same=s=>!weighted||(weight>0&&Number(s.w)===weight);
  const tip=(title,text,w='',r=null)=>({title,text,w,r,rows});
  if(!sets.length)return tip('Establece tu referencia','Anota las repeticiones y el esfuerzo de cada serie para comparar la próxima sesión.');
  if(!sets.every(same))return tip('Revisa la carga por serie','Hay pesos distintos o sin registrar. Elige la carga de cada serie.');
  const w=weighted?weight:'';
  const complete=(row,list)=>!row.partial&&list.length>=Math.max(def.sets,e.sets?.length||0)
    &&list.every(s=>s.r>0&&s.r<=200&&s.effort>=1&&s.effort<=10&&same(s));
  const recent=row=>{
    const day=dayNumber(row.date);
    if(day===null)return false;
    const age=dayNumber(localDate())-day;
    return age>=0&&age<=28;
  };
  if(rows[0].date&&!recent(rows[0]))return tip('Renueva tu referencia','La última sesión queda fuera de los 28 días recientes. Registra una nueva referencia.');
  if(!complete(rows[0],sets)||!top)return tip('Faltan datos','Registra todas las series y el esfuerzo para comparar resultados.',w);
  if(sets.some(s=>s.effort>=9||s.r<low))return tip('Revisa el objetivo','Hubo esfuerzo de 9–10 o series por debajo del rango. No se propone un aumento.',w);
  if(!recent(rows[0]))return tip('Renueva tu referencia','No hay una fecha reciente válida en los últimos 28 días. Vuelve a registrar tus series.');
  const floor=Math.min(...sets.map(s=>Number(s.r)));
  if(typeof weeklyReview==='function'){
    const weekly=weeklyReview(state.sessions,dayNumber(localDate())).find(row=>row.id===e.id);
    if(weekly?.target&&weekly.weight===w&&weekly.target<=top&&weekly.target<=floor+1)
      return tip('Objetivo semanal · '+weekly.target+' reps',weekly.comparison+'. Dos semanas completas y esfuerzo de hasta 7 en la última. Tú decides si aplicarlo.',w,weekly.target);
  }
  if(floor<top)return tip('Propuesta · '+floor+' reps','Es el mínimo que completaste en todas las series de la última sesión.',w,floor);
  const repeated=rows[1]&&recent(rows[1])&&dayNumber(rows[1].date)<dayNumber(rows[0].date)&&complete(rows[1],older)
    &&older.every(s=>s.r>=top&&s.effort<9);
  if(repeated&&weighted&&(typeof reducedDay!=='function'||(!reducedDay()&&!restingGroups().includes(def.g))))return tip('Revisa el siguiente peso','Dos días con todas las series en el máximo del rango o por encima, a igual carga y esfuerzo inferior a 9. Tú decides si cambias el peso.',w);
  return tip('Repite '+top+' reps',repeated?'Alcanzaste el objetivo en dos sesiones.':'Alcanzaste el objetivo. Busca repetirlo en otra sesión con buena técnica.',w,top);
}
function coachCard(e,tip){
  if(!tip||!e.sets.some(s=>!s.done))return '';
  const last=e.sets.findLast(s=>s.done);
  const review=liveReview(e);
  const index=e.sets.findIndex(s=>!s.done),s=e.sets[index];
  const canApply=!review&&tip.r&&s.r===''&&(tip.w===''||s.w===''||Number(s.w)===tip.w)
    &&(!last||tip.w===''||last.w===tip.w);
  return `<details class="coach-card"><summary><b>Coach</b><span>${review?review[0]:tip.title}</span></summary>
    <p>${review?review[1]:tip.text}</p>
    ${tip.rows.map(row=>`<div class="coach-row"><b>${shortDate(row.date)||'Anterior'}</b><span>${row.sets.filter(s=>s.done).map(s=>
      (usesWeight(byId(e.id))&&s.w>0?displayWeight(s.w)+' '+state.unit+' × ':'')+(Number(s.r)||'—')+' · '+(s.effort>0?Number(s.effort)+'/10':'sin esfuerzo anotado')).join('<br>')}</span></div>`).join('')}
    ${canApply?`<button class="btn secondary small" onclick="applyTarget(${index})">Usar ${tip.w?displayWeight(tip.w)+' '+state.unit+' × ':''}${tip.r} reps en esta serie</button>`:''}
  </details>`;
}
function applyTarget(i){
  const e=active.exercises[workoutIndex],s=e.sets[i],tip=suggestion(e);
  if(!tip?.r||!s||s.done||s.r!==''||liveReview(e))return;
  if(tip.w!==''&&s.w!==''&&s.w!==tip.w){toast('Ya cambiaste el peso. Revisa la serie.');return}
  if(s.w==='')s.w=tip.w;
  s.r=tip.r;
  save();renderWorkout();
}
// Lo que se registra al marcar una serie vacía: lo mismo que se ve en gris en la casilla.
function setHint(e,i,tip){const before=e.sets.slice(0,i).reverse().find(s=>s.done);const def=byId(e.id);return{w:!usesWeight(def)?'':before&&before.w!==''?before.w:tip?tip.w:'',r:before&&before.r!==''?before.r:repRange(e.r)[0]??''}}
function markSet(i,checked){
  const e=active.exercises[workoutIndex],s=e.sets[i],hint=setHint(e,i,suggestion(e,previousFor(e.n)));
  if(checked&&e.cat==='cardio'&&!(Number(s.r)>0)){toast('Indica los minutos realizados');renderWorkout();return}
  e.closed=false;s.done=checked;if(checked){if(s.w==='')s.w=hint.w;if(s.r===''&&e.cat!=='cardio')s.r=hint.r}
  syncExercise(e);save();renderWorkout();
  if(checked&&e.cat!=='cardio')afterStrengthSet();else stopRest();
}

// ---------- Descanso ----------
function startRest(){
  try{audioCtx||=new(window.AudioContext||window.webkitAudioContext)();if(audioCtx.state!=='running')audioCtx.resume()}catch(e){}
  restWarning=false;restEnd=Date.now()+restSeconds()*1000;clearInterval(restTick);restTick=setInterval(drawRest,250);
  renderRest();
}
function drawRest(){const left=Math.ceil((restEnd-Date.now())/1000);if(left<=0){finishRest();beep();toast('Descanso terminado');return}warnRest(left);restSpan=Math.max(restSpan,left);document.getElementById('rest').style.setProperty('--remaining',360*left/restSpan+'deg');document.getElementById('restTime').textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0')}
function changeRest(d){restEnd=Math.min(Date.now()+300000,restEnd+d*1000);drawRest()}
function stopRest(){
  pausePreview();
  document.getElementById('rest').replaceChildren();
  clearInterval(restTick);restTick=null;document.getElementById('rest').classList.add('hidden');document.body.classList.remove('resting')}
function beep(){if(navigator.vibrate)navigator.vibrate([200,100,200]);if(!audioCtx)return;[0,.25].forEach(t=>{const o=audioCtx.createOscillator(),g=audioCtx.createGain(),at=audioCtx.currentTime+t;o.frequency.value=880;g.gain.setValueAtTime(.25,at);g.gain.exponentialRampToValueAtTime(.001,at+.2);o.connect(g).connect(audioCtx.destination);o.start(at);o.stop(at+.2)})}
async function keepAwake(){if(wakeLock||!navigator.wakeLock||document.hidden)return;try{const lock=await navigator.wakeLock.request('screen');if(!isPlainWorkoutOpen()){lock.release();return}wakeLock=lock;lock.addEventListener('release',()=>{if(wakeLock===lock)wakeLock=null})}catch(e){}}
function letSleep(){if(wakeLock)wakeLock.release();wakeLock=null}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&isPlainWorkoutOpen())keepAwake()});

// ---------- Constancia ----------
function weekStats(){
  const goal=state.weekGoal||3,today=dayNumber(localDate()),week=weekOf(today),weeks=new Map();
  for(const h of state.history){const d=dayNumber(h.date);if(d===null)continue;const w=weekOf(d);if(!weeks.has(w))weeks.set(w,new Set());weeks.get(w).add(d)}
  const days=weeks.get(week)||new Set();let streak=days.size>=goal?1:0;for(let w=week-1;(weeks.get(w)?.size||0)>=goal;w--)streak++;
  const items=state.history.filter(h=>{const d=dayNumber(h.date);return d!==null&&weekOf(d)===week});
  return{goal,days,today,monday:week*7-3,streak,sets:items.reduce((n,h)=>n+(Number(h.sets)||0),0),minutes:items.reduce((n,h)=>n+(Number(h.minutes)||0),0)};
}
function weekPanel(){const s=weekStats();return`<section class="panel week"><div class="week-head"><div><h3>${s.days.size} de ${s.goal} días esta semana</h3><p>${s.sets} series · ${s.minutes} min${s.streak?` · racha de ${s.streak} semana${s.streak===1?'':'s'}`:''}</p></div><label>Meta<select aria-label="Días de entreno por semana" onchange="state.weekGoal=Number(this.value);save();renderExplore()">${[1,2,3,4,5,6,7].map(n=>`<option ${n===s.goal?'selected':''}>${n}</option>`).join('')}</select></label></div><div class="week-days">${['L','M','X','J','V','S','D'].map((l,i)=>{const d=s.monday+i,on=s.days.has(d);return`<span class="${on?'on':''} ${d===s.today?'today':''}" aria-label="${l}${on?': entrenaste':''}">${on?'✓':l}</span>`}).join('')}</div>${weekPreview()}</section>`}

// ---------- Progreso por ejercicio ----------
function progressNames(){return Object.keys(state.weights).filter(n=>progressData(n).length).sort((a,b)=>a.localeCompare(b,'es'))}
function progressData(n){return(state.weights[n]||[]).map(x=>({d:x.d,w:Math.max(0,...(x.sets||[]).map(Number).filter(v=>v>0))})).filter(x=>x.w>0).slice(-12)}
function progressPanel(){
  const names=progressNames();if(!names.length)return'<div class="panel" style="margin-top:14px"><h3>Progreso de peso</h3><p>Anota el peso de tus series y aquí verás cómo avanza cada ejercicio.</p></div>';
  if(!names.includes(progressName)){const recent=[...state.sessions].reverse().flatMap(s=>s.exercises||[]).find(e=>names.includes(e.n));progressName=recent?recent.n:names[0]}
  return`<div class="panel" style="margin-top:14px"><h3>Progreso de peso</h3><select class="wide-select" aria-label="Ejercicio" onchange="progressName=progressNames()[this.value];document.getElementById('progressChart').innerHTML=progressChart()">${names.map((n,i)=>`<option value="${i}" ${n===progressName?'selected':''}>${escapeHtml(n)}</option>`).join('')}</select><div id="progressChart">${progressChart()}</div></div>`;
}
function progressChart(){
  const data=progressData(progressName).map(x=>({d:x.d,w:displayWeight(x.w)})),u=state.unit,last=data[data.length-1],diff=Math.round((last.w-data[0].w)*10)/10;
  const headline=data.length<2?`${last.w} ${u} el ${shortDate(last.d)}. Con otra sesión verás la tendencia.`:diff?`${diff>0?'+':'−'}${Math.abs(diff)} ${u} en ${data.length} sesiones`:`Mismo peso en ${data.length} sesiones`;
  if(data.length<2)return`<p>${headline}</p>`;
  const min=Math.min(...data.map(x=>x.w)),max=Math.max(...data.map(x=>x.w)),step=[1,2.5,5,10,20,25,50,100].find(s=>(Math.ceil(max/s)-Math.floor(min/s))<=4)||200;
  let lo=Math.floor(min/step)*step,hi=Math.ceil(max/step)*step;if(lo===hi){lo=Math.max(0,lo-step);hi+=step}
  const W=340,H=180,L=36,R=44,T=14,B=26,x=i=>L+i*(W-L-R)/(data.length-1),y=w=>T+(hi-w)*(H-T-B)/(hi-lo),ticks=[];for(let t=lo;t<=hi+1e-9;t+=step)ticks.push(t);
  const slot=(W-L-R)/(data.length-1);
  return`<p><b>${headline}</b> · peso máximo por sesión</p><svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeHtml(progressName)}: ${headline}">${ticks.map(t=>`<line class="grid" x1="${L}" x2="${W-R}" y1="${y(t)}" y2="${y(t)}"/><text x="${L-7}" y="${y(t)+4}" text-anchor="end">${t}</text>`).join('')}<polyline points="${data.map((p,i)=>x(i)+','+y(p.w)).join(' ')}"/>${data.map((p,i)=>`<circle cx="${x(i)}" cy="${y(p.w)}" r="4.5"/>`).join('')}<text class="end" x="${W-R+9}" y="${y(last.w)+4}">${last.w}</text><text x="${L}" y="${H-6}">${shortDate(data[0].d)}</text><text x="${W-R}" y="${H-6}" text-anchor="end">${shortDate(last.d)}</text>${data.map((p,i)=>`<rect class="hit" x="${x(i)-slot/2}" y="0" width="${slot}" height="${H}" onpointerenter="chartTip('${shortDate(p.d)}: ${p.w} ${u}')" onclick="chartTip('${shortDate(p.d)}: ${p.w} ${u}')"/>`).join('')}</svg><p id="chartTip" class="chart-tip" aria-live="polite">Toca un punto para ver el detalle.</p><details><summary>Ver como tabla</summary><table><tr><th>Fecha</th><th>Peso (${u})</th></tr>${[...data].reverse().map(p=>`<tr><td>${shortDate(p.d)}</td><td>${p.w}</td></tr>`).join('')}</table></details>`;
}
function chartTip(t){document.getElementById('chartTip').textContent=t}

// Compara series consecutivas del mismo ejercicio, nunca cargas distintas.
function liveReview(e){
  const done=e.sets.filter(s=>s.done);
  const last=done.at(-1),before=done.at(-2);
  if(!last)return null;
  if(last.effort>=9)return ['Esfuerzo alto · revisa la serie','Anotaste '+Number(last.effort)+'/10. Revisa el peso y las repeticiones antes de seguir.'];
  if(amountLabel(e.r)!=='Reps'||!Number(last.r))return null;
  const low=repRange(e.r)[0];
  if(last.r<low)return ['Por debajo del objetivo','Registraste '+Number(last.r)+' de '+low+' repeticiones mínimas. Revisa tu objetivo para la próxima serie.'];
  if(!before||usesWeight(byId(e.id))&&(!(last.w>0)||Number(before.w)!==Number(last.w)))return null;
  if(before.r-last.r>=2)return ['Bajaron las repeticiones','Pasaste de '+Number(before.r)+' a '+Number(last.r)+' repeticiones. Comprueba cómo te sientes antes de repetir el objetivo.'];
  if(before.effort>0&&last.effort-before.effort>=2&&last.r<=before.r)
    return ['El esfuerzo subió','Pasaste de '+Number(before.effort)+' a '+Number(last.effort)+'/10 sin aumentar repeticiones. Revisa la siguiente serie.'];
  return null;
}
