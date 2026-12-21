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
 const click=name=>p.getByRole('button',{name,exact:true}).click();
 const shot=async n=>{if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+n+'.png'})};
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await click('Historial');
 await p.locator('.trend-empty').waitFor();
 await click('Inicio');
 const stats=await p.evaluate(()=>{
   state.unit='lb';state.warmup='';
   const add=(ago,id,w,r,effort)=>{
     const d=new Date();d.setDate(d.getDate()-ago);
     const ex=makeExercise(id);ex.sets.forEach(s=>Object.assign(s,{r,w,effort,done:true}));syncExercise(ex);
     const date=localDate(d),sid='sample-'+state.sessions.length;
     state.sessions.push({id:sid,date,routine:'Ejemplo',exercises:[ex],minutes:15});
     state.history.unshift({id:sid,date,routine:'Ejemplo',sets:3,minutes:15});
   };
   [15,20,20,25,20,25,25,30].forEach((w,i)=>add((7-i)*7+1,'hammer',w,10,i===7?9:7));
   add(5,'db-squat',20,10,7);
   add(2,'pushup','',12,7);
   save();renderExplore();
   return [CAT.length,clipList().length,signalsToday().biceps.hard,todayIds.some(id=>byId(id).g==='biceps')];
 });
 assert.deepEqual(stats,[142,102,3,false]);
 await p.locator('.map-link').click();
 await p.locator('.region-grid button').filter({hasText:'Piernas'}).click();
 await click('Dar descanso hoy');
 await shot('map88');
 await click('Cerrar');
 assert.ok(await p.evaluate(()=>!todayIds.some(id=>byId(id).g==='piernas')));
 await p.context().setOffline(true);
 await p.reload({waitUntil:'domcontentloaded'});
 assert.deepEqual(await p.evaluate(()=>restingGroups()),['piernas']);
 await click('Historial');
 await p.getByRole('combobox',{name:'Filtrar tendencia por ejercicio'}).selectOption('hammer');
 await shot('trend88');
 assert.match(await p.locator('.trend-result').innerText(),/900 lb/);
 await click('Fuerza');
 assert.match(await p.locator('.trend-result').innerText(),/30 lb/);
 await p.locator('.trend-bars button').first().click();
 assert.match(await p.locator('.trend-result').innerText(),/15 lb/);
 await click('Esfuerzo');
 assert.match(await p.locator('.trend-result').innerText(),/9\/10/);
 await click('Series');
 await p.getByLabel('Semanas de tendencia').selectOption('12');
 assert.equal(await p.locator('.trend-bars button').count(),12);
 for(const width of [320,375,430]){
   await p.setViewportSize({width,height:780});
   assert.ok(await p.locator('#trends').evaluate(el=>el.scrollWidth<=el.clientWidth));
 }
 await click('Inicio');
 await p.locator('.map-link').click();
 await click('Volver a incluir');
 await click('Cerrar');
 assert.deepEqual(await p.evaluate(()=>restingGroups()),[]);
 assert.deepEqual(errors,[]);
 console.log('OK',url,'catálogo, adaptación, mapa, pausa, tendencias, móvil y sin conexión');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
