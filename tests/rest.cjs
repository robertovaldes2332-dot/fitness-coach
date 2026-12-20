const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const url=process.argv[2]||'http://127.0.0.1:47863/fitness-coach-beta/';
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark'});
 const errors=[];
 p.on('pageerror',err=>{console.error(err);errors.push(err.message)});
 p.setDefaultTimeout(10000);
 const click=name=>p.getByRole('button',{name,exact:true}).click();
 const shot=async name=>{if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+name+'.png'})};
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
 const begin=async(mode,ids)=>p.evaluate(({mode,ids})=>{
   state.warmup='';state.strengthMode=mode;selected=ids;startDraft();
 },{mode,ids});
 const playing=async id=>p.waitForFunction(id=>{
    const v=document.querySelector('#rest video');
    return v&&v.muted&&v.loop&&!v.paused&&v.currentTime>.35&&v.closest('#restMedia').dataset.id===id;
 },id);
 await begin('classic',['hammer','goblet','plank']);
 await click('Completar serie');
 await playing('hammer');
 const end=await p.evaluate(()=>restEnd);
 await click('Ejercicio siguiente');
 await playing('goblet');
 assert.equal(await p.evaluate(()=>restEnd),end);
 await shot('descanso85');
 await click('Ocultar');
 assert.equal(await p.locator('#rest video').count(),0);
 await click('Mostrar');
 await playing('hammer');
 await click('15 segundos más');
 assert.equal(await p.evaluate(()=>restEnd),end+15000);
 await click('Saltar');
 await click('Completar serie');
 await click('Saltar');
 await click('Completar serie');
 await playing('goblet');
 assert.match(await p.locator('#restNext').innerText(),/goblet · Serie 1/);
 await shot('siguiente85');
 for(const width of [320,375,430]){
   await p.setViewportSize({width,height:720});
   assert.ok(await p.locator('#rest').evaluate(el=>el.scrollWidth<=el.clientWidth&&el.getBoundingClientRect().bottom<=innerHeight));
 }
 await p.evaluate(()=>changeRest(-300));
 assert.equal(await p.locator('#rest video').count(),0);
 await click('Pausar entrenamiento');
 p.on('dialog',d=>d.accept());
 await click('Descartar');
 await begin('circuit',['plank','hammer']);
 await click('Completar serie');
 assert.equal(await p.locator('#rest').isVisible(),false);
 await p.getByRole('button',{name:/^Pasar a /}).click();
 await click('Completar serie');
 await playing('plank');
 assert.match(await p.locator('#restNext').innerText(),/Plancha · Serie 2/);
 await click('Pausar entrenamiento');
 assert.equal(await p.locator('#rest video').count(),0);
 await click('Descartar');
 await begin('classic',['incline-curl','goblet']);
 await click('Completar serie');
 await p.locator('#rest .rest-stills').waitFor();
 await click('Ejercicio siguiente');
 await playing('goblet');
 await click('Pausar entrenamiento');
 await click('Descartar');
 await p.context().setOffline(true);
 await begin('classic',['body-squat']);
 await click('Completar serie');
 await p.locator('#rest .no-media').waitFor();
 assert.ok((await p.locator('#restMedia').innerText()).includes('cadera'));
 assert.ok(await p.locator('#restTime').isVisible());
 assert.deepEqual(errors,[]);
 console.log('OK',url,'descanso, siguiente, temporizador, tres anchos, circuito, sin video y sin conexión');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
