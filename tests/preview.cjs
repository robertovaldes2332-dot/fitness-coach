const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try {
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'light'});
 const errors=[];
 page.on('pageerror',err=>{errors.push(err);console.error(err)});
 page.setDefaultTimeout(3500);
 const click=name=>page.getByRole('button',{name,exact:true}).click();
 const shot=async name=>{if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+name+'.png'})};
 await page.goto(pathToFileURL(process.argv[2]||'../outputs/Mi-Coach-V8.html').href,{waitUntil:'domcontentloaded'});
 await page.getByLabel('Apariencia').selectOption('dark');
 await page.reload({waitUntil:'domcontentloaded'});
 assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
 await page.getByText('Plan flexible de la semana').click();
 assert.equal(await page.locator('.week-preview li').count(),3);
 await shot('noche');
 await click('Personalizar');
 await click('Baja · 34 min');
 await page.locator('#omitGroups summary').click();
 await page.locator('#omitGroups').getByText('Piernas',{exact:true}).click();
 await shot('personalizar');
 await click('Crear entreno');
 const ids=await page.evaluate(()=>JSON.parse(localStorage.getItem('preview-v82-fitcoach-v3-selection')));
 assert.ok(ids.length);
 assert.ok(await page.evaluate(()=>selected.every(id=>byId(id).g!=='piernas')&&planMinutes(selected)<=34));
 assert.equal(await page.evaluate(()=>localStorage.getItem('fitcoach')),null);
 await click('Empezar');
 await click('Omitir cardio');
 await page.waitForFunction(()=>document.querySelector('#workout video')||document.querySelector('.demo.failed')||document.querySelector('.demo img')?.naturalWidth>0,null,{timeout:10000});
 await shot('serie-oscura');
 for(const width of [320,375,430]){
   await page.setViewportSize({width,height:780});
   assert.ok(await page.locator('#workout').evaluate(el=>el.scrollWidth<=el.clientWidth));
 }
 await click('Pausar entrenamiento');
 await page.getByLabel('Apariencia').selectOption('auto');
 await page.emulateMedia({colorScheme:'light'});
 assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
 assert.deepEqual(errors,[]);
 console.log('OK: vista independiente, tema, semana, energía, exclusión y anchos móviles');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
