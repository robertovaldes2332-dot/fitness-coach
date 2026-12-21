const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const url=process.argv[2]||'http://127.0.0.1:47863/fitness-coach-beta/';
 const errors=[];
 const open=async()=>{
   const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark'});
   p.setDefaultTimeout(8000);
   p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
   p.on('dialog',d=>d.accept());
   await p.goto(url,{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
   return p;
 };
 let p=await open();
 const click=name=>p.getByRole('button',{name,exact:true}).click();
 const shot=async n=>{if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+n+'.png'})};
 await shot('start92');
 await p.locator('.coach-brief').click();
 await p.locator('.brief-row').first().waitFor();
 await p.getByRole('button',{name:'20 min',exact:true}).click();
 assert.ok(parseInt(await p.locator('.briefing h2').innerText())<=20);
 await shot('brief92');
 await click('Cerrar');
 await click('Mi perfil');
 await p.getByLabel('Nombre o apodo').fill('Alex');
 await p.getByLabel('Experiencia').selectOption('new');
 await p.getByLabel('Unidad de peso').selectOption('kg');
 await p.getByLabel('Priorizar ejercicios con video').check();
 await shot('profile91');
 await click('Guardar perfil');
 await p.reload({waitUntil:'domcontentloaded'});
 assert.equal(await p.evaluate(()=>state.profile.name),'Alex');
 await p.evaluate(()=>{
   window.cues=[];
   speechSynthesis.getVoices=()=>[{voiceURI:'es-test',name:'Ejemplo',lang:'es-MX',localService:true}];
   window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
   speechSynthesis.speak=u=>cues.push([u.text,u.voice?.name]);
 });
 await click('Entrenador por voz');
 await p.locator('#voicePicker').selectOption('es-test');
 await click('Probar voz');
 assert.equal(await p.evaluate(()=>cues.at(-1)[1]),'Ejemplo');
 await p.evaluate(()=>detail.close());
 await p.evaluate(()=>{state.warmup='';state.gymMode=true;selected=['rope-hammer'];startDraft()});
 await click('Inmersivo');
 await p.waitForFunction(()=>document.querySelector('#workout video')?.currentTime>.25);
 await shot('immersive91');
 await click('Repetir demostración');
 await click('Fotos');
 await click('Volver al video');
 await click('Toma 1/2 ↻');
 await click('Cámara lenta');
 assert.equal(await p.locator('#workout video').evaluate(v=>v.playbackRate),.5);
 for(const [width,height] of [[320,680],[844,390],[390,844]]){
   await p.setViewportSize({width,height});
   assert.ok(await p.locator('#workout').evaluate(el=>el.scrollWidth<=el.clientWidth));
   if(width===844)await shot('landscape91');
 }
 await p.evaluate(()=>{active.exercises[0].sets.forEach(s=>Object.assign(s,{done:true,w:25,r:12,effort:7}));finishSession()});
 await click('Cerrar');
 const key='synthetic-demo-key';
 async function copies(){
   await click('Mi perfil');await click('Sincronizar y respaldar ›');
   await p.locator('#backupPass').fill(key);
 }
 await copies();
 await p.getByText('Copias automáticas locales').click();
 await p.locator('#restorePoints button').first().waitFor();
 await shot('backup91');
 await p.evaluate(()=>{state.sessions=[];save()});
 await p.locator('#restorePoints button').first().click();
 await p.getByText(/1 sesión nueva/).waitFor();
 assert.equal(await p.evaluate(()=>state.sessions.length),1);
 assert.equal(await p.evaluate(async()=>{
   for(let i=1;i<=4;i++)await snapshotStore({time:Date.now()+100*i,data:state});
   return (await snapshotStore()).length;
 }),3);
 const downloading=p.waitForEvent('download');
 await click('Descargar copia cifrada');
 const download=await downloading;
 const path=await download.path();
 const raw=require('node:fs').readFileSync(path,'utf8');
 assert.ok(!raw.includes('Alex')&&!raw.includes('rope-hammer'));
 const a=p;
 p=await open();await copies();
 const attach=async()=>p.locator('#sealedFile').setInputFiles({name:'coach.json',mimeType:'application/json',buffer:Buffer.from(raw)});
 await p.locator('#backupPass').fill('wrong-passphrase');
 await attach();await p.getByText(/clave es incorrecta/).waitFor();
 assert.equal(await p.evaluate(()=>state.sessions.length),0);
 await p.locator('#backupPass').fill(key);await p.locator('#restoreOptions').check();
 await attach();await p.getByText(/1 sesión nueva/).waitFor();
 assert.deepEqual(await p.evaluate(()=>[state.profile.name,state.unit,state.sessions.length]),['Alex','kg',1]);
 await attach();await p.getByText(/0 sesiones nuevas/).waitFor();
 assert.equal(await p.evaluate(()=>state.sessions.length),1);
 let remote='',version=0,conflict=false;
 async function dav(tab){
   const intercept=()=>{
     const normal=window.fetch;
     window.fetch=async(url,opts)=>{
       if(url.hostname!=='dav.invalid')return normal(url,opts);
       const r=await window.mockDav({method:opts.method,headers:opts.headers,body:opts.body});
       return new Response(r.body||null,{status:r.status,headers:r.headers});
     };
   };
   await tab.addInitScript(intercept);await tab.evaluate(intercept);
   await tab.exposeFunction('mockDav',req=>{
     if(req.method!=='PUT')return remote?{status:200,body:remote,headers:{ETag:'"'+version+'"'}}:{status:404};
     if(conflict)return{status:412};
     if(remote)assert.equal(req.headers['If-Match'],'"'+version+'"');
     else assert.equal(req.headers['If-None-Match'],'*');
     remote=req.body;version++;return {status:201};
   });
   await tab.getByText('Sincronizar historial con WebDAV').click();
   await tab.locator('#davUrl').fill('https://dav.invalid/demo.json');
   await tab.locator('#davUser').fill('test');
   await tab.locator('#davPass').fill('mock');
 }
 await dav(a);await dav(p);
 await a.evaluate(()=>{state.sessions.push({...structuredClone(state.sessions[0]),id:'sample-two'});save()});
 await a.getByText('Sincronizar ahora',{exact:true}).click();await a.getByText(/Sincronización completa/).waitFor();
 assert.ok(!remote.includes('sample-two'));
 await click('Sincronizar ahora');await p.getByText(/Sincronización completa/).waitFor();
 assert.equal(await p.evaluate(()=>state.sessions.length),2);
 conflict=true;
 await click('Sincronizar ahora');await p.getByText(/Otro dispositivo cambió/).waitFor();
 conflict=false;
 await p.locator('#autoDav').check();await click('Sincronizar ahora');
 await p.locator('#cloudStatus').getByText(/Última sincronización/).waitFor();
 assert.equal(await p.evaluate(async()=>(await deviceCloud()).key.extractable),false);
 assert.ok(!await p.evaluate(()=>JSON.stringify(localStorage).includes('synthetic-demo-key')));
 await p.context().setOffline(true);
 const start=version;
 await p.evaluate(()=>{state.sessions.push({...structuredClone(state.sessions[0]),id:'offline-three'});save()});
 await p.waitForTimeout(900);assert.equal(version,start);
 await p.context().setOffline(false);
 await p.waitForFunction(()=>!cloudRunning&&cloudMessage.startsWith('Última'));
 assert.ok(version>start);
 await a.getByText('Sincronizar ahora',{exact:true}).click();
 await a.waitForFunction(()=>state.sessions.length===3&&!backupBusy);
 await a.evaluate(()=>{state.sessions.push({...structuredClone(state.sessions[0]),id:'remote-four'});save()});
 await a.getByText('Sincronizar ahora',{exact:true}).click();
 await a.waitForFunction(()=>!backupBusy);
 await p.reload({waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>state.sessions.length===4&&!cloudRunning);
 await copies();await click('Desconectar y borrar claves');
 assert.equal(await p.evaluate(async()=>!!(await deviceCloud())),false);
 assert.deepEqual(errors,[]);
 console.log('OK',url,'perfil, inmersión, copias locales, clave inválida, fusión y WebDAV simulado con conflicto');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
