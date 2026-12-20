let todayIds = [], todayKey = '';
function todayPanel() {
  const hour = new Date().getHours();
  const greeting = hour < 6 || hour >= 19 ? 'Buenas noches' : hour < 12 ? 'Buenos días' : 'Buenas tardes';
  const key = JSON.stringify([localDate(),eqStatus,state.sessions.length,state.favorites,state.avoid,state.rest,state.warmup, state.duration]);
  if (todayKey !== key && !active) {
    todayIds = generateIds(state.duration || 45, 'auto');
    todayKey = key;
  }
  const ids = selected.length ? selected : todayIds;
  const current = active?.exercises[currentIndex(active)];
  const title = current?.n || (!ids.length ? 'Revisa el equipo' : selected.length ? 'Tu selección' : 'Entreno de hoy');
  const line = current ? 'En pausa · ' + current.sets.filter(s => s.done).length + ' de ' + current.sets.length + ' series'
    : ids.length ? [planMinutes(ids)+' min aprox.',ids.length+' ejercicios',warmupFor(ids)?.n].filter(Boolean).join(' · ') : 'Marca los equipos que tienes libres.';
  return `<section class="hero today-card"><div class="eyebrow">${greeting}, Roberto</div><h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(line)}</p>
    ${current?'':`<div class="focus-tags">${[...new Set(ids.map(id=>GROUPS[byId(id).g][0]))].map(n=>`<span>${n}</span>`).join('')}</div>`}
    <div class="hero-actions">
    ${active?'<button class="btn accent" onclick="resumeWorkout()">Continuar sesión</button>':
      `<button class="btn accent" onclick="beginToday()">${selected.length?'Revisar selección':ids.length?'Empezar ahora':'Ver equipo'}</button>
       <button class="btn secondary" onclick="openGenerator()">Personalizar</button>`}
    </div>
    <div class="quick-links">${active?'':'<button onclick="openCardioPicker()">Cardio guiado</button>'}
    <button onclick="document.getElementById('muscles').scrollIntoView()">Elegir músculo ↓</button></div></section>`;
}
function beginToday() {
  if (selected.length) return openPlan();
  if (!todayIds.length || todayIds.some(id=>!isFree(byId(id)))) return go('equipment');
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
  return `<div class="series">
    ${s?`<strong>Serie ${i+1} de ${e.sets.length}</strong>
    <div class="series-fields">${weighted?stepField(i,'w','Peso en '+state.unit,displayWeight(s.w),displayWeight(hint.w)||0,state.unit==='kg'?0.5:1):''}
    ${stepField(i,'r',amountLabel(e.r),s.r,hint.r,1)}</div>
    <label>Esfuerzo opcional <select aria-label="Esfuerzo" onchange="updateSet(${i},'effort',this.value)"><option value="">Sin indicar</option>${Array.from({length:10},(_,j)=>`<option ${s.effort===j+1?'selected':''}>${j+1}</option>`).join('')}</select></label>
    <button class="btn accent wide" onclick="markSet(${i},true)">Completar serie</button>`:'<strong>✓ Series completas</strong>'}
    <div class="quick-links">${last>=0?`<button onclick="markSet(${last},false)">Deshacer serie ${last+1}</button>`:''}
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
