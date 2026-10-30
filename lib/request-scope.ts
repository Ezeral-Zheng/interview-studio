export class StaleRequestError extends Error {
  constructor() {
    super("Request belongs to a previous session");
  }
}
export type RequestToken = {
  signal: AbortSignal;
  isCurrent: () => boolean;
  assertCurrent: () => void;
};
// A session transition invalidates requests and continuations before private UI is cleared.
export class RequestScope {
  private revision = 0;
  private active = true;
  private controller = new AbortController();
  capture(): RequestToken {
    const revision = this.revision,
      signal = this.controller.signal;
    const isCurrent = () => this.active && revision === this.revision;
    return {
      signal,
      isCurrent,
      assertCurrent: () => {
        if (!isCurrent()) throw new StaleRequestError();
      },
    };
  }
  invalidate() {
    this.revision++;
    this.controller.abort();
    this.controller = new AbortController();
  }
  dispose() {
    this.invalidate();
    this.active = false;
  }
  activate() {
    if (!this.active) {
      this.active = true;
      this.invalidate();
    }
  }
  async request<T>(work: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const token = this.capture();
    token.assertCurrent();
    try {
      const result = await work(token.signal);
      token.assertCurrent();
      return result;
    } catch (error) {
      token.assertCurrent();
      throw error;
    }
  }
}
