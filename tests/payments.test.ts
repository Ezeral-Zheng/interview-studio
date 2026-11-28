import { AlipaySdk } from "alipay-sdk";
import { createPrivateKey } from "node:crypto";
/* eslint-disable @typescript-eslint/no-explicit-any -- malformed provider data and D1 test boundary. */
import test from "node:test";
import assert from "node:assert/strict";
import { confirmParsedMaterials, setup, call, admin, other } from "./harness";
import { handleApi } from "../lib/api";
import { Store } from "../lib/store";
import { applyInterviewQuestionMinimum } from "../lib/programme-availability";
import { refundUnavailableKnowledge } from "../lib/knowledge-refund";
import { sampleMaterials, makeSampleReport } from "../lib/sample";
import {
  cents,
  canonical,
  rsaSign,
  rsaVerify,
  signedResponse,
  alipayRequest,
} from "../lib/alipay";
import {
  reconcilePendingPayments,
  reconcilePendingRefunds,
} from "../lib/payments";
const keys = await crypto.subtle.generateKey(
  {
    name: "RSASSA-PKCS1-v1_5",
    modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]),
    hash: "SHA-256",
  },
  true,
  ["sign", "verify"],
);
const base64 = (b: ArrayBuffer) => Buffer.from(b).toString("base64");
const privateKey = `-----BEGIN PRIVATE KEY-----\n${base64(await crypto.subtle.exportKey("pkcs8", keys.privateKey))}\n-----END PRIVATE KEY-----`;
const publicKey = `-----BEGIN PUBLIC KEY-----\n${base64(await crypto.subtle.exportKey("spki", keys.publicKey))}\n-----END PUBLIC KEY-----`;
function configured() {
  const h = setup();
  Object.assign(h.env, {
    DEEPSEEK_API_KEY: "fake-never-called",
    ALIPAY_APP_ID: "202600001",
    ALIPAY_SELLER_ID: "208800001",
    ALIPAY_PRIVATE_KEY: createPrivateKey(privateKey)
      .export({ type: "pkcs1", format: "der" })
      .toString("base64"),
    ALIPAY_PUBLIC_KEY: publicKey.replace(/-----[^-]+-----|\s/g, ""),
    ALIPAY_NOTIFY_URL: "https://merchant.example/api/payments/webhooks/alipay",
    APP_PUBLIC_URL: "https://merchant.example",
  });
  return h;
}
async function checkout(h: ReturnType<typeof configured>, device = "desktop") {
  const o = (await call(h.env, "/orders", "POST", { programmeId: "afa" })).body
    .order;
  for (const kind of ["ps", "cv"])
    await call(h.env, `/orders/${o.id}/materials`, "POST", {
      kind,
      name: kind + ".txt",
      text: "Real student material with verifiable education and work history.",
    });
  const res = await call(h.env, `/orders/${o.id}/pay`, "POST", {
    provider: "alipay",
    device,
    idempotencyKey: "checkout-" + o.id,
  });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return res.body;
}
test("Alipay summary checkout needs no personal materials or generation model and uses its signed price", async () => {
  const h = configured();
  delete h.env.DEEPSEEK_API_KEY;
  const o = (
    await call(h.env, "/orders", "POST", {
      programmeId: "afa",
      productType: "summary",
    })
  ).body.order;
  const result = await call(h.env, `/orders/${o.id}/pay`, "POST", {
    provider: "alipay",
    device: "desktop",
    idempotencyKey: "summary-live-test",
  });
  assert.equal(result.status, 200, JSON.stringify(result.body));
  assert.equal(result.body.payment.amount, 19.9);
  assert.equal(result.body.order.paymentStatus, "unpaid");
  const pending: Promise<unknown>[] = [];
  const response = await notification(
    h,
    result.body.payment,
    { total_amount: "19.90" },
    false,
    (p) => pending.push(p),
  );
  assert.equal(await response.text(), "success");
  await Promise.all(pending);
  const delivered = (await call(h.env, `/orders/${o.id}`)).body.order;
  assert.equal(delivered.status, "delivered");
  assert.equal(delivered.report.productType, "summary");
  assert.equal(delivered.materials.length, 0);
});
async function notification(
  h: ReturnType<typeof configured>,
  payment: any,
  extra: Record<string, string> = {},
  duplicate = false,
  retain?: (promise: Promise<unknown>) => void,
) {
  const fields = {
    app_id: h.env.ALIPAY_APP_ID,
    seller_id: h.env.ALIPAY_SELLER_ID,
    out_trade_no: payment.id,
    total_amount: "99.00",
    trade_status: "TRADE_SUCCESS",
    notify_id: "notify-" + payment.id,
    ...extra,
  };
  const params = new URLSearchParams({
    ...fields,
    sign_type: "RSA2",
    sign: await rsaSign(canonical(fields), privateKey),
  });
  if (duplicate) params.append("total_amount", "99.00");
  return handleApi(
    new Request("https://merchant.example/api/payments/webhooks/alipay", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    }),
    h.env,
    null,
    retain,
  );
}
async function providerResponse(method: string, data: Record<string, unknown>) {
  const node = method.replaceAll(".", "_") + "_response";
  const raw = JSON.stringify(data);
  return new Response(
    `{"${node}":${raw},"sign":${JSON.stringify(await rsaSign(raw, privateKey))}}`,
    { headers: { "Content-Type": "application/json" } },
  );
}

test("a signed late Alipay payment for a delisted project is refunded without parsing materials", async () => {
  const h = configured();
  h.env.BACKGROUND_PROCESSING = "true";
  const first = await checkout(h);
  const store = new Store(h.env);
  const programme = await store.programme(first.order.programmeId);
  const unavailable = applyInterviewQuestionMinimum(programme);
  unavailable.version++;
  await store.programmePatch(unavailable, programme.version);
  let refunds = 0;
  const restore = fakeProvider(h, async (method, biz) => {
    assert.equal(method, "alipay.trade.refund");
    refunds++;
    return providerResponse(method, {
      code: "10000",
      out_trade_no: biz.out_trade_no,
      out_request_no: biz.out_request_no,
      refund_fee: "99.00",
      fund_change: "Y",
    });
  });
  try {
    const response = await notification(h, first.payment);
    assert.equal(await response.text(), "success");
    const result = await store.order(first.order.id);
    assert.equal(result.status, "refunded");
    assert.equal(result.paymentStatus, "refunded");
    assert.equal(result.refunds?.length, 1);
    assert.equal(result.report, undefined);
    assert.equal(
      result.materials.some((m) => m.parsed),
      false,
    );
    assert.equal(refunds, 1);
    assert.equal(
      await (await notification(h, first.payment)).text(),
      "success",
    );
    assert.equal(refunds, 1);
  } finally {
    restore();
  }
});
function fakeProvider(
  h: ReturnType<typeof configured>,
  callback: (method: string, biz: any) => Promise<Response>,
) {
  const original = AlipaySdk.prototype.exec;
  AlipaySdk.prototype.exec = async function (method, params) {
    const response = await callback(method, params?.bizContent);
    return (await signedResponse(
      await response.text(),
      method,
      this.config.alipayPublicKey,
    )) as any;
  };
  return () => {
    AlipaySdk.prototype.exec = original;
  };
}
function formFields(html: string) {
  const action = html.match(/<form action="([^"]+)"/)?.[1];
  assert(action);
  const result = Object.fromEntries(new URL(action).searchParams);
  for (const input of html.matchAll(
    /<input type="hidden" name="([^"]+)" value="([^"]*)"/g,
  ))
    result[input[1]] = input[2].replaceAll("&quot;", '"');
  return { origin: new URL(action).origin, fields: result };
}

