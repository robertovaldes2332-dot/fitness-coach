const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const today=Date.UTC(2026,11,20)/86400000;
const day=n=>new Date((today-n)*86400000).toISOString().slice(0,10);
function env(){
 const x={document:{addEventListener(){}},localDate:()=>day(0),state:{warmup:'',sessions:[]},eqStatus:{mancuernas:true},
   CAT:['hammer','db-curl','cable-curl','incline-curl','bench-press'].map(id=>({id,n:id,g:id==='bench-press'?'pecho':'biceps',eq:['mancuernas'],sets:3,reps:'10–12'}))};
 for(const f of ['coach','planner','adaptive','progress'])vm.runInNewContext(fs.readFileSync(f+'.js','utf8'),x);
 return x;
}
function session(age,...sets){
 return {date:day(age),exercises:[{id:'hammer',r:'10–12',sets:sets.map(([r,w,effort,done=true])=>({r,w,effort,done}))}]};
}
test('recuperación usa días locales, esfuerzo reciente y solo series realizadas',()=>{
 const x=env();
 x.state.sessions=[session(-1,[10,9,10]),session(0,[10,25,9,false]),session(2,[8,25,9]),session(3,[10,25,9]),session(7,[10,25,10])];
 const b=x.trainingSignals(x.state.sessions,today,id=>x.CAT.find(d=>d.id===id)).biceps;
 assert.deepEqual({...b},{week:2,age:2,last:1,hard:1});
 assert.deepEqual([...x.generateIds(60,'auto')].slice(0,1),['bench-press']);
 assert.equal(x.generateIds(60,'auto').length,2);
 assert.ok(!x.generateIds(60,'auto').includes('hammer'));
});
test('la pausa de hoy expira y respeta filtros temporales y equipos',()=>{
 const x=env();
 x.state.recovery={date:day(0),groups:['biceps']};
 assert.deepEqual([...x.generateIds(60,'auto')],['bench-press']);
 x.state.recovery.date=day(1);
 assert.equal(x.generateIds(60,'auto',['pecho']).length,3);
 x.eqStatus.mancuernas=false;
 assert.equal(x.generateIds(60,'auto').length,0);
});
test('tendencia separa semanas, omite series pendientes, tiempo y cardio en volumen y compara repeticiones exactas',()=>{
 const x=env();
 const a=session(0,[10,20,8],[8,30,''],[10,80,10,false]);
 a.exercises.push({id:'plank',r:'30 s',sets:[{r:30,w:100,done:true}]},{id:'bike',sets:[{r:15,done:true}]});
 const rows=x.trendBuckets([a,session(6,[10,25,6]),session(7,[10,15,7]),session(14,[10,50,8]),session(-1,[10,99,9])],today,2,id=>x.CAT.find(d=>d.id===id)||{g:id==='bike'?'cardio':'core',eq:['body']});
 assert.equal(rows[0].volume,150);
 assert.equal(rows[1].volume,690);
 assert.equal(rows[1].peak,25);
 assert.equal(rows[1].sets,4);
 assert.equal(rows[1].effort/rows[1].rated,7);
});
test('lunes de pecho y bíceps, martes rojo, miércoles amarillo, jueves verde',()=>{
 const x=env(),monday=dayNumberForTest('2026-12-14');
 function dayNumberForTest(date){return Date.parse(date)/86400000}
 x.state.sessions=[{date:'2026-12-14',exercises:['hammer','bench-press'].map(id=>({id,sets:[{done:true},{done:false}]}))}];
 for(const [n,color] of ['red','red','yellow','green'].entries()){
   const s=x.trainingSignals(x.state.sessions,monday+n,id=>x.CAT.find(e=>e.id===id));
   for(const g of ['biceps','pecho']){assert.equal(x.recoveryTone(s[g].age),color);assert.equal(s[g].last,1)}
   assert.equal(x.recoveryTone(s.espalda.age),'none');
 }
});
