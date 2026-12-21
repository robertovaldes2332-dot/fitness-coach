let todayIds = [], todayKey = '', renderedDay='';
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&page==='explore'&&!active&&renderedDay!==localDate())renderExplore();
});
function todayPanel() {
  renderedDay=localDate();
  const hour = new Date().getHours();
  const greeting = hour < 6 || hour >= 19 ? 'Buenas noches' : hour < 12 ? 'Buenos días' : 'Buenas tardes';
  const p=programStep();
  const scheduled=p&&!p.finished&&(!selected.length||courseDraft());
  const key = JSON.stringify([localDate(),p?.id,p?.step,state.profile,reducedDay(),restingGroups(),eqStatus,state.sessions.length,state.favorites,state.avoid,state.rest,state.warmup, state.duration]);
  if (todayKey !== key && !active) {
    todayIds = p&&!p.finished?generateIds(p.minutes,p.focus,[],p.goal):generateIds(timeBudget(state.duration || 45,reducedDay()), 'auto',[],state.profile?.goal);
    todayKey = key;
  }
  const ids = selected.length ? selected : todayIds;
  const current = active?.exercises[currentIndex(active)];
  const title = current?.n || (!ids.length ? (restingGroups().length?'Revisa tus pausas':'Revisa el equipo') : scheduled ? p.name+' · '+FOCUS[p.focus][0] : selected.length ? 'Tu selección' : 'Entreno de hoy');
  const line = current ? 'En pausa · ' + current.sets.filter(s => s.done).length + ' de ' + current.sets.length + ' series'
    : ids.length ? [planMinutes(ids)+' min aprox.',ids.length+' ejercicios',warmupFor(ids)?.n].filter(Boolean).join(' · ') : restingGroups().length?'No hay grupos disponibles con los ajustes actuales.':'Marca los equipos que tienes libres.';
  const cover=clips[current?.id]?.[0]||ids.map(id=>clips[id]?.[0]).find(Boolean)||111;
  return `<section class="hero today-card launch" style="--cover:url('${filmPath(cover,'jpg')}')"><div class="eyebrow">${greeting}, Roberto</div><div class="launch-head"><span>${active?"En curso":scheduled?"Mi programa":selected.length?"Plan guardado":"Recomendado"}</span>${weeklyDial()}</div><h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(line)}</p>
    ${current?'':`<div class="focus-tags">${[...new Set(ids.map(id=>GROUPS[byId(id).g][0]))].slice(0,3).map(n=>`<span>${n}</span>`).join('')}</div>`}
    ${!current && (scheduled||state.strengthMode&&state.strengthMode!=='classic')?`<p class="mode-line">${scheduled?'Semana '+p.week+' · Sesión '+(p.slot+1)+' · '+formats[p.mode]:formats[state.strengthMode]}</p>`:''}<div class="hero-actions">
    ${active?'<button class="btn accent" onclick="resumeWorkout()">Continuar sesión</button>':
      `<button class="btn accent" onclick="beginToday()">${selected.length?'Revisar selección':ids.length?(scheduled?'Revisar programa':'Empezar ahora'):restingGroups().length?'Revisar descanso':'Ver equipo'}</button>
       <button class="btn secondary" onclick="customize()">Personalizar</button>`}
    </div>
    <div class="quick-links">${active?'':'<button onclick="openCardioPicker()">Cardio guiado</button>'}
    <button onclick="document.getElementById('muscles').scrollIntoView()">Elegir músculo ↓</button></div></section>
    ${!current&&!selected.length&&ids.length?`<button class="coach-brief" onclick="coachPreview()">
    <span class="brief-art">${ids.filter(id=>clips[id]).slice(0,2).map(id=>`<img alt="" src="${posterFor(byId(id))}">`).join('')||'// '}</span>
    <span><small>COACH · ${plannedDay(todayNumber())==='rest'?'DESCANSO PREVISTO':scheduled?'PROGRAMA':reducedDay()?'DÍA LIGERO':'PLAN DE HOY'}</small><b>${scheduled?'Ver el plan paso a paso':'Ver ejercicios y ajustar tiempo'}</b></span><strong>›</strong></button>`:''}`;
}
function beginToday() {
  if (selected.length) return openPlan();
  if(!todayIds.length&&restingGroups().length)return recoveryView();
  if (!todayIds.length || todayIds.some(id=>!isFree(byId(id)))) return go('equipment');
  const p=programStep();
  if(p&&!p.finished)return prepareCourse();
  selected = todayIds.slice();
  startDraft();
}
function adjustSet(i, key, delta) {
  const input = document.getElementById(key+i);
  const base = Number(input.value || input.placeholder || 0);
  input.value = Math.min(Number(input.max || Infinity),Math.max(key==='r'?1:0,base+delta));
  updateSet(i,key,input.value);
}
function stepField(i,key,label,actual,placeholder,delta) {
  return `<div><label for="${key+i}">${label}</label><div class="stepper">
    <button aria-label="Reducir ${label}" onclick="adjustSet(${i},'${key}',-${delta})">−</button>
    <input id="${key+i}" type="number" inputmode="decimal" min="${key==='w'?0:1}" ${key==='r'?'max="200"':''} step="any" value="${actual}" placeholder="${placeholder}" onchange="updateSet(${i},'${key}',this.value)">
    <button aria-label="Aumentar ${label}" onclick="adjustSet(${i},'${key}',${delta})">+</button></div></div>`;
}
function seriesPanel(e,weighted,tip) {
  const i=e.sets.findIndex(s=>!s.done), s=e.sets[i];
  const hint=s && setHint(e,i,tip);
  const last=e.sets.findLastIndex(x=>x.done);
  const switchAction=guidedNext(e);
  return `<div class="series">
    ${switchAction?`<strong>Serie registrada</strong>${switchAction}`:s?`<strong>Serie ${i+1} de ${e.sets.length}${state.gymMode?` · ${e.r} ${amountLabel(e.r)==='Reps'?'reps':''}`: ''}</strong>
    <div class="series-fields">${weighted?stepField(i,'w','Peso en '+state.unit,displayWeight(s.w),displayWeight(hint.w)||0,state.unit==='kg'?0.5:1):''}
    ${stepField(i,'r',amountLabel(e.r),s.r,hint.r,1)}</div>
    ${effortControl(s,i)}
    <button class="btn accent wide" onclick="markSet(${i},true)">Completar serie</button>`:'<strong>✓ Series completas</strong>'}
    <div class="quick-links">${s&&!switchAction&&amountLabel(e.r)==='Reps'?'<button class="mic-set" onclick="voiceSeries()">Registrar por voz</button>':''}${last>=0?`<button onclick="markSet(${last},false)">Deshacer serie ${last+1}</button>`:''}
    <button onclick="changeSets(1)">+ Serie</button>
    ${e.sets.length>1&&!e.sets.at(-1).done?'<button onclick="changeSets(-1)">− Serie</button>':''}</div></div>`;
}
function changeSets(delta) {
  const e=active.exercises[workoutIndex];
  if(delta>0) e.sets.push({w:'',r:'',effort:'',done:false});
  else if(e.sets.length>1&&!e.sets.at(-1).done) e.sets.pop();
  e.base=e.sets.length;
  e.closed=false;
  syncExercise(e);
  renderWorkout();
}

