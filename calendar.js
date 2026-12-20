// Fechas civiles en días UTC para poder recorrer el mes incluso al cambiar la hora.
const isoDay=d=>new Date(d*86400000).toISOString().slice(0,10);
const todayNumber=()=>dayNumber(localDate());
const mondayOf=d=>weekOf(d)*7-3;
const calName=(d,opts)=>new Date(d*86400000).toLocaleDateString('es',{...opts,timeZone:'UTC'});
const agendaLabel={train:'Entrenamiento previsto',rest:'Descanso previsto'};
const plannedDay=d=>state.agenda?.[isoDay(d)];
function dateStatus(d){
  return state.sessions.some(s=>dayNumber(s.date)===d)||state.history.some(s=>dayNumber(s.date)===d)?'done':plannedDay(d)||'';
}
function dayButton(d,chosen,mini=false){
  const status=dateStatus(d),label=status==='done'?'Actividad registrada':agendaLabel[status]||'Sin plan';
  const full=calName(d,{day:'numeric',month:'long',year:'numeric'});
  return `<button class="date-cell date-${status}" aria-label="${full} · ${label}" aria-pressed="${d===chosen}" ${d===todayNumber()?'aria-current="date"':''} onclick="openCalendar(${d})">
    ${mini?`<small>${'LMXJVSD'[d-mondayOf(d)]}</small>`:''}<span>${Number(isoDay(d).slice(-2))}</span><i></i></button>`;
}
function weekStrip(){
  const d=todayNumber(),m=mondayOf(d);
  return `<section class="agenda-strip"><button class="agenda-title" onclick="openCalendar()"><span>${state.profile?.name?escapeHtml(state.profile.name)+' · ':''}${calName(d,{weekday:'long',day:'numeric',month:'long'})}</span><b>Calendario ›</b></button>
    <div class="date-grid">${Array.from({length:7},(_,i)=>dayButton(m+i,d,true)).join('')}</div>
    ${plannedDay(d)&&dateStatus(d)!=='done'?`<button class="day-note" onclick="openCalendar()">${agendaLabel[plannedDay(d)]} para hoy · Editar</button>`:''}</section>`;
}
function markDate(day,kind){
  if(day<todayNumber())return;
  state.agenda||={};
  if(kind)state.agenda[isoDay(day)]=kind;
  else delete state.agenda[isoDay(day)];
  save();refreshPage();openCalendar(day);
}
function monthStart(d,offset=0){
  const date=new Date(d*86400000);
  return Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+offset,1)/86400000;
}
function projectedSession(day){
  if(day<todayNumber()||dateStatus(day)!=='train')return '';
  const p=programStep();
  if(!p||p.finished)return '';
  const pending=Object.keys(state.agenda||{}).map(dayNumber).filter(d=>d>=todayNumber()&&d<day&&dateStatus(d)==='train');
  const step=p.step+pending.length;
  if(step>=p.total)return '';
  const focus=programs[p.goal].focus[step%3];
  return `<div class="projection"><b>${p.name} · ${FOCUS[focus][0]}</b><small>Previsión · Semana ${1+Math.floor(step/3)}, sesión ${1+step%3}</small></div>`;
}
function openCalendar(day=todayNumber()){
  const today=todayNumber(),first=monthStart(day),next=monthStart(day,1);
  const entries=state.sessions.filter(s=>dayNumber(s.date)===day);
  const legacy=state.history.filter(s=>dayNumber(s.date)===day&&!entries.some(e=>e.id===s.id));
  const plan=plannedDay(day);
  openSheet('Calendario',`<div class="detail-body cal-body">
    <div class="month-nav"><button aria-label="Mes anterior" onclick="openCalendar(${monthStart(day,-1)})">‹</button><b>${calName(day,{month:'long',year:'numeric'})}</b><button aria-label="Mes siguiente" onclick="openCalendar(${next})">›</button></div>
    <div class="date-grid">${[...'LMXJVSD'].map(l=>`<small>${l}</small>`).join('')}${'<span></span>'.repeat(first-mondayOf(first))}${Array.from({length:next-first},(_,i)=>dayButton(first+i,day)).join('')}</div>
    <div class="cal-legend"><span>Registro</span><span>Plan</span><span>Descanso</span></div>
    <div class="selected-date"><b>${calName(day,{weekday:'long',day:'numeric',month:'short'})}</b><button onclick="openCalendar()">Hoy</button></div>
    ${entries.map(s=>`<button class="cal-session" onclick="showSession(state.sessions[${state.sessions.indexOf(s)}].id)"><b>${escapeHtml(s.routine||'Sesión')}</b><span>${Number(s.minutes)||0} min ›</span></button>`).join('')}
    ${legacy.map(s=>`<p>Registro anterior · ${Number(s.minutes)||0} min · ${Number(s.sets)||0} series</p>`).join('')}
    ${plan?`<p>${agendaLabel[plan]}</p>`:!entries.length&&!legacy.length?'<p>Sin actividad registrada.</p>':''}
    ${projectedSession(day)}
    ${day>=today?`<div class="day-options">${[['train','Entrenar'],['rest','Descansar'],['','Sin plan']].map(([k,v])=>`<button class="chip ${(plan||'')===k?'on':''}" aria-pressed="${(plan||'')===k}" onclick="markDate(${day},'${k}')">${v}</button>`).join('')}</div>
    <small>Estas marcas organizan tu calendario. Tu programa avanza al completar sesiones.</small>`:''}
    ${day===today&&plan==='train'?'<button class="btn accent wide" onclick="detail.close();go(\'explore\')">Ver rutina de hoy</button>':''}
    </div>`);
}

