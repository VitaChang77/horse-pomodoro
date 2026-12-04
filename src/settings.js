// Parent settings: defaults and validation rules. Pure functions, no DOM.

export const DEFAULT_SETTINGS = Object.freeze({
  focusMinutes: 10,
  breakMinutes: 3,
  dailyGoal: 3,
  redeemThreshold: 5,
  rewardText: '一個小驚喜',
  horseName: '閃電',
  recipient: '',
  pin: '',
});

const TW_MOBILE = /^09\d{8}$/;
const INTL_PHONE = /^\+\d{8,15}$/;
// Restricted character set: the recipient is placed verbatim into an sms: URL,
// so characters such as & ? = # must never pass.
const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

function charLength(text) {
  return Array.from(text).length;
}

function integerIn(value, min, max, reason) {
  const n = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isInteger(n) || n < min || n > max) return { ok: false, reason };
  return { ok: true, value: n };
}

function oneOf(value, allowed, reason) {
  const n = typeof value === 'number' ? value : Number(String(value).trim());
  if (!allowed.includes(n)) return { ok: false, reason };
  return { ok: true, value: n };
}

function trimmedText(value, max, reason) {
  const text = String(value ?? '').trim();
  const len = charLength(text);
  if (len < 1 || len > max) return { ok: false, reason };
  return { ok: true, value: text };
}

const VALIDATORS = {
  focusMinutes: (v) => oneOf(v, [5, 10, 15, 20], '專心時間只能選 5、10、15 或 20 分鐘'),
  breakMinutes: (v) => oneOf(v, [3, 4, 5], '休息時間只能選 3、4 或 5 分鐘'),
  dailyGoal: (v) => integerIn(v, 1, 10, '每日目標要是 1 到 10 的整數'),
  redeemThreshold: (v) => integerIn(v, 1, 50, '兌換門檻要是 1 到 50 的整數'),
  rewardText: (v) => trimmedText(v, 40, '獎勵說明要有 1 到 40 個字'),
  horseName: (v) => trimmedText(v, 10, '小馬名字要有 1 到 10 個字'),
  recipient: (v) => {
    const raw = String(v ?? '').trim();
    if (raw === '') return { ok: true, value: '' };
    if (raw.includes('@')) {
      return EMAIL.test(raw)
        ? { ok: true, value: raw }
        : { ok: false, reason: '電子郵件格式不正確' };
    }
    const phone = raw.replace(/[\s-]/g, '');
    if (TW_MOBILE.test(phone) || INTL_PHONE.test(phone)) return { ok: true, value: phone };
    return { ok: false, reason: '請填 09 開頭的 10 碼手機號碼、+ 開頭的國際號碼，或電子郵件' };
  },
  pin: (v) => {
    const pin = String(v ?? '');
    return /^\d{4}$/.test(pin)
      ? { ok: true, value: pin }
      : { ok: false, reason: '密碼要是 4 位數字' };
  },
};

export function validateField(field, value) {
  const validator = Object.prototype.hasOwnProperty.call(VALIDATORS, field) ? VALIDATORS[field] : null;
  if (!validator) return { ok: false, reason: '未知的設定欄位' };
  return validator(value);
}

// Applies every field present in `input` to `current`.
// Valid values are stored; invalid ones keep the current value and report a reason.
export function applySettings(current, input) {
  const settings = { ...current };
  const errors = {};
  for (const field of Object.keys(input)) {
    const result = validateField(field, input[field]);
    if (result.ok) settings[field] = result.value;
    else errors[field] = result.reason;
  }
  return { settings, errors };
}
