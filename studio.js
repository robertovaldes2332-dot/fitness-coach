const filmPath=(n,ext='mp4')=>'assets/video/'+n+'.'+ext;
const posterFor=e=>clips[e.id]?filmPath(clips[e.id][0],'jpg'):imgUrls(e)[0];
const clipList=()=>CAT.filter(e=>clips[e.id]);
function clipCard(e){
  return `<button class="clip-card" onclick="openDetail('${e.id}')" aria-label="Video de ${e.n}">
    <span><img loading="lazy" src="${posterFor(e)}" alt=""><i aria-hidden="true">▶</i></span>
    <small>${GROUPS[e.g][0]}</small><b>${e.n}</b></button>`;
}
function filmShelf(){
  const list=clipList();
  const first=['hammer','iso-row','plate-pull','machine-shoulder','machine-lateral','machine-rear','machine-row','machine-chest','shoulder-press','split-squat','two-db-row','incline-press','lateral'];
  return `<section class="studio"><div class="studio-head"><h2>Técnica en video</h2><button onclick="allFilms()">Ver los ${list.length} ›</button></div>
    <div class="reel">${first.map(id=>clipCard(byId(id))).join('')}</div>
    <small class="credit"><a href="assets/video/CREDITS.md" target="_blank" rel="noopener">Fuentes · Goulart / wger y DVIDS</a></small></section>`;
}
function allFilms(){
  openSheet('Técnica en video',`<div class="detail-body"><input class="search" placeholder="Buscar ejercicio o músculo" aria-label="Buscar videos" oninput="filterFilms(this.value)">
    <div id="films"></div></div>`);
  filterFilms('');
}
function filterFilms(query){
  const results=clipList().filter(e=>plain(e.n+' '+GROUPS[e.g][0]).includes(plain(query.trim())));
  document.getElementById('films').innerHTML=results.map(clipCard).join('')||'<p>Sin videos para esta búsqueda.</p>';
}
const variations={
  'calf':'Detalle de los pies en máquina. La guía utiliza mancuernas.',
  'rope-overhead':'La toma usa un agarre de polea sobre la cabeza. El accesorio puede variar.',
  'cable-curl':'La tercera toma muestra la variante a un brazo.',
  'rear-fly':'La demostración se realiza sentado, con el torso inclinado sobre los muslos.',
  'db-squat':'El video muestra la variante con las mancuernas a la altura de los hombros.',
  'squat-jump':'El video muestra la variante con las manos detrás de la cabeza.',
  'front-raise':'Hay tomas con elevación simultánea y con un solo brazo.',
  'swing':'La demostración utiliza las dos manos.',
  'walking-lunge':'En la demostración las manos se apoyan en la cintura.',
  'one-row':'En el video, ambos pies quedan en el suelo. La guía muestra la variante con rodilla apoyada.',
  'kickback':'El video muestra apoyo de una mano y ambos pies en el suelo.',
  'db-curl':'La primera toma muestra la variante con brazos alternos.'
};
function filmBlock(e,index=0){
  const ids=clips[e.id], n=ids[index];
  return `<div class="film" data-id="${e.id}" data-take="${index}">
    <video controls loop muted playsinline preload="none" poster="${filmPath(n,'jpg')}" src="${filmPath(n)}"
      aria-label="Demostración de ${e.n}" onerror="filmError(this)" ></video>
    <div class="film-tools"><button onclick="setSpeed(this)" aria-label="Cámara lenta" aria-pressed="false">1×</button>
      ${ids.length>1?`<button onclick="otherTake(this)">Toma ${index+1}/${ids.length} ↻</button>`:''}
      <button onclick="showPhotos(this)">Fotos</button>
      <button onclick="filmCredits(this)">Créditos</button></div>
    ${variations[e.id]?`<p class="variant">${variations[e.id]}</p>`:''}
    <p hidden class="credit">${clipCredit(n)}</p>
    </div>`;
}
function setSpeed(btn){
  const v=btn.closest('.film').querySelector('video');
  v.playbackRate=v.playbackRate===1 ? 0.5 : 1;
  btn.textContent=v.playbackRate===1?'1×':'0,5×';
  btn.setAttribute('aria-pressed',String(v.playbackRate!==1));
}
function filmCredits(btn){
  const info=btn.closest('.film').querySelector('.credit');
  info.hidden=!info.hidden;
}
function otherTake(btn){
  const box=btn.closest('.film');
  const e=byId(box.dataset.id);
  box.outerHTML=filmBlock(e,(Number(box.dataset.take)+1)%clips[e.id].length);
  if(!detail.open){gymFocus(active.exercises[workoutIndex]);playGymFilm()}
}
function showPhotos(btn){
  const box=btn.closest('.film');
  const e=byId(box.dataset.id);
  box.outerHTML=`<div class="still">${photoBlock(e)}<button class="btn small secondary" onclick="this.parentNode.outerHTML=filmBlock(byId('${e.id}'));if(!detail.open){gymFocus(active.exercises[workoutIndex]);playGymFilm()}">Volver al video</button></div>`;
  if(!detail.open)gymFocus(active.exercises[workoutIndex]);
}
function filmError(v){
  const box=v.closest('.film');
  if(!box||!box.isConnected)return;
  const e=byId(box.dataset.id);
  box.outerHTML=`<div class="still"><p>Video no disponible. Puedes consultar los pasos de técnica.</p>${photoBlock(e)}<button class="btn small secondary" onclick="this.parentNode.outerHTML=filmBlock(byId('${e.id}'))">Reintentar video</button></div>`;
}
function demoBlock(e){
  return clips[e.id]?filmBlock(e):photoBlock(e);
}
document.getElementById('detail').addEventListener('close',()=>{
  document.querySelectorAll('#detail video').forEach(v=>v.pause());
});
function effortControl(s,i){
  const current=Number(s.effort)||0;
  return `<div class="intensity"><label for="intensity-${i}">Esfuerzo</label>
  <output>${effortLabel(current)}</output>
  <input type="range" min="0" max="10" step="1" id="intensity-${i}" value="${current}" aria-label="Esfuerzo" aria-valuetext="${effortLabel(current)}"
    oninput="this.previousElementSibling.textContent=effortLabel(+this.value);this.setAttribute('aria-valuetext',effortLabel(+this.value))"
    onchange="updateSet(${i},'effort',+this.value||'')"></div>`;
}
function effortLabel(v){
  return v?v+'/10 · '+(v<4?'Fácil':v<8?'Moderado':'Difícil'):'Sin indicar';
}

function clipCredit(n){
  const source=publicFilms[n];
  if(!source)return `Goulart · <a href="https://wger.de/api/v2/video/${n}/" target="_blank" rel="noopener">wger #${n}</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>. Fragmento sin audio, comprimido y con fotograma de portada.`;
  return `${source[1]} · <a href="${source[0]}" target="_blank" rel="noopener">DVIDS</a> · Fragmento sin audio. The appearance of U.S. Department of War (DoW) visual information does not imply or constitute DoW endorsement.`;
}

function playGymFilm(){
  if(!state.gymMode||restTick||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const video=document.querySelector('#workout.gym:not(.hidden) video');
  if(video){
    video.muted=true;
    video.play().catch(()=>{}); // El reproductor nativo sigue disponible.
  }
}
function toggleGym(){
  state.gymMode=!state.gymMode;
  renderWorkout();
  document.getElementById('workout').scrollTop=0;
  if(state.gymMode)playGymFilm();
  else document.querySelector('#workout video')?.pause();
}
