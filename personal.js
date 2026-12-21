function profileBadge(){
  const button=document.getElementById('myProfile');
  button.textContent=state.profile?.name?.trim().slice(0,1).toUpperCase()||'Yo';
}
function profileView(){
  const profile=state.profile||{};
  const field=(name,label,items,value)=>`<label>${label}<select name="${name}">${items.map(([k,v])=>`<option value="${k}" ${String(k)===String(value)?'selected':''}>${v}</option>`).join('')}</select></label>`;
  openSheet('Mi perfil',`<div class="detail-body account">
    <button class="btn accent wide" onclick="connections()">Configurar nube e IA</button>
    <div class="account-links"><button onclick="voiceSettings()">Mi entrenador ›</button><button onclick="backupView()">Sincronizar y respaldar ›</button></div>
    <form onsubmit="saveProfile(event)">
    <label>Nombre o apodo<input name="name" maxlength="28" autocomplete="nickname" placeholder="Opcional" value="${escapeHtml(profile.name)}"></label>
    ${field('level','Experiencia',[['new','Principiante'],['regular','Intermedia'],['advanced','Avanzada']],profile.level||'regular')}
    ${field('goal','Objetivo',[['auto','Equilibrado'],['strength','Fuerza'],['muscle','Hipertrofia'],['fitness','Acondicionamiento']],profile.goal||'auto')}
    <div class="paired">${field('days','Días por semana',[1,2,3,4,5,6,7].map(i=>[i,i]),state.weekGoal||3)}
    ${field('minutes','Tiempo habitual',[20,30,45,60].map(i=>[i,i+' min']),state.duration||45)}</div>
    ${field('unit','Unidad de peso',[['lb','Libras (lb)'],['kg','Kilogramos (kg)']],state.unit)}
    <label class="account-check"><input type="checkbox" name="film" ${profile.film?'checked':''}>Priorizar ejercicios con video</label>
    <p>El objetivo orienta las rutinas libres. En nivel principiante se omiten movimientos complejos de las sugerencias. Los programas mantienen su duración y sus tres sesiones por bloque.</p>
    <button class="btn accent wide">Guardar perfil</button></form></div>`);
}
function saveProfile(event){
  event.preventDefault();
  const data=new FormData(event.target);
  state.profile={name:data.get('name').trim(),level:data.get('level'),goal:data.get('goal'),film:data.has('film')};
  state.weekGoal=+data.get('days');state.duration=+data.get('minutes');state.unit=data.get('unit');
  if(save()){detail.close();profileBadge();go('explore');toast('Perfil guardado')}
}
function spanishVoices(){
  if(!window.speechSynthesis)return [];
  return speechSynthesis.getVoices().filter(v=>/^es/i.test(v.lang));
}
function listVoices(){
  const picker=document.getElementById('voicePicker');
  if(!picker)return;
  picker.innerHTML='<option value="">Automática</option>'+spanishVoices().map(v=>`<option value="${escapeHtml(v.voiceURI)}" ${v.voiceURI===state.voiceId?'selected':''}>${escapeHtml(v.name)} · ${escapeHtml(v.lang)}${v.localService?' · local':''}</option>`).join('');
}
window.speechSynthesis?.addEventListener?.('voiceschanged',listVoices);
function trainerFields(){
  return `<label class="voice-choice">Voz en español<select id="voicePicker" onchange="setSpeechOption('voiceId',this.value)"></select></label>
    <label class="voice-choice">Indicaciones<select onchange="setSpeechOption('cueStyle',this.value)"><option value="normal">Serie y objetivo</option><option value="brief" ${state.cueStyle==='brief'?'selected':''}>Solo serie</option></select></label>
    <label class="voice-choice">Mensajes de ánimo<select onchange="setSpeechOption('motivation',this.value)">${[['off','Nunca'],['last','Al cerrar ejercicio'],['each','En cada serie']].map(([k,v])=>`<option value="${k}" ${state.motivation===k?'selected':''}>${v}</option>`).join('')}</select></label>`;
}
function encouragement(){
  if(!['last','each'].includes(state.motivation))return '';
  const ex=active.exercises[workoutIndex],finished=ex.sets.every(s=>s.done);
  if(!finished&&state.motivation==='last')return '';
  const count=ex.sets.filter(s=>s.done).length;
  return ' '+(finished?'Buen trabajo. Ejercicio completado.':['Mantén el control.','Bien hecho.','Sigue a tu ritmo.'][count%3]);
}
function focusGym(){
  state.immersive=!state.immersive;renderWorkout();
  document.getElementById('workout').scrollTop=0;
}
function gymFocus(e){
  const panel=document.getElementById('workout');
  const on=!!(panel.classList.contains('gym')&&state.immersive);
  panel.classList.toggle('immersive',on);
  panel.querySelectorAll('.focus-label,.focus-next,.focus-toggle,.replay93').forEach(n=>n.remove());
  panel.querySelector('.focus-media')?.classList.remove('focus-media');
  const film=panel.querySelector('.workout-main>.film');
  if(film&&!on){
    const replay=document.createElement('button');
    replay.className='replay93';
    replay.setAttribute('aria-label','Repetir demostración');
    replay.textContent='↻';
    replay.onclick=()=>{const video=film.querySelector('video');video.currentTime=0;video.play().catch(()=>{})};
    film.append(replay);
  }
  if(!panel.classList.contains('gym'))return;
  const tools=panel.querySelector('.guide-tools');
  tools.insertAdjacentHTML('beforeend',`<button class="focus-toggle" aria-pressed="${on}" onclick="focusGym()">${on?'Salir de inmersión':'Inmersivo'}</button>`);
  if(!on)return;
  const series=panel.querySelector('.series');
  const next=nextStep(active,workoutIndex);
  const remaining=e.sets.filter(s=>!s.done).length;
  const nextText=next&&next.index!==workoutIndex?active.exercises[next.index].n:remaining>1?'Otra serie':active.exercises.slice(workoutIndex+1).find(pendingExercise)?.n||'Fin de rutina';
  const preview=panel.querySelector('.film,.demo,.still');
  if(preview){
    preview.classList.add('focus-media');
    const label=document.createElement('div');
    label.className='focus-label';
    label.textContent=(workoutIndex+1)+' / '+active.exercises.length+'  ·  '+e.n;
    const video=preview.querySelector('video');
    if(video){
      const replay=document.createElement('button');
      replay.setAttribute('aria-label','Repetir demostración');
      replay.textContent='↻';
      replay.onclick=()=>{video.currentTime=0;video.play().catch(()=>{})};
      label.append(replay);
    }
    preview.prepend(label);
  }
  series.insertAdjacentHTML('afterend',`<div class="focus-next"><span>Después · ${escapeHtml(nextText)}</span>${state.strengthVoice?'<button onclick="speakCurrent()">Repetir voz</button>':''}</div>`);
}
