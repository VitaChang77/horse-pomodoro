// A short gentle neigh. iOS only plays audio after a user gesture, so the clip is
// unlocked when the child taps start. Every failure is silent.

// A reload loses the unlock, so the child's first touch anywhere unlocks it again.
// touchend covers taps on iPad where no click fires; unlock() ignores repeats.
export function unlockOnGesture(target, sound) {
  for (const type of ['touchend', 'click', 'keydown']) {
    target.addEventListener(type, () => sound.unlock(), { passive: true });
  }
}

export function createSound(src, AudioCtor) {
  if (typeof AudioCtor !== 'function') {
    return { unlock() {}, play() {} };
  }

  let audio = null;
  try {
    audio = new AudioCtor(src);
    audio.preload = 'auto';
  } catch {
    return { unlock() {}, play() {} };
  }

  let unlocked = false;

  function safePlay() {
    try {
      const p = audio.play();
      return p && typeof p.then === 'function' ? p : Promise.resolve();
    } catch (error) {
      return Promise.reject(error);
    }
  }

  return {
    unlock() {
      if (unlocked) return;
      unlocked = true;
      audio.muted = true;
      safePlay()
        .then(() => {
          audio.pause();
          audio.currentTime = 0;
        })
        .catch(() => {
          unlocked = false;
        })
        .finally(() => {
          audio.muted = false;
        });
    },
    play() {
      try {
        audio.currentTime = 0;
      } catch {
        // ignore
      }
      audio.muted = false;
      safePlay().catch(() => {});
    },
  };
}
