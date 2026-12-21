const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const url=process.argv[2]||'http://127.0.0.1:47863/fitness-coach-beta/';
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark'});
 const errors=[];
 page.on('pageerror',err=>{console.error(err);errors.push(err.message)});
 page.setDefaultTimeout(12000);
 const click=name=>page.getByRole('button',{name,exact:true}).click();
 const shot=async name=>{if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+name+'.png'})};
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
 await page.getByText('Beta 9.5').waitFor();
 await page.waitForFunction(()=>[...document.querySelectorAll('.reel img')].slice(0,3).every(i=>i.naturalWidth>0));
 await shot('inicio84');
 await click('Ver los 102 ›');
 await page.getByLabel('Buscar videos').fill('hombros');
 await page.locator('#films').getByRole('button',{name:'Video de Press de hombros'}).click();
 const video=page.locator('dialog video');
 await video.evaluate(v=>v.play());
 await page.waitForFunction(()=>document.querySelector('dialog video')?.currentTime>.25);
 await click('Cámara lenta');
 assert.equal(await video.evaluate(v=>v.playbackRate),.5);
 await click('Toma 1/5 ↻');
 await video.evaluate(v=>v.play());
 await page.waitForFunction(()=>document.querySelector('dialog video')?.currentTime>.7);
 await shot('toma84');
 await click('Fotos');
 await click('Volver al video');
 await click('Cerrar');
 await click('Video de Curl martillo');
 await page.getByRole('button',{name:'Añadir a mi sesión'}).click();
 await click('Revisar selección');
 await click('Empezar');
 await click('Omitir cardio');
 await page.locator('#workout video').evaluate(v=>v.play());
 await page.waitForFunction(()=>document.querySelector('#workout video')?.currentTime>1);
 await page.getByLabel('Esfuerzo',{exact:true}).fill('7');
 await shot('entreno84');
 await click('Completar serie');
 assert.equal(await page.evaluate(()=>active.exercises[workoutIndex].sets[0].effort),7);
 await click('Pausar entrenamiento');
 const ids=await page.evaluate(()=>Object.values(clips).flat());
 for(let i=0;i<ids.length;i+=3){
   await page.evaluate(async chunk=>Promise.all(chunk.map(async id=>{
     const v=document.createElement('video');v.muted=true;v.playsInline=true;v.src=filmPath(id);
     try{await v.play()}catch(error){throw Error('Video '+id+' · '+error.message+' · '+v.error?.message)}
     if(!v.videoWidth||!v.duration)throw Error('No video '+id);
     v.pause();v.removeAttribute('src');v.load();
   })),ids.slice(i,i+3));
 }
 await page.context().setOffline(true);
 await page.reload({waitUntil:'domcontentloaded'});
 await click('Continuar sesión');
 await page.locator('#workout video').evaluate(v=>v.play());
 await page.waitForFunction(()=>document.querySelector('#workout video')?.currentTime>.4);
 for(const width of [320,375,430]){
  await page.setViewportSize({width,height:780});
  assert.ok(await page.locator('#workout').evaluate(el=>el.scrollWidth<=el.clientWidth));
 }
 assert.deepEqual(errors,[]);
 console.log('OK',url,ids.length,'videos, control de velocidad, toma, esfuerzo y repetición offline');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