const patterns = [
  'one-row bar-row machine-row iso-row v-row cable-row trx-row two-db-row incline-row',
  'pulldown assist-pull plate-pull incline-pulldown pullup one-pulldown chinup',
  'bench-press machine-chest incline-cable-press trx-chest trx-pushup incline-press pushup cable-press decline-pushup ball-pushup kb-floor-press',
  'db-fly seated-fly incline-cable-fly low-fly incline-fly cable-cross',
  'db-squat bar-squat hack trx-squat goblet body-squat sumo-squat',
  'lunge bar-lunge bar-walk weighted-walk trx-split kb-lateral lateral-lunge db-lateral body-reverse reverse-lunge walking-lunge split-squat body-split',
  'rdl bar-rdl kb-rdl db-single single-kb-deadlift pullthrough',
  'floor-bridge bar-hip single-bridge ball-bridge',
  'shoulder-press bar-oh machine-shoulder arnold',
  'lateral machine-lateral cable-lateral',
  'hammer rope-hammer cross-hammer',
  'db-curl bar-curl preacher cable-curl trx-curl incline-curl concentration-curl lying-cable-curl',
  'rope-overhead trx-triceps overhead-single db-overhead-triceps lying-triceps',
  'kickback bar-push triceps-cable-back one-cable-triceps rope-push',
  'med-twist ball-rotation woodchop',
  'ball-crunch cable-crunch',
  'ball-curl trx-ham seated-curl prone-curl standing-curl',
  'side-plank trx-side',
  'plank trx-plank plank-hand',
  'walk run jog'
].map(ids=>ids.split(' '));
function sameMovement(a,b) {
  return patterns.some(ids=>ids.includes(a.id)&&ids.includes(b.id));
}
function substitutions(current,list) {
  return CAT.filter(e=>isFree(e)&&!list.includes(e.id)&&!state.avoid.includes(e.n)
    &&(sameMovement(current,e)||e.g===current.g))
    .sort((a,b)=>Number(sameMovement(current,b))-Number(sameMovement(current,a)));
}
function preferences(e) {
  return `<div class="quick-links">${[['favorites','★ Favorito'],['avoid','Excluir del plan']].map(([key,label])=>
    `<button aria-pressed="${state[key].includes(e.n)}" onclick="togglePreference('${e.id}','${key}')">${state[key].includes(e.n)?'✓ ':''}${label}</button>`).join('')}</div>`;
}
function togglePreference(id,key) {
  const name=byId(id).n, add=!state[key].includes(name);
  for(const k of ['favorites','avoid']) state[k]=state[k].filter(v=>v!==name);
  if(add)state[key].push(name);
  save();
  refreshPage();
  openDetail(id);
}
function repeatSession(id) {
  if(active) return toast('Termina la sesión actual antes de repetir otra.');
  const session=state.sessions.find(s=>s.id===id);
  const ids=session.exercises.filter(e=>e.done&&byId(e.id)&&e.r!==WARMUP_REPS).map(e=>e.id);
  if(!ids.length)return toast('Sin ejercicios compatibles para repetir.');
  if(selected.length&&!confirm('¿Reemplazar la selección actual?'))return;
  delete state.courseDraft;delete state.planExcluded;
  selected=ids;
  save();
  updateBuilder();
  openPlan();
}
function moveExercise(i,delta) {
  const j=i+delta;
  if(!selected[j])return;
  [selected[i],selected[j]]=[selected[j],selected[i]];
  save();
  openPlan();
}

