// Una serie registrada cuenta como trabajo, aunque quede parte del ejercicio pendiente.
function statusOf(e) {
  const n = e.sets.filter(s => s.done).length;
  if (!n) return e.closed ? 'omitido' : 'pendiente';
  if (n === e.sets.length) return 'completo';
  return e.closed ? 'parcial' : 'en curso';
}
function syncExercise(e) {
  e.status = statusOf(e);
  e.done = ['completo', 'parcial'].includes(e.status);
}
function pendingExercise(e) {
  return ['pendiente', 'en curso'].includes(statusOf(e));
}
function currentIndex(session) {
  const i = session.cursor;
  if (Number.isInteger(i) && session.exercises[i]) return i;
  const next = session.exercises.findIndex(pendingExercise);
  return next < 0 ? session.exercises.length - 1 : next;
}
function pauseClock(session, now = Date.now()) {
  session.pausedAt ??= now;
}
function resumeClock(session, now = Date.now()) {
  if (session.pausedAt == null) return;
  session.pausedMs = (session.pausedMs || 0) + Math.max(0, now - session.pausedAt);
  delete session.pausedAt;
}
function sessionMinutes(session, now = Date.now()) {
  const elapsed = (session.pausedAt ?? now) - session.startedAt - (session.pausedMs || 0);
  return Math.max(1, Math.round(elapsed / 60000));
}
function normalizeSession(session) {
  for (const e of session.exercises) {
    if (e.cat === 'cardio' && !(Number(e.sets[0].r) > 0)) e.sets[0].done = false;
    syncExercise(e);
  }
  session.cursor = currentIndex(session);
}
function advanceWorkout() {
  const e = active.exercises[workoutIndex];
  if (pendingExercise(e)) {
    if (e.cat === 'cardio' && Number(e.sets[0].r) > 0) {
      if (!confirm('¿Guardar ' + e.sets[0].r + ' min de cardio manual?')) return;
      e.sets[0].done = true;
    } else {
      if (statusOf(e) === 'en curso' && !confirm('¿Cerrar este ejercicio solo con las series registradas?')) return;
      if (e.run && !confirm('¿Omitir el cardio y descartar el temporizador?')) return;
      delete e.run;
      e.closed = true;
    }
    syncExercise(e);
  }
  save();
  if (workoutIndex < active.exercises.length - 1) {
    workoutIndex++;
    renderWorkout();
    document.getElementById('workout').scrollTop = 0;
  } else finishSession();
}
function advanceText(e) {
  if (!pendingExercise(e)) return workoutIndex === active.exercises.length-1 ? 'Terminar' : 'Siguiente';
  if (e.cat === 'cardio') return Number(e.sets[0].r) > 0 ? 'Guardar minutos' : 'Omitir cardio';
  return statusOf(e) === 'en curso' ? 'Cerrar parcial' : 'Omitir';
}
function refreshAdvance() {
  document.getElementById('advance').textContent = advanceText(active.exercises[workoutIndex]);
}
function finishSession() {
  const recorded = active.exercises.filter(e => e.sets.some(s => s.done));
  if (!recorded.length) {
    toast('No hay actividad registrada. Puedes volver o descartar la sesión.');
    renderWorkout();
    return;
  }
  const pending = active.exercises.filter(pendingExercise);
  if (pending.length && !confirm('Quedan ' + pending.length + ' ejercicios pendientes. ¿Guardar solo el trabajo realizado?')) {
    workoutIndex = active.exercises.findIndex(pendingExercise);
    renderWorkout();
    return;
  }
  stopRest();
  letSleep();
  const finished = structuredClone(active);
  for (const e of finished.exercises) {
    delete e.run;
    if (pendingExercise(e)) e.closed = true;
    syncExercise(e);
  }
  finished.finished = true;
  finished.finishedAt = Date.now();
  finished.minutes = sessionMinutes(active, finished.finishedAt);
  state.sessions.push(finished);
  const sets = recorded.reduce((n,e) => n + e.sets.filter(s => s.done).length, 0);
  const {id,date,routine,minutes} = finished;
  state.history.unshift({id,date,routine,sets,minutes});
  for (const e of recorded.filter(e => e.cat === 'pesas')) {
    const weights = e.sets.filter(s => s.done).map(s => Number(s.w)).filter(n => n > 0);
    if (weights.length) (state.weights[e.n] ||= []).push({id,d:date,sets:weights});
  }
  const original = active;
  active = null;
  if (!save()) {
    active = original;
    state.sessions.pop();
    state.history.shift();
    for (const list of Object.values(state.weights)) {
      if (list.at(-1)?.id === id) list.pop();
    }
    return;
  }
  document.getElementById('workout').classList.add('hidden');
  go('history');
  toast('Sesión guardada');
}
