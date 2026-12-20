// Compara la mejor serie por ejercicio y carga, nunca dos series de la misma sesión.
function repBests(sessions, resolve) {
  const history = new Map();
  for(const session of sessions){
    const best = new Map();
    for(const e of session.exercises||[]){
      const def=resolve(e.id);
      if(!def || def.g==='cardio' || amountLabel(e.r||def.reps)!=='Reps') continue;
      const weighted=usesWeight(def);
      for(const s of e.sets||[]){
        if(!s.done || !(Number(s.r)>0) || (weighted&&!(Number(s.w)>0)))continue;
        const weight=weighted?Number(s.w):0;
        const key=e.id+'@'+weight.toFixed(3);
        if((best.get(key)?.reps||0)<Number(s.r))best.set(key,{id:e.id,weight,reps:Number(s.r),date:session.date});
      }
    }
    for(const [key,current] of best){
      const old=history.get(key);
      if(!old || current.reps>old.reps){
        history.set(key,{...current,previous:old?.reps});
      }
    }
  }
  return [...history.values()].filter(item=>item.previous!==undefined)
    .sort((a,b)=>dayNumber(b.date)-dayNumber(a.date));
}
function bestPanel() {
  const records=repBests(state.sessions,byId);
  return `<details class="panel bests"><summary>Récords de repeticiones · ${records.length}</summary>
    <p>Mejor serie frente a tu marca anterior en otra sesión, con la misma carga registrada. Se omiten ejercicios por tiempo y pesas sin carga anotada.</p>
    ${records.length?records.map(r=>`<div class="best"><div><b>${escapeHtml(byId(r.id).n)}</b><small>${shortDate(r.date)} · ${r.weight?displayWeight(r.weight)+' '+state.unit:'Peso corporal'}</small></div><strong>${r.previous} → ${r.reps}</strong></div>`).join(''):'<p>Verás tu primera mejora cuando superes una marca anterior.</p>'}
    </details>`;
}
function musclePanel() {
  const work=recentWork(state.sessions,dayNumber(localDate()),byId);
  return `<details class="panel bests"><summary>Trabajo muscular · 7 días</summary>
    <p>Toca un grupo para ver sus ejercicios y series. Se cuenta solo el músculo principal.</p>
    <div class="body-grid">${ROTATION.map(g=>`<button onclick="muscleDetail('${g}')">${muscleArt(g)}<b>${GROUPS[g][0]}</b><small>${work[g]||0} ${work[g]===1?'serie':'series'}</small></button>`).join('')}</div></details>`;
}
function muscleDetail(group) {
  const today=dayNumber(localDate());
  const rows=[];
  for(const session of state.sessions.slice().reverse()){
    const date=dayNumber(session.date);
    if(date==null || today-date>=7 || date>today)continue;
    for(const e of session.exercises||[]){
      const def=byId(e.id);
      if(def?.g!==group)continue;
      const sets=(e.sets||[]).filter(s=>s.done);
      if(!sets.length)continue;
      rows.push(`<div class="best"><div><b>${escapeHtml(def.n)}</b><small>${shortDate(session.date)}</small></div><strong>${sets.length} ${sets.length===1?'serie':'series'}</strong></div>`);
    }
  }
  openSheet('Últimos 7 días',`<div class="detail-body"><h2>${GROUPS[group][0]}</h2>${rows.join('')||'<p>Sin series registradas en este período.</p>'}</div>`);
}
