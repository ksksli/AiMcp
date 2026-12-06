export function startPolling(task, interval, {visibility = document, onError = () => {}} = {}) {
  let running = false, stopped = false, controller;
  async function tick() {
    if (stopped || running || visibility.hidden) return;
    running = true;
    controller = new AbortController();
    try { await task(controller.signal); }
    catch (error) { if (!stopped && !controller.signal.aborted) onError(error); }
    finally { running = false; }
  }
  const timer = setInterval(tick, interval);
  visibility.addEventListener('visibilitychange', tick);
  tick();
  return () => {
    stopped = true;
    controller?.abort();
    clearInterval(timer);
    visibility.removeEventListener('visibilitychange', tick);
  };
}
