const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const exercise={id:'press',r:'10–12',sets:Array(3)};
const record=(day,options={})=>({date:'2026-12-'+day,id:'session'+day,exercises:[{id:'press',sets:Array.from({length:3},()=>({done:true,r:12,w:25,effort:8,...options}))}]});
function coach(sessions,e=exercise){
 const ctx={document:{addEventListener(){}},localDate:()=> '2026-12-20',state:{sessions},CAT:[{id:'press',eq:['mancuernas'],sets:3}]};
 vm.runInNewContext(fs.readFileSync('coach.js','utf8'),ctx);
 return ctx.suggestion(e);
}
test('dos días comparables permiten revisar la carga sin aumentarla automáticamente',()=>{
 const tip=coach([record(14),record(18)]);
 assert.match(tip.title,/siguiente peso/);
 assert.equal(tip.w,25);
 assert.equal(tip.r,null);
});
test('series duplicadas, sesiones parciales y cambios de peso no cuentan como dos referencias',()=>{
 const twice=record(18);twice.exercises.push(...twice.exercises);
 const partial=record(17);partial.exercises[0].status='parcial';
 for(const rows of [[twice],[partial,record(18)],[record(17,{w:24}),record(18)],[record(18),record(18)],[record(17,{effort:9}),record(18)]]){
   assert.doesNotMatch(coach(rows).title,/siguiente peso/);
 }
});
test('respeta el rango, los plazos y las modalidades',()=>{
 const row=record(17);row.exercises[0].sets[1].r=11;
 assert.equal(coach([row]).r,11);
 assert.equal(coach([record(18,{effort:9})]).r,null);
 assert.equal(coach([record(18,{effort:''})]).r,null);
 assert.equal(coach([row],{...exercise,r:'30 s'}),null);
 row.date='2026-09-01';
 assert.equal(coach([row]).w,'');
});
test('el entrenador solo compara series con la misma carga',()=>{
 const ctx={document:{addEventListener(){}},CAT:[{id:'press',eq:['mancuernas']}]};
 vm.runInNewContext(fs.readFileSync('coach.js','utf8'),ctx);
 const result=(w,r,effort)=>ctx.liveReview({...exercise,sets:[{done:true,w:25,r:12,effort:6},{done:true,w,r,effort}]})?.[0];
 assert.match(result(25,10,7),/Bajaron/);
 assert.match(result(25,11,8),/esfuerzo subió/);
 assert.equal(result(20,10,7),undefined);
 assert.match(result(20,9,7),/debajo/);
 assert.match(result(25,12,9),/Esfuerzo alto/);
});
