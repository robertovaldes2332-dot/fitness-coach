const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const url=process.argv[2]||'http://127.0.0.1:47863/fitness-coach-beta/';
 const errors=[];
 let stored,version=0,aiCalls=0;
 async function open(){
   const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark'});
   p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
   p.on('dialog',d=>d.accept());
   p.setDefaultTimeout(12000);
   await p.route('https://api.github.com/**',async route=>{
     const req=route.request(),path=new URL(req.url()).pathname;
     let body;
     if(path==='/user')body={login:'test',id:1};
     else if(path==='/repos/test/fitness-coach-cloud')body={owner:{id:1},private:true};
     else if(path==='/repos/test/fitness-coach-cloud/contents/historial.cifrado.json'){
       if(req.method()==='PUT'){
         const data=req.postDataJSON();assert.equal(data.sha,stored?.sha);
         stored={sha:String(++version),content:data.content,encoding:'base64',type:'file'};
       }
       body=stored;
     }else throw Error('Unexpected path '+path);
     await route.fulfill({status:body?200:404,json:body||{}});
   });
   await p.route('https://router.huggingface.co/**',async route=>{
     const req=route.request();
     assert.ok(!req.postData().includes('AlexSecret'));
     assert.ok(!req.postData().includes('github_pat'));
     if(++aiCalls===1)await route.fulfill({json:{choices:[{message:{content:'Respuesta simulada <img id="unsafe">'}}]}});
     else await route.fulfill({status:429,json:{}});
   });
   await p.goto(url,{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
   return p;
 }
 const click=(p,name)=>p.getByRole('button',{name,exact:true}).click();
 const shot=async(p,n)=>{if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+n+'.png'})};
 async function connect(p){
   await click(p,'Mi perfil');await click(p,'Sincronizar y respaldar ›');
   await p.locator('#backupPass').fill('test-copy-123456');
   await p.locator('#gitSetup summary').click();
   await p.locator('#gitToken').fill('github_pat_test');
   await click(p,'Conectar y sincronizar');
   await p.getByText(/historial sincronizado con test/).waitFor();
   await p.locator('#cloudPersonal').check();
   await p.evaluate(()=>runCloud());
 }
 const a=await open(),b=await open();
 await a.evaluate(()=>{state.profile={name:'AlexSecret',level:'regular',goal:'strength',film:true};state.unit='kg';state.course={id:'sample',weeks:6,goal:'fitness'};save()});
 await connect(a);
 assert.ok(!Buffer.from(stored.content,'base64').toString().includes('AlexSecret'));
 await connect(b);
 assert.deepEqual(await b.evaluate(()=>[state.profile.name,state.unit,state.course.weeks]),['AlexSecret','kg',6]);
 await b.evaluate(async()=>{state.duration=30;save();await runCloud()});
 await a.evaluate(async()=>{state.weekGoal=4;save();await runCloud()});
 assert.deepEqual(await a.evaluate(()=>[state.duration,state.weekGoal]),[30,4]);
 await b.evaluate(async()=>{delete state.course;save();await runCloud()});
 await a.evaluate(()=>runCloud());assert.equal(await a.evaluate(()=>!!state.course),false);
 await b.evaluate(async()=>{state.duration=45;save();await runCloud()});
 await a.evaluate(async()=>{state.duration=60;save();await runCloud()});
 assert.match(await a.evaluate(()=>cloudMessage),/dos versiones/);
 assert.equal(await a.evaluate(()=>state.duration),60);
 await click(a,'Cerrar');await click(a,'Hablar con Coach');
 await a.locator('.ai-config summary').click();
 await shot(a,'config94');
 await a.locator('#aiToken').fill('hf_test123456789');
 await click(a,'Aceptar y activar IA');
 await a.getByLabel('Mensaje para Coach').fill('¿Cómo distribuyo mi próxima sesión?');
 await click(a,'Enviar mensaje');await a.getByText(/Respuesta simulada/).waitFor();
 assert.equal(await a.locator('#unsafe').count(),0);
 assert.ok(!await a.evaluate(()=>JSON.stringify(localStorage).includes('hf_test')));
 await click(a,'¿Cómo voy esta semana?');await a.getByText(/IA no disponible/).waitFor();
 await click(a,'Cerrar');
 await a.evaluate(()=>{state.warmup='';state.gymMode=true;selected=['bar-curl'];eqStatus.barbell=true;startDraft()});
 await a.locator('#workout .expand-film').click();
 await a.waitForFunction(()=>document.querySelector('#cinema video')?.currentTime>.1);
 await a.setViewportSize({width:844,height:390});
 await a.locator('#cinema [data-cmd=angle]').click();
 await a.locator('#cinema [data-cmd=speed]').click();
 await a.waitForFunction(()=>document.querySelector('#cinema video')?.currentTime>.3);
 assert.equal(await a.locator('#cinema video').evaluate(v=>v.playbackRate),.5);
 await shot(a,'full94');
 await a.locator('#cinema .screen-set').click();
 await a.waitForFunction(()=>active.exercises[0].sets[0].done);
 assert.deepEqual(errors,[]);
 console.log('OK · IA simulada, privacidad, cuota, pantalla completa, perfil y programa entre navegadores, conflictos y fin de programa');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
