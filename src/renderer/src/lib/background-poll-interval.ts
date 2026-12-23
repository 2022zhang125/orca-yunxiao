import { isWindowVisible } from './window-activity/window-visibility-interval'

// Hidden windows still deliver native notifications, but need fewer network wakeups.
export function installBackgroundPollInterval(args: {
  run: () => Promise<void>
  intervalMs: number
}): () => void {
  let disposed = false
  let running = false
  let timer: ReturnType<typeof setTimeout> | undefined
  function schedule(): void {
    clearTimeout(timer)
    if (!disposed && navigator.onLine !== false && !running) {
      timer = setTimeout(refresh, isWindowVisible() ? args.intervalMs : args.intervalMs * 2)
    }
  }
  function refresh(): void {
    if (disposed || running || navigator.onLine === false) {
      return
    }
    clearTimeout(timer)
    running = true
    void args.run().finally(() => {
      running = false
      schedule()
    })
  }
  function onVisibilityChange(): void {
    if (isWindowVisible()) {
      refresh()
    } else {
      schedule()
    }
  }
  window.addEventListener('offline', schedule)
  window.addEventListener('online', refresh)
  document.addEventListener('visibilitychange', onVisibilityChange)
  refresh()
  return () => {
    disposed = true
    clearTimeout(timer)
    window.removeEventListener('offline', schedule)
    window.removeEventListener('online', refresh)
    document.removeEventListener('visibilitychange', onVisibilityChange)
  }
}
