const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const url=process.argv[2]||'http://127.0.0.1:47863/fitness-coach-beta/';
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark'});
 const errors=[];
 const open=async()=>{
   const p=await context.newPage();
   p.setDefaultTimeout(15000);
   p.on('pageerror',err=>{console.error(err);errors.push(err.message)});
   await p.goto(url,{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
   return p;
 };
 let p=await open();
 const click=name=>p.getByRole('button',{name,exact:true}).click();
 const ids=await p.evaluate(()=>{state.warmup='';todayPanel();todayIds=['trx-curl','med-twist','incline-curl'];renderExplore();return todayIds});
 await context.route('**/6925000.mp4',route=>route.abort());
 await click('Descargar videos');
 await p.getByText(/Descarga interrumpida/).waitFor();
 assert.equal(await p.evaluate(async()=> (await (await caches.open(routineCache)).keys()).length),4);
 await context.unroute('**/6925000.mp4');
 await p.reload({waitUntil:'domcontentloaded'});
 assert.deepEqual(await p.evaluate(()=>selected),ids);
 await click('Revisar selección');
 await p.locator('dialog').getByText('Completar descarga').click();
 const done='Videos listos sin conexión';
 await p.locator('dialog').getByText(done).waitFor();
 await click('Cerrar');
 await p.locator('#app').getByText(done).waitFor();
 if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/offline86.png'});
 await p.evaluate(async()=>{
   const cache=await caches.open(routineCache);
   if((await cache.keys()).length!==6)throw Error('missing files');
   await cache.delete(filmPath(6402621,'jpg'));
 });
 await p.reload({waitUntil:'domcontentloaded'});
 await click('Completar descarga');
 await p.locator('#app').getByText(done).waitFor();
 await p.close();
 await context.setOffline(true);
 p=await open();
 await p.locator('#app').getByText(done).waitFor();
 assert.deepEqual(await p.evaluate(()=>selected),ids);
 await click('Revisar selección');
 await click('Empezar');
 const play=async()=>{
   await p.locator('#workout video').evaluate(v=>v.play());
   await p.waitForFunction(()=>document.querySelector('#workout video')?.currentTime>.3);
 };
 await play();
 await click('Toma 1/2 ↻');
 await play();
 await click('Completar serie');
 await click('Ejercicio siguiente');
 await p.waitForFunction(()=>document.querySelector('#restMedia')?.dataset.id==='med-twist'&&document.querySelector('#rest video')?.currentTime>.35);
 await click('Pausar entrenamiento');
 await click('Inicio');
 p.once('dialog',d=>d.accept());
 await click('Eliminar descarga');
 await p.locator('#app').getByText('Descargar videos',{exact:true}).waitFor();
 assert.deepEqual(await p.evaluate(()=>active.exercises.map(e=>e.id)),ids);
 assert.deepEqual(errors,[]);
 console.log('OK',url,'descarga parcial, reintento, portada, reapertura offline, dos tomas, descanso y eliminación');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
