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
// Días de calendario local, no horas transcurridas ni una evaluación fisiológica.
const tones={red:'#ff5967',yellow:'#ffd04f',green:'#43da99',none:'#818da3'};
function recoveryTone(age){
  return age==null?'none':age<=1?'red':age===2?'yellow':'green';
}
function mapLegend(){
  return '<div class="map-key"><span>Hoy o ayer</span><span>Hace 2 días</span><span>3 días o más</span><span>Sin datos</span></div>';
}
function muscleMap(signals,paused,which,offset=0){
  const side=(back,mirror)=>{
    const part=(g,d)=>{
      const tone=recoveryTone(signals[g].age);
      return `<path data-group="${g}" data-tone="${tone}" onclick="recoveryView('${g}',${offset})" d="${d}" fill="${tones[tone]}" fill-opacity="${which===g?1:.76}" stroke="${which===g?'#fff':tones[tone]}" stroke-width="${which===g?1.35:.65}" ${paused.includes(g)?'stroke-dasharray="2 1"':''}/>`;
    };
    return `<g transform="scale(${mirror} 1)">
    <path fill="#303949" stroke="#566277" stroke-width=".7" d="M0 24H7L8 33L25 40Q34 42 35 57L40 79Q47 90 49 109L54 121 52 130 46 127 43 116 42 109Q34 99 32 84L24 65 18 90 22 112Q27 130 19 165L19 173Q23 186 14 213L14 222 21 231 20 234H6L5 228 7 211Q2 190 8 173L6 163 1 128H0Z"/>
    ${part('hombros','M22 41Q34 40 34 57L27 53 21 46Z')}
    ${part(back?'triceps':'biceps',back?'M27 55L34 59Q40 69 37 79L30 73Q26 65 27 55Z M25 58L26 68 29 73Z':'M26 54Q36 57 36 76Q27 72 26 54Z M35 63L39 78 37 76Z')}
    ${back?part('espalda','M1 28L8 35 21 40 12 48 2 65Z M13 49L21 44 25 56 20 64 6 59Z M4 61L22 66 16 83 9 91 2 76Z M1 79L9 94 17 86 17 98 1 105Z')+
      part('gluteos','M2 107Q13 99 18 100Q26 114 21 123Q11 128 2 121Z'):
      part('pecho','M2 43Q13 39 20 43L25 55Q18 65 2 59Z')+
      part('core','M2 62L10 63 10 71 2 71Z M2 73H10V81H2Z M2 83H10L9 91H2Z M2 93H9L6 105 2 110Z M12 64L22 60 18 75 12 79Z M12 81L17 77 16 93 9 102Z')}
    ${part('piernas',back?'M3 124L11 127 10 149 8 160Z M13 127L22 125Q24 147 15 162L12 148Z':'M2 115L18 99 12 133 6 144Z M19 103Q28 126 17 161L13 134Z M7 147L12 137 13 163Q6 161 7 147Z')}
    ${part('piernas',back?'M11 172Q3 184 9 202L13 191Z M14 173Q22 179 15 198L14 190Z':'M8 169L13 170 10 201Q5 187 8 169Z M15 171Q23 179 13 207Z')}
    <path fill="none" stroke="#69778c" stroke-width="1" d="M35 83L44 105M39 84L46 103M8 166Q13 170 18 165"/>
    </g>`;
  };
  return `<svg viewBox="0 0 264 255" class="anatomy" aria-label="Grupos musculares de frente y de espalda" role="group">${[false,true].map((back,i)=>`<g transform="translate(${65+i*134} 1)">
    <path fill="#303949" stroke="#647188" d="M-11 14Q-11 2 0 2T11 14L9 23 5 29H-5L-9 23Z"/>
    ${side(back,1)}${side(back,-1)}
    <text text-anchor="middle" y="250" fill="#c7d0de" font-size="8" letter-spacing="1.6" font-weight="700">${back?'ESPALDA':'FRENTE'}</text></g>`).join('')}</svg>`;
}
function projectedSignals(offset){
  const signals=signalsToday();
  for(const v of Object.values(signals))if(v.age!==null)v.age+=offset;
  return signals;
}
function bodyOverview(offset=0){
  const signals=projectedSignals(offset),paused=offset?[]:restingGroups();
  const green=ROTATION.filter(g=>signals[g].age>=3&&!paused.includes(g));
  const label=green.length?'En verde · '+green.map(g=>GROUPS[g][0]).join(', '):'Sin grupos en verde con registro previo';
  return `<section id="bodyOverview" class="body-map">
    <div class="map-dates">${[0,1,2,3].map(n=>`<button aria-label="Mapa muscular · ${n?calName(todayNumber()+n,{weekday:'long',day:'numeric'}):'Hoy'}" aria-pressed="${n===offset}" onclick="document.getElementById('bodyOverview').outerHTML=bodyOverview(${n})">${n?calName(todayNumber()+n,{weekday:'short',day:'numeric'}):'Hoy'}</button>`).join('')}</div>
    ${muscleMap(signals,paused,null,offset)}${mapLegend()}
    <strong>${label}</strong>
    <p>${offset?'Proyección sin nuevas sesiones. ':''}Toca una zona para ver su última sesión. El color indica tiempo, no garantiza recuperación.</p>
    ${paused.length?`<p>En pausa hoy · ${paused.map(g=>GROUPS[g][0]).join(', ')}</p>`:''}
    ${!offset&&!active&&green.length?`<button class="green-plan" onclick="greenPlan()">Planificar con los grupos verdes</button>`:''}
    <button class="all-regions"  onclick="recoveryView(null,${offset})">Consultar los 8 grupos ›</button>
  </section>`;
}
function recoveryView(g,offset=0){
  const signals=projectedSignals(offset),paused=restingGroups();
  g=g||paused[0]||ROTATION.find(k=>signals[k].age!==null)||'piernas';
  const item=signals[g],date=item.age===null?'Sin registro':calName(todayNumber()+offset-item.age,{weekday:'long',day:'numeric',month:'long'});
  openSheet('Recuperación muscular',`<div class="detail-body recovery">
    <div class="body-map">
      ${offset?`<p>Proyección para el ${calName(todayNumber()+offset,{weekday:'long',day:'numeric'})} sin nuevas sesiones</p>`:''}
      ${muscleMap(signals,offset?[]:paused,g,offset)}${mapLegend()}
    </div>
    <h3>${GROUPS[g][0]} · ${ageLabel(item)}</h3>
    <p>Última sesión · ${date}${item.last?' · '+item.last+(item.last===1?' serie':' series'):''}</p>
    <p>${item.week} series en los últimos 7 días hasta hoy. ${item.hard?'Esfuerzo alto en '+item.hard+' series recientes.':''}</p>
    <div class="region-grid">${ROTATION.map(k=>`<button aria-pressed="${g===k}" onclick="recoveryView('${k}',${offset})"><i style="background:${tones[recoveryTone(signals[k].age)]}"></i>${GROUPS[k][0]}<small>${ageLabel(signals[k])}${!offset&&paused.includes(k)?' · En pausa':''}</small></button>`).join('')}</div>
    <button class="btn accent wide" onclick="toggleRecovery('${g}')">${paused.includes(g)?'Volver a incluir':'Dar descanso hoy'}</button>
    <button class="btn secondary wide" onclick="detail.close();if(page!=='explore')go('explore');chooseGroup('${g}')">Ver ejercicios de ${GROUPS[g][0].toLowerCase()}</button>
    <p>La pausa excluye este grupo de nuevas propuestas hasta mañana. No modifica tu rutina actual.</p>
    <small>Se cuenta el grupo principal de cada ejercicio con series completadas en sesiones guardadas. El color no mide fatiga ni predice lesiones.</small>
    </div>`);
}

function greenPlan(){
  if(active)return;
  const signals=signalsToday(),paused=restingGroups();
  draftPrefs={short:reducedDay(),excluded:ROTATION.filter(g=>paused.includes(g)||recoveryTone(signals[g].age)!=='green')};
  genMinutes=state.duration||45;
  genFocus='auto';
  openGenerator();
}
