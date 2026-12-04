// Entry point: wires the pure logic modules to the DOM.
import { loadState, saveState } from './storage.js';
import { startFocus, pause, resume, restart } from './session.js';
import { tick, feed, redeem } from './rewards.js';
import { createParentScreen } from './parent-ui.js';
import { reportState } from './report.js';
import { childView } from './view.js';
import { createScene } from './scene.js';
import { createSound, unlockOnGesture } from './sound.js';
import { createWakeLock } from './wake.js';

const $ = (id) => document.getElementById(id);
const els = {
  stars: $('today-stars'),
  todayText: $('today-text'),
  carrotCount: $('carrot-count'),
  carrotGoal: $('carrot-goal'),
  message: $('message'),
  rewardBanner: $('reward-banner'),
  start: $('start-button'),
  pause: $('pause-button'),
  resume: $('resume-button'),
  restart: $('restart-button'),
  feed: $('feed-button'),
  feedLabel: $('feed-label'),
  hearts: $('hearts'),
  reportLink: $('report-link'),
  reportMissing: $('report-missing'),
};

// localStorage can throw in restricted contexts; fall back to memory so the page still works.
const storage = (() => {
  try {
    const s = window.localStorage;
    s.getItem('probe');
    return s;
  } catch {
    const mem = {};
    return { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } };
  }
})();

let { state, needsSetup } = loadState(storage);
let celebrating = false;
const scene = createScene($('scene'));
const neigh = createSound('assets/neigh.wav', window.Audio);
unlockOnGesture(document, neigh);
const wakeLock = createWakeLock(navigator);
const LIVE_EVENT_MS = 5000;

function commit(next) {
  state = next;
  saveState(storage, state);
  render();
}

function onFocusCompleted(event) {
  celebrating = true;
  scene.arrive();
  // Only neigh when it just happened, not when catching up after a long absence.
  if (Date.now() - event.at < LIVE_EVENT_MS) neigh.play();
}

// Brings the state up to date with the clock (also after reload or backgrounding).
function update() {
  const before = state;
  const { state: next, events } = tick(state, Date.now());
  state = next;
  if (events.length > 0 || next.progress !== before.progress) saveState(storage, state);
  for (const event of events) {
    if (event.type === 'focusCompleted') onFocusCompleted(event);
    if (event.type === 'breakCompleted') celebrating = false;
  }
  render();
}

function renderStars(today) {
  els.stars.textContent = '';
  const total = Math.max(today.dailyGoal, today.roundsToday);
  for (let i = 0; i < total; i += 1) {
    const star = document.createElement('span');
    star.textContent = i < today.roundsToday ? '★' : '☆';
    if (i >= today.roundsToday) star.className = 'empty';
    els.stars.appendChild(star);
  }
}

function render() {
  const view = childView(state, Date.now(), celebrating);
  const phase = state.session.phase;
  wakeLock.set(phase === 'focus' || phase === 'break');

  scene.place(view.position, view.facingLeft);
  scene.setMode(view.mode);

  renderStars(view.today);
  els.todayText.textContent = `${view.today.roundsToday} / ${view.today.dailyGoal} 輪`;
  els.carrotCount.textContent = String(view.carrots.balance);
  els.carrotGoal.textContent = `/ ${view.carrots.threshold}`;

  els.message.textContent = view.message;
  els.rewardBanner.hidden = view.rewardBanner === null;
  if (view.rewardBanner !== null) els.rewardBanner.textContent = view.rewardBanner;

  els.start.textContent = view.startLabel;
  els.start.hidden = !view.buttons.start;
  els.pause.hidden = !view.buttons.pause;
  els.resume.hidden = !view.buttons.resume;
  els.restart.hidden = !view.buttons.restart;

  els.feed.hidden = !view.feedVisible;
  els.feedLabel.textContent = `點我餵${state.settings.horseName}`;

  renderReport(view.today);
}

// Stays visible for the rest of the day once the goal is met, so the child can tap again.
function renderReport(today) {
  const report = reportState({
    roundsToday: today.roundsToday,
    dailyGoal: today.dailyGoal,
    recipient: state.settings.recipient,
    horseName: state.settings.horseName,
  });
  els.reportLink.hidden = report.kind !== 'link';
  els.reportMissing.hidden = report.kind !== 'needsRecipient';
  if (report.kind === 'link' && els.reportLink.getAttribute('href') !== report.href) {
    els.reportLink.setAttribute('href', report.href);
  }
}

function showHearts() {
  for (let i = 0; i < 5; i += 1) {
    const heart = document.createElement('span');
    heart.className = 'heart';
    heart.textContent = '❤️';
    heart.style.left = `${40 + Math.random() * 25}%`;
    heart.style.top = `${45 + Math.random() * 15}%`;
    heart.style.animationDelay = `${i * 0.15}s`;
    els.hearts.appendChild(heart);
    setTimeout(() => heart.remove(), 2200);
  }
}

els.start.addEventListener('click', () => {
  neigh.unlock();
  celebrating = false;
  commit({ ...state, session: startFocus(state.session, state.settings, Date.now()) });
});
els.pause.addEventListener('click', () => {
  commit({ ...state, session: pause(state.session, Date.now()) });
});
els.resume.addEventListener('click', () => {
  commit({ ...state, session: resume(state.session, Date.now()) });
});
els.restart.addEventListener('click', () => {
  if (!window.confirm('要重新來過嗎？這一輪不會得到紅蘿蔔喔。')) return;
  commit({ ...state, session: restart(state.session) });
});
els.feed.addEventListener('click', () => {
  celebrating = false;
  showHearts();
  commit({ ...state, carrots: feed(state.carrots) });
});

const toast = $('toast');
let toastTimer = null;
function showToast(text) {
  toast.textContent = text;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 2000);
}

const parentScreen = createParentScreen({
  childScreen: $('child-screen'),
  getState: () => state,
  onSave: (settings) => {
    needsSetup = false;
    commit({ ...state, settings });
  },
  onRedeem: () => {
    commit({ ...state, carrots: redeem(state.carrots, state.settings.redeemThreshold) });
  },
  onWrongPin: () => showToast('密碼不對喔'),
});
$('parent-button').addEventListener('click', () => parentScreen.openGate());

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    update();
    wakeLock.refresh();
  }
});
window.addEventListener('pageshow', update);

update();
setInterval(update, 1000);
if (needsSetup) parentScreen.openSetup();
