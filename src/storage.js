// All app data lives in one versioned JSON entry in localStorage.
import { DEFAULT_SETTINGS } from './settings.js';

export const STORAGE_KEY = 'horse-pomodoro/v1';
const VERSION = 1;

export function defaultState() {
  return {
    version: VERSION,
    settings: { ...DEFAULT_SETTINGS },
    progress: { date: '', roundsToday: 0 },
    carrots: { balance: 0 },
    session: { phase: 'idle' },
  };
}

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function isValidShape(data) {
  return (
    isPlainObject(data) &&
    data.version === VERSION &&
    isPlainObject(data.settings) &&
    isPlainObject(data.progress) &&
    isPlainObject(data.carrots) &&
    isPlainObject(data.session)
  );
}

function hasPin(state) {
  return /^\d{4}$/.test(String(state.settings.pin ?? ''));
}

// Returns { state, needsSetup }. Never throws: missing, unreadable or
// malformed data falls back to defaults and asks for the first-time setup.
export function loadState(storage) {
  let raw = null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return { state: defaultState(), needsSetup: true };
  }
  if (raw === null) return { state: defaultState(), needsSetup: true };

  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return { state: defaultState(), needsSetup: true };
  }
  if (!isValidShape(data)) return { state: defaultState(), needsSetup: true };

  const state = { ...data, settings: { ...DEFAULT_SETTINGS, ...data.settings } };
  return { state, needsSetup: !hasPin(state) };
}

// Returns true when written, false when the browser refused (e.g. storage full).
export function saveState(storage, state) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
