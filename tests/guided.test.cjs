const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const api={};
for (const file of ['session.js','guided.js'])vm.runInNewContext(fs.readFileSync(file,'utf8'),api);
function track(mode,sizes){
 const session={mode,exercises:sizes.map(n=>({cat:'pesas',sets:Array.from({length:n},()=>({done:false}))}))};
 const order=[],rest=[];
 let index=0;
 while(order.length<30){
   order.push(index);
   session.exercises[index].sets.find(s=>!s.done).done=true;
   const step=api.nextStep(session,index);
   if(!step)break;
   if(step.rest)rest.push(order.length);
   index=step.index;
 }
 return {order,rest};
}
test('superseries con distinta duración y ejercicio sin pareja',()=>{
 assert.deepEqual(track('pair',[2,3,2]),{order:[0,1,0,1,1,2,2],rest:[2,4,5,6]});
});
test('circuito sin repetir series terminadas',()=>{
 assert.deepEqual(track('circuit',[2,1,2]),{order:[0,1,2,0,2],rest:[3]});
});
test('series normales y cardio separados',()=>{
 assert.deepEqual(track('classic',[2,2]),{order:[0,0,1,1],rest:[1,2,3]});
 assert.equal(api.strengthBlocks([{cat:'cardio'},{cat:'pesas'},{cat:'pesas'}],'circuit').length,2);
});
test('la siguiente serie ignora ejercicios ya cerrados al volver hacia atrás',()=>{
 const session={mode:'classic',exercises:[{sets:[{done:true}]},{closed:true,sets:[{done:false}]},{sets:[{done:false}]}]};
 assert.equal(api.nextStep(session,0).index,2);
 session.exercises[2].closed=true;
 assert.equal(api.nextStep(session,0),null);
});
