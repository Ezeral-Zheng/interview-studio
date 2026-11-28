/* eslint-disable @typescript-eslint/no-explicit-any -- Tests deliberately cover malformed JSON and emulate platform boundary adapters. */
import test from "node:test";
import assert from "node:assert/strict";
import { handleApi } from "../lib/api";
import { extractText } from "unpdf";
import { setup, call, user, admin, other, payAndConfirm } from "./harness";
test("anonymous protected APIs and admin APIs enforce server identity", async () => {
  const { env } = setup();
  assert.equal(
    (await call(env, "/orders", "POST", { programmeId: "afa" }, null)).status,
    401,
  );
  assert.equal((await call(env, "/admin")).status, 403);
});
test("test payment automatically generates complete fixture report with no admin action", async () => {
  const { env, sql } = setup();
  const created = await call(env, "/orders", "POST", {
    programmeId: "afa",
    fictional: true,
  });
  assert.equal(created.status, 200);
  const id = created.body.order.id;
  assert.equal(created.body.order.fictional, false);
  await call(env, `/orders/${id}/sample-materials`, "POST", {});
  const paid = await call(env, `/orders/${id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: "pay-one",
  });
  assert.equal(paid.body.order.status, "delivered");
  assert.equal(paid.body.order.report.core.length, 8);
  assert.equal(paid.body.order.report.extensions.length, 12);
  assert.equal(
    (await call(env, `/orders/${id}`, "GET", undefined, other)).status,
    404,
  );
  await call(env, `/orders/${id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: "pay-one",
  });
  assert.equal(
    (sql.prepare("SELECT COUNT(*) n FROM reports").get() as any).n,
    1,
  );
});
test("unpaid private bytes and parsing remain blocked even for admin", async () => {
  const { env, sql } = setup();
  const o = (await call(env, "/orders", "POST", { programmeId: "afa" })).body
    .order;
  const uploaded = await call(env, `/orders/${o.id}/materials`, "POST", {
    kind: "invitation",
    name: "invite.txt",
    text: "private invitation must not be parsed before payment",
  });
  const mid = uploaded.body.order.materials[0].id;
  assert.equal(
    (
      await call(
        env,
        `/admin/orders/${o.id}/materials/${mid}`,
        "GET",
        undefined,
        admin,
      )
    ).status,
    409,
  );
  assert.equal(
    (await call(env, `/orders/${o.id}/process`, "POST", {})).status,
    409,
  );
  assert.equal(
    (sql.prepare("SELECT parsed_text FROM materials").get() as any).parsed_text,
    null,
  );
});
test("refund prevents regeneration; deletion erases private material and reports but retains ledger", async () => {
  const { env, sql, objects } = setup();
  const id = (await call(env, "/orders", "POST", { programmeId: "tle" })).body
    .order.id;
  await call(env, `/orders/${id}/sample-materials`, "POST", {});
  await call(env, `/orders/${id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: "refund-pay",
  });
  await call(env, `/orders/${id}/refund`, "POST", { reason: "测试退款" });
  assert.equal(
    (await call(env, `/orders/${id}/process`, "POST", {})).status,
    409,
  );
  assert.equal((await call(env, `/orders/${id}`, "DELETE")).status, 200);
  assert.equal(objects.size, 0);
  for (const table of ["materials", "reports", "jobs"])
    assert.equal(
      (sql.prepare(`SELECT COUNT(*) n FROM ${table}`).get() as any).n,
      0,
    );
  assert.equal(
    (sql.prepare("SELECT COUNT(*) n FROM payment_events").get() as any).n,
    1,
  );
});
test("admin bootstrap token claims a single authenticated identity only once", async () => {
  const { env } = setup();
  assert.equal(
    (await call(env, "/admin/activate", "POST", { token: "wrong" })).status,
    403,
  );
  assert.equal(
    (await call(env, "/admin/activate", "POST", { token: "once-secret" }))
      .status,
    200,
  );
  assert.equal(
    (
      await call(
        env,
        "/admin/activate",
        "POST",
        { token: "once-secret" },
        other,
      )
    ).status,
    409,
  );
  assert.equal((await call(env, "/admin")).status, 200);
});
test("real paid text never receives a fabricated fixture when the model is not configured", async () => {
  const { env } = setup();
  const id = (await call(env, "/orders", "POST", { programmeId: "afa" })).body
    .order.id;
  for (const kind of ["ps", "cv"])
    await call(env, `/orders/${id}/materials`, "POST", {
      kind,
      name: kind + ".txt",
      text: "This is real student material about my accounting coursework and analytical experience, with sufficient text for parsing.",
    });
  const paid = await payAndConfirm(env, `/orders/${id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: "real-key",
  });
  assert.equal(paid.body.order.status, "failed");
  assert.equal(paid.body.order.report, undefined);
  assert.match(paid.body.order.job.error, /密钥/);
});
test("screenshot invitation blocks complete delivery with an explicit OCR action", async () => {
  const { env } = setup();
  const id = (await call(env, "/orders", "POST", { programmeId: "afa" })).body
    .order.id;
  for (const kind of ["ps", "cv"])
    await call(env, `/orders/${id}/materials`, "POST", {
      kind,
      name: kind + ".txt",
      text: "Sufficient real text about coursework and personal project contributions for a core material.",
    });
  const form = new FormData();
  form.append("kind", "invitation");
  form.append(
    "file",
    new File([new Uint8Array([137, 80, 78, 71])], "invitation.png", {
      type: "image/png",
    }),
  );
  await handleApi(
    new Request("https://test.local/api/orders/" + id + "/materials", {
      method: "POST",
      body: form,
    }),
    env,
    user,
  );
  const paid = await call(env, `/orders/${id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: "image-key",
  });
  assert.equal(paid.body.order.status, "needs_input");
  assert.match(
    paid.body.order.materials
      .find((m: any) => m.kind === "invitation")
      .review.warnings.join(" "),
    /OCR/,
  );
  assert.equal(paid.body.order.report, undefined);
});
test("settings store API key as authenticated ciphertext and never return it", async () => {
  const { env, sql } = setup();
  const saved = await call(
    env,
    "/admin/settings",
    "PATCH",
    { apiKey: "sk-very-private", model: "deepseek-flash" },
    admin,
  );
  assert.equal(saved.status, 200);
  assert.equal(saved.body.settings.providerConfigured, true);
  assert.ok(!JSON.stringify(saved.body).includes("sk-very-private"));
  assert.ok(
    !(sql.prepare("SELECT data FROM settings").get() as any).data.includes(
      "sk-very-private",
    ),
  );
});
test("revision preserves both reports and the admin sees every generation job", async () => {
  const { env } = setup();
  const id = (await call(env, "/orders", "POST", { programmeId: "afa" })).body
    .order.id;
  await call(env, `/orders/${id}/sample-materials`, "POST", {});
  const first = (
    await call(env, `/orders/${id}/pay`, "POST", {
      provider: "test",
      idempotencyKey: "rev-key",
    })
  ).body.order;
  await call(env, `/orders/${id}/revise`, "POST", {});
  const next = (await call(env, `/orders/${id}/process`, "POST", {})).body
    .order;
  assert.equal(next.reports.length, 2);
  assert.equal(
    (await call(env, `/orders/${id}/report?version=${first.report.version}`))
      .body.report.id,
    first.report.id,
  );
  assert.equal(
    (await call(env, "/admin", "GET", undefined, admin)).body.jobs.length,
    2,
  );
});
test("approved test refund is idempotent and never described as real money", async () => {
  const { env } = setup();
  const id = (await call(env, "/orders", "POST", { programmeId: "afa" })).body
    .order.id;
  await call(env, `/orders/${id}/sample-materials`, "POST", {});
  await call(env, `/orders/${id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: "approve-key",
  });
  const r = (
    await call(env, `/orders/${id}/refund`, "POST", { reason: "测试" })
  ).body.order.refunds[0];
  for (let i = 0; i < 2; i++)
    assert.equal(
      (
        await call(
          env,
          `/admin/refunds/${r.id}`,
          "POST",
          { action: "approve", note: "仅测试账本，无真实资金" },
          admin,
        )
      ).status,
      200,
    );
  const o = (await call(env, `/orders/${id}`)).body.order;
  assert.equal(o.paymentStatus, "test_refunded");
  assert.equal(o.refunds[0].status, "test_refunded");
  assert.equal(
    (await call(env, `/orders/${id}/process`, "POST", {})).status,
    409,
  );
});
test("global programme request is private authenticated feedback", async () => {
  const { env } = setup();
  assert.equal(
    (
      await call(env, "/feedback", "POST", {
        type: "programme_request",
        message: "目标项目未收录，请评估",
      })
    ).status,
    200,
  );
  const data = (await call(env, "/admin", "GET", undefined, admin)).body;
  assert.equal(data.feedbacks[0].userId, user.userId);
  assert.equal(data.feedbacks[0].orderId, "");
});
test("admin correction creates a checked report version and can export paid reports", async () => {
  const { env } = setup();
  const id = (await call(env, "/orders", "POST", { programmeId: "afa" })).body
    .order.id;
  await call(env, `/orders/${id}/sample-materials`, "POST", {});
  await call(env, `/orders/${id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: "admin-version",
  });
  const revised = await call(
    env,
    `/admin/orders/${id}/regenerate`,
    "POST",
    {},
    admin,
  );
  assert.equal(revised.status, 200);
  assert.equal(revised.body.order.reports.length, 2);
  assert.equal(revised.body.order.status, "delivered");
  const exported = await handleApi(
    new Request(`https://test.local/api/orders/${id}/export`),
    env,
    admin,
  );
  assert.equal(exported.status, 200);
  assert.equal(exported.headers.get("Content-Type"), "application/pdf");
  assert.equal(
    new TextDecoder().decode(
      new Uint8Array(await exported.arrayBuffer()).slice(0, 5),
    ),
    "%PDF-",
  );
});
test("explicit retries remain available after three processing failures", async () => {
  const { env } = setup();
  const id = (await call(env, "/orders", "POST", { programmeId: "afa" })).body
    .order.id;
  for (const kind of ["ps", "cv"])
    await call(env, `/orders/${id}/materials`, "POST", {
      kind,
      name: kind + ".txt",
      text: "Sufficient real personal material for parsing, including actual coursework and project details.",
    });
  await payAndConfirm(env, `/orders/${id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: "retry-budget",
  });
  for (let i = 0; i < 4; i++)
    await call(env, `/orders/${id}/process`, "POST", {});
  const o = (await call(env, `/orders/${id}`)).body.order;
  assert.equal(o.job.attempts, 5);
  assert.equal(
    (await call(env, `/admin/jobs/${o.job.id}/retry`, "POST", {}, admin))
      .status,
    200,
  );
});
test("rejecting a pre-delivery refund restores a safely claimable generation job", async () => {
  const { env } = setup();
  const id = (await call(env, "/orders", "POST", { programmeId: "afa" })).body
    .order.id;
  for (const kind of ["ps", "cv"])
    await call(env, `/orders/${id}/materials`, "POST", {
      kind,
      name: kind + ".txt",
      text: "Real student material that is sufficient for parsing coursework and individual project contributions.",
    });
  await payAndConfirm(env, `/orders/${id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: "reject-resume",
  });
  const requested = (
    await call(env, `/orders/${id}/refund`, "POST", {
      reason: "暂时停止，待协商",
    })
  ).body.order;
  const r = requested.refunds[0];
  assert.equal(requested.job.status, "cancelled");
  await call(
    env,
    `/admin/refunds/${r.id}`,
    "POST",
    { action: "reject", note: "已协商恢复原服务" },
    admin,
  );
  const resumed = (await call(env, `/orders/${id}`)).body.order;
  assert.notEqual(resumed.job.status, "cancelled");
  assert.equal(resumed.job.attempts, 2);
  assert.equal(resumed.status, "failed");
});
test("export version query selects exactly the requested historical report", async () => {
  const { env } = setup();
  const id = (await call(env, "/orders", "POST", { programmeId: "afa" })).body
    .order.id;
  await call(env, `/orders/${id}/sample-materials`, "POST", {});
  const first = (
    await call(env, `/orders/${id}/pay`, "POST", {
      provider: "test",
      idempotencyKey: "export-version",
    })
  ).body.order.report;
  await call(env, `/orders/${id}/revise`, "POST", {});
  await call(env, `/orders/${id}/process`, "POST", {});
  const old = await handleApi(
    new Request(
      `https://test.local/api/orders/${id}/export?version=${first.version}`,
    ),
    env,
    user,
  );
  assert.equal(old.status, 200);
  const { text } = await extractText(new Uint8Array(await old.arrayBuffer()), {
    mergePages: true,
  });
  assert.ok(text.includes(first.core[0].zh));
  assert.equal(
    (
      await handleApi(
        new Request(`https://test.local/api/orders/${id}/export?version=999`),
        env,
        user,
      )
    ).status,
    404,
  );
});
test("a material upload paused in R2 cannot resurrect a concurrently refunded order", async () => {
  const { env, objects } = setup();
  const id = (await call(env, "/orders", "POST", { programmeId: "afa" })).body
    .order.id;
  for (const kind of ["ps", "cv"])
    await call(env, `/orders/${id}/materials`, "POST", {
      kind,
      name: kind + ".txt",
      text: "Real student material that is long enough to parse for personal coursework and project contributions.",
    });
  await call(env, `/orders/${id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: "upload-refund-race",
  });
  let started: () => void = () => {},
    release: () => void = () => {};
  const entered = new Promise<void>((r) => {
      started = r;
    }),
    blocked = new Promise<void>((r) => {
      release = r;
    });
  const put = env.BUCKET.put.bind(env.BUCKET);
  env.BUCKET.put = async (...args: any[]) => {
    started();
    await blocked;
    return put(...args);
  };
  const upload = call(env, `/orders/${id}/materials`, "POST", {
    kind: "extra",
    name: "extra.txt",
    text: "Additional private student project notes sufficiently long for an extra material.",
  });
  await entered;
  const refund = (
    await call(env, `/orders/${id}/refund`, "POST", {
      reason: "退款并停止生成",
    })
  ).body.order.refunds[0];
  await call(
    env,
    `/admin/refunds/${refund.id}`,
    "POST",
    { action: "approve", note: "测试退款确认" },
    admin,
  );
  release();
  const result = await upload;
  const o = (await call(env, `/orders/${id}`)).body.order;
  assert.equal(result.status, 409);
  assert.equal(o.status, "refunded");
  assert.equal(o.paymentStatus, "test_refunded");
  assert.equal(o.materials.length, 2);
  assert.equal(objects.size, 2);
});
