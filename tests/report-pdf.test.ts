import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  PDFDocument,
  PDFName,
  PDFArray,
  PDFDict,
  PDFRawStream,
  decodePDFRawStream,
} from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { unzlibSync } from "fflate";
import { extractText, getDocumentProxy } from "unpdf";
import { reportPdf } from "../lib/report-pdf";
import { makeProgrammeSummary } from "../lib/programme-summary";
import { handleApi } from "../lib/api";
import { setup, call, user, other, admin } from "./harness";
import { Store } from "../lib/store";
import type { Programme } from "../lib/types";
import { makeSampleReport, sampleMaterials } from "../lib/sample";
import { seedProgrammes } from "../lib/seed";

const programme = JSON.parse(
  readFileSync(new URL("../lib/curated-hku-cs.json", import.meta.url), "utf8"),
) as Programme;

async function checkedPages(bytes: Uint8Array) {
  const document = await getDocumentProxy(bytes.slice());
  const pages: string[] = [];
  try {
    for (let n = 1; n <= document.numPages; n++) {
      const page = await document.getPage(n);
      const items = (await page.getTextContent()).items.filter(
        (item) => "str" in item,
      );
      const content = items.map((item) => item.str).join("");
      assert.match(
        content,
        /[^\d\s]/,
        `page ${n} must contain more than a footer`,
      );
      for (const item of items)
        if (item.str.trim()) {
          assert.ok(
            item.transform[4] >= 56,
            `page ${n}: text crosses left margin`,
          );
          assert.ok(
            item.transform[4] + item.width <= 540,
            `page ${n}: text crosses right margin`,
          );
          assert.ok(
            item.transform[5] >= 55 && item.transform[5] <= 781,
            `page ${n}: text crosses vertical margins`,
          );
        }
      pages.push(content);
    }
  } finally {
    await document.destroy();
  }
  return pages;
}

test("embedded Chinese glyph outlines remain intact, including characters that disappear with font subsetting", async () => {
  const { env, sql } = setup();
  env.REPORT_FORMAT_VERSION = "4";
  const store = new Store(env);
  await store.init();
  const p = await store.programme("afa");
  sql.close();
  const pdf = await PDFDocument.load(
    await reportPdf(makeProgrammeSummary(p, 1)),
  );
  const packed = JSON.parse(
    readFileSync(
      new URL("../lib/pdf-assets/droid-sans-fallback.json", import.meta.url),
      "utf8",
    ),
  );
  const original = fontkit.create(
    unzlibSync(
      Uint8Array.from(atob(packed.deflateBase64), (c) => c.charCodeAt(0)),
    ),
  );
  const checked = new Set<string>();
  const decode = (dictionary: PDFDict, key: string) => {
    const stream = dictionary.lookup(PDFName.of(key));
    assert.ok(stream instanceof PDFRawStream);
    return decodePDFRawStream(stream).decode();
  };
  let verified = 0;
  for (const page of pdf.getPages()) {
    const fonts = page.node.Resources()!.lookup(PDFName.of("Font"), PDFDict);
    for (const [, ref] of fonts.entries()) {
      if (checked.has(ref.toString())) continue;
      checked.add(ref.toString());
      const font = pdf.context.lookup(ref, PDFDict);
      if (!font.has(PDFName.of("DescendantFonts"))) continue;
      const descendant = font
        .lookup(PDFName.of("DescendantFonts"), PDFArray)
        .lookup(0, PDFDict);
      const descriptor = descendant.lookup(
        PDFName.of("FontDescriptor"),
        PDFDict,
      );
      const embedded = fontkit.create(decode(descriptor, "FontFile2"));
      const cmap = new TextDecoder().decode(decode(font, "ToUnicode"));
      for (const character of new Set(
        "香港理工大学面试总结自我介绍申请动机为什么选择会计金融分析课程职业规划",
      )) {
        const mapping = cmap.match(
          new RegExp(
            `<([0-9a-f]{4})>\\s*<${character.codePointAt(0)!.toString(16)}>`,
            "i",
          ),
        );
        assert.ok(mapping, `missing character mapping: ${character}`);
        const actual = embedded.getGlyph(parseInt(mapping[1], 16)).path.toSVG();
        const expected = original
          .glyphForCodePoint(character.codePointAt(0)!)
          .path.toSVG();
        assert.ok(expected.length > 0);
        assert.equal(
          actual,
          expected,
          `visible outline was lost or corrupted: ${character}`,
        );
        verified++;
      }
    }
  }
  assert.ok(verified > 30);
});

