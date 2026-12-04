// Keeps the screen on during focus and break. Every failure is silent:
// timing never depends on the wake lock.

export function createWakeLock(nav) {
  let sentinel = null;
  let pending = null;
  let wanted = false;

  function supported() {
    return Boolean(nav && nav.wakeLock && typeof nav.wakeLock.request === 'function');
  }

  function acquire() {
    if (sentinel) return Promise.resolve(true);
    if (pending) return pending;
    if (!supported()) return Promise.resolve(false);
    pending = (async () => {
      try {
        const lock = await nav.wakeLock.request('screen');
        if (lock && typeof lock.addEventListener === 'function') {
          // The browser releases the lock when the page is hidden.
          lock.addEventListener('release', () => {
            if (sentinel === lock) sentinel = null;
          });
        }
        sentinel = lock;
        if (!wanted) await releaseNow();
        return sentinel !== null;
      } catch {
        sentinel = null;
        return false;
      } finally {
        pending = null;
      }
    })();
    return pending;
  }

  async function releaseNow() {
    const lock = sentinel;
    sentinel = null;
    if (lock) {
      try {
        await lock.release();
      } catch {
        // ignore
      }
    }
    return false;
  }

  return {
    // Returns whether a wake lock is currently held.
    async set(active) {
      wanted = active;
      return active ? acquire() : releaseNow();
    },
    // Call when the page becomes visible again.
    async refresh() {
      if (wanted) await acquire();
    },
  };
}