function row(h: ReturnType<typeof configured>, id: string) {
  return h.sql
    .prepare("SELECT * FROM payment_intents WHERE id=?")
    .get(id) as any;
}

test("money conversion is exact and rejects fractional cents and unsafe values", () => {
  assert.equal(cents("99.01"), 9901);
  assert.equal(cents(99), 9900);
  for (const v of ["1.001", "1e2", "-1", "0", NaN, Infinity, 1.999])
    assert.throws(() => cents(v));
});
test("RSA2 accepts escaped PEM and bare SPKI, rejects PKCS1 and changed data", async () => {
  const sig = await rsaSign("a=中文&b=1", privateKey.replaceAll("\n", "\\n"));
  assert.equal(
    await rsaVerify(
      "a=中文&b=1",
      sig,
      publicKey.replace(/-----[^-]+-----|\s/g, ""),
    ),
    true,
  );
  assert.equal(await rsaVerify("changed", sig, publicKey), false);
  await assert.rejects(() =>
    rsaSign(
      "x",
      "-----BEGIN RSA PRIVATE KEY-----\nAAAA\n-----END RSA PRIVATE KEY-----",
    ),
  );
});
test("signed provider JSON uses original response bytes and rejects tampering/duplicate top-level fields", async () => {
  const raw =
    '{ "code" : "10000", "out_trade_no":"one", "total_amount":"99.00" }';
  const sign = await rsaSign(raw, privateKey);
  const text = `{"alipay_trade_query_response":${raw},"sign":${JSON.stringify(sign)}}`;
  assert.equal(
    (await signedResponse(text, "alipay.trade.query", publicKey)).code,
    "10000",
  );
  await assert.rejects(() =>
    signedResponse(
      text.replace("99.00", "98.00"),
      "alipay.trade.query",
      publicKey,
    ),
  );
  await assert.rejects(() =>
    signedResponse(
      text.replace('"sign":', '"sign":"fake","sign":'),
      "alipay.trade.query",
      publicKey,
    ),
  );
});
test("checkout requires complete HTTPS server configuration, no secrets in settings", async () => {
  const h = setup();
  const s = (await call(h.env, "/bootstrap")).body.settings;
  assert.equal(s.alipayConfigured, false);
  assert.deepEqual(s.paymentMethods, ["test"]);
  const o = (await call(h.env, "/orders", "POST", { programmeId: "afa" })).body
    .order;
  assert.equal(
    (
      await call(h.env, `/orders/${o.id}/pay`, "POST", {
        provider: "alipay",
        device: "desktop",
        idempotencyKey: "k",
      })
    ).body.code,
    "PAYMENT_UNCONFIGURED",
  );
  const ready = configured();
  const exposed = JSON.stringify(
    (await call(ready.env, "/bootstrap")).body.settings,
  );
  assert(!exposed.includes("PRIVATE"));
  assert(!exposed.includes("208800001"));
  ready.env.APP_PUBLIC_URL = "http://merchant.example";
  assert.equal(
    (await call(ready.env, "/bootstrap")).body.settings.alipayConfigured,
    false,
  );
});
test("desktop/mobile checkout signs official product and server amount; repeated requests return one intent", async () => {
  for (const device of ["desktop", "mobile"]) {
    const h = configured();
    const first = await checkout(h, device);
    const p = first.payment;
    assert.equal(p.status, "pending");
    assert.equal(first.order.testMode, false);
    const { origin, fields } = formFields(p.paymentHtml);
    assert.equal(origin, "https://openapi.alipay.com");
    assert.equal(new URL(fields.return_url).pathname, "/payments/return");
    assert.equal(
      new URL(fields.return_url).searchParams.get("order"),
      first.order.id,
    );

    assert.equal(
      await rsaVerify(canonical(fields), fields.sign, publicKey),
      true,
    );
    const biz = JSON.parse(fields.biz_content);
    assert.equal(biz.total_amount, "99.00");
    assert.equal(biz.product_code, "FAST_INSTANT_TRADE_PAY");
    const second = await call(h.env, `/orders/${first.order.id}/pay`, "POST", {
      provider: "alipay",
      device,
      idempotencyKey: "different",
      amount: 0.01,
    });
    assert.deepEqual(second.body.payment, p);
    assert.equal(
      (h.sql.prepare("SELECT count(*) n FROM payment_intents").get() as any).n,
      1,
    );
    assert.equal(
      (
        await call(
          h.env,
          `/orders/${first.order.id}/payment`,
          "GET",
          undefined,
          other,
        )
      ).status,
      404,
    );
    assert.equal(
      (
        await call(
          h.env,
          `/orders/${first.order.id}/payment?trade_status=TRADE_SUCCESS`,
        )
      ).body.order.paymentStatus,
      "unpaid",
    );
  }
});
test("real checkout rejects fictional sample material and test/live mixing", async () => {
  const h = configured();
  const o = (await call(h.env, "/orders", "POST", { programmeId: "afa" })).body
    .order;
  await call(h.env, `/orders/${o.id}/sample-materials`, "POST", {});
  assert.equal(
    (
      await call(h.env, `/orders/${o.id}/pay`, "POST", {
        provider: "alipay",
        device: "desktop",
        idempotencyKey: "x",
      })
    ).body.code,
    "FICTIONAL_PAYMENT_FORBIDDEN",
  );
  const c = await checkout(h);
  assert.equal(
    (
      await call(h.env, `/orders/${c.order.id}/pay`, "POST", {
        provider: "test",
        idempotencyKey: "t",
      })
    ).body.code,
    "PAYMENT_MODE_CONFLICT",
  );
  await call(h.env, `/orders/${o.id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: "t2",
  });
  assert.equal(
    (
      await call(h.env, `/orders/${o.id}/pay`, "POST", {
        provider: "alipay",
        device: "desktop",
        idempotencyKey: "l",
      })
    ).body.code,
    "PAYMENT_MODE_CONFLICT",
  );
});
test("webhook rejects wrong signatures, amount, app, seller, duplicate fields and unknown trades", async () => {
  const h = configured();
  const c = await checkout(h);
  for (const extra of [
    { total_amount: "0.01" },
    { app_id: "bad" },
    { seller_id: "bad" },
    { out_trade_no: "unknown" },
    { trade_status: "TRADE_SUCCESS", currency: "USD" },
  ] as Record<string, string>[])
    assert.equal(
      await (await notification(h, c.payment, extra)).text(),
      "fail",
    );
  assert.equal(
    await (await notification(h, c.payment, {}, true)).text(),
    "fail",
  );
  const bad = await handleApi(
    new Request("https://merchant.example/api/payments/webhooks/alipay", {
      method: "POST",
      body: "sign=bad&sign_type=RSA2",
    }),
    h.env,
    null,
  );
  assert.equal(await bad.text(), "fail");
  assert.equal(
    (await new Store(h.env).order(c.order.id)).paymentStatus,
    "unpaid",
  );
});
test("concurrent valid webhook bypasses cookie CSRF only on exact route and confirms once without synchronous generation", async () => {
  const h = configured();
  const c = await checkout(h);
  h.env.AUTH_MODE = "email";
  const results = await Promise.all([
    notification(h, c.payment),
    notification(h, c.payment),
  ]);
  for (const r of results) assert.equal(await r.text(), "success");
  assert.equal(row(h, c.payment.id).status, "paid");
  assert.equal(
    (await new Store(h.env).order(c.order.id)).paymentStatus,
    "paid",
  );
  assert.equal(
    (h.sql.prepare("SELECT count(*) n FROM provider_events").get() as any).n,
    1,
  );
  assert.equal(
    (h.sql.prepare("SELECT count(*) n FROM reports").get() as any).n,
    0,
  );
  const similar = await handleApi(
    new Request("https://merchant.example/api/payments/webhooks/alipay/extra", {
      method: "POST",
      body: "x",
    }),
    h.env,
    null,
  );
  assert.equal(similar.status, 403);
});
test("late success after deleted/cancelled order stays visible needs_review and never resurrects", async () => {
  for (const removed of [true, false]) {
    const h = configured();
    const c = await checkout(h);
    if (removed) await call(h.env, `/orders/${c.order.id}`, "DELETE");
    else
      h.sql
        .prepare("UPDATE orders SET status='cancelled' WHERE id=?")
        .run(c.order.id);
    assert.equal(await (await notification(h, c.payment)).text(), "success");
    assert.equal(row(h, c.payment.id).status, "needs_review");
    if (!removed)
      assert.equal(
        (await new Store(h.env).order(c.order.id)).status,
        "cancelled",
      );
    const data = (await call(h.env, "/admin", "GET", undefined, admin)).body;
    assert(data.paymentExceptions.some((p: any) => p.id === c.payment.id));
  }
});
test("signed trade query recovers missed notification and is throttled", async () => {
  const h = configured();
  const c = await checkout(h);
  let calls = 0;
  const restore = fakeProvider(h, async (method, biz) => {
    calls++;
    assert.equal(method, "alipay.trade.query");
    assert.equal(biz.out_trade_no, c.payment.id);
    return providerResponse(method, {
      code: "10000",
      app_id: h.env.ALIPAY_APP_ID,
      seller_id: h.env.ALIPAY_SELLER_ID,
      out_trade_no: c.payment.id,
      total_amount: "99.00",
      trade_status: "TRADE_SUCCESS",
    });
  });
  try {
    const r = await call(
      h.env,
      `/orders/${c.order.id}/payment-sync`,
      "POST",
      {},
    );
    assert.equal(r.body.order.paymentStatus, "paid");
    await call(h.env, `/orders/${c.order.id}/payment-sync`, "POST", {});
    assert.equal(calls, 1);
  } finally {
    restore();
  }
});
test("trade query rejects signed mismatched amount and merchant", async () => {
  for (const wrong of [
    { total_amount: "1.00" },
    { seller_id: "other" },
    { app_id: "other" },
  ]) {
    const h = configured();
    const c = await checkout(h);
    const restore = fakeProvider(h, async (method) =>
      providerResponse(method, {
        code: "10000",
        out_trade_no: c.payment.id,
        total_amount: "99.00",
        seller_id: h.env.ALIPAY_SELLER_ID,
        ...wrong,
      }),
    );
    try {
      assert.equal(
        (await call(h.env, `/orders/${c.order.id}/payment-sync`, "POST", {}))
          .status,
        502,
      );
      assert.equal(row(h, c.payment.id).status, "pending");
    } finally {
      restore();
    }
  }
});
async function refundFixture() {
  const h = configured();
  const c = await checkout(h);
  await notification(h, c.payment);
  const req = await call(h.env, `/orders/${c.order.id}/refund`, "POST", {
    reason: "Refund requested",
  });
  return { h, c, r: req.body.order.refunds[0] };
}
test("approved real refund Y uses stable request id, full amount, and confirms once under concurrency", async () => {
  const { h, c, r } = await refundFixture();
  let calls = 0;
  const restore = fakeProvider(h, async (method, biz) => {
    calls++;
    assert.equal(method, "alipay.trade.refund");
    assert.equal(biz.refund_amount, "99.00");
    assert.equal(biz.out_request_no, "refund-" + c.payment.id);
    return providerResponse(method, {
      code: "10000",
      out_trade_no: c.payment.id,
      refund_fee: "99.00",
      fund_change: "Y",
    });
  });
  try {
    await Promise.all([
      call(
        h.env,
        `/admin/refunds/${r.id}`,
        "POST",
        { action: "approve", note: "approved" },
        admin,
      ),
      call(
        h.env,
        `/admin/refunds/${r.id}`,
        "POST",
        { action: "approve", note: "approved" },
        admin,
      ),
    ]);
    assert.equal(calls, 1);
    assert.equal(row(h, c.payment.id).status, "refunded");
    assert.equal(
      (await new Store(h.env).order(c.order.id)).paymentStatus,
      "refunded",
    );
    await notification(h, c.payment, { notify_id: "later" });
    assert.equal(row(h, c.payment.id).status, "refunded");
  } finally {
    restore();
  }
});
test("refund N requires signed refund query and unconfirmed result remains processing", async () => {
  const { h, c, r } = await refundFixture();
  let confirmed = false;
  const restore = fakeProvider(h, async (method, biz) =>
    method === "alipay.trade.refund"
      ? providerResponse(method, {
          code: "10000",
          out_trade_no: c.payment.id,
          refund_fee: "99.00",
          fund_change: "N",
        })
      : providerResponse(method, {
          code: "10000",
          out_trade_no: c.payment.id,
          out_request_no: biz.out_request_no,
          refund_amount: "99.00",
          refund_status: confirmed ? "REFUND_SUCCESS" : "REFUND_PROCESSING",
        }),
  );
  try {
    await call(
      h.env,
      `/admin/refunds/${r.id}`,
      "POST",
      { action: "approve", note: "approved" },
      admin,
    );
    assert.equal(row(h, c.payment.id).refund_status, "processing");
    assert.equal(
      (await new Store(h.env).order(c.order.id)).status,
      "refunding",
    );
    confirmed = true;
    await reconcilePendingRefunds(new Store(h.env));
    assert.equal(row(h, c.payment.id).status, "refunded");
  } finally {
    restore();
  }
});
test("refund network/provider failure retries with same request id and refuses wrong signed amount", async () => {
  const { h, c, r } = await refundFixture();
  const requests: string[] = [];
  let phase = 0;
  const restore = fakeProvider(h, async (method, biz) => {
    requests.push(biz.out_request_no);
    if (phase === 0) throw Error("secret provider network detail");
    return providerResponse(method, {
      code: "10000",
      out_trade_no: c.payment.id,
      refund_fee: phase === 1 ? "1.00" : "99.00",
      fund_change: "Y",
    });
  });
  try {
    const first = await call(
      h.env,
      `/admin/refunds/${r.id}`,
      "POST",
      { action: "approve", note: "approved" },
      admin,
    );
    assert(!JSON.stringify(first.body).includes("secret provider"));
    assert.equal(row(h, c.payment.id).refund_status, "failed");
    phase = 1;
    await reconcilePendingRefunds(new Store(h.env));
    assert.notEqual(row(h, c.payment.id).status, "refunded");
    phase = 2;
    await reconcilePendingRefunds(new Store(h.env));
    assert.equal(row(h, c.payment.id).status, "refunded");
    assert.equal(new Set(requests).size, 1);
  } finally {
    restore();
  }
});
test("maintenance reconciles pending payments without model calls", async () => {
  const h = configured();
  const c = await checkout(h);
  const restore = fakeProvider(h, async (method) =>
    providerResponse(method, {
      code: "10000",
      seller_id: h.env.ALIPAY_SELLER_ID,
      out_trade_no: c.payment.id,
      total_amount: "99.00",
      trade_status: "TRADE_SUCCESS",
    }),
  );
  try {
    await reconcilePendingPayments(new Store(h.env));
    assert.equal(row(h, c.payment.id).status, "paid");
  } finally {
    restore();
  }
});
test("official request errors and invalid response signatures never expose provider body", async () => {
  const h = configured();
  const original = AlipaySdk.prototype.exec;
  AlipaySdk.prototype.exec = async () => {
    throw new Error("credential-details");
  };
  try {
    await assert.rejects(
      () => alipayRequest(h.env, "alipay.trade.query", { out_trade_no: "x" }),
      (e) => !String(e).includes("credential-details"),
    );
  } finally {
    AlipaySdk.prototype.exec = original;
  }
});

test("pending real checkout locks material edits and fictional sample replacement", async () => {
  const h = configured();
  const c = await checkout(h);
  for (const [path, method, b] of [
    [
      `/orders/${c.order.id}/materials/${c.order.materials[0].id}`,
      "DELETE",
      undefined,
    ],
    [`/orders/${c.order.id}/sample-materials`, "POST", {}],
    [
      `/orders/${c.order.id}/materials`,
      "POST",
      { kind: "ps", name: "changed.txt", text: "replacement" },
    ],
  ] as const) {
    const result = await call(h.env, path, method, b);
    assert.equal(result.status, 409);
    assert.equal(result.body.code, "CHECKOUT_PENDING");
  }
});
test("closed trade cannot silently lose a later success or resurrect cancelled rights", async () => {
  const h = configured();
  const c = await checkout(h);
  await notification(h, c.payment, {
    trade_status: "TRADE_CLOSED",
    notify_id: "closed",
  });
  assert.equal(row(h, c.payment.id).status, "closed");
  await notification(h, c.payment, { notify_id: "success-after-closed" });
  assert.equal(row(h, c.payment.id).status, "needs_review");
  assert.equal(
    (await new Store(h.env).order(c.order.id)).paymentStatus,
    "unpaid",
  );
});
test("missing fund_change requires a verified full refund query rather than assuming success", async () => {
  const { h, c, r } = await refundFixture();
  const restore = fakeProvider(h, async (method, biz) =>
    method === "alipay.trade.refund"
      ? providerResponse(method, { code: "10000", out_trade_no: c.payment.id })
      : providerResponse(method, {
          code: "10000",
          out_trade_no: c.payment.id,
          out_request_no: biz.out_request_no,
          refund_amount: "99.00",
          refund_status: "REFUND_SUCCESS",
        }),
  );
  try {
    await call(
      h.env,
      `/admin/refunds/${r.id}`,
      "POST",
      { action: "approve", note: "approved" },
      admin,
    );
    assert.equal(row(h, c.payment.id).refund_status, "processing");
    await reconcilePendingRefunds(new Store(h.env));
    assert.equal(row(h, c.payment.id).status, "refunded");
  } finally {
    restore();
  }
});
test("real checkout requires configured generation and knowledge collection capability", async () => {
  const h = configured();
  const c = await checkout(h);
  const order = (await call(h.env, "/orders", "POST", { programmeId: "afa" }))
    .body.order;
  for (const kind of ["ps", "cv"])
    await call(h.env, `/orders/${order.id}/materials`, "POST", {
      kind,
      name: kind + ".txt",
      text: "real student data",
    });
  delete h.env.DEEPSEEK_API_KEY;
  const input = {
    provider: "alipay",
    device: "desktop",
    idempotencyKey: "service-required",
  };
  assert.equal(
    (await call(h.env, `/orders/${order.id}/pay`, "POST", input)).body.code,
    "SERVICE_UNCONFIGURED",
  );
  h.env.DEEPSEEK_API_KEY = "fake";
  const p = await new Store(h.env).programme("afa");
  p.status = "accepted";
  await new Store(h.env).programmeSave(p);
  assert.equal(
    (await call(h.env, `/orders/${order.id}/pay`, "POST", input)).body.code,
    "KNOWLEDGE_UNCONFIGURED",
  );
  assert.equal(row(h, c.payment.id).status, "pending");
});

test("webhook verifies signature over fields decoded once and never stores buyer details", async () => {
  const h = configured();
  const c = await checkout(h);
  const good = {
    app_id: h.env.ALIPAY_APP_ID,
    seller_id: h.env.ALIPAY_SELLER_ID,
    out_trade_no: c.payment.id,
    total_amount: "99.00",
    trade_status: "TRADE_SUCCESS",
    notify_id: "encoded",
    buyer_id: "PRIVATE_BUYER",
    subject: "literal %2F & 中文 +",
  };
  const fields = {
    ...good,
    sign_type: "RSA2",
    sign: await rsaSign(canonical(good), privateKey),
  };
  const wrong = new URLSearchParams({ ...fields, subject: "changed" });
  const bad = await handleApi(
    new Request("https://merchant.example/api/payments/webhooks/alipay", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: wrong.toString(),
    }),
    h.env,
    null,
  );
  assert.equal(await bad.text(), "fail");
  assert.equal(row(h, c.payment.id).status, "pending");
  const ok = await handleApi(
    new Request("https://merchant.example/api/payments/webhooks/alipay", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(fields).toString(),
    }),
    h.env,
    null,
  );
  assert.equal(await ok.text(), "success");
  for (const table of ["payment_intents", "provider_events"])
    assert(
      !JSON.stringify(h.sql.prepare("SELECT * FROM " + table).all()).includes(
        "PRIVATE_BUYER",
      ),
    );
});
test("knowledge-unavailable automatically executes verified full live refund under job lease", async () => {
  const h = configured();
  const c = await checkout(h);
  await notification(h, c.payment);
  const store = new Store(h.env);
  const order = await store.order(c.order.id);
  const at = new Date().toISOString();
  const job = {
    id: "job-auto",
    orderId: order.id,
    stage: "knowledge",
    status: "running",
    attempts: 1,
    createdAt: at,
    updatedAt: at,
    events: [],
    leaseToken: "owned",
  };
  await store.run(
    "INSERT INTO jobs(id,order_id,version,status,data) VALUES(?,?,?,?,?)",
    job.id,
    order.id,
    order.materialVersion,
    "running",
    JSON.stringify(job),
  );
  const restore = fakeProvider(h, async (method) =>
    providerResponse(method, {
      code: "10000",
      out_trade_no: c.payment.id,
      refund_fee: "99.00",
      fund_change: "Y",
    }),
  );
  try {
    assert.equal(
      await refundUnavailableKnowledge(
        store,
        order,
        job,
        order.materialVersion,
      ),
      true,
    );
    assert.equal(row(h, c.payment.id).status, "refunded");
    const result = await store.order(order.id);
    assert.equal(result.paymentStatus, "refunded");
    assert.equal(result.refunds![0].status, "refunded");
    assert.equal(result.job!.status, "cancelled");
  } finally {
    restore();
  }
});
test("refund query rejects wrong refund number, trade, merchant and refund amount", async () => {
  for (const wrong of [
    { out_request_no: "wrong" },
    { out_trade_no: "wrong" },
    { seller_id: "wrong" },
    { app_id: "wrong" },
    { refund_amount: "1.00" },
  ]) {
    const { h, c, r } = await refundFixture();
    const restore = fakeProvider(h, async (method, biz) =>
      method === "alipay.trade.refund"
        ? providerResponse(method, {
            code: "10000",
            out_trade_no: c.payment.id,
            refund_fee: "99.00",
            fund_change: "N",
          })
        : providerResponse(method, {
            code: "10000",
            out_trade_no: c.payment.id,
            out_request_no: biz.out_request_no,
            refund_amount: "99.00",
            refund_status: "REFUND_SUCCESS",
            ...wrong,
          }),
    );
    try {
      await call(
        h.env,
        `/admin/refunds/${r.id}`,
        "POST",
        { action: "approve", note: "approved" },
        admin,
      );
      await reconcilePendingRefunds(new Store(h.env));
      assert.equal(row(h, c.payment.id).status, "paid");
      assert.equal(row(h, c.payment.id).refund_status, "failed");
    } finally {
      restore();
    }
  }
});
test("refund maintenance survives private order/refund deletion and keeps financial result", async () => {
  const { h, c, r } = await refundFixture();
  let finish = false;
  const restore = fakeProvider(h, async (method, biz) =>
    method === "alipay.trade.refund"
      ? providerResponse(method, {
          code: "10000",
          out_trade_no: c.payment.id,
          refund_fee: "99.00",
          fund_change: "N",
        })
      : providerResponse(method, {
          code: "10000",
          out_trade_no: c.payment.id,
          out_request_no: biz.out_request_no,
          refund_amount: "99.00",
          refund_status: finish ? "REFUND_SUCCESS" : "PENDING",
        }),
  );
  try {
    await call(
      h.env,
      `/admin/refunds/${r.id}`,
      "POST",
      { action: "approve", note: "approved" },
      admin,
    );
    await call(h.env, `/orders/${c.order.id}`, "DELETE");
    finish = true;
    await reconcilePendingRefunds(new Store(h.env));
    assert.equal(row(h, c.payment.id).status, "refunded");
    assert.equal(
      (h.sql.prepare("SELECT count(*) n FROM orders").get() as any).n,
      0,
    );
  } finally {
    restore();
  }
});
test("webhook background continuation generates once for concurrent valid notifications", async () => {
  const h = configured();
  const store = new Store(h.env);
  const o = (await call(h.env, "/orders", "POST", { programmeId: "afa" })).body
    .order;
  const fixtures = sampleMaterials("afa");
  for (const f of fixtures)
    await call(h.env, `/orders/${o.id}/materials`, "POST", {
      kind: f.kind,
      name: "student-" + f.kind + ".txt",
      text: f.text,
    });
  const c = (
    await call(h.env, `/orders/${o.id}/pay`, "POST", {
      provider: "alipay",
      device: "desktop",
      idempotencyKey: "background",
    })
  ).body;
  assert(c.payment);
  const reportOrder = await store.order(o.id);
  const materials = reportOrder.materials.map((m) => ({
    ...m,
    text: fixtures.find((f) => f.kind === m.kind)!.text,
  }));
  const report = {
    ...makeSampleReport(
      await store.programme("afa"),
      materials,
      reportOrder.materialVersion,
    ),
    fictional: false,
  };
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async (_url, init) => {
    calls++;
    const payload = JSON.parse(String(init?.body));
    return Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify(
              payload.tool_choice?.function?.name === "submit_report_audit"
                ? { passed: true, issues: [], needsInput: "" }
                : report,
            ),
          },
          finish_reason: "stop",
        },
      ],
      usage: { total_tokens: 1000 },
    });
  };
  const pending: Promise<unknown>[] = [];
  const retain = (p: Promise<unknown>) => {
    pending.push(p);
  };
  try {
    const results = await Promise.all([
      notification(h, c.payment, {}, false, retain),
      notification(h, c.payment, {}, false, retain),
    ]);
    for (const r of results) assert.equal(await r.text(), "success");
    await Promise.all(pending);
    assert.equal(
      (await store.order(o.id)).job?.errorCode,
      "MATERIAL_REVIEW_REQUIRED",
    );
    assert.equal(calls, 0);
    await confirmParsedMaterials(h.env, o.id);
    assert.equal((await store.order(o.id)).status, "delivered");
    assert.equal(calls, 2);
    assert.equal(
      (h.sql.prepare("SELECT count(*) n FROM reports").get() as any).n,
      1,
    );
    assert.equal((await store.order(o.id)).job!.attempts, 1);
  } finally {
    globalThis.fetch = original;
  }
});

test("official signed trade query without optional merchant response fields recovers payment", async () => {
  const h = configured();
  const c = await checkout(h);
  const restore = fakeProvider(h, async (method) =>
    providerResponse(method, {
      code: "10000",
      out_trade_no: c.payment.id,
      total_amount: "99.00",
      trade_status: "TRADE_SUCCESS",
    }),
  );
  try {
    const result = await call(
      h.env,
      `/orders/${c.order.id}/payment-sync`,
      "POST",
      {},
    );
    assert.equal(result.status, 200);
    assert.equal(result.body.order.paymentStatus, "paid");
  } finally {
    restore();
  }
});
test("checkout shares one absolute Asia/Shanghai expiration with both official gateways", async () => {
  for (const device of ["desktop", "mobile"]) {
    const h = configured();
    const c = await checkout(h, device);
    const biz = JSON.parse(
      formFields(c.payment.paymentHtml).fields.biz_content,
    );
    assert.equal(typeof biz.time_expire, "string");
    assert.equal(
      Date.parse(biz.time_expire.replace(" ", "T") + "+08:00"),
      Date.parse(c.payment.expiresAt),
    );
    assert.equal(biz.timeout_express, undefined);
    h.sql
      .prepare(
        "UPDATE payment_intents SET expires_at='2000-01-01T00:00:00.000Z' WHERE id=?",
      )
      .run(c.payment.id);
    assert.equal(
      (
        await call(h.env, `/orders/${c.order.id}/pay`, "POST", {
          provider: "alipay",
          device,
          idempotencyKey: "expired",
        })
      ).body.code,
      "PAYMENT_EXPIRED",
    );
  }
});
test("trade closed after paid fences generation as funds needing review, without claiming a refund", async () => {
  const h = configured();
  const c = await checkout(h);
  await notification(h, c.payment);
  await notification(h, c.payment, {
    notify_id: "externally-closed",
    trade_status: "TRADE_CLOSED",
  });
  assert.equal(row(h, c.payment.id).status, "needs_review");
  const o = await new Store(h.env).order(c.order.id);
  assert.equal(o.status, "refunding");
  assert.equal(o.paymentStatus, "paid");
  assert.equal(
    (await call(h.env, `/orders/${c.order.id}/process`, "POST", {})).status,
    409,
  );
  await notification(h, c.payment, { notify_id: "late-success" });
  assert.equal(row(h, c.payment.id).status, "needs_review");
  assert.equal((await new Store(h.env).order(c.order.id)).status, "refunding");
});
test("refund claim crashed before provider request can query then retry the same stable request", async () => {
  const { h, c, r } = await refundFixture();
  h.sql
    .prepare(
      "UPDATE payment_intents SET refund_id=?,refund_request_no=?,refund_status='processing' WHERE id=?",
    )
    .run(r.id, "refund-" + c.payment.id, c.payment.id);
  let requests = 0;
  const restore = fakeProvider(h, async (method) =>
    method === "alipay.trade.fastpay.refund.query"
      ? providerResponse(method, {
          code: "40004",
          sub_code: "ACQ.REFUND_NOT_EXIST",
        })
      : (requests++,
        providerResponse(method, {
          code: "10000",
          out_trade_no: c.payment.id,
          refund_fee: "99.00",
          fund_change: "Y",
        })),
  );
  try {
    await reconcilePendingRefunds(new Store(h.env));
    assert.equal(row(h, c.payment.id).refund_status, "failed");
    await reconcilePendingRefunds(new Store(h.env));
    assert.equal(requests, 1);
    assert.equal(row(h, c.payment.id).status, "refunded");
  } finally {
    restore();
  }
});

test("signed provider amounts with fractional cents and non-CNY transaction currency are rejected as provider failures", async () => {
  for (const extra of [{ total_amount: "99.001" }, { trans_currency: "USD" }]) {
    const h = configured();
    const c = await checkout(h);
    const restore = fakeProvider(h, async (method) =>
      providerResponse(method, {
        code: "10000",
        out_trade_no: c.payment.id,
        total_amount: "99.00",
        trade_status: "TRADE_SUCCESS",
        ...extra,
      }),
    );
    try {
      assert.equal(
        (await call(h.env, `/orders/${c.order.id}/payment-sync`, "POST", {}))
          .body.code,
        "PAYMENT_PROVIDER_INVALID",
      );
      assert.equal(row(h, c.payment.id).status, "pending");
    } finally {
      restore();
    }
  }
});

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
test("refund rejection winning before a stale approval claim prevents all provider requests", async () => {
  const { h, c, r } = await refundFixture();
  const approvalRead = deferred(),
    resumeApproval = deferred();
  const originalPrepare = h.env.DB.prepare;
  let paused = false;
  h.env.DB.prepare = (query: string) => {
    const statement = originalPrepare(query);
    if (query === "SELECT * FROM payment_intents WHERE order_id=?" && !paused) {
      const first = statement.first.bind(statement);
      statement.first = async () => {
        const snapshot = await first();
        paused = true;
        approvalRead.resolve();
        await resumeApproval.promise;
        return snapshot;
      };
    }
    return statement;
  };
  let providerCalls = 0;
  const restore = fakeProvider(h, async (method) => {
    providerCalls++;
    return providerResponse(method, {
      code: "10000",
      out_trade_no: c.payment.id,
      refund_fee: "99.00",
      fund_change: "Y",
    });
  });
  try {
    const approving = call(
      h.env,
      `/admin/refunds/${r.id}`,
      "POST",
      { action: "approve", note: "approve stale snapshot" },
      admin,
    );
    await approvalRead.promise;
    const rejecting = await call(
      h.env,
      `/admin/refunds/${r.id}`,
      "POST",
      { action: "reject", note: "reject first" },
      admin,
    );
    assert.equal(rejecting.status, 200);
    resumeApproval.resolve();
    const approved = await approving;
    assert.equal(approved.status, 409);
    assert.equal(approved.body.code, "REFUND_STATE_CONFLICT");
    assert.equal(providerCalls, 0);
    assert.equal(row(h, c.payment.id).refund_id, null);
    const order = await new Store(h.env).order(c.order.id);
    assert.equal(order.status, "paid");
    assert.equal(order.refunds![0].status, "rejected");
  } finally {
    resumeApproval.resolve();
    restore();
  }
});
test("refund approval winning before stale rejection denies rejection and leaves cancelled generation stopped", async () => {
  const { h, c, r } = await refundFixture();
  const store = new Store(h.env),
    at = new Date().toISOString();
  const job = {
    id: "refund-race-job",
    orderId: c.order.id,
    stage: "parse",
    status: "cancelled",
    attempts: 0,
    createdAt: at,
    updatedAt: at,
    events: [],
  };
  await store.run(
    "INSERT INTO jobs(id,order_id,version,status,data) VALUES(?,?,?,?,?)",
    job.id,
    c.order.id,
    c.order.materialVersion,
    "cancelled",
    JSON.stringify(job),
  );
  const rejectionReady = deferred(),
    resumeRejection = deferred(),
    providerEntered = deferred(),
    finishProvider = deferred();
  const originalBatch = h.env.DB.batch;
  h.env.DB.batch = async (statements: any[]) => {
    if (
      statements[0]?.query.startsWith("UPDATE refunds SET status=") &&
      statements[0]?.args[0] === "rejected"
    ) {
      rejectionReady.resolve();
      await resumeRejection.promise;
    }
    return originalBatch(statements);
  };
  let providerCalls = 0;
  const restore = fakeProvider(h, async (method) => {
    providerCalls++;
    providerEntered.resolve();
    await finishProvider.promise;
    return providerResponse(method, {
      code: "10000",
      out_trade_no: c.payment.id,
      refund_fee: "99.00",
      fund_change: "Y",
    });
  });
  try {
    const rejecting = call(
      h.env,
      `/admin/refunds/${r.id}`,
      "POST",
      { action: "reject", note: "stale rejection" },
      admin,
    );
    await rejectionReady.promise;
    const approving = call(
      h.env,
      `/admin/refunds/${r.id}`,
      "POST",
      { action: "approve", note: "approve first" },
      admin,
    );
    await providerEntered.promise;
    resumeRejection.resolve();
    const rejected = await rejecting;
    assert.equal(rejected.status, 409);
    assert.equal(rejected.body.code, "REFUND_STATE_CONFLICT");
    const processing = await store.order(c.order.id);
    assert.equal(processing.status, "refunding");
    assert.equal(processing.refunds![0].status, "processing");
    assert.equal(processing.job!.status, "cancelled");
    assert.equal(processing.job!.attempts, 0);
    finishProvider.resolve();
    assert.equal((await approving).status, 200);
    assert.equal(providerCalls, 1);
    assert.equal((await store.order(c.order.id)).paymentStatus, "refunded");
  } finally {
    resumeRejection.resolve();
    finishProvider.resolve();
    restore();
  }
});

async function unpaidCheckoutFixture() {
  const h = configured();
  h.env.BACKGROUND_PROCESSING = "true";
  h.env.TIKHUB_API_KEY = "fake-never-called";
  const o = (await call(h.env, "/orders", "POST", { programmeId: "afa" })).body
    .order;
  for (const kind of ["ps", "cv", "extra", "invitation"])
    await call(h.env, `/orders/${o.id}/materials`, "POST", {
      kind,
      name: `${kind}.txt`,
      text: "Student material with enough verifiable education and work history for this preparation.",
    });
  return { h, order: (await call(h.env, `/orders/${o.id}`)).body.order };
}
for (const provider of ["alipay", "test"] as const) {
  for (const kind of ["extra", "invitation", "ps", "cv"])
    test(`${provider} refuses expired ${kind} before acknowledging any payment`, async () => {
      const { h, order } = await unpaidCheckoutFixture();
      h.sql
        .prepare(
          "UPDATE materials SET data=json_set(data,'$.expiredAt','2020-01-01') WHERE order_id=? AND json_extract(data,'$.kind')=?",
        )
        .run(order.id, kind);
      const r = await call(h.env, `/orders/${order.id}/pay`, "POST", {
        provider,
        device: "desktop",
        idempotencyKey: "expired-" + order.id,
      });
      assert.equal(r.status, 409);
      assert.equal(r.body.code, "MATERIAL_EXPIRED");
      assert.match(r.body.error, /删除|重新上传/);
      assert.equal(
        h.sql.prepare("SELECT COUNT(*) n FROM payment_intents").get()!.n,
        0,
      );
      assert.equal(
        h.sql.prepare("SELECT COUNT(*) n FROM payment_events").get()!.n,
        0,
      );
      assert.equal(
        (await call(h.env, `/orders/${order.id}`)).body.order.paymentStatus,
        "unpaid",
      );
    });
  for (const change of ["optional-expiry", "core-expiry", "pause"] as const)
    test(`${provider} atomically fences concurrent ${change} after checkout preflight`, async () => {
      const { h, order } = await unpaidCheckoutFixture();
      const originalBatch = h.env.DB.batch;
      let intercepted = false;
      h.env.DB.batch = async (statements: any[]) => {
        if (
          !intercepted &&
          statements[0]?.query.startsWith(
            provider === "alipay"
              ? "INSERT OR IGNORE INTO payment_intents"
              : "INSERT OR IGNORE INTO payment_events",
          )
        ) {
          intercepted = true;
          if (change === "pause")
            h.sql
              .prepare(
                "UPDATE programmes SET data=json_set(data,'$.status','paused') WHERE id=?",
              )
              .run(order.programmeId);
          else
            h.sql
              .prepare(
                "UPDATE materials SET data=json_set(data,'$.expiredAt','2020-01-01') WHERE order_id=? AND json_extract(data,'$.kind')=?",
              )
              .run(order.id, change === "core-expiry" ? "ps" : "extra");
        }
        return originalBatch(statements);
      };
      const r = await call(h.env, `/orders/${order.id}/pay`, "POST", {
        provider,
        device: "desktop",
        idempotencyKey: "raced-" + order.id,
      });
      assert.equal(intercepted, true);
      assert.equal(r.status, 409);
      assert.equal(
        r.body.code,
        change === "pause" ? "PROGRAMME_NOT_READY" : "MATERIAL_EXPIRED",
      );
      assert.equal(
        h.sql.prepare("SELECT COUNT(*) n FROM payment_intents").get()!.n,
        0,
      );
      assert.equal(
        h.sql.prepare("SELECT COUNT(*) n FROM payment_events").get()!.n,
        0,
      );
      assert.equal(
        (await call(h.env, `/orders/${order.id}`)).body.order.paymentStatus,
        "unpaid",
      );
      assert.equal(
        h.sql.prepare("SELECT COUNT(*) n FROM work_queue").get()!.n,
        0,
      );
    });
  test(`${provider} refuses an existing draft after its programme is paused even with collection configured`, async () => {
    const { h, order } = await unpaidCheckoutFixture();
    h.sql
      .prepare(
        "UPDATE programmes SET data=json_set(data,'$.status','paused') WHERE id=?",
      )
      .run(order.programmeId);
    const r = await call(h.env, `/orders/${order.id}/pay`, "POST", {
      provider,
      device: "desktop",
      idempotencyKey: "paused-" + order.id,
    });
    assert.equal(r.status, 409);
    assert.equal(r.body.code, "PROGRAMME_NOT_READY");
    assert.equal(
      h.sql.prepare("SELECT COUNT(*) n FROM payment_intents").get()!.n,
      0,
    );
    assert.equal(
      h.sql.prepare("SELECT COUNT(*) n FROM payment_events").get()!.n,
      0,
    );
  });
  test(`${provider} still permits accepted uncollected programmes without collecting before payment`, async () => {
    const { h, order } = await unpaidCheckoutFixture();
    h.sql
      .prepare(
        "UPDATE programmes SET data=json_set(data,'$.status','accepted','$.sources',json('[]'),'$.questions',json('[]')) WHERE id=?",
      )
      .run(order.programmeId);
    const r = await call(h.env, `/orders/${order.id}/pay`, "POST", {
      provider,
      device: "desktop",
      idempotencyKey: "accepted-" + order.id,
    });
    assert.equal(r.status, 200);
    assert.equal(
      h.sql.prepare("SELECT COUNT(*) n FROM collections").get()!.n,
      0,
    );
    assert.equal(h.sql.prepare("SELECT COUNT(*) n FROM jobs").get()!.n, 0);
    assert.equal(
      provider === "alipay"
        ? r.body.payment.status
        : r.body.order.paymentStatus,
      provider === "alipay" ? "pending" : "test_paid",
    );
  });
}

test("refund and split notifications cannot mark an unpaid order paid", async () => {
  for (const event of [
    { out_biz_no: "refund-1" },
    { gmt_refund: "2026-01-01 00:00:00" },
    { refund_fee: "1.00" },
  ] as Record<string, string>[]) {
    const h = configured(),
      c = await checkout(h);
    assert.equal(
      await (await notification(h, c.payment, event)).text(),
      "success",
    );
    assert.equal(row(h, c.payment.id).status, "pending");
    assert.equal(
      (await new Store(h.env).order(c.order.id)).paymentStatus,
      "unpaid",
    );
  }
});
test("unknown trade query remains pending without an HTTP 500", async () => {
  const h = configured(),
    c = await checkout(h);
  const restore = fakeProvider(h, async (method) =>
    providerResponse(method, {
      code: "10000",
      out_trade_no: c.payment.id,
      total_amount: "99.00",
      trade_status: "UNKNOWN_FUTURE_STATE",
    }),
  );
  try {
    const result = await call(
      h.env,
      `/orders/${c.order.id}/payment-sync`,
      "POST",
      {},
    );
    assert.equal(result.status, 200);
    assert.equal(result.body.payment.status, "pending");
  } finally {
    restore();
  }
});
test("close checks order ownership and never closes a paid intent", async () => {
  const h = configured(),
    c = await checkout(h);
  let closes = 0;
  const restore = fakeProvider(h, async (method) => {
    if (method === "alipay.trade.close") closes++;
    return providerResponse(
      method,
      method === "alipay.trade.query"
        ? {
            code: "10000",
            out_trade_no: c.payment.id,
            total_amount: "99.00",
            trade_status: "WAIT_BUYER_PAY",
          }
        : { code: "10000", out_trade_no: c.payment.id },
    );
  });
  try {
    assert.equal(
      (
        await call(
          h.env,
          `/orders/${c.order.id}/payment-close`,
          "POST",
          {},
          other,
        )
      ).status,
      404,
    );
    assert.equal(closes, 0);
    assert.equal(
      (await call(h.env, `/orders/${c.order.id}/payment-close`, "POST", {}))
        .body.payment.status,
      "closed",
    );
    assert.equal(closes, 1);
    assert.equal(
      (await call(h.env, `/orders/${c.order.id}/payment-close`, "POST", {}))
        .status,
      409,
    );
  } finally {
    restore();
  }
});

test("sandbox experience rejects production, remote hosts, cross-origin calls and another browser session", async () => {
  const h = configured();
  const request = (url: string, origin: string, input: unknown, cookie = "") =>
    handleApi(
      new Request(url, {
        method: "POST",
        headers: {
          Origin: origin,
          Cookie: cookie,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(input),
      }),
      h.env,
      null,
    );
  const local = "http://localhost:5173";
  assert.equal(
    (
      await request(local + "/api/payments/sandbox", local, {
        action: "create",
      })
    ).status,
    404,
  );
  h.env.ALIPAY_ENV = "sandbox";
  h.env.APP_PUBLIC_URL = local;
  assert.equal(
    (
      await request(
        "https://merchant.example/api/payments/sandbox",
        "https://merchant.example",
        { action: "create" },
      )
    ).status,
    404,
  );
  assert.equal(
    (
      await request(local + "/api/payments/sandbox", "https://other.example", {
        action: "create",
      })
    ).status,
    403,
  );
  const created = await request(local + "/api/payments/sandbox", local, {
    action: "create",
  });
  const payment = (await created.json()) as any;
  assert.equal(created.status, 200);
  assert.equal(payment.amount, "0.01");
  const cookie = created.headers.get("Set-Cookie")!.split(";")[0];
  const fields = formFields(payment.paymentHtml);
  assert.equal(fields.origin, "https://openapi-sandbox.dl.alipaydev.com");
  assert.equal(new URL(fields.fields.return_url).pathname, "/payments/sandbox");
  assert.equal(
    (
      await request(local + "/api/payments/sandbox", local, {
        action: "query",
        orderId: payment.orderId,
      })
    ).status,
    404,
  );
  const restore = fakeProvider(h, async (method) =>
    providerResponse(method, {
      code: "10000",
      out_trade_no: payment.orderId,
      total_amount: "0.01",
      trade_status: "TRADE_SUCCESS",
    }),
  );
  try {
    const queried = await request(
      local + "/api/payments/sandbox",
      local,
      { action: "query", orderId: payment.orderId },
      cookie,
    );
    assert.equal(((await queried.json()) as any).status, "paid");
  } finally {
    restore();
  }
});

test("official SDK fetch transport verifies raw envelopes, rejects redirects, and preserves signed parameters", async () => {
  const h = configured();
  const original = globalThis.fetch;
  let mode = "valid";
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    assert.equal(url.origin, "https://openapi.alipay.com");
    assert.equal(init?.redirect, "manual");
    if (mode === "redirect")
      return new Response("", {
        status: 302,
        headers: { Location: "https://other.example" },
      });
    const fields = {
      ...Object.fromEntries(url.searchParams),
      ...Object.fromEntries(new URLSearchParams(String(init?.body))),
    };
    assert.equal(
      await rsaVerify(canonical(fields), fields.sign, publicKey),
      true,
    );
    assert.match(fields.timestamp, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    const response = await providerResponse("alipay.trade.query", {
      code: "10000",
      out_trade_no: "verify-transport",
      total_amount: "0.01",
      trade_status: "WAIT_BUYER_PAY",
    });
    if (mode === "tampered")
      return new Response((await response.text()).replace("0.01", "99.00"));
    if (mode === "duplicate")
      return new Response(
        (await response.text()).replace(
          '"sign":',
          '"alipay_trade_query_response":{"code":"10000","trade_status":"TRADE_SUCCESS"},"sign":',
        ),
      );
    return response;
  };
  try {
    assert.equal(
      (
        await alipayRequest(h.env, "alipay.trade.query", {
          out_trade_no: "verify-transport",
        })
      ).trade_status,
      "WAIT_BUYER_PAY",
    );
    for (mode of ["tampered", "redirect", "duplicate"])
      await assert.rejects(() =>
        alipayRequest(h.env, "alipay.trade.query", {
          out_trade_no: "verify-transport",
        }),
      );
  } finally {
    globalThis.fetch = original;
  }
});
