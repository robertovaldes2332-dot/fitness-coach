// Los bloques avanzan por sesiones de fuerza terminadas, sin depender de días fijos.
const programs={
  strength:{name:'Fuerza',mode:'classic',focus:['full','legs','full'],minutes:45,
    note:'Prioriza movimientos compuestos. Completa las series de cada ejercicio antes de avanzar.'},
  muscle:{name:'Hipertrofia',mode:'pair',focus:['push','pull','legs'],minutes:45,
    note:'Alterna dos ejercicios en superseries. La semana se divide en empuje, jalón y piernas.'},
  fitness:{name:'Acondicionamiento',mode:'circuit',focus:['full','core','auto'],minutes:35,
    note:'Haz una serie por estación. El circuito prioriza ejercicios con el peso corporal.'}
};
const dailyCheck=()=>state.checkIn?.date===localDate()?state.checkIn:null;
function reducedDay(entry=dailyCheck()){
  return !!entry&&(entry.energy===0||entry.sleep===0||entry.fatigue===2);
}
function programStep(plan=state.course,sessions=state.sessions){
  if(!plan||!Object.hasOwn(programs,plan.goal)||![4,6,8].includes(plan.weeks))return null;
  const spec=programs[plan.goal],total=plan.weeks*3;
  const done=new Set(sessions.filter(s=>s.course?.id===plan.id&&s.course.complete).map(s=>s.course.step));
  let step=0;
  while(step<total&&done.has(step))step++;
  const week=Math.min(plan.weeks,Math.floor(step/3)+1),slot=step%3;
  const phase=week===1?'Adaptación':week===plan.weeks?'Consolidación':'Desarrollo';
  const budget=spec.minutes-(week===1?10:week===plan.weeks?5:0);
  return {...plan,...spec,total,step,week,slot,phase,finished:step===total,focus:spec.focus[slot],minutes:timeBudget(budget,reducedDay())};
}
function courseDraft(){
  const draft=state.courseDraft;
  return draft&&draft.id===state.course?.id&&selected.length?draft:null;
}
function programCard(){
  const p=programStep(),daily=dailyCheck();
  const label=p?p.finished?'Programa completado':p.name+' · Semana '+p.week+' de '+p.weeks:'Programas de entrenamiento';
  return `<section class="course-box launch-options">
    <button class="course-link" onclick="openCourse()"><span>${homeSymbol("plan")}<small>${p?p.step+' de '+p.total+' sesiones':'4, 6 u 8 semanas'}</small><strong>${label}</strong></span><b>›</b></button>
    ${p?`<progress max="${p.total}" value="${p.step}" aria-label="Progreso del programa"></progress>`:''}
    <button class="course-link" onclick="checkInView()"><span>${homeSymbol("check")}<strong>Evaluación diaria</strong><small>${daily?(reducedDay()?'Hoy · Tiempo reducido':'Hoy · Ritmo habitual'):'Energía, sueño, fatiga y molestias'}</small></span><b>${daily?'Editar':'Evaluar'}</b></button>
    </section>`;
}
function courseSetup(goal='strength',weeks=4){
  const spec=programs[goal];
  openSheet('Programas de entrenamiento',`<div class="detail-body course-body">
    <h3>Elige tu objetivo</h3>${Object.entries(programs).map(([key,item])=>`<button class="goal-option" aria-pressed="${key===goal}" onclick="courseSetup('${key}',${weeks})"><b>${item.name}</b><small>${formats[item.mode]} · hasta ${item.minutes} min</small></button>`).join('')}
    <p>${spec.note}</p><h3>Duración</h3>
    <div class="chips">${[4,6,8].map(n=>`<button class="chip ${n===weeks?'on':''}" aria-pressed="${n===weeks}" onclick="courseSetup('${goal}',${n})">${n} semanas</button>`).join('')}</div>
    <p>${weeks*3} sesiones en bloques de tres. Empieza con una semana más corta, aumenta el tiempo en las semanas centrales y consolida en la última. Puedes seguir a tu ritmo.</p>
    <button class="btn accent wide" onclick="activateCourse('${goal}',${weeks})">Activar programa</button></div>`);
}
function activateCourse(goal,weeks){
  if(state.course&&!programStep()?.finished&&!confirm('¿Reemplazar el programa actual? Se conservarán tus entrenamientos registrados.'))return;
  state.course={id:crypto.randomUUID(),goal,weeks};
  delete state.courseDraft;
  save();refreshPage();openCourse();
}
function endCourse(){
  if(!confirm('¿Dejar el programa? Tus entrenamientos guardados y tu selección se conservarán.'))return;
  delete state.course;delete state.courseDraft;
  save();detail.close();refreshPage();
}
function openCourse(){
  const p=programStep();
  if(!p)return courseSetup();
  const spec=programs[p.goal];
  openSheet('Mi programa',`<div class="detail-body course-body">
    <div class="course-banner"><small>${p.finished?'Completado':p.phase+' · Semana '+p.week+' de '+p.weeks}</small>
    <h2>${p.name}</h2><progress max="${p.total}" value="${p.step}"></progress><b>${p.step} de ${p.total} sesiones</b></div>
    <p>${spec.note}</p>
    ${!p.finished?`<div class="course-steps">${spec.focus.map((f,i)=>`<div class="${i===p.slot?'current':''}"><span>${i<p.slot?'✓':i+1}</span>${FOCUS[f][0]}<small>${i===p.slot?'Siguiente':''}</small></div>`).join('')}</div>
    <p>Hasta ${p.minutes} min${reducedDay()?' · Tiempo reducido por tu evaluación':''}. Las sesiones parciales se guardan sin avanzar el programa.</p>
    ${active?'<p>Termina o descarta tu sesión en curso para preparar la siguiente.</p>':`<button class="btn accent wide" onclick="prepareCourse()">${courseDraft()?'Revisar sesión preparada':'Preparar sesión'}</button>${courseDraft()?'<button class="btn secondary wide" onclick="prepareCourse(true)">Volver a generar</button>':''}`}
    <p role="status"></p>`:'<p>Has completado todas las semanas. Puedes empezar otro programa cuando quieras.</p>'}
    <details><summary>Plan de ${p.weeks} semanas</summary>${Array.from({length:p.weeks},(_,i)=>`<p>Semana ${i+1} · ${i===0?'Adaptación':i===p.weeks-1?'Consolidación':'Desarrollo'} · ${spec.minutes-(i===0?10:i===p.weeks-1?5:0)} min</p>`).join('')}</details>
    <div class="quick-links"><button onclick="courseSetup()">${p.finished?'Nuevo programa':'Cambiar programa'}</button><button onclick="endCourse()">Dejar programa</button></div></div>`);
}
function pinCourse(p=programStep()){
  if(!p||p.finished)return;
  state.courseDraft={id:p.id,step:p.step,week:p.week,goal:p.goal,mode:p.mode,focus:p.focus,weeks:p.weeks};
  state.planExcluded=restingGroups();
}
function prepareCourse(regenerate=false){
  const p=programStep();
  if(active||!p||p.finished)return;
  if(courseDraft()&&!regenerate)return openPlan();
  const ids=!regenerate&&!selected.length?todayIds.slice():generateIds(p.minutes,p.focus,[],p.goal);
  if(!ids.length){
    if(!detail.open)openCourse();
    detail.querySelector('[role=status]').textContent='No hay ejercicios compatibles. Revisa el equipo, las pausas musculares o el cardio inicial.';
    return;
  }
  if(selected.length&&!confirm('¿Reemplazar la selección preparada? Revisa las descargas de la nueva rutina antes de salir.'))return;
  selected=ids;
  pinCourse(p);
  save();refreshPage();openPlan();
}
const dailyQuestions=[
  ['energy','Energía',['Baja','Normal','Alta']],
  ['sleep','Calidad del sueño',['Mala','Regular','Buena']],
  ['fatigue','Fatiga',['Poca','Media','Alta']]
];
function checkInView(){
  const daily=dailyCheck(),rest=restingGroups();
  openSheet('Evaluación diaria',`<form class="detail-body course-body" onsubmit="saveCheckIn(event)">
    <h2>¿Cómo te sientes hoy?</h2>
    ${dailyQuestions.map(([key,title,options])=>`<fieldset><legend>${title}</legend><div class="daily-options">${options.map((v,i)=>`<label><input type="radio" name="${key}" value="${i}" required ${daily?.[key]===i?'checked':''}><span>${v}</span></label>`).join('')}</div></fieldset>`).join('')}
    <fieldset><legend>Molestias o grupos que prefieres descansar</legend><div class="daily-options muscles-today">${ROTATION.map(g=>`<label><input name="rest" type="checkbox" value="${g}" ${rest.includes(g)?'checked':''}><span>${GROUPS[g][0]}</span></label>`).join('')}</div></fieldset>
    <p>Con energía baja, mal sueño o fatiga alta se reduce un 25 % el tiempo previsto para las nuevas sugerencias. Los grupos marcados se excluyen hoy, igual que en el mapa.</p>
    <p>${active||selected.length?'Tu sesión o selección actual se conserva. Vuelve a generar la rutina para aplicar los cambios.':'La evaluación es opcional y se reinicia mañana.'}</p>
    <button class="btn accent wide check-save">Guardar evaluación</button></form>`);
}
function saveCheckIn(event){
  event.preventDefault();
  const data=new FormData(event.target),date=localDate();
  state.checkIn={date,...Object.fromEntries(dailyQuestions.map(([k])=>[k,Number(data.get(k))]))};
  state.recovery={date,groups:data.getAll('rest')};
  save();detail.close();refreshPage();
  toast(reducedDay()?'Evaluación guardada · Tiempo reducido':'Evaluación guardada');
}

