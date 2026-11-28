// Renew ownership while waiting for external work. A lease detects a dead worker;
// it is not a maximum task duration. Calls are serialized and failures are sticky.
export function taskHeartbeat(renew: () => Promise<unknown>, interval = 20000) {
  const controller = new AbortController();
  let stopped = false;
  let failure: unknown;
  let failed = false;
  let pending: Promise<unknown> = Promise.resolve();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const check = () => {
    pending = pending.then(async () => {
      if (failed) throw failure;
      try {
        return await renew();
      } catch (error) {
        failed = true;
        failure = error;
        controller.abort(error);
        throw error;
      }
    });
    return pending;
  };
  const schedule = () => {
    if (stopped || failed) return;
    timer = setTimeout(() => {
      void check().then(schedule, () => {});
    }, interval);
  };
  schedule();
  return {
    check,
    signal: controller.signal,
    fetcher(base: typeof fetch = fetch): typeof fetch {
      return ((input, init) => {
        const signals = [controller.signal];
        if (init?.signal) signals.push(init.signal);
        if (input instanceof Request) signals.push(input.signal);
        return base(input, { ...init, signal: AbortSignal.any(signals) });
      }) as typeof fetch;
    },
    async stop() {
      stopped = true;
      clearTimeout(timer);
      await pending.catch(() => {});
      // Stop sibling requests if their enclosing operation has already ended.
      controller.abort();
    },
  };
}
