const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const api = {};
vm.runInNewContext(fs.readFileSync('session.js','utf8'),api);
const exercise = () => ({cat:'pesas',sets:[{done:true},{done:false},{done:false}],done:true});
test('una serie de tres no completa el ejercicio',()=>{
  const e=exercise();
  api.syncExercise(e);
  assert.equal(e.done,false);
  assert.equal(e.status,'en curso');
  e.closed=true;
  api.syncExercise(e);
  assert.equal(e.status,'parcial');
  e.sets.forEach(s=>s.done=true);
  assert.equal(api.statusOf(e),'completo');
});
test('cardio antiguo vacío y posición de una sesión v7',()=>{
  const c={cat:'cardio',done:true,sets:[{done:true,r:''}]};
  const session={exercises:[c,exercise()]};
  api.normalizeSession(session);
  assert.equal(c.done,false);
  assert.equal(session.cursor,0);
  c.closed=true;
  assert.equal(api.statusOf(c),'omitido');
  delete session.cursor;
  assert.equal(api.currentIndex(session),1);
  session.cursor=0;
  assert.equal(api.currentIndex(session),0);
});
test('una pausa larga y varias salidas no inflan los minutos',()=>{
  const s={startedAt:0};
  api.pauseClock(s,120000);
  api.pauseClock(s,180000);
  api.resumeClock(s,3720000);
  api.resumeClock(s,3730000);
  assert.equal(api.sessionMinutes(s,3780000),3);
});
test('cargas variables o sin esfuerzo no generan incrementos',()=>{
 const env={document:{addEventListener(){}},state:{sessions:[]},CAT:[{id:'press',eq:['mancuernas'],sets:3}]};
 vm.runInNewContext(fs.readFileSync('coach.js','utf8'),env);
 const tip=(weights,effort)=>env.suggestion({id:'press',r:'10–12'},{sets:weights.map(w=>({done:true,r:12,w,effort}))});
 assert.equal(tip([15,20,25],'').w,'');
 assert.equal(tip([25,25,25],'').w,25);
 assert.equal(tip([25,25,25],10).w,25);
});
