const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const url=process.argv[2]||'http://127.0.0.1:47863/fitness-coach-beta/';
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark'});
 p.setDefaultTimeout(8500);
 const errors=[];
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 const click=name=>p.getByRole('button',{name,exact:true}).click();
 const shot=async n=>{if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+n+'.png'})};
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await p.evaluate(()=>{
   const m=mondayOf(todayNumber());
   state.warmup='';state.unit='lb';
   for(const [offset,reps] of [[-11,10],[-4,11]]){
     const e=makeExercise('hammer');
     e.sets.forEach(s=>Object.assign(s,{done:true,w:25,r:reps,effort:7}));
     syncExercise(e);
     state.sessions.push({id:'demo'+offset,date:isoDay(m+offset),routine:'Bíceps',minutes:20,exercises:[e]});
   }
   window.cues=[];speechSynthesis.speak=u=>cues.push({text:u.text,rate:u.rate});
   selected=['hammer','calf'];save();renderExplore();
 });
 await p.evaluate(()=>{state.course={id:'future',goal:'muscle',weeks:4};save()});
 await p.locator('.agenda-title').click();
 await click('Descansar');
 await click('Mes siguiente');
 await click('Entrenar');
 await p.locator('.projection').getByText('Hipertrofia · Empuje').waitFor();
 await click('Hoy');
 await shot('calendar90');
 assert.ok(await p.locator('.cal-body .date-rest').evaluate(el=>getComputedStyle(el).position==='relative'));
 await click('Cerrar');
 await p.waitForTimeout(300);
 await shot('home90');
 await click('Progresión semanal');
 await p.locator('.week-rep').getByText(/12 reps con 25 lb/).waitFor();
 await shot('weekly90');
 await click('Cerrar');
 await click('Entrenador por voz');
 await p.getByLabel('Activar guía de fuerza').check();
 await p.getByLabel('Consejo al empezar el ejercicio').check();
 await p.getByLabel('Velocidad').selectOption('0.85');
 await click('Probar voz');
 await shot('voice90');
 await click('Cerrar');
 assert.equal(await p.evaluate(()=>cues.at(-1).rate.toFixed(2)),'0.85');
 await p.context().setOffline(true);
 await p.reload({waitUntil:'domcontentloaded'});
 assert.equal(await p.evaluate(()=>plannedDay(todayNumber())),'rest');
 await p.evaluate(()=>{window.cues=[];speechSynthesis.speak=u=>cues.push(u.text)});
 await p.locator('.agenda-title').click();
 await click('Mes siguiente');
 assert.equal(await p.locator('.day-options .on').innerText(),'Entrenar');
 await click('Cerrar');
 await click('Revisar selección');
 await click('Empezar');
 assert.match(await p.evaluate(()=>cues.at(-1)),/Serie 1 de 3/);
 await p.locator('.coach-card summary').click();
 await click('Usar 25 lb × 12 reps en esta serie');
 assert.equal(await p.locator('#r0').inputValue(),'12');
 await click('Completar serie');
 await p.evaluate(()=>{restEnd=Date.now()+9700;drawRest();drawRest()});
 assert.equal(await p.evaluate(()=>cues.filter(t=>t.includes('Quedan')).length),1);
 await click('Saltar');
 assert.match(await p.evaluate(()=>cues.at(-1)),/Serie 2 de 3/);
 await click('Voz · Sí');
 const count=await p.evaluate(()=>cues.length);
 await click('Completar serie');
 await click('Saltar');
 assert.equal(await p.evaluate(()=>cues.length),count);
 await click('Pausar entrenamiento');
 await click('Inicio');
 for(const width of [320,375,430]){
   await p.setViewportSize({width,height:780});
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await p.locator('.agenda-title').click();
   assert.ok(await p.locator('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth));
   await click('Cerrar');
 }
 assert.deepEqual(errors,[]);
 console.log('OK',url,'calendario, persistencia, objetivo semanal, voz simulada, descanso y móvil');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
