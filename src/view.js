// Decides what the child screen shows for a given state. Pure: no DOM.
import { progressFraction } from './session.js';
import { todayProgress } from './progress.js';
import { rewardStatus } from './rewards.js';

const MESSAGES = {
  idle: (name) => `準備好了嗎？按下按鈕，${name}就會開始跑！`,
  focus: (name) => `${name}正在往馬廄跑，你也一起加油！`,
  paused: (name) => `${name}在路邊等你，準備好就按「繼續」`,
  arrived: (name) => `${name}跑到馬廄了！你得到一根紅蘿蔔`,
  break: (name) => `${name}在喝水，你也去喝一口吧`,
};

const NO_BUTTONS = { start: false, pause: false, resume: false, restart: false };

// `celebrating` is true right after a focus round finished, until the carrot is fed.
export function childView(state, nowMs, celebrating) {
  const { settings, session } = state;
  const name = settings.horseName;
  const fraction = progressFraction(session, nowMs);

  let messageKey;
  let mode = 'standing';
  let position = fraction;
  let facingLeft = false;
  let buttons = NO_BUTTONS;

  switch (session.phase) {
    case 'focus':
      messageKey = 'focus';
      mode = 'running';
      buttons = { ...NO_BUTTONS, pause: true, restart: true };
      break;
    case 'focusPaused':
      messageKey = 'paused';
      buttons = { ...NO_BUTTONS, resume: true, restart: true };
      break;
    case 'break':
      // During the break the horse ambles back home to the pond, grazing.
      messageKey = celebrating ? 'arrived' : 'break';
      mode = 'grazing';
      position = 1 - fraction;
      facingLeft = true;
      break;
    default:
      messageKey = 'idle';
      position = 0;
      buttons = { ...NO_BUTTONS, start: true };
  }

  const reward = rewardStatus(state.carrots, settings);
  return {
    mode,
    position,
    facingLeft,
    buttons,
    startLabel: `和${name}一起出發！`,
    messageKey,
    message: MESSAGES[messageKey](name),
    feedVisible: session.phase === 'break' && celebrating,
    today: todayProgress(state.progress, settings.dailyGoal, new Date(nowMs)),
    carrots: { balance: reward.balance, threshold: reward.threshold },
    rewardBanner: reward.redeemable ? `可以換：${reward.rewardText}` : null,
  };
}
