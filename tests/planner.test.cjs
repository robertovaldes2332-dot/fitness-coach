const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const api={document:{addEventListener(){}}};
for(const file of ['coach.js','planner.js'])vm.runInNewContext(fs.readFileSync(file,'utf8'),api);
test('7 días móviles, sin contar series pendientes, fechas futuras o cardio',()=>{
 const row=date=>({date,exercises:[{id:'legs',sets:[{done:true},{done:false}]},{id:'cardio',sets:[{done:true}]}]});
 const rows=['2026-01-31','2026-02-01','2026-02-07','2026-02-08'].map(row);
 const result=api.recentWork(rows,Date.UTC(2026,1,7)/86400000,id=>({g:id}));
 assert.equal(result.legs,2);
 assert.equal(result.cardio,undefined);
});
test('priorizar menos series, luego fecha, respetar exclusiones temporales',()=>{
 const groups=['a','b','c','d'];
 assert.deepEqual(api.rankGroups(groups,{a:6,b:3,c:3},{a:0,b:2,c:1,d:0},['d']),['c','b','a']);
 assert.equal(api.timeBudget(45,true),34);
 assert.equal(api.timeBudget(45,false),45);
});
