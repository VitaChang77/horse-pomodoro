// Parent screen logic: PIN check and form submission. Pure: no DOM.
// The PIN only keeps a child from wandering in; it is not a security boundary.
import { applySettings, validateField } from './settings.js';

const PIN = /^\d{4}$/;

export function checkPin(input, stored) {
  return PIN.test(String(stored ?? '')) && String(input ?? '') === stored;
}

const FIELDS = ['horseName', 'focusMinutes', 'breakMinutes', 'dailyGoal', 'redeemThreshold', 'rewardText', 'recipient'];

// All-or-nothing: returns { ok, settings, errors }. On any error the current
// settings are returned unchanged. In setup mode the PIN is required;
// otherwise a blank PIN keeps the current one.
export function submitSettings(current, form, { setup }) {
  const input = {};
  for (const field of FIELDS) input[field] = form[field];
  const { settings, errors } = applySettings(current, input);

  const pin = String(form.pin ?? '');
  if (setup || pin !== '') {
    const checked = validateField('pin', pin);
    if (!checked.ok) errors.pin = checked.reason;
    else if (String(form.pinConfirm ?? '') !== pin) errors.pinConfirm = '兩次輸入的密碼不一樣';
    else settings.pin = checked.value;
  }

  const ok = Object.keys(errors).length === 0;
  return { ok, settings: ok ? settings : current, errors };
}
