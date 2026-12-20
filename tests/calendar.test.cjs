const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const day=iso=>Date.parse(iso+'T00:00:00Z')/86400000;
function setup(){
 const env={document:{addEventListener(){}},localDate:()=> '2027-01-04',state:{sessions:[],history:[],unit:'lb'},
  CAT:[{id:'curl',g:'biceps',eq:['mancuernas'],reps:'10–12',sets:3}],
  displayWeight:w=>w,restingGroups:()=>[],reducedDay:()=>false};
 for(const file of ['coach','calendar'])vm.runInNewContext(fs.readFileSync(file+'.js','utf8'),env);
 return Object.assign(env,vm.runInNewContext('({mondayOf,isoDay})',env));
}
function record(date,r,effort=7,w=20){
 return {date,exercises:[{id:'curl',r:'10–12',sets:Array.from({length:3},()=>({r,w,effort,done:true}))}]};
}
test('semanas de lunes a domingo y meses bisiestos',()=>{
 const x=setup();
 assert.equal(x.mondayOf(day('2027-01-03')),day('2026-12-28'));
 assert.equal(x.mondayOf(day('2027-01-04')),day('2027-01-04'));
 assert.equal(x.monthStart(day('2028-02-12'),1)-x.monthStart(day('2028-02-12')),29);
 assert.equal(x.isoDay(x.monthStart(day('2027-01-01'),-1)),'2026-12-01');
});
test('compara solo dos semanas cerradas, incluso al cambiar el año',()=>{
 const x=setup();
 x.state.sessions=[record('2026-12-21',10),record('2027-01-03',11)];
 const weekly=x.weeklyReview(x.state.sessions,day('2027-01-04'));
 assert.equal(weekly[0].target,12);
 const suggestion=x.suggestion({id:'curl',r:'10–12'});
 assert.equal(suggestion.w,20);
 assert.equal(suggestion.r,12);
 assert.match(suggestion.title,/semanal/);
});
test('descanso, carga variable, esfuerzo alto, series parciales o un registro posterior frenan la propuesta',()=>{
 const x=setup();
 const base=record('2026-12-22',10),last=record('2026-12-30',11);
 const partial=record('2026-12-30',11);partial.exercises[0].sets[1].done=false;
 const target=rows=>x.weeklyReview(rows,day('2027-01-04'))[0].target;
 for(const rows of [[last],[base,partial],[base,record('2026-12-30',11,9)],[base,record('2026-12-30',11,6,25)],[base,last,record('2027-01-04',12)],[base,record('2026-12-30',11,'')]]){
   assert.equal(target(rows),null);
 }
 x.reducedDay=()=>true;
 assert.equal(target([base,last]),null);
 x.reducedDay=()=>false;x.restingGroups=()=>['biceps'];
 assert.equal(target([base,last]),null);
});
