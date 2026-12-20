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

// Bloques de siete días, con el último cerrado en la fecha local de hoy.
function trendBuckets(sessions,today,weeks,resolve,exercise='',target=10){
  const start=today-weeks*7+1;
  const rows=Array.from({length:weeks},(_,i)=>({start:start+7*i,sets:0,reps:0,volume:0,peak:null,effort:0,rated:0,loaded:0}));
  for(const s of sessions){
    const d=dayNumber(s.date);
    if(d===null||d<start||d>today)continue;
    const row=rows[Math.floor((d-start)/7)];
    for(const e of s.exercises||[]){
      const def=resolve(e.id);
      if(!def||def.g==='cardio'||(exercise&&e.id!==exercise))continue;
      for(const set of e.sets||[]){
        if(!set.done)continue;
        row.sets++;
        if(set.effort>=1&&set.effort<=10){row.effort+=Number(set.effort);row.rated++}
        const w=Number(set.w),r=Number(set.r);
        if(amountLabel(e.r||def.reps)!=='Reps'||!(r>0&&r<=200))continue;
        row.reps+=r;
        if(usesWeight(def)&&w>0&&Number.isFinite(w)){
          row.volume+=w*r;
          row.loaded++;
          if(r===target)row.peak=Math.max(row.peak||0,w);
        }
      }
    }
  }
  return rows;
}
const trendLabels={volume:'Volumen',sets:'Series',peak:'Fuerza',effort:'Esfuerzo'};
let trendMode='volume',trendWeeks=8,trendId='',trendReps=10;
function trends(){
  const today=dayNumber(localDate());
  const entries=new Set(state.sessions.flatMap(s=>(s.exercises||[]).filter(e=>e.sets?.some(x=>x.done)).map(e=>e.id)));
  const options=CAT.filter(e=>entries.has(e.id)&&e.g!=='cardio'&&(trendMode!=='peak'||(usesWeight(e)&&amountLabel(e.reps)==='Reps')));
  if(!options.some(e=>e.id===trendId))trendId=trendMode==='peak'?options[0]?.id||'':'';
  const rows=trendBuckets(state.sessions,today,trendWeeks,byId,trendId,trendReps);
  const labels=rows.map(row=>[row.start,row.start+6].map(d=>shortDate(new Date(d*86400000).toISOString().slice(0,10))).join(' – '));
  const unit=trendMode==='effort'?'/10':trendMode==='sets'?' series':' '+state.unit;
  const format=x=>x===null?'Sin datos':x.toLocaleString('es',{maximumFractionDigits:1})+unit;
  const values=rows.map(r=>{
    if(trendMode==='peak')return r.peak===null?null:displayWeight(r.peak);
    if(trendMode==='volume')return r.loaded?displayWeight(r.volume):null;
    if(trendMode==='effort')return r.rated?Math.round(10*r.effort/r.rated)/10:null;
    return r.sets||null;
  });
  const max=trendMode==='effort'?10:Math.max(1,...values);
  const notes={volume:'Peso anotado × repeticiones. Sin duplicar por lado ni contar ejercicios por tiempo.',sets:'Series de fuerza completadas, incluidas las de ejercicios por tiempo.',peak:'Peso máximo para el número exacto de repeticiones elegido. Se compara un solo ejercicio.',effort:'Media de las series de fuerza con esfuerzo registrado, del 1 al 10.'};
  const last=values.findLastIndex(v=>v!==null);
  const tabs=Object.keys(trendLabels).map(m=>`<button aria-pressed="${trendMode===m}" onclick="trendMode='${m}';refreshTrend()">${trendLabels[m]}</button>`).join('');
  return `<div class="trend-head"><h3>Tendencias</h3><select aria-label="Semanas de tendencia" onchange="trendWeeks=+this.value;refreshTrend()">${[4,8,12].map(n=>`<option value="${n}" ${n===trendWeeks?'selected':''}>${n} semanas</option>`).join('')}</select></div>
    <div class="trend-tabs">${tabs}</div>
    <select class="trend-pick" aria-label="Filtrar tendencia por ejercicio" onchange="trendId=this.value;refreshTrend()">
      ${trendMode==='peak'?(options.length?'':'<option>Sin ejercicios con carga</option>'):'<option value="">Todos los ejercicios</option>'}
      ${options.map(e=>`<option value="${e.id}" ${trendId===e.id?'selected':''}>${escapeHtml(e.n)}</option>`).join('')}</select>
    ${trendMode==='peak'?`<label>Repeticiones exactas <input type="number" min="1" max="200" value="${trendReps}" onchange="if(this.value&&this.validity.valid){trendReps=+this.value;refreshTrend()}else this.value=trendReps"></label>`:''}
    ${last<0?`<p class="trend-empty">${trendMode==='peak'?'No hay series con peso para esas repeticiones. Prueba otro número o ejercicio.':'No hay datos para esta combinación. Cambia el filtro o registra una sesión.'}</p>`:
    `<div class="trend-bars">${values.map((value,i)=>`<button data-value="${value??''}" data-label="${labels[i]}" data-text="${format(value)}" aria-label="${labels[i]} · ${format(value)}" aria-pressed="false" onclick="readTrend(this)"><i style="height:${value===null?2:Math.max(4,100*value/max)}%"></i></button>`).join('')}</div>
     <div class="trend-dates"><span>${labels[0].split(' – ')[0]}</span><span>Hoy</span></div>
     <div class="trend-result" role="status"></div>`}
    <small>${notes[trendMode]} Cada barra cubre 7 días.</small>`;
}
function readTrend(btn){
  const area=btn.closest('#trends');
  const buttons=[...area.querySelectorAll('.trend-bars button')];
  for(const b of buttons)b.setAttribute('aria-pressed',String(b===btn));
  const prev=buttons[buttons.indexOf(btn)-1]?.dataset.value;
  const curr=btn.dataset.value;
  let change='';
  if(prev&&curr){
    const diff=+curr-Number(prev);
    const value=trendMode==='effort'?diff:100*diff/Number(prev);
    change=(value>0?'+':'')+value.toLocaleString('es',{maximumFractionDigits:1})+(trendMode==='effort'?' puntos':' %')+' frente a los 7 días anteriores';
  }
  area.querySelector('.trend-result').innerHTML=`<b>${btn.dataset.text}</b><span>${btn.dataset.label}</span><small>${change}</small>`;
}
function refreshTrend(){
  const el=document.getElementById('trends');
  el.innerHTML=trends();
  const last=[...el.querySelectorAll('.trend-bars button')].findLast(btn=>btn.dataset.value);
  if(last)readTrend(last);
}
