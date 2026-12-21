const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark'});
 p.setDefaultTimeout(6000);
 const errors=[];p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 await p.goto(process.argv[2]||'http://127.0.0.1:47863/fitness-coach-beta/',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await p.evaluate(()=>{
  for(const [age,ids] of [[1,['hammer','bench-press']],[2,['goblet','shrug']],[4,['one-row','plank','floor-bridge']]]){
    state.sessions.push({date:isoDay(todayNumber()-age),id:'demo'+age,exercises:ids.map(id=>{const e=makeExercise(id);e.sets.forEach(s=>s.done=true);return e})});
  }
  save();renderExplore();
 });
 const map=p.locator('#bodyOverview');
 const tone=g=>map.locator('[data-group="'+g+'"]').first().getAttribute('data-tone');
 assert.equal(await tone('pecho'),'red');
 assert.equal(await tone('biceps'),'red');
 assert.equal(await tone('piernas'),'yellow');
 assert.equal(await tone('core'),'green');
 assert.equal(await tone('triceps'),'none');
 if(process.env.SHOTS)await map.screenshot({path:process.env.SHOTS+'/map96.png'});
 for(const [i,color] of [[1,'yellow'],[2,'green'],[0,'red']]){
   await map.locator('.map-dates button').nth(i).click();assert.equal(await tone('pecho'),color);
 }
 await map.locator('.green-plan').click();
 assert.ok(await p.evaluate(()=>{const ids=draftIds();return ids.length>0&&ids.every(id=>['espalda','core','gluteos'].includes(byId(id).g))}));
 await p.getByRole('button',{name:'Cerrar',exact:true}).click();
 await map.locator('[data-group="pecho"]').first().click();
 assert.match(await p.locator('.recovery h3').innerText(),/Pecho · Ayer/);
 await p.getByText('Ver ejercicios de pecho',{exact:true}).click();
 assert.equal(await p.evaluate(()=>group),'pecho');
 for(const width of [320,390,430]){
   await p.setViewportSize({width,height:780});
   assert.ok(await map.evaluate(m=>m.scrollWidth<=m.clientWidth));
 }
 assert.deepEqual(errors,[]);console.log('OK · mapa, proyección, detalle, catálogo y anchos móviles');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
