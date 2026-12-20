const formats={classic:'Series',pair:'Superseries',circuit:'Circuito'};
function formatPicker(){
  const mode=state.strengthMode||'classic';
  const note={
    classic:'Completa las series de un ejercicio antes de pasar al siguiente.',
    pair:'Alterna los ejercicios de dos en dos. Descansa al cerrar cada ronda. Si sobra uno, va solo.',
    circuit:'Haz una serie por ejercicio y descansa al terminar la vuelta.'
  };
  return `<h3>Formato de fuerza</h3><div class="chips tight">${Object.entries(formats).map(([id,label])=>
    `<button class="chip ${mode===id?'on':''}" aria-pressed="${mode===id}" onclick="setFormat('${id}')">${label}</button>`).join('')}</div>
    <small>${note[mode]} El cardio se hace aparte.</small>`;
}
function setFormat(mode){
  const scroll=detail.scrollTop;
  state.strengthMode=mode;
  save();
  openGenerator();
  detail.scrollTop=scroll;
}
function strengthBlocks(exercises,mode) {
  const blocks=[];
  for(const [i,e] of exercises.entries()){
    const last=blocks.at(-1);
    if(!last||e.cat==='cardio'||exercises[last[0]].cat==='cardio'||mode==='classic'||(mode==='pair'&&last.length===2))blocks.push([i]);
    else last.push(i);
  }
  return blocks;
}
// Orden por primera serie sin hacer. Las series extra nunca obligan a repetir las ya hechas.
function nextStep(session,index) {
  const ex=session.exercises;
  const blocks=strengthBlocks(ex,session.mode||'classic');
  const block=blocks.find(b=>b.includes(index));
  const pending=block.filter(i=>pendingExercise(ex[i]));
  const first=i=>ex[i].sets.findIndex(s=>!s.done);
  const next=pending.sort((a,b)=>first(a)-first(b))[0] ?? ex.findIndex((e,i)=>i>block.at(-1)&&pendingExercise(e));
  if(!ex[next])return null;
  return {index:next,series:first(next)+1,rest:next<=index||!block.includes(next)};
}
function nextLabel(){
  const step=nextStep(active,workoutIndex);
  if(!step)return 'Fin de la rutina';
  const e=active.exercises[step.index];
  return e.n+(step.series && e.cat!=='cardio'?' · Serie '+step.series+' de '+e.sets.length:'');
}
function guideControls(e) {
  if(e.cat==='cardio')return '';
  const mode=active.mode||'classic';
  const block=strengthBlocks(active.exercises,mode).find(b=>b.includes(workoutIndex));
  const label=block.length>1?formats[mode]+' · '+(block.indexOf(workoutIndex)+1)+' de '+block.length:'Series';
  return `<div class="guide-tools"><b>${label}</b>
    ${'speechSynthesis'in window?`<button id="strengthVoice" aria-pressed="${!!state.strengthVoice}" onclick="toggleStrengthVoice()">Voz · ${state.strengthVoice?'Sí':'No'}</button>`:''}</div>`;
}
function strengthCue(text) {
  if(state.strengthVoice && document.visibilityState==='visible') say(text,true);
}
function toggleStrengthVoice(){
  state.strengthVoice=!state.strengthVoice;
  save();
  const btn=document.getElementById('strengthVoice');
  btn.setAttribute('aria-pressed',String(state.strengthVoice));
  btn.textContent='Voz · '+(state.strengthVoice?'Sí':'No');
  if(state.strengthVoice)strengthCue('Guía activada. '+active.exercises[workoutIndex].n);
  else hush();
}
function afterStrengthSet() {
  const step=nextStep(active,workoutIndex);
  if(!step){stopRest();strengthCue('Última serie registrada. Puedes terminar.');return}
  if(step.rest) {
    startRest();
    strengthCue('Descansa '+restSeconds()+' segundos. Después, '+nextLabel());
  } else {
    stopRest();
    strengthCue('Sigue con '+nextLabel());
  }
}
function followStep() {
  const step=nextStep(active,workoutIndex);
  if(!step)return finishSession();
  workoutIndex=step.index;
  renderWorkout();
  document.getElementById('workout').scrollTop=0;
  if(!restTick)strengthCue(active.exercises[workoutIndex].n);
}
function guidedNext(e) {
  if(e.cat==='cardio')return '';
  const step=nextStep(active,workoutIndex);
  if(!step||step.index===workoutIndex||!pendingExercise(e)||!e.sets.some(s=>s.done))return '';
  return `<button class="btn accent wide switch-step" onclick="followStep()">Pasar a ${escapeHtml(nextLabel())}</button>`;
}
