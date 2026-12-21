const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const url=process.argv[2]||'http://127.0.0.1:47863/fitness-coach-beta/';
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark'});
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e)});
 p.on('dialog',d=>d.accept());
 p.setDefaultTimeout(6500);
 const click=name=>p.getByRole('button',{name,exact:true}).click();
 const shot=async n=>{if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+n+'.png'})};
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
 let stored,privateRepo=false;
 await p.route('https://api.github.com/**',async route=>{
   const req=route.request(),path=new URL(req.url()).pathname;
   let body;
   if(path==='/user')body={login:'test',id:1};
   else if(path==='/repos/test/fitness-coach-cloud')body={owner:{id:1},private:privateRepo};
   else if(path==='/repos/test/fitness-coach-cloud/contents/historial.cifrado.json'){
     if(req.method()==='PUT'){
       const data=req.postDataJSON();
       assert.equal(data.sha,stored?.sha);
       stored={sha:'demo',content:data.content,encoding:'base64',type:'file'};
     }
     body=stored;
   }else throw Error('Unexpected path '+path);
   await route.fulfill({status:body?200:404,json:body||{}});
 });
 await click('Mi perfil');await click('Sincronizar y respaldar ›');
 await p.locator('#backupPass').fill('test-copy-123456');
 await p.locator('#gitSetup summary').click();
 await p.locator('#gitToken').fill('github_pat_test');
 await click('Conectar y sincronizar');
 await p.getByText(/Se requiere un repositorio propio/).waitFor();
 assert.ok(!stored);privateRepo=true;
 await click('Conectar y sincronizar');
 await p.getByText(/historial sincronizado con test/).waitFor();
 assert.ok(stored);assert.ok(!JSON.stringify(await p.evaluate(()=>localStorage)).includes('github_pat_test'));
 await click('Desconectar y borrar claves');await click('Cerrar');
 await p.context().setOffline(true);
 await click('Hablar con Coach');
 await p.getByLabel('Mensaje para Coach').fill('Tengo 25 minutos, ayer entrené piernas y las poleas están ocupadas');
 await click('Enviar mensaje');
 assert.ok(await p.evaluate(()=>talk.prefs.minutes===25&&talk.ids.length&&talk.ids.every(id=>!['piernas','gluteos'].includes(byId(id).g)&&!byId(id).eq.includes('poleas'))));
 await click('Solo mancuernas');
 assert.ok(await p.evaluate(()=>talk.ids.length&&talk.ids.every(id=>byId(id).eq.every(k=>k==='mancuernas')&&!['piernas','gluteos'].includes(byId(id).g))));
 await shot('chat93');await click('Revisar rutina');
 assert.ok(await p.evaluate(()=>selected.length&&!warmupFor(selected)&&planMinutes(selected)<=25));
 await click('Cerrar');
 await p.context().setOffline(false);
 await p.evaluate(()=>{state.gymMode=true;state.immersive=true;selected=['machine-row'];eqStatus.rowSeat=true;startDraft()});
 await p.waitForFunction(()=>document.querySelector('#workout video')?.currentTime>.15);
 await shot('workout93');
 await click('Consultar a Coach');await click('¿Cómo lo hago?');
 assert.ok((await p.locator('#thread').innerText()).includes('agarres'));
 await click('Cerrar');
 for(const [width,height] of [[320,700],[844,390],[390,844]]){
   await p.setViewportSize({width,height});
   assert.ok(await p.locator('#workout').evaluate(el=>el.scrollWidth<=el.clientWidth));
   if(width===844)await shot('side93');
 }
 assert.deepEqual(errors,[]);
 console.log('OK · chat offline, contexto, selección y técnica, GitHub privado simulado y rechazo de repositorio público');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
