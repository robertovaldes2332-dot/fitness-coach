// La recuperación es un registro de trabajo y preferencias, sin estimaciones fisiológicas.
function trainingSignals(sessions,today,resolve){
  const result=Object.fromEntries(ROTATION.map(g=>[g,{age:null,week:0,hard:0,last:0}]));
  for(const session of sessions){
    const d=dayNumber(session.date);
    if(d===null||d>today)continue;
    const age=today-d;
    for(const e of session.exercises||[]){
      const item=result[resolve(e.id)?.g];
      const sets=(e.sets||[]).filter(s=>s.done);
      if(!item||!sets.length)continue;
      if(age<7)item.week+=sets.length;
      if(age<3)item.hard+=sets.filter(s=>s.effort>=9&&s.effort<=10).length;
      if(item.age===null||age<item.age){item.age=age;item.last=0}
      if(age===item.age)item.last+=sets.length;
    }
  }
  return result;
}
const signalsToday=()=>trainingSignals(state.sessions,dayNumber(localDate()),byId);
const restingGroups=()=>state.recovery?.date===localDate()&&Array.isArray(state.recovery.groups)?state.recovery.groups.filter(g=>ROTATION.includes(g)):[];
const recentGroup=x=>x.age!==null&&(x.age<2||x.hard>0);
const ageLabel=x=>x.age===null?'Sin registro':x.age===0?'Hoy':x.age===1?'Ayer':'Hace '+x.age+' días';
function adaptiveOrder(groups,signals){
  const rest=restingGroups();
  return groups.filter(g=>!rest.includes(g)).sort((a,b)=>
    Number(recentGroup(signals[a]))-Number(recentGroup(signals[b]))||
    signals[a].hard-signals[b].hard||signals[a].week-signals[b].week||
    (signals[b].age??Infinity)-(signals[a].age??Infinity));
}
function coachSummary(){
  const signals=signalsToday(),rest=restingGroups(),paused=selected.length||active;
  const names=keys=>keys.map(g=>GROUPS[g][0]).join(', ');
  const focus=[...new Set(todayIds.map(id=>byId(id).g))].slice(0,3);
  const light=ROTATION.filter(g=>recentGroup(signals[g])&&!rest.includes(g));
  return `<section class="pulse-card">
    <button class="map-link" onclick="recoveryView()"><span>Recuperación muscular</span><span>Ver mapa ›</span></button>
    <p>${paused?'Tu plan se conserva. Los ajustes se aplican a nuevas rutinas.':focus.length?'Prioridad de hoy · '+names(focus):'Revisa los grupos en pausa y el equipo libre.'}</p>
    ${rest.length?`<p>En pausa hoy · ${names(rest)}</p>`:''}
    <details><summary>Cómo se adapta tu rutina</summary>
    <p>Se priorizan los grupos con menos series en 7 días. Si hay alternativas, pasan al final los que trabajaste hoy o ayer y los que registraron esfuerzo de 9–10 en los últimos 3 días.</p>
    <p>${light.length?'Menor prioridad · '+names(light):'Sin grupos con carga reciente o esfuerzo alto.'} Se sugieren hasta tres ejercicios por grupo y solo uno por grupo reciente. Se da preferencia a alternativas si en los últimos 7 días anotaste esfuerzo alto o no llegaste al mínimo de repeticiones. Puedes excluir un grupo en el mapa hasta mañana.</p></details>
    </section>`;
}
function toggleRecovery(g){
  const groups=new Set(restingGroups());
  if(groups.has(g))groups.delete(g);else groups.add(g);
  state.recovery={date:localDate(),groups:[...groups]};
  save();refreshPage();recoveryView(g);
}
function regionColor(x,paused){
  return paused?'var(--accent)':x.age===null?'var(--line)':recentGroup(x)?'#dc9228':'#239b8b';
}
function muscleMap(signals,paused,which){
  // Mitades simétricas sobre dos siluetas esquemáticas.
  const side=(back,mirror)=>{
    const part=(g,path)=>`<path data-group="${g}" onclick="recoveryView('${g}')" d="${path}" fill="${regionColor(signals[g],paused.includes(g))}" stroke="${which===g?'var(--ink)':'var(--surface)'}" stroke-width="${which===g?1.8:.9}"/>`;
    return `<g transform="scale(${mirror} 1)">
      <path fill="var(--line)" d="M0 24H8L10 31 29 39 36 68 45 93 48 104 43 111 40 99 29 80 21 58 16 80 22 104 16 147 18 160 13 194 19 201 18 204 6 204 4 195 5 166 3 145 0 111Z"/>
      ${part('hombros','M19 36Q33 34 33 53L24 49 18 42Z')}
      ${part(back?'triceps':'biceps','M24 49L33 54 36 71Q27 69 24 49Z')}
      ${back?part('espalda','M0 27L9 30 20 36 24 49 16 75 15 84 0 88Z')+
        part('gluteos','M0 89L16 84Q23 94 21 108Q8 115 0 106Z'):
        part('pecho','M0 39Q10 34 18 37L24 49Q16 59 0 54Z')+
        part('core','M0 55Q12 60 21 53L15 78 16 85 0 96Z')}
      ${part('piernas',back?'M2 109Q10 115 21 109L16 141 5 145Z':'M1 98L16 86Q26 106 16 142L6 145Z')}
      ${part('piernas','M6 150L16 148Q20 162 11 185L6 177Z')}
    </g>`;
  };
  return `<svg viewBox="0 0 246 212" class="anatomy" aria-label="Grupos principales de frente y de espalda" role="img">${[false,true].map((back,i)=>`<g transform="translate(${60+i*126} 1)"><ellipse cy="16" rx="11" ry="14" fill="var(--line)"/>${side(back,1)}${side(back,-1)}</g>`).join('')}</svg>`;
}
function recoveryView(g){
  const signals=signalsToday(),paused=restingGroups();
  g=g||paused[0]||ROTATION.find(k=>recentGroup(signals[k]))||'piernas';
  const item=signals[g];
  openSheet('Recuperación muscular',`<div class="detail-body recovery">
    ${muscleMap(signals,paused,g)}
    <div class="map-key"><span>Reciente</span><span>Anterior</span><span>En pausa</span><span>Sin datos</span></div>
    <div class="region-grid">${ROTATION.map(k=>`<button aria-pressed="${g===k}" onclick="recoveryView('${k}')"><i style="background:${regionColor(signals[k],paused.includes(k))}"></i>${GROUPS[k][0]}<small>${paused.includes(k)?'En pausa':ageLabel(signals[k])}</small></button>`).join('')}</div>
    <h3>${GROUPS[g][0]} · ${ageLabel(item)}</h3>
    <p>${item.last?'Último día · '+item.last+' series. ':''}${item.week} series en 7 días. ${item.hard?'Esfuerzo de 9–10 en '+item.hard+' series durante los últimos 3 días.':''}</p>
    <button class="btn accent wide" onclick="toggleRecovery('${g}')">${paused.includes(g)?'Volver a incluir':'Dar descanso hoy'}</button>
    <p>La pausa excluye este grupo de las nuevas rutinas hasta mañana. Se conserva cualquier selección o sesión en curso.</p>
    <small>El mapa refleja el grupo principal registrado. Reciente indica actividad hoy o ayer, o esfuerzo de 9–10 en los últimos 3 días. No mide la recuperación física.</small>
    </div>`);
}