test("other existing programme summaries use the same PDF engine without blank pages, clipped questions or browser headers", async () => {
  const { env, sql } = setup();
  env.REPORT_FORMAT_VERSION = "4";
  const store = new Store(env);
  await store.init();
  try {
    for (const id of ["afa", "tle"]) {
      const p = await store.programme(id);
      if (id === "afa") assert.equal(p.questions!.length, 83);
      const r = makeProgrammeSummary(p, 1);
      const pages = await checkedPages(await reportPdf(r));
      const content = pages.join("").replace(/\s/g, "");
      for (const q of r.summaryQuestions!)
        assert.ok(content.includes(q.zh.replace(/\s/g, "")), `${id}: ${q.id}`);
      assert.ok(!/127\.0\.0\.1|window\.print|另存为PDF/.test(content));
      assert.ok(pages[0].includes(p.name));
      if (p.formatVersion === 4) {
        const flowIndex = pages.findIndex(
          (page) => page.startsWith("面试流程") && page.includes("笔试情况"),
        );
        assert.ok(flowIndex > 0);
        assert.ok(
          pages[flowIndex].includes(
            p.interviewFlow!.steps.at(-1)!.description.replace(/\s/g, ""),
          ),
        );
      }
    }
  } finally {
    sql.close();
  }
});

test("personalized PDF pagination handles long bilingual answers, discussion points, long headings and wide code", async () => {
  const base = makeSampleReport(seedProgrammes[0], sampleMaterials("afa"));
  const { env, sql } = setup();
  env.REPORT_FORMAT_VERSION = "4";
  const store = new Store(env);
  await store.init();
  const actualAfa = await store.programme("afa");
  sql.close();
  const r = {
    ...base,
    formatVersion: 4 as const,
    documentPrefix: "PolyUAFA",
    programmeLabel: "香港理工大学 MSc AFA",
    fictional: true,
    interviewFlow: actualAfa.interviewFlow,
    writtenExam: { status: "absent" as const, evidence: [], questions: [] },
    extensions: [],
  };
  r.core = [
    {
      ...base.core[0],
      id: "long-answer",
      title: "解释分析过程与具体操作",
      category: "个人问答",
      english:
        "Explain the analysis and the individual contribution. ".repeat(150) +
        "ANSWER_END",
      chinese:
        "说明数据处理步骤、个人贡献与分析结论。".repeat(160) + "回答结束",
    },
    {
      ...base.core[0],
      id: "discussion",
      answerMode: "discussion",
      title: "围绕给定案例阐述不同方案的影响".repeat(6),
      category: "讨论",
      points: Array.from({ length: 6 }, (_, i) => ({
        zh: `${i + 1}. 比较方案的适用条件与影响。`.repeat(18),
        en: `Point ${i + 1}: Compare the assumptions and effects. `.repeat(18),
      })),
    },
    {
      ...base.core[0],
      id: "wide-code",
      title: "保留代码缩进和连续长字符",
      category: "技术解释",
      zh:
        '```python\nfor i in range(100):\n    result = "' +
        "x".repeat(250) +
        '"\n    print(result)\n```',
      en: "",
      english: "CODE_ANSWER_END",
      chinese: "代码说明结束",
    },
  ];
  const pages = await checkedPages(await reportPdf(r));
  const content = pages.join("").replace(/\s/g, "");
  for (const text of [
    "ANSWER_END",
    "回答结束",
    "Point 6:",
    "print(result)",
    "CODE_ANSWER_END",
    "代码说明结束",
  ])
    assert.ok(content.includes(text.replace(/\s/g, "")), text);
});

