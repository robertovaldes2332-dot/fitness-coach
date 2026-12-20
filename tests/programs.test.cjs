const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
function setup(){
  const ctx={document:{addEventListener(){}},state:{sessions:[]},localDate:()=> '2026-12-21',CAT:[{id:'db',g:'biceps',eq:['mancuernas'],reps:'10–12'},{id:'bike',g:'cardio',eq:[]}]};
  for(const name of ['coach','planner','programs'])vm.runInNewContext(fs.readFileSync(name+'.js','utf8'),ctx);
  return ctx;
}
test('los nueve programas se completan en orden sin duplicar ni saltar sesiones',()=>{
 const x=setup();
 for(const goal of ['strength','muscle','fitness'])for(const weeks of [4,6,8]){
   const plan={goal,weeks,id:'a'},sessions=[{course:{id:'b',complete:true,step:0}},{course:{id:'a',complete:false,step:0}}];
   for(let i=0;i<3*weeks;i++){
     const p=x.programStep(plan,sessions);
     assert.equal(p.step,i);
     assert.equal(p.week,Math.floor(i/3)+1);
     assert.equal(p.finished,false);
     const session={course:{id:'a',complete:true,step:i}};
     sessions.push(session,session);
   }
   assert.equal(x.programStep(plan,sessions).finished,true);
 }
});
test('la evaluación se aplica una vez y caduca al cambiar la fecha',()=>{
 const x=setup(),plan={goal:'strength',weeks:4,id:'a'};
 x.state.checkIn={date:'2026-12-21',energy:0,fatigue:2,sleep:0};
 assert.equal(x.programStep(plan).minutes,26);
 x.state.checkIn.date='2026-12-20';
 assert.equal(x.programStep(plan).minutes,35);
});
test('cardio solo y series parciales no avanzan el programa',()=>{
 const x=setup(),bike={id:'bike',sets:[{done:true}]},db={id:'db',sets:[{done:true},{done:false}]};
 assert.equal(x.courseCompleted({exercises:[bike]}),false);
 assert.equal(x.courseCompleted({exercises:[bike,db]}),false);
 db.sets[1].done=true;bike.sets[0].done=false;
 assert.equal(x.courseCompleted({exercises:[bike,db]}),true);
});
test('el resumen compara máximos previos a igual peso sin contar pendientes',()=>{
 const x=setup(),session=(w,r)=>({exercises:[{id:'db',sets:[{done:true,w,r},{done:false,w,r:50}]}]});
 const current=session(15,12);
 assert.equal(x.sessionRecords(current,[]).length,0);
 assert.equal(x.sessionRecords(current,[session(10,8)]).length,0);
 assert.equal(x.sessionRecords(current,[session(15,12)]).length,0);
 assert.equal(x.sessionRecords(current,[session(15,11),session(15,9)])[0].before,11);
});
