import test from "node:test";
import assert from "node:assert/strict";
import { setup } from "./harness";
import { Store } from "../lib/store";
import { curateKnowledge } from "../lib/knowledge-curation";
import type { Programme } from "../lib/types";

test("useful compiled questions remain usable even when the source promotes paid coaching", async () => {
  const { env } = setup();
  env.DEEPSEEK_API_KEY = "fake-only";
  const store = new Store(env);
  const p: Programme = {
    id: "value-policy",
    school: "香港大学",
    name: "ECIC",
    shortName: "ECIC",
    aliases: [],
    status: "needs_review",
    version: 1,
    sourceCount: 2,
    questionCount: 0,
    summary: "",
    updatedAt: "2026-11-07",
    sources: [
      {
        id: "useful-ad",
        title: "ECIC题目与辅导",
        url: "https://example.com/useful",
        excerpt: "辅导推广及具体问题",
        content: "我们提供1v1辅导。如何比较微信支付和支付宝？",
        type: "未核验",
      },
      {
        id: "catalogue",
        title: "186道题出售",
        url: "https://example.com/catalogue",
        excerpt: "仅宣传",
        content: "186道真题，购买后可见。",
        type: "未核验",
      },
    ],
  };
  const result = await curateKnowledge(store, p, async (_input, init) => {
    const payload = JSON.parse(String(init?.body));
    assert.ok(
      payload.messages[0].content.includes(
        "广告、推广、机构或第三方身份均不得作为排除条件",
      ),
    );
    assert.equal(JSON.parse(payload.messages[1].content).sources.length, 2);
    return Response.json({
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              sourceIds: ["useful-ad"],
              sourceDecisions: [
                {
                  sourceId: "useful-ad",
                  status: "included",
                  reason: "含可直接复习的支付工具比较问题，推广不影响信息价值",
                  sourceKind: "compiled",
                },
                {
                  sourceId: "catalogue",
                  status: "excluded",
                  reason: "仅题库数量与售卖信息，没有具体题干",
                  sourceKind: "unknown",
                },
              ],
              questions: [
                {
                  zh: "如何比较微信支付和支付宝？",
                  en: "How would you compare WeChat Pay and Alipay?",
                  title: "支付工具比较",
                  theme: "电子支付",
                  evidence: [
                    {
                      sourceId: "useful-ad",
                      quote: "如何比较微信支付和支付宝？",
                    },
                  ],
                },
              ],
              interviewFlow: { overview: "", steps: [], variations: [] },
            }),
          },
        },
      ],
    });
  });
  assert.equal(result.sources!.length, 1);
  assert.equal(result.sources![0].type, "第三方汇编");
  assert.equal(result.questions!.length, 1);
  assert.equal(result.questions![0].intent, "有来源依据的项目备考问题整理");
  assert.equal(result.unavailability!.interviewQuestionCount, 1);
});

test("an omitted provenance classification cannot preserve an old firsthand label", async () => {
  const { env } = setup();
  env.DEEPSEEK_API_KEY = "fake-only";
  const store = new Store(env);
  const p: Programme = {
    id: "unknown-provenance",
    school: "香港大学",
    name: "ECIC",
    shortName: "ECIC",
    aliases: [],
    status: "needs_review",
    version: 1,
    sourceCount: 1,
    questionCount: 0,
    summary: "",
    updatedAt: "2026-11-07",
    sources: [
      {
        id: "legacy",
        title: "问题",
        url: "https://example.com/post",
        excerpt: "为什么选择ECIC？",
        content: "为什么选择ECIC？",
        type: "亲历面经",
      },
    ],
  };
  const result = await curateKnowledge(store, p, async () =>
    Response.json({
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              sourceIds: ["legacy"],
              sourceDecisions: [
                {
                  sourceId: "legacy",
                  status: "included",
                  reason: "有明确可答问题",
                },
              ],
              questions: [
                {
                  zh: "为什么选择ECIC？",
                  en: "Why ECIC?",
                  title: "动机",
                  theme: "动机",
                  evidence: [{ sourceId: "legacy", quote: "为什么选择ECIC？" }],
                },
              ],
              interviewFlow: { overview: "", steps: [], variations: [] },
            }),
          },
        },
      ],
    }),
  );
  assert.equal(result.sources![0].type, "来源性质待核验");
});
