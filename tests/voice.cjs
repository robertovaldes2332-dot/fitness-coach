const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark'});
 const errors=[];p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 p.setDefaultTimeout(8000);
 const click=name=>p.getByRole('button',{name,exact:true}).click();
 const shot=async n=>{if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+n+'.png'})};
 await p.goto(process.argv[2]||'http://127.0.0.1:47863/fitness-coach-beta/',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await p.evaluate(()=>{
   window.SpeechRecognition=class{start(){window.rec=this}abort(){}};
   window.dictation=text=>rec.onresult({results:[[{transcript:text}]]});
   window.spoken=[];speechSynthesis.speak=u=>spoken.push(u.text);
 });
 await click('Mi perfil');await click('Configurar nube e IA');await shot('setup95');
 await click('Configurar GitHub');
 await p.locator('#backupPass').fill('synthetic-demo');await p.locator('#gitToken').waitFor();
 assert.equal(await p.locator('#davUrl').isVisible(),false);
 await click('Cerrar');await click('Mi perfil');await click('Configurar nube e IA');await click('Configurar IA');
 await p.locator('#aiToken').waitFor();await click('Cerrar');
 await click('Hablar con Coach');await click('Leer respuestas');await click('Dictar');
 await p.evaluate(()=>dictation('¿Cómo voy esta semana?'));await click('Enviar mensaje');
 assert.match(await p.evaluate(()=>spoken.at(-1)),/semana/);await click('Cerrar');
 await p.evaluate(()=>{state.warmup='';state.unit='lb';state.gymMode=true;selected=['hammer','goblet'];startDraft()});
 await click('Registrar por voz');await click('Iniciar micrófono');
 await p.evaluate(()=>dictation('Hice doce repeticiones con treinta y cinco libras y esfuerzo de ocho'));
 await shot('voice95');
 assert.equal(await p.locator('#confirmSet').isEnabled(),true);
 assert.equal(await p.evaluate(()=>active.exercises[0].sets[0].done),false);
 await click('Confirmar serie');
 assert.deepEqual(await p.evaluate(()=>active.exercises[0].sets.map(s=>[s.done,s.w,s.r,s.effort])[0]),[true,35,12,8]);
 await p.locator('#restTime').waitFor();await click('Ejercicio siguiente');
 await p.waitForFunction(()=>document.querySelector('#rest video')?.currentTime>.2);
 await shot('rest95');
 await p.setViewportSize({width:844,height:390});await shot('land95');
 await click('Saltar');await click('Registrar por voz');await p.locator('#spokenSet').fill('88 repeticiones 2 kilos esfuerzo 12');
 assert.equal(await p.locator('#confirmSet').isEnabled(),false);
 await p.locator('#spokenSet').fill('10 reps con 12,5 kilos esfuerzo 7');
 assert.match(await p.locator('#setReview').innerText(),/27.6 lb/);
 await click('Cerrar');assert.equal(await p.evaluate(()=>active.exercises[0].sets.filter(s=>s.done).length),1);
 assert.deepEqual(errors,[]);console.log('OK · micrófono y voz simulados, confirmación, conversión, rechazo, descanso y configuración');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
