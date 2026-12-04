// Focus/break state machine driven by end timestamps (ms), never by counting ticks,
// so the state stays correct after Safari throttles or suspends the page.
//
// Session shapes:
//   { phase: 'idle' }
//   { phase: 'focus', durationMs, endsAt }
//   { phase: 'focusPaused', durationMs, remainingMs }
//   { phase: 'break', durationMs, endsAt }

const MIN = 60 * 1000;

export function startFocus(session, settings, now) {
  if (session.phase !== 'idle') return session;
  const durationMs = settings.focusMinutes * MIN;
  return { phase: 'focus', durationMs, endsAt: now + durationMs };
}

export function pause(session, now) {
  if (session.phase !== 'focus') return session;
  return {
    phase: 'focusPaused',
    durationMs: session.durationMs,
    remainingMs: Math.max(0, session.endsAt - now),
  };
}

export function resume(session, now) {
  if (session.phase !== 'focusPaused') return session;
  return { phase: 'focus', durationMs: session.durationMs, endsAt: now + session.remainingMs };
}

export function restart(session) {
  if (session.phase !== 'focus' && session.phase !== 'focusPaused') return session;
  return { phase: 'idle' };
}

// Applies every period that has ended by `now`, in order.
// Returns the new session and the completion events that happened.
export function advance(session, settings, now) {
  const events = [];
  let s = session;
  if (s.phase === 'focus' && now >= s.endsAt) {
    const at = s.endsAt;
    events.push({ type: 'focusCompleted', at });
    const durationMs = settings.breakMinutes * MIN;
    s = { phase: 'break', durationMs, endsAt: at + durationMs };
  }
  if (s.phase === 'break' && now >= s.endsAt) {
    events.push({ type: 'breakCompleted', at: s.endsAt });
    s = { phase: 'idle' };
  }
  return { session: s, events };
}

function clamp01(x) {
  return Math.min(1, Math.max(0, x));
}

// Elapsed fraction of the current period, 0 at the start, 1 at the end.
export function progressFraction(session, now) {
  if (session.phase === 'focus' || session.phase === 'break') {
    return clamp01((session.durationMs - (session.endsAt - now)) / session.durationMs);
  }
  if (session.phase === 'focusPaused') {
    return clamp01((session.durationMs - session.remainingMs) / session.durationMs);
  }
  return 0;
}
