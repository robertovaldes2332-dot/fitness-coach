const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const url=process.argv[2]||'http://127.0.0.1:47863/fitness-coach-beta/';
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark'});
 p.setDefaultTimeout(9000);
 const errors=[];
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 const click=name=>p.getByRole('button',{name,exact:true}).click();
 const shot=async n=>{if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+n+'.png'})};
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await p.evaluate(()=>{
   state.warmup='';state.unit='lb';
   const yesterday=new Date();yesterday.setDate(yesterday.getDate()-1);
   const prior=makeExercise('shrug');
   prior.sets.forEach(s=>Object.assign(s,{r:11,w:25,effort:7,done:true}));
   state.sessions=[{date:localDate(yesterday),id:'fixture',exercises:[prior]}];
   selected=['shrug','low-fly'];startDraft();
 });
 await click('Modo gimnasio');
 await p.waitForFunction(()=>document.querySelector('.gym video')?.currentTime>.35);
 await shot('gym87');
 await p.locator('.coach-card summary').click();
 await shot('coach87');
 await click('Usar 25 lb × 11 reps en esta serie');
 assert.equal(await p.locator('#r0').inputValue(),'11');
 assert.equal(await p.locator('#w0').inputValue(),'25');
 await click('Aumentar Reps');
 await p.getByLabel('Esfuerzo',{exact:true}).fill('9');
 await click('Completar serie');
 await click('Saltar');
 await p.locator('.coach-card summary').getByText(/Esfuerzo alto/).waitFor();
 assert.equal(await p.evaluate(()=>active.exercises[0].sets[0].r),12);
 for(const width of [320,375,430]){
   await p.setViewportSize({width,height:780});
   assert.ok(await p.locator('#workout').evaluate(el=>el.scrollWidth<=el.clientWidth));
 }
 await p.reload({waitUntil:'domcontentloaded'});
 await click('Continuar sesión');
 await p.locator('.gym .set-track .filled').waitFor();
 await click('Modo gimnasio');
 assert.equal(await p.locator('.gym').count(),0);
 assert.deepEqual(errors,[]);
 console.log('OK',url,'modo gimnasio, video, sugerencia, esfuerzo, tres anchos y reanudación');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