// Revisar dos semanas completas, sin extrapolar a cargas o aparatos distintos.
function weeklyReview(sessions,today){
  const start=mondayOf(today),log=new Map(),current=new Set();
  for(const s of sessions){
    const d=dayNumber(s.date);
    if(d===null||d<start-14||d>today)continue;
    for(const e of s.exercises||[]){
      const def=byId(e.id);
      if(!def||def.g==='cardio'||amountLabel(e.r||def.reps)!=='Reps'||!e.sets?.some(x=>x.done))continue;
      if(d>=start){current.add(e.id);continue}
      if(!log.has(e.id))log.set(e.id,[[],[]]);
      log.get(e.id)[d<start-7?0:1].push(e);
    }
  }
  const result=[];
  for(const [id,[older,last]] of log){
    if(!last.length)continue;
    const def=byId(id),weighted=usesWeight(def),range=repRange(def.reps);
    const all=[...older,...last],weight=weighted?Number(last[0].sets[0].w):'';
    const ok=all.every(e=>(!e.r||e.r===def.reps)&&e.status!=='parcial'&&e.sets.length>=Math.max(def.sets,Number(e.base)||0)&&
      e.sets.every(s=>s.done&&s.r>0&&s.r<=200&&s.effort>=1&&s.effort<=10&&(!weighted||weight>0&&Number(s.w)===weight)));
    const minimum=list=>Math.min(...list.flatMap(e=>e.sets.filter(s=>s.done).map(s=>Number(s.r))));
    const low=minimum(last),before=minimum(older),top=range.at(-1);
    let text='Falta otra semana con este ejercicio.',target=null;
    if(current.has(id))text='Ya entrenaste este ejercicio esta semana. Consulta tu serie más reciente en Coach.';
    else if(!ok)text='Faltan datos, hay series parciales o cambió la carga.';
    else if(all.some(e=>e.sets.some(s=>s.effort>=9||s.r<range[0])))text='Revisa la carga y el esfuerzo antes de avanzar.';
    else if(older.length){
      if(reducedDay()||restingGroups().includes(def.g))text='Hoy se mantiene la referencia por tu evaluación o pausa.';
      else if(low<before)text='Consolida las repeticiones de la última semana.';
      else if(low>=top&&before>=top&&weighted)text='Dos semanas en el máximo. Revisa el siguiente peso disponible.';
      else if(low<top&&last.every(e=>e.sets.every(s=>s.effort<=7))){
        target=low+1;
        text='Propuesta de esta semana · '+target+' reps'+(weighted?' con '+displayWeight(weight)+' '+state.unit:'')+'.';
      }else text='Mantén '+Math.min(low,top)+' reps como referencia.';
    }
    result.push({id,def,text,weight,target,comparison:ok&&older.length?before+' → '+low+' reps mínimas'+(weighted?' · '+displayWeight(weight)+' '+state.unit:''):''});
  }
  return result;
}
function openWeekly(){
  const today=todayNumber(),start=mondayOf(today);
  const rows=weeklyReview(state.sessions,today);
  const week=i=>{
    const first=start-i*7;
    const list=state.sessions.filter(s=>{const d=dayNumber(s.date);return d!==null&&d>=first&&d<first+7});
    const t=totals(list);
    return `<div><small>${shortDate(isoDay(first))} – ${shortDate(isoDay(first+6))}</small><strong>${t.sets} series</strong><span>${list.length} sesiones · ${t.minutes} min</span></div>`;
  };
  openSheet('Progresión semanal',`<div class="detail-body cal-body"><h3>Últimas dos semanas completas</h3><div class="week-compare">${week(2)}${week(1)}</div>
    <p>Comparamos el mínimo de repeticiones por serie con la misma carga. Una propuesta se aplica solo si la eliges en Coach durante la sesión.</p>
    ${rows.length?rows.map(row=>`<article class="week-rep"><b>${row.def.n}</b><small>${row.comparison}</small><p>${row.text}</p></article>`).join(''):'<p>Registra series, repeticiones y esfuerzo. Verás aquí la revisión de la semana al terminar el domingo.</p>'}
    <small>Se propone una repetición más dentro del rango si el mínimo se mantuvo o subió y el esfuerzo de la última semana fue de 7 o menos. El peso lo eliges tú.</small></div>`);
}

function homeSymbol(name){
  const paths={
    plan:'M4 5h16v15H4z M8 3v4m8-4v4M4 10h16M8 14h3m2 0h3m-8 3h3',
    check:'M2 12h5l3-8 4 16 3-8h5',
    voice:'M8 5a4 4 0 0 1 8 0v6a4 4 0 0 1-8 0z M5 10v1a7 7 0 0 0 14 0v-1M12 18v4M9 22h6',
    trend:'M3 18l7-7 4 4 7-9M15 6h6v6'
  };
  return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}
function coachLinks(){
  return `<section class="coach-links"><button onclick="openWeekly()">${homeSymbol('trend')}Progresión semanal</button><button onclick="voiceSettings()">${homeSymbol('voice')}Entrenador por voz</button></section>`;
}
