// Today's completed rounds, reset at local midnight. Carrots are not touched here.

function pad(n) {
  return String(n).padStart(2, '0');
}

export function localDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Resets roundsToday when the stored date is not today's local date.
export function rollover(progress, now) {
  const today = localDate(now);
  if (progress.date === today) return progress;
  return { date: today, roundsToday: 0 };
}

export function completeRound(progress, now) {
  const p = rollover(progress, now);
  return { date: p.date, roundsToday: p.roundsToday + 1 };
}

export function todayProgress(progress, dailyGoal, now) {
  const { roundsToday } = rollover(progress, now);
  return { roundsToday, dailyGoal, reached: roundsToday >= dailyGoal };
}

export function rolloverState(state, now) {
  const progress = rollover(state.progress, now);
  return progress === state.progress ? state : { ...state, progress };
}