test("unfenced Python code retains nested indentation in the exported PDF", async () => {
  const report = makeProgrammeSummary(programme, 1);
  report.productType = "personalized";
  report.core = [
    {
      ...makeSampleReport(programme, sampleMaterials("afa")).core[0],
      id: "indent",
      category: "代码题",
      title: "保留缩进",
      zh: "比较两个值。",
      en: "Compare two values.",
      answerMode: "written",
      english:
        "def compare(a, b):\n    if a + b > b + a:\n        return -1\n    return 0",
      chinese: "比较拼接结果。",
      points: [],
    },
  ];
  const doc = await getDocumentProxy(await reportPdf(report));
  const positions = new Map<string, { x: number; font: string }>();
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const lines = new Map<
        number,
        { text: string; x: number; font: string }[]
      >();
      for (const item of (await page.getTextContent()).items)
        if ("str" in item) {
          const y = item.transform[5];
          const line = lines.get(y) ?? [];
          line.push({
            text: item.str,
            x: item.transform[4],
            font: item.fontName,
          });
          lines.set(y, line);
        }
      for (const line of lines.values()) {
        line.sort((a, b) => a.x - b.x);
        const text = line
          .map((item) => item.text)
          .join("")
          .trim()
          .replace(/\s+/g, " ");
        const first = line.find((item) => item.text.trim());
        if (first && /^(def compare|if a \+ b|return -1|return 0)/.test(text))
          positions.set(text, { x: first.x, font: first.font });
      }
    }
  } finally {
    await doc.destroy();
  }
  const definition = positions.get("def compare(a, b):")!,
    branch = positions.get("if a + b > b + a:")!,
    nested = positions.get("return -1")!,
    fallback = positions.get("return 0")!;
  assert.ok(
    definition && branch && nested && fallback,
    JSON.stringify([...positions]),
  );
  assert.ok(branch.x > definition.x + 20);
  assert.ok(nested.x > branch.x + 20);
  assert.equal(fallback.x, branch.x);
  assert.equal(branch.font, definition.font);
  assert.equal(nested.font, definition.font);
});

test("PDF preserves long bilingual answers, code, legacy written questions and distinct extension links", async () => {
  const report = makeSampleReport(seedProgrammes[0], sampleMaterials("afa"));
  report.writtenExam = {
    status: "present",
    evidence: [],
    questions: [
      {
        id: "code",
        text: "编写程序计算总和。\nint total = 0;\nfor (int i = 0; i < 10; i++) {\n    total += i;\n}",
        sourceIds: [],
        completeness: "recall",
      },
    ],
  };
  report.core = [
    {
      ...report.core[0],
      english:
        "A long answer must continue correctly across pages. ".repeat(350) +
        "ANSWER_END",
      chinese: "中文回答也应完整保留。",
    },
  ];
  report.extensions = [
    {
      zh: "扩展问题甲",
      en: "Question A",
      intent: "",
      outline: ["提纲甲一", "提纲甲二"],
      sourceIds: [],
    },
    {
      zh: "扩展问题乙",
      en: "Question B",
      intent: "",
      outline: ["提纲乙一"],
      sourceIds: [],
    },
  ];
  const bytes = await reportPdf(report);
  const pdf = await PDFDocument.load(bytes);
  const { text } = await extractText(bytes, { mergePages: true });
  for (const expected of [
    "ANSWER_END",
    "中文回答也应完整保留。",
    "提纲甲二",
    "提纲乙一",
    "int total = 0;",
    "total += i;",
  ])
    assert.ok(text.includes(expected), expected);
  const contents = pdf
    .getPages()[1]
    .node.lookup(PDFName.of("Annots"), PDFArray);
  const destinations = contents
    .asArray()
    .map((ref) =>
      pdf.context
        .lookup(ref, PDFDict)
        .lookup(PDFName.of("Dest"), PDFArray)
        .toString(),
    );
  assert.ok(destinations.length >= 7);
  assert.equal(new Set(destinations).size, destinations.length);
});

