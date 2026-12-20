const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const url=process.argv[2]||'http://127.0.0.1:47863/fitness-coach-beta/';
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark'});
 p.setDefaultTimeout(7500);
 const errors=[];
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 p.on('dialog',d=>d.accept());
 const click=name=>p.getByRole('button',{name,exact:true}).click();
 const shot=async n=>{if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+n+'.png'})};
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await p.evaluate(()=>{state.warmup='';state.favorites=['bench-press','shoulder-press','rope-push'].map(id=>byId(id).n);save();renderExplore()});
 await p.locator('.course-link').last().click();
 for(const [key,v] of [['energy',0],['sleep',1],['fatigue',1],['rest','piernas']])await p.locator('input[name="'+key+'"][value="'+v+'"]').check();
 await shot('daily89');
 await click('Guardar evaluación');
 await p.locator('.course-link').first().click();
 await p.locator('.goal-option').nth(1).click();
 await click('6 semanas');
 await shot('setup89');
 await click('Activar programa');
 await shot('program89');
 assert.equal(await p.evaluate(()=>programStep().minutes),26);
 await click('Cerrar');
 await p.locator('.today-card').getByText('Hipertrofia · Empuje').waitFor();
 await click('Revisar programa');
 assert.ok(await p.evaluate(()=>selected.length>0&&planMinutes(selected)<=26&&selected.every(id=>['pecho','hombros','triceps'].includes(byId(id).g))));
 await p.locator('dialog').getByText('Descargar videos',{exact:true}).click();
 await p.locator('dialog').getByText('Videos listos sin conexión').waitFor({timeout:45000});
 await p.context().setOffline(true);
 await p.reload({waitUntil:'domcontentloaded'});
 await click('Revisar selección');
 await click('Empezar');
 assert.deepEqual(await p.evaluate(()=>[active.course.step,active.mode]),[0,'pair']);
 await p.evaluate(()=>{
   const old=structuredClone(active);
   old.id='sample';old.date='2026-01-01';delete old.course;
   for(const [i,e] of active.exercises.entries()){
     for(const set of e.sets)Object.assign(set,{done:true,r:12,w:usesWeight(byId(e.id))?20:'',effort:7});
     for(const set of old.exercises[i].sets)Object.assign(set,{done:true,r:i===0?10:12,w:usesWeight(byId(e.id))?20:'',effort:7});
   }
   state.sessions.push(old);active.startedAt=Date.now()-15*60000;finishSession();
 });
 await p.locator('.finish-records').waitFor();
 await shot('finish89');
 assert.equal(await p.evaluate(()=>programStep().step),1);
 for(const width of [320,375,430]){
   await p.setViewportSize({width,height:760});
   assert.ok(await p.locator('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth));
 }
 await click('Cerrar');
 await click('Inicio');
 await p.locator('.course-link').first().click();
 await click('Preparar sesión');
 await click('Empezar');
 await p.evaluate(()=>{Object.assign(active.exercises[0].sets[0],{done:true,r:8});finishSession()});
 await p.locator('.finish-card').getByText('Sesión parcial').waitFor();
 assert.equal(await p.evaluate(()=>programStep().step),1);
 assert.deepEqual(errors,[]);
 console.log('OK',url,'evaluación, programa, descarga, sesión offline, récord y avance parcial');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