function courseCompleted(s){
  const strength=s.exercises.filter(e=>e.cat!=='cardio'&&byId(e.id)?.g!=='cardio');
  return strength.length>0&&strength.every(e=>e.sets.length&&e.sets.every(set=>set.done));
}
// Comparar solo sesiones anteriores y la misma carga. No se premia la primera observación.
function sessionRecords(s,history){
  const best=new Map(),now=new Map();
  function collect(session,table){
    for(const e of session.exercises||[]){
      const def=byId(e.id);
      if(!def||def.g==='cardio'||amountLabel(e.r||def.reps)!=='Reps')continue;
      for(const set of e.sets||[]){
        const w=usesWeight(def)?Number(set.w):0,r=Number(set.r);
        if(!set.done||!(r>0&&r<=200)||(usesWeight(def)&&!(w>0)))continue;
        const key=e.id+'@'+w.toFixed(3);
        if((table.get(key)?.r||0)<r)table.set(key,{def,w,r});
      }
    }
  }
  for(const prior of history)collect(prior,best);
  collect(s,now);
  return [...now].filter(([key,row])=>best.has(key)&&row.r>best.get(key).r)
    .map(([key,row])=>({...row,before:best.get(key).r}));
}
function finishCard(s){
  const prior=state.sessions.slice(0,state.sessions.indexOf(s));
  const t=totals([s]),records=sessionRecords(s,prior);
  const strength=s.exercises.filter(e=>e.cat!=='cardio'&&byId(e.id)?.g!=='cardio');
  const planned=strength.reduce((n,e)=>n+e.sets.length,0),pct=planned?Math.round(t.sets*100/planned):0;
  const prev=prior.findLast(x=>t.sets?totals([x]).sets>0:totals([x]).cardio>0);
  const prevTotals=prev&&totals([prev]);
  const volumeDiff=prevTotals?.volume&&t.volume?Math.round((t.volume/prevTotals.volume-1)*100):null;
  const diff=prev?((t.sets?t.sets:t.cardio)-(t.sets?totals([prev]).sets:totals([prev]).cardio)):0;
  const c=s.course;
  const entries=Object.entries(t.groups).sort((a,b)=>b[1]-a[1]);
  const weight=displayWeight(t.volume).toLocaleString('es');
  return `<section class="finish-card">
    <div class="finish-hero">
      <div><small>${shortDate(s.date)} · ${t.minutes} min</small><h2>${planned?t.sets===planned?'Rutina completa':'Sesión parcial':'Cardio registrado'}</h2>
      <p>${planned?t.sets+' de '+planned+' series de fuerza':t.cardio+' min de cardio'}</p></div>
      ${planned?`<div class="finish-ring" style="--pct:${pct}%"><b>${pct}%</b></div>`:''}
    </div>
    ${c&&Object.hasOwn(programs,c.goal)?`<p class="course-result">${programs[c.goal].name} · Semana ${Number(c.week)} · ${c.complete?(c.step+1===c.weeks*3?'Programa completado':(Number(c.step)+1)+' de '+Number(c.weeks)*3+' sesiones'):'Pendiente de completar'}</p>`:''}
    <div class="finish-metrics">${[[t.reps,'Reps'],[weight+' '+state.unit,'Carga × reps'],[t.cardio+' min','Cardio']].map(([v,k])=>`<div><b>${v}</b><small>${k}</small></div>`).join('')}</div>
    ${prev?`<p class="finish-note">${diff===0?'Misma cantidad de':(diff>0?'+':'')+diff} ${t.sets?'series de fuerza':'min de cardio'} frente a la sesión del ${shortDate(prev.date)||'registro anterior'}.${volumeDiff===null?'':` Carga total × reps · ${volumeDiff>0?'+':''}${volumeDiff} %.`}</p>`:''}
    ${records.length?`<div class="finish-records"><h3>Récords de repeticiones</h3>${records.map(r=>`<p><b>${r.def.n}</b><br>${r.w?displayWeight(r.w)+' '+state.unit:'Peso corporal'} · ${r.before} → ${r.r} reps</p>`).join('')}</div>`:''}
    ${entries.length?`<h3>Series por grupo principal</h3>${entries.map(([g,n])=>`<div class="finish-group"><span>${GROUPS[g][0]}</span><i style="--share:${100*n/entries[0][1]}%"></i><b>${n}</b></div>`).join('')}`:''}
    <p class="finish-note">La carga suma el peso anotado por las repeticiones, sin duplicar por lado. Solo se cuentan series realizadas.</p>
    </section>`;
}
