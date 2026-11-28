/* eslint-disable @typescript-eslint/no-explicit-any -- Network boundaries and untrusted provider payloads are intentionally emulated. */
import test from "node:test";
import assert from "node:assert/strict";
import { setup, call, user, other, admin, payAndConfirm } from "./harness";
import { sampleMaterials, makeSampleReport } from "../lib/sample";
async function acceptedOrders(count = 2) {
  const fixture = setup(),
    { env } = fixture;
  env.TIKHUB_API_KEY = "fake-only";
  env.DEEPSEEK_API_KEY = "fake-only";
  const programme = (
    await call(
      env,
      "/admin/programmes",
      "POST",
      {
        school: "Test University",
        name: "测试自动专业",
        shortName: "TP",
        aliases: ["测试自动专业"],
      },
      admin,
    )
  ).body.programme;
  assert.equal(
    (
      await call(
        env,
        `/admin/programmes/${programme.id}`,
        "PATCH",
        { status: "accepted" },
        admin,
      )
    ).status,
    200,
  );
  const ids: string[] = [],
    identities = Array.from({ length: count }, (_, i) =>
      i === 0 ? user : i === 1 ? other : { ...user, userId: "student-" + i },
    );
  for (const identity of identities) {
    const id = (
      await call(
        env,
        "/orders",
        "POST",
        { programmeId: programme.id },
        identity,
      )
    ).body.order.id;
    ids.push(id);
    for (const material of sampleMaterials("tle"))
      await call(
        env,
        `/orders/${id}/materials`,
        "POST",
        {
          kind: material.kind,
          name: "student-" + material.kind + ".txt",
          text: material.text,
        },
        identity,
      );
  }
  return { ...fixture, ids, programme, identities };
}
function provider(beforeFirstDetail?: () => Promise<void>) {
  const calls = { searches: 0, details: 0, generations: 0 };
  const fetcher = (async (url: any, init: any) => {
    const u = new URL(url);
    if (u.hostname === "api.tikhub.io") {
      if (u.pathname.endsWith("search_notes")) {
        calls.searches++;
        return Response.json({
          code: 200,
          data: {
            items: Array.from({ length: 5 }, (_, i) => ({
              note: {
                id: "1234567890abcdef1234567" + i,
                title: "Test University 测试自动专业 面经",
              },
            })),
          },
        });
      }
      calls.details++;
      if (calls.details === 1) await beforeFirstDetail?.();
      return Response.json({
        code: 200,
        data: {
          note_list: [
            {
              id: u.searchParams.get("note_id"),
              title: "Test University 测试自动专业 面经",
              desc:
                "Test University 测试自动专业面试：自我介绍；Why申请动机；项目经历；Python工具。记录" +
                u.searchParams.get("note_id"),
            },
          ],
        },
      });
    }
    const payload = JSON.parse(init.body);
    if (payload.max_tokens === 2200)
      return Response.json({
        choices: [
          {
            message: { content: '{"passed":true,"issues":[]}' },
            finish_reason: "stop",
          },
        ],
        usage: { total_tokens: 200 },
      });
    calls.generations++;
    const input = JSON.parse(payload.messages[1].content),
      report = makeSampleReport(input.programme, input.materials, 1);
    return Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              ...report,
              summary: "测试提供商返回的完整双语报告",
            }),
          },
          finish_reason: "stop",
        },
      ],
      usage: { total_tokens: 1000 },
    });
  }) as typeof fetch;
  return { calls, fetcher };
}
test("two accepted-project paid orders share one first collection and are refunded when it yields only four questions", async () => {
  const { env, sql, ids, programme } = await acceptedOrders(),
    mock = provider(),
    original = globalThis.fetch;
  globalThis.fetch = mock.fetcher;
  try {
    const orders = await Promise.all(
      ids.map((id, i) =>
        payAndConfirm(
          env,
          `/orders/${id}/pay`,
          "POST",
          { provider: "test", idempotencyKey: "accepted-" + i },
          i === 0 ? user : other,
        ),
      ),
    );
    for (const result of orders) {
      assert.equal(result.status, 200);
      assert.equal(
        result.body.order.status,
        "refunded",
        result.body.order.job?.error,
      );
      assert.equal(result.body.order.report, undefined);
      assert.equal(result.body.order.refunds[0].amount, 99);
    }
    assert.deepEqual(mock.calls, { searches: 2, details: 5, generations: 0 });
    assert.equal(
      (sql.prepare("SELECT COUNT(*) n FROM collections").get() as any).n,
      1,
    );
    const result = (
      await call(
        env,
        `/admin/programmes/${programme.id}`,
        "GET",
        undefined,
        admin,
      )
    ).body.programme;
    assert.equal(result.status, "unavailable");
    assert.match(result.summary, /不代表.*人数|不同来源/);
    assert.equal(
      (
        await call(
          env,
          `/admin/programmes/${programme.id}`,
          "PATCH",
          { status: "accepted" },
          admin,
        )
      ).status,
      409,
    );
  } finally {
    globalThis.fetch = original;
  }
});
test("insufficient first collection refunds five paid orders after all bounded waits expire", async () => {
  const { env, ids, identities } = await acceptedOrders(5),
    original = globalThis.fetch;
  let started: () => void = () => {},
    release: () => void = () => {};
  const entered = new Promise<void>((r) => {
      started = r;
    }),
    blocked = new Promise<void>((r) => {
      release = r;
    }),
    mock = provider(async () => {
      started();
      await blocked;
    });
  globalThis.fetch = mock.fetcher;
  try {
    const first = payAndConfirm(
      env,
      `/orders/${ids[0]}/pay`,
      "POST",
      { provider: "test", idempotencyKey: "slow-first" },
      user,
    );
    await entered;
    const waiting = await Promise.all(
      ids
        .slice(1)
        .map((id, i) =>
          payAndConfirm(
            env,
            `/orders/${id}/pay`,
            "POST",
            { provider: "test", idempotencyKey: "slow-" + i },
            identities[i + 1],
          ),
        ),
    );
    for (const result of waiting) {
      assert.equal(result.body.order.status, "needs_input");
      assert.match(result.body.order.job.error, /仍在准备/);
      assert.equal(result.body.order.job.attempts, 0);
    }
    release();
    assert.equal((await first).body.order.status, "refunded");
    for (let i = 1; i < ids.length; i++) {
      const resumed = (
        await call(env, `/orders/${ids[i]}`, "GET", undefined, identities[i])
      ).body.order;
      assert.equal(resumed.status, "refunded");
      assert.equal(resumed.job.status, "cancelled");
    }
    assert.deepEqual(mock.calls, { searches: 2, details: 5, generations: 0 });
  } finally {
    release();
    globalThis.fetch = original;
  }
});
