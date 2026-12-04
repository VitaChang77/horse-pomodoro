// Carrots: one per completed focus round, redeemed by the parent.
import { advance } from './session.js';
import { completeRound, rolloverState } from './progress.js';

export function awardCarrot(carrots) {
  return { balance: carrots.balance + 1 };
}

// Feeding is only a celebration animation; the balance never changes.
export function feed(carrots) {
  return carrots;
}

export function canRedeem(carrots, threshold) {
  return carrots.balance >= threshold;
}

export function rewardStatus(carrots, settings) {
  return {
    balance: carrots.balance,
    threshold: settings.redeemThreshold,
    redeemable: canRedeem(carrots, settings.redeemThreshold),
    rewardText: settings.rewardText,
  };
}

export function redeem(carrots, threshold) {
  if (!canRedeem(carrots, threshold)) return carrots;
  return { balance: carrots.balance - threshold };
}

// Advances the session to `now` and applies each completion to today's
// progress and the carrot balance. Returns the new state and the events.
export function tick(state, now) {
  const { session, events } = advance(state.session, state.settings, now);
  let { progress, carrots } = state;
  for (const event of events) {
    if (event.type === 'focusCompleted') {
      progress = completeRound(progress, new Date(event.at));
      carrots = awardCarrot(carrots);
    }
  }
  const next = rolloverState({ ...state, session, progress, carrots }, new Date(now));
  return { state: next, events };
}
