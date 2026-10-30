import test from "node:test";
import assert from "node:assert/strict";
import { RequestScope, StaleRequestError } from "../lib/request-scope";
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}
test("late order and bootstrap responses cannot restore private state after logout", async () => {
  const scope = new RequestScope();
  const order = deferred<string>();
  const bootstrap = deferred<string>();
  const state: { user: string | null; report: string | null } = {
    user: "first",
    report: null,
  };
  const readOrder = scope
    .request(() => order.promise)
    .then((value) => {
      state.report = value;
    });
  const reload = scope
    .request(() => bootstrap.promise)
    .then((value) => {
      state.user = value;
    });
  scope.invalidate();
  state.user = null;
  state.report = null;
  order.resolve("first-private-report");
  bootstrap.resolve("first");
  await assert.rejects(readOrder, StaleRequestError);
  await assert.rejects(reload, StaleRequestError);
  assert.deepEqual(state, { user: null, report: null });
});
test("a new account response wins even when the previous reload arrives later", async () => {
  const scope = new RequestScope();
  const old = deferred<string>();
  let user = "first";
  const previous = scope
    .request(() => old.promise)
    .then((value) => {
      user = value;
    });
  scope.invalidate();
  await scope
    .request(async () => "second")
    .then((value) => {
      user = value;
    });
  old.resolve("first");
  await assert.rejects(previous, StaleRequestError);
  assert.equal(user, "second");
});
test("invalidating an operation aborts its requests and suppresses delayed update commits", async () => {
  const scope = new RequestScope();
  const operation = scope.capture();
  const response = deferred<string>();
  let signal: AbortSignal | undefined;
  const request = scope.request(async (s) => {
    signal = s;
    return response.promise;
  });
  scope.invalidate();
  assert.equal(signal!.aborted, true);
  assert.equal(operation.isCurrent(), false);
  response.resolve("old");
  await assert.rejects(request, StaleRequestError);
  assert.throws(() => operation.assertCurrent(), StaleRequestError);
  const next = scope.capture();
  assert.equal(next.isCurrent(), true);
  assert.equal(await scope.request(async () => "new"), "new");
});
test("unmount invalidates pending polling and remount starts a separate generation", async () => {
  const scope = new RequestScope();
  const previous = scope.capture();
  scope.dispose();
  await assert.rejects(
    scope.request(async () => "private"),
    StaleRequestError,
  );
  scope.activate();
  assert.equal(previous.isCurrent(), false);
  assert.equal(await scope.request(async () => "fresh"), "fresh");
});
