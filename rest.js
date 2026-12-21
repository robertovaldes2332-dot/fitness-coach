// Compartir la secuencia con el entrenamiento. La vista previa nunca marca una serie.
function restTargets(session,index){
  const step=nextStep(session,index);
  if(!step)return [];
  const options=[step.index];
  if(step.index===index){
    const later=session.exercises.findIndex((e,i)=>i>index&&pendingExercise(e));
    if(later>=0)options.push(later);
  }
  return options;
}
let restFolded=false,restSpan=60;
function pausePreview(){
  const video=document.querySelector('#rest video');
  if(video){video.pause();video.removeAttribute('src');video.load()}
}
function restImageMissing(img){
  const host=img.parentElement;
  img.remove();
  if(host&&!host.children.length)host.innerHTML='<p class="no-media">Guía sin imágenes</p>';
}
function restPhotos(id){
  const def=byId(id);
  const host=document.getElementById('restMedia');
  if(!host||host.dataset.id!==id)return;
  host.innerHTML=`<div class="rest-stills">${imgUrls(def).map((src,i)=>`<img alt="${i?'Movimiento':'Inicio'}" src="${src}" onerror="restImageMissing(this)">`).join('')}</div>
    <p>${escapeHtml(def.steps[1])}</p>`;
}
function showRestPreview(option=0){
  const indices=restTargets(active,workoutIndex);
  if(!indices.length){stopRest();return}
  const e=active.exercises[indices[option]??indices[0]];
  const n=clips[e.id]?.[0];
  const host=document.getElementById('restMedia');
  const toggle=document.getElementById('restFold');
  if(!host)return;
  document.getElementById('restNext').textContent=nextLabel();
  const hint=e.sets.find(s=>!s.done);
  const info=document.getElementById('restPlan');
  info.textContent=hint?[GROUPS[byId(e.id).g][0],e.r+' '+(amountLabel(e.r)==='Reps'?'reps':''),hint.w>0?displayWeight(hint.w)+' '+state.unit:''].filter(Boolean).join(' · '):'';
  toggle.textContent=restFolded?'Mostrar':'Ocultar';
  toggle.setAttribute('aria-expanded',String(!restFolded));
  const tabs=document.getElementById('restTabs');
  tabs.innerHTML=indices.length===2?`<button aria-pressed="${!option}" onclick="showRestPreview(0)">Próxima serie</button>
    <button aria-pressed="${!!option}" onclick="showRestPreview(1)">Ejercicio siguiente</button>`:'';
  document.getElementById('restViewer').hidden=restFolded;
  document.getElementById('laterName').textContent=[option?e.n:'',['calf','rope-overhead'].includes(e.id)?variations[e.id]:''].filter(Boolean).join(' · ');
  if(!restFolded && host.dataset.id===e.id)return;
  pausePreview();
  host.replaceChildren();
  host.dataset.id='';
  if(restFolded)return;
  document.querySelector('#workout video')?.pause();
  host.dataset.id=e.id;
  if(!n){restPhotos(e.id);return}
  host.innerHTML=`<video controls autoplay muted loop playsinline poster="${filmPath(n,'jpg')}" aria-label="Vista previa de ${escapeHtml(e.n)}"></video>
    <details class="rest-credit"><summary>Créditos</summary>${clipCredit(n)}</details>`;
  const video=host.querySelector('video');
  video.muted=true;
  video.onerror=()=>{if(video.isConnected)restPhotos(e.id)};
  video.src=filmPath(n);
  video.play().catch(()=>{}); // Si el dispositivo restringe el inicio automático quedan los controles.
}
function foldRest(){
  restFolded=!restFolded;
  showRestPreview();
}
let resumeAfterRest=false;
function finishRest(){
  stopRest();
  speakNext();
  if(resumeAfterRest)playGymFilm();
  resumeAfterRest=false;
}
function renderRest(){
  const current=document.querySelector('#workout.gym video');
  resumeAfterRest=!!current&&!current.paused;
  const el=document.getElementById('rest');
  pausePreview();
  restFolded=false;restSpan=restSeconds();
  el.innerHTML=`<section class="rest-heading"><div><small>A continuación</small><b id="restNext"></b></div>
      <button id="restFold" aria-controls="restViewer" onclick="foldRest()"></button></section>
    <section id="restViewer"><section id="restTabs"></section><b id="laterName"></b><span id="restPlan"></span><section id="restMedia"></section></section>
    <div class="rest-clock"><div><small>Descanso</small><strong id="restTime"></strong></div></div>
    <button onclick="changeRest(-15)" aria-label="15 segundos menos">−15</button>
    <button onclick="changeRest(15)" aria-label="15 segundos más">+15</button>
    <button class="skip" onclick="finishRest()">Saltar</button>`;
  el.classList.remove('hidden');
  document.body.classList.add('resting');
  showRestPreview();
  drawRest();
}
new ResizeObserver(([entry])=>{
  const h=entry.target.offsetHeight;
  document.body.style.setProperty('--rest-h',h+'px');
}).observe(document.getElementById('rest'));