function totals(sessions) {
  const stats={minutes:0,sets:0,reps:0,cardio:0,volume:0,groups:{}};
  for (const s of sessions) {
    stats.minutes+=Number(s.minutes)||0;
    for(const e of s.exercises||[]) {
      const def=byId(e.id);
      for(const set of e.sets||[]) {
        if(!set.done) continue;
        const count=Number(set.r)||0;
        if(e.cat==='cardio'||def?.g==='cardio'){stats.cardio+=count;continue}
        stats.sets++;
        if(def)stats.groups[def.g]=(stats.groups[def.g]||0)+1;
        if(amountLabel(e.r||def?.reps||'')==='Reps'){
          stats.reps+=count;
          stats.volume+=count*(Number(set.w)||0);
        }
      }
    }
  }
  return stats;
}
function summaryStats(list) {
  const t=totals(list);
  const numbers=[
    [list.length,'Sesiones'],[t.minutes,'Minutos'],[t.cardio,'Min de cardio'],
    [t.sets,'Series de fuerza'],[t.reps,'Repeticiones'],[displayWeight(t.volume).toLocaleString('es')+' '+state.unit,'Carga × reps']
  ];
  const groups=Object.entries(t.groups).sort((a,b)=>b[1]-a[1]);
  return `<div class="metrics">${numbers.map(([v,k])=>`<div><strong>${v}</strong><small>${k}</small></div>`).join('')}</div>
    ${groups.length?'<h3>Series por grupo principal</h3>':''}
    ${groups.map(([g,n])=>`<div class="group-stat"><span>${GROUPS[g][0]}</span><meter min="0" max="${groups[0][1]}" value="${n}"></meter><b>${n}</b></div>`).join('')}
    <small>Solo sesiones con detalle. La carga usa los pesos y repeticiones anotados, sin duplicar por lado o mancuerna.</small>`;
}
function rangeSummary(days) {
  const today=dayNumber(localDate());
  return summaryStats(state.sessions.filter(s=>{
    const d=dayNumber(s.date);
    return d!==null && today-d>=0 && today-d<days;
  }));
}
function progressOverview() {
  return `<section class="panel"><label>Últimos <select aria-label="Período de progreso" onchange="document.getElementById('rangeStats').innerHTML=rangeSummary(Number(this.value))">
  ${[7,30,90,365].map(d=>`<option value="${d}" ${d===30?'selected':''}>${d} días</option>`).join('')}</select></label>
  <div id="rangeStats">${rangeSummary(30)}</div></section>`;
}