test("HKU CS downloads as a real A4 PDF containing every question, one flow page and internal contents links", async () => {
  const bytes = await reportPdf(makeProgrammeSummary(programme, 1));
  assert.equal(new TextDecoder().decode(bytes.slice(0, 5)), "%PDF-");
  const pdf = await PDFDocument.load(bytes);
  const { text } = await extractText(bytes, { mergePages: false });
  const pages = text as string[];
  const normalized = pages.join("").replace(/\s/g, "");
  for (const q of programme.questions!)
    assert.ok(normalized.includes(q.zh.replace(/\s/g, "")), q.id);
  assert.ok(!normalized.includes("127.0.0.1"));
  assert.ok(!normalized.includes("打印"));
  assert.ok(!normalized.includes("知识库版本"));
  const flow = pages.findIndex((p) => p.includes("笔试情况"));
  assert.ok(flow > 0);
  assert.ok(pages[flow].includes("向考官提问"));
  assert.ok(pages[flow + 1].includes("选择题"));
  for (const page of pdf.getPages()) {
    assert.ok(Math.abs(page.getWidth() - 595.28) < 0.1);
    assert.ok(Math.abs(page.getHeight() - 841.89) < 0.1);
  }
  assert.ok(pdf.catalog.get(PDFName.of("Outlines")));
  const links = pdf
    .getPages()
    .slice(1, flow)
    .reduce(
      (n, p) =>
        n + (p.node.lookupMaybe(PDFName.of("Annots"), PDFArray)?.size() ?? 0),
      0,
    );
  assert.equal(links, 1 + 11 + 116);
});

test("a near-page-length first question stays with its category instead of creating a mostly blank page", async () => {
  const r = makeProgrammeSummary(programme, 1);
  const q = {
    ...r.summaryQuestions![0],
    id: "long-first",
    title: "长题干分页",
    theme: "跨专业分页回归",
    mode: "oral" as const,
    zh: Array.from(
      { length: 37 },
      (_, i) => `第${i + 1}行：保留原题的完整输入与条件。`,
    ).join("\n"),
    en: "",
  };
  r.summaryQuestions = [q];
  r.writtenExam = { status: "absent", evidence: [], questions: [] };
  const { text } = await extractText(await reportPdf(r), { mergePages: false });
  const pages = text as string[];
  const bodyIndex = pages.findIndex((p) => p.startsWith("跨专业分页回归"));
  assert.ok(bodyIndex >= 0);
  assert.ok(
    pages[bodyIndex].includes("第1行"),
    "the category must not be left alone on a page",
  );
  assert.ok(pages.join("").includes("第37行"));
});

test("PDF export keeps paid ownership, historical report selection and administrator access checks", async () => {
  const { env } = setup();
  env.REPORT_FORMAT_VERSION = "4";
  const store = new Store(env);
  await store.init();
  await store.programmeSave(structuredClone(programme));
  const order = (
    await call(env, "/orders", "POST", {
      programmeId: programme.id,
      productType: "summary",
    })
  ).body.order;
  const request = () =>
    new Request(
      `https://test.local/api/orders/${order.id}/export.pdf?version=1`,
    );
  assert.equal((await handleApi(request(), env, user)).status, 409);
  await call(env, `/orders/${order.id}/pay`, "POST", {
    provider: "test",
    idempotencyKey: "pdf-test",
  });
  assert.equal((await handleApi(request(), env, other)).status, 404);
  for (const [identity, endpoint] of [
    [user, "export.pdf"],
    [admin, "export.pdf"],
    [user, "export"],
    [admin, "export"],
  ] as const) {
    const response = await handleApi(
      new Request(
        `https://test.local/api/orders/${order.id}/${endpoint}?version=1`,
      ),
      env,
      identity,
    );
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("Content-Type"), "application/pdf");
    assert.ok(response.headers.get("Cache-Control")?.includes("no-store"));
    assert.match(
      decodeURIComponent(response.headers.get("Content-Disposition")!),
      /attachment;.*HKUCS面试总结.pdf/,
    );
    assert.equal(
      new TextDecoder().decode(
        new Uint8Array(await response.arrayBuffer()).slice(0, 5),
      ),
      "%PDF-",
    );
  }
  assert.equal(
    (
      await handleApi(
        new Request(
          `https://test.local/api/orders/${order.id}/export.pdf?version=999`,
        ),
        env,
        user,
      )
    ).status,
    404,
  );
});
