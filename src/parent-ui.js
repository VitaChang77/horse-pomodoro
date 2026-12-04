// Parent screen DOM: PIN gate, first-time setup and the settings form.
import { checkPin, submitSettings } from './parent.js';
import { canRedeem } from './rewards.js';

const FORM_FIELDS = ['horseName', 'focusMinutes', 'breakMinutes', 'dailyGoal', 'redeemThreshold', 'rewardText', 'recipient'];

export function createParentScreen({ getState, onSave, onRedeem, onWrongPin, childScreen }) {
  const $ = (id) => document.getElementById(id);
  const root = $('parent-screen');
  const gate = $('pin-gate');
  const pinInput = $('pin-input');
  const form = $('parent-form');
  const title = $('parent-title');
  const intro = $('setup-intro');
  const keepHint = $('pin-keep-hint');
  const closeButton = $('parent-close');
  const redeemRow = $('redeem-row');
  const redeemButton = $('redeem-button');
  const carrotCount = $('parent-carrots');
  let setupMode = false;

  function show() {
    root.hidden = false;
    childScreen.inert = true;
  }

  function close() {
    root.hidden = true;
    gate.hidden = true;
    form.hidden = true;
    childScreen.inert = false;
  }

  function clearErrors() {
    for (const span of form.querySelectorAll('.field-error')) span.textContent = '';
  }

  function showErrors(errors) {
    clearErrors();
    for (const [field, reason] of Object.entries(errors)) {
      const span = form.querySelector(`.field-error[data-for="${field}"]`);
      if (span) span.textContent = reason;
    }
  }

  function refreshRedeem() {
    const { carrots, settings } = getState();
    carrotCount.textContent = String(carrots.balance);
    redeemButton.textContent = `已兌換（扣 ${settings.redeemThreshold} 根）`;
    redeemButton.disabled = !canRedeem(carrots, settings.redeemThreshold);
  }

  function openForm(setup) {
    setupMode = setup;
    const { settings } = getState();
    for (const field of FORM_FIELDS) form.elements[field].value = String(settings[field]);
    form.elements.pin.value = '';
    form.elements.pinConfirm.value = '';
    title.textContent = setup ? '第一次使用：家長設定' : '家長設定';
    intro.hidden = !setup;
    keepHint.hidden = setup;
    closeButton.hidden = setup;
    redeemRow.hidden = setup;
    clearErrors();
    refreshRedeem();
    gate.hidden = true;
    form.hidden = false;
    show();
  }

  function openGate() {
    pinInput.value = '';
    form.hidden = true;
    gate.hidden = false;
    show();
    pinInput.focus();
  }

  function tryPin() {
    if (checkPin(pinInput.value, getState().settings.pin)) {
      openForm(false);
    } else {
      close();
      onWrongPin();
    }
  }

  $('pin-ok').addEventListener('click', tryPin);
  pinInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') tryPin();
  });
  $('pin-cancel').addEventListener('click', close);
  closeButton.addEventListener('click', close);

  redeemButton.addEventListener('click', () => {
    onRedeem();
    refreshRedeem();
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const values = {};
    for (const field of [...FORM_FIELDS, 'pin', 'pinConfirm']) values[field] = form.elements[field].value;
    const result = submitSettings(getState().settings, values, { setup: setupMode });
    if (!result.ok) {
      showErrors(result.errors);
      return;
    }
    onSave(result.settings);
    close();
  });

  return {
    openSetup: () => openForm(true),
    openGate,
  };
}