function weeklyDial(){
  const {days,goal}=weekStats();
  return `<button class="week-dial" aria-label="Progreso semanal, ${days.size} de ${goal} días" onclick="openWeekly()" style="--arc:${Math.min(1,days.size/goal)*360}deg"><b>${days.size}<small>/${goal}</small></b></button>`;
}
function coachPreview(limit=0){
  if(active||selected.length)return;
  const plan=programStep(),locked=plan&&!plan.finished;
  const signals=signalsToday(),rest=plannedDay(todayNumber())==='rest';
  const ids=[];
  for(const id of todayIds){
    if(locked||!limit||planMinutes([...ids,id])<=limit)ids.push(id);
  }
  const groups=[...new Set(ids.map(id=>byId(id).g))];
  const light=groups.filter(g=>signals[g]&&recentGroup(signals[g]));
  const films=ids.filter(id=>clips[id]).length;
  const note=rest?'Marcaste descanso hoy. Puedes reservar esta propuesta para otro día.':locked?'El plan sigue la sesión de tu programa y tu evaluación diaria.':reducedDay()?'Tu evaluación de hoy redujo el tiempo previsto un 25 %.':'El orden da prioridad a los grupos con menos trabajo reciente.';
  const title=limit?'Hasta '+limit+' min':'Plan de hoy';
  openSheet('Tu entrenador',`<div class="detail-body briefing">
    <div class="eyebrow">${title}</div><h2>${ids.length?planMinutes(ids)+' min · '+ids.length+(ids.length===1?' ejercicio':' ejercicios'):'Revisa el tiempo disponible'}</h2>
    <p>${note}</p>
    ${locked?'':`<div class="chips tight">${[0,20,30].filter(n=>!n||n<planMinutes(todayIds)).map(n=>`<button class="chip ${n===limit?'on':''}" aria-pressed="${n===limit}" onclick="coachPreview(${n})">${n?n+' min':'Completo'}</button>`).join('')}</div>`}
    ${light.length?'<p>Trabajo reciente · '+light.map(g=>GROUPS[g][0]).join(', ')+'</p>':''}
    <p>${films} con video · ${warmupFor(ids)?'Incluye calentamiento':'Sin calentamiento añadido'}</p>
    ${ids.map((id,i)=>{
      const def=byId(id),signal=signals[def.g],tip=suggestion(makeExercise(id));
      return `<button class="brief-row" onclick="openDetail('${id}')"><img src="${posterFor(def)}" alt=""><span><small>${i+1} · ${GROUPS[def.g][0]} · ${signal?.week||0} series en 7 días</small><b>${escapeHtml(def.n)}</b><small>${tip?.title||'Ver técnica'}</small></span>›</button>`;
    }).join('')}
    ${ids.length?`<button class="btn accent wide" id="reviewBrief">${locked?'Ver mi programa':'Revisar esta rutina'}</button>`:''}
    <button class="btn secondary wide" onclick="recoveryView()">Ver recuperación</button>
  </div>`);
  document.getElementById('reviewBrief')?.addEventListener('click',()=>{
    if(active||selected.length||ids.some(id=>!isFree(byId(id))))return toast('Revisa el plan y el equipo disponible.');
    if(locked)return prepareCourse();
    selected=ids.slice();save();refreshPage();openPlan();
  });
}
