// Usar solo trabajo registrado. Una fecha ausente no desplaza el plan.
function recentWork(sessions,today,resolve) {
  const work = {};
  for (const session of sessions) {
    const date = dayNumber(session.date);
    if (date == null || date > today || today-date >= 7) continue;
    for (const e of session.exercises || []) {
      const group = resolve(e.id)?.g;
      if (!group || group === 'cardio') continue;
      const count = (e.sets || []).filter(s=>s.done).length;
      if (!count) continue;
      work[group] = (work[group] || 0) + count;
    }
  }
  return work;
}
function rankGroups(groups,work,last,excluded=[]) {
  return groups.filter(g=>!excluded.includes(g)).sort((a,b)=>
    (work[a]||0)-(work[b]||0) || last[a]-last[b]);
}
const autoEligible=e=>(state.profile?.level!=='new'||!['bar-oh','bar-squat','bar-walk','bar-lunge','bar-row','bar-rdl','bar-hip','dips','squat-jump','db-single','single-kb-deadlift','swing','pullup','chinup','decline-pushup','ball-pushup','plank-hand','weighted-walk'].includes(e.id))&&!['arm-circles','trx-burpee','trx-side','trx-pushup','trx-plank'].includes(e.id);
function weeklyOrder() {
  const work = recentWork(state.sessions,dayNumber(localDate()),byId);
  const last = Object.fromEntries(ROTATION.map(g=>[g,lastTrained(g)]));
  return adaptiveOrder(rankGroups(ROTATION,work,last),signalsToday());
}
function weekPreview() {
  const {goal,days} = weekStats();
  const remaining = Math.max(0,goal-days.size);
  const work = recentWork(state.sessions,dayNumber(localDate()),byId);
  const available = weeklyOrder().filter(g=>CAT.some(e=>e.g===g && isFree(e) && !state.avoid.includes(e.n) && autoEligible(e)));
  const rows = [];
  for(let i=0;i<remaining && available.length;i++){
    const next = (i===0?available:available.slice().sort((a,b)=>(work[a]||0)-(work[b]||0))).slice(0,3);
    rows.push(`<li><b>Sesión ${days.size+i+1}</b> ${next.map(g=>GROUPS[g][0]).join(' · ')}</li>`);
    for (const g of next) work[g]=(work[g]||0)+3;
  }
  return `<details class="week-preview"><summary>Plan flexible de la semana</summary>
    <p>${remaining?'Prioridades orientativas según las series de los últimos 7 días y el equipo libre. La proyección supone tres series por grupo y se recalcula al guardar tu sesión.':'Ya alcanzaste tu meta de días esta semana.'}</p>
    ${rows.length?`<ol>${rows.join('')}</ol>`:remaining?'Revisa el equipo disponible.':''}</details>`;
}
function newPreferences() {
  return {short:false,excluded:[]};
}
let draftPrefs = newPreferences();
function customize() {
  genMinutes=state.duration||45;
  genFocus='auto';
  draftPrefs=newPreferences();
  draftPrefs.short=reducedDay();
  openGenerator();
}
function toggleGroup(group) {
  const list=draftPrefs.excluded;
  if(list.includes(group))list.splice(list.indexOf(group),1);
  else list.push(group);
  openGenerator();
}
function timeBudget(minutes,short) {
  return short ? Math.round(minutes * .75) : minutes;
}
function preferenceFields() {
  return `${restingGroups().length?`<p>En pausa hoy · ${restingGroups().map(g=>GROUPS[g][0]).join(", ")}</p>`:""}<h3>Energía de hoy</h3><div class="chips tight">
    ${[false,true].map(short=>`<button class="chip ${draftPrefs.short===short?'on':''}" aria-pressed="${draftPrefs.short===short}" onclick="draftPrefs.short=${short};openGenerator()">${short?'Baja · '+timeBudget(genMinutes,true)+' min':'Habitual'}</button>`).join('')}</div>
    <details id="omitGroups" ${draftPrefs.excluded.length?'open':''}><summary>Dejar grupos fuera hoy (${draftPrefs.excluded.length})</summary>
    <div class="chips tight">${ROTATION.map(g=>`<button class="chip ${draftPrefs.excluded.includes(g)?'on':''}" aria-pressed="${draftPrefs.excluded.includes(g)}" onclick="toggleGroup('${g}')">${GROUPS[g][0]}</button>`).join('')}</div>
    <small>Filtra por grupo principal. Otros músculos pueden participar en el movimiento.</small></details>`;
}
function draftIds() {
  return generateIds(timeBudget(genMinutes,draftPrefs.short),genFocus,draftPrefs.excluded,state.profile?.goal);
}
