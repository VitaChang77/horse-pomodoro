// "告訴媽媽！": after today's goal is met, open Messages with a prefilled text.
// The page cannot send the message itself; the child taps send in Messages.
import { validateField } from './settings.js';

export function buildMessage(horseName, roundsToday) {
  return `我和${horseName}今天完成 ${roundsToday} 輪，拿到 ${roundsToday} 根紅蘿蔔 🥕`;
}

// Returns one of:
//   { kind: 'hidden' }                  goal not met yet
//   { kind: 'needsRecipient' }          goal met, no usable recipient
//   { kind: 'link', href, message }     goal met, sms link ready
export function reportState({ roundsToday, dailyGoal, recipient, horseName }) {
  if (roundsToday < dailyGoal) return { kind: 'hidden' };
  const checked = validateField('recipient', recipient);
  if (!checked.ok || checked.value === '') return { kind: 'needsRecipient' };
  const message = buildMessage(horseName, roundsToday);
  return { kind: 'link', href: `sms:${checked.value}&body=${encodeURIComponent(message)}`, message };
}
