import {
  PDFDocument,
  PDFName,
  PDFDict,
  PDFHexString,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { unzlibSync } from "fflate";
import packedFont from "./pdf-assets/droid-sans-fallback.json" with { type: "json" };
import { questionGroups, answerUsesPoints } from "./document-format";
import { reportInterviewFlow } from "./interview-flow";
import { reportWrittenExam } from "./written-exam";
import { ApiError } from "./core";
import { referencedSources } from "./post-links";
import type { QuestionCard, Report } from "./types";

// Shared A4 template metrics, in PDF points. No browser print scaling or margins.
const mm = 72 / 25.4;
const W = 210 * mm,
  H = 297 * mm,
  LEFT = 20 * mm,
  TOP = 22 * mm;
const BOTTOM = 23 * mm + 24,
  WIDTH = W - 2 * LEFT;
const colors = {
  heading: rgb(25 / 255, 62 / 255, 91 / 255),
  body: rgb(37 / 255, 44 / 255, 54 / 255),
  muted: rgb(112 / 255, 121 / 255, 134 / 255),
};
type Style = {
  size: number;
  leading: number;
  after: number;
  bold?: boolean;
  muted?: boolean;
  code?: boolean;
};
const body: Style = { size: 10.5, leading: 17, after: 10 };
const question: Style = { size: 10.5, leading: 16, after: 5, bold: true };
const category: Style = { size: 17, leading: 25, after: 14, bold: true };
type Run = { text: string; font: PDFFont; width: number };
type Line = { runs: Run[]; width: number };
type Paragraph = { text: string; style: Style };
type Destination = { page: PDFPage; y: number };

let fontBytes: Uint8Array | undefined;
function cjkBytes() {
  if (!fontBytes) {
    const raw = atob(packedFont.deflateBase64);
    fontBytes = unzlibSync(Uint8Array.from(raw, (c) => c.charCodeAt(0)));
  }
  return fontBytes;
}

function exportQuestions(report: Report): Report {
  if (report.formatVersion === 4 || report.productType === "summary")
    return report;
  const card = (
    id: string,
    zh: string,
    en: string,
    category: string,
    sourceIds: string[],
    chinese = "",
  ): QuestionCard => ({
    id,
    zh,
    en,
    category,
    sourceIds,
    chinese,
    english: "",
    type: "history",
    priority: "",
    intent: "",
    logic: [],
    tips: [],
    evidence: [],
  });
  const exam = reportWrittenExam(report);
  return {
    ...report,
    core: [
      ...report.core,
      ...report.extensions.map((q, i) =>
        card(
          `pdf-extension-${i}`,
          q.zh,
          q.en,
          "扩展追问",
          q.sourceIds,
          q.outline.join("\n"),
        ),
      ),
      ...(exam.status === "present"
        ? exam.questions.map((q, i) => ({
            ...card(`pdf-written-${i}`, q.text, "", "笔试题目", q.sourceIds),
            phase: "written" as const,
          }))
        : []),
    ],
  };
}

/** Portable, selectable-text PDF generation for the local app and Worker backend. */
export async function reportPdf(report: Report): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  // The CJK subset encoder can corrupt TrueType glyph outlines while keeping
  // valid ToUnicode text. Embed the complete font so different programmes and
  // viewers retain the same visible characters. Covered by outline regression.
  const cjk = await pdf.embedFont(cjkBytes(), { subset: false });
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const mono = await pdf.embedFont(StandardFonts.Courier);
  const symbol = await pdf.embedFont(StandardFonts.Symbol);
  const supported = new Map(
    [regular, bold, mono, symbol, cjk].map((f) => [
      f,
      new Set(f.getCharacterSet()),
    ]),
  );
  const fontFor = (char: string, style: Style) => {
    const code = char.codePointAt(0)!;
    const primary = style.code ? mono : style.bold ? bold : regular;
    for (const font of [primary, cjk, symbol])
      if (supported.get(font)!.has(code)) return font;
    throw new ApiError(
      422,
      "PDF_CHARACTER_UNSUPPORTED",
      "文档中有字符暂时无法排版，请联系客服处理",
    );
  };
  const runsFor = (text: string, style: Style): Line => {
    const runs: Run[] = [];
    for (const char of text) {
      const font = fontFor(char, style),
        width = font.widthOfTextAtSize(char, style.size);
      const previous = runs.at(-1);
      if (previous?.font === font) {
        previous.text += char;
        previous.width += width;
      } else runs.push({ text: char, font, width });
    }
    return { runs, width: runs.reduce((n, r) => n + r.width, 0) };
  };
  // Keep English words together; preserve code indentation and explicit newlines.
  const wrap = (text: string, style: Style, width = WIDTH): Line[] => {
    const lines: Line[] = [];
    let inCode = false;
    for (const raw of text
      .replace(/\r\n?/g, "\n")
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
      .split("\n")) {
      if (/^\s*```/.test(raw)) {
        inCode = !inCode;
        continue;
      }
      const value = raw.replace(/\t/g, "    ");
      const lineStyle =
        inCode ||
        /^\s{2,}\S/.test(value) ||
        /^\s*(?:#include|(?:for|while|if|elif|else|try|except|finally|def|return|import|from|class|int|void)\b|[{}]\s*$)/.test(
          value,
        )
          ? { ...style, code: true }
          : style;
      let current = "",
        used = 0;
      const push = () => {
        lines.push(runsFor(current.trimEnd(), lineStyle));
        current = "";
        used = 0;
      };
      for (const token of value.match(
        /[\p{L}\p{N}_]+(?:['’-][\p{L}\p{N}_]+)*|[^\p{L}\p{N}_]/gu,
      ) ?? []) {
        // CJK has no spaces between words, so permit a break at each character.
        const tokens = /[\u2e80-\u9fff\uf900-\ufaff]/.test(token)
          ? [...token]
          : [token];
        for (const part of tokens) {
          const measured = runsFor(part, lineStyle).width;
          if (used + measured > width && current) push();
          if (measured > width) {
            for (const char of part) {
              const size = runsFor(char, lineStyle).width;
              if (used + size > width && current) push();
              current += char;
              used += size;
            }
          } else if (current || part.trim() || lineStyle.code) {
            current += part;
            used += measured;
          }
        }
      }
      push();
    }
    return lines;
  };
  const drawLine = (
    page: PDFPage,
    line: Line,
    x: number,
    y: number,
    style: Style,
  ) => {
    for (const run of line.runs) {
      if (run.text)
        page.drawText(run.text, {
          x,
          y: y - style.size,
          font: run.font,
          size: style.size,
          color: style.muted
            ? colors.muted
            : style.bold
              ? colors.heading
              : colors.body,
        });
      x += run.width;
    }
  };
  const heightOf = (p: Paragraph) =>
    wrap(p.text, p.style).length * p.style.leading + p.style.after;
  let page = pdf.addPage([W, H]),
    y = H - TOP;
  const nextPage = () => {
    page = pdf.addPage([W, H]);
    y = H - TOP;
  };
  const ensure = (height: number) => {
    if (y - height < BOTTOM) nextPage();
  };
  const paragraph = (p: Paragraph, singlePage = false) => {
    const lines = wrap(p.text, p.style);
    let index = 0;
    while (index < lines.length) {
      const capacity = Math.floor((y - BOTTOM) / p.style.leading);
      if (singlePage && capacity < lines.length - index)
        throw new ApiError(
          422,
          "INTERVIEW_FLOW_TOO_LONG",
          "请将面试流程概括到一页以内",
        );
      if (capacity <= 0 || (capacity === 1 && lines.length - index > 1)) {
        nextPage();
        continue;
      }
      let count = Math.min(capacity, lines.length - index);
      // Avoid a single trailing line on the next page when a paragraph splits.
      if (lines.length - index - count === 1 && count > 2) count--;
      for (let i = 0; i < count; i++) {
        drawLine(page, lines[index++], LEFT, y, p.style);
        y -= p.style.leading;
      }
      if (index < lines.length) nextPage();
    }
    y -= p.style.after;
  };
  const title = report.productType === "summary" ? "面试总结" : "面试准备";
  pdf.setTitle((report.documentPrefix ?? report.title) + title);
  pdf.setLanguage("zh-CN");
  y -= 45 * mm;
  paragraph({
    text: report.programmeLabel ?? report.title,
    style: { size: 12, leading: 21, after: 12, muted: true },
  });
  paragraph({
    text: title,
    style: { size: 28, leading: 40, after: 14, bold: true },
  });

  const groups = questionGroups(exportQuestions(report));
  const tocEntries = [
    { key: "flow", text: "面试流程", level: 1 },
    ...groups.flatMap((g) => [
      { key: g.id, text: g.title, level: 1 },
      ...g.questions.map((q, i) => ({
        key: "q-" + q.id,
        text: `${i + 1}. ${q.title ?? q.zh}`,
        level: 2,
      })),
    ]),
  ];
  const destinations = new Map<string, Destination>();
  const tocRows: {
    entry: (typeof tocEntries)[number];
    page: PDFPage;
    y: number;
    lines: Line[];
    style: Style;
  }[] = [];
  nextPage();
  paragraph({ text: "目录", style: category });
  for (const entry of tocEntries) {
    const style = {
      size: entry.level === 1 ? 10.5 : 9,
      leading: entry.level === 1 ? 18 : 14,
      after: entry.level === 1 ? 5 : 3,
      bold: entry.level === 1,
    };
    const lines = wrap(
      entry.text,
      style,
      WIDTH - 42 - (entry.level === 2 ? 12 : 0),
    );
    ensure(lines.length * style.leading + style.after);
    tocRows.push({ entry, page, y, lines, style });
    y -= lines.length * style.leading + style.after;
  }
  nextPage();
  destinations.set("flow", { page, y });
  const flow = reportInterviewFlow(report),
    exam = reportWrittenExam(report);
  const flowParagraphs: Paragraph[] = [
    { text: "面试流程", style: category },
    { text: flow.overview, style: body },
    {
      text:
        "笔试情况：" +
        (exam.status === "present"
          ? "有笔试"
          : exam.status === "absent"
            ? "无笔试"
            : "以学校安排为准"),
      style: body,
    },
    ...flow.steps.flatMap((s, i) => [
      { text: `${i + 1}. ${s.title}`, style: question },
      { text: s.description, style: body },
    ]),
    ...flow.variations.map((text) => ({ text, style: body })),
  ];
  if (flowParagraphs.reduce((n, p) => n + heightOf(p), 0) > H - TOP - BOTTOM)
    throw new ApiError(
      422,
      "INTERVIEW_FLOW_TOO_LONG",
      "请将面试流程概括到一页以内",
    );
  for (const p of flowParagraphs) paragraph(p, true);
  nextPage();

  for (const group of groups) {
    // A category stays with the first question and at least two body lines.
    const first = group.questions[0];
    const firstPromptHeight = first
      ? heightOf({ text: `1. ${first.title ?? first.zh}`, style: question }) +
        heightOf({ text: first.zh, style: body }) +
        (first.en && first.en !== first.zh
          ? heightOf({ text: first.en, style: body })
          : 0)
      : 0;
    const categoryHeight = heightOf({ text: group.title, style: category });
    const minimum =
      categoryHeight +
      (categoryHeight + firstPromptHeight <= H - TOP - BOTTOM
        ? firstPromptHeight
        : first
          ? heightOf({
              text: `1. ${first.title ?? first.zh}`,
              style: question,
            }) +
            2 * body.leading
          : 0);
    ensure(minimum);
    destinations.set(group.id, { page, y });
    paragraph({ text: group.title, style: category });
    for (const [i, q] of group.questions.entries()) {
      const a = q as QuestionCard;
      const heading = { text: `${i + 1}. ${q.title ?? q.zh}`, style: question };
      const prompts: Paragraph[] = [
        { text: q.zh, style: body },
        ...(q.en && q.en !== q.zh
          ? [{ text: q.en, style: { ...body, muted: true } }]
          : []),
      ];
      const questionHeight =
        heightOf(heading) + prompts.reduce((n, p) => n + heightOf(p), 0);
      // Keep short prompts intact, but allow long questions/answers to flow.
      ensure(Math.min(questionHeight, heightOf(heading) + body.leading * 2));
      // The first prompt may fit a page by itself but not together with its
      // category. In that case let it continue across pages instead of leaving
      // the category stranded on an otherwise empty page.
      if (
        questionHeight <= H - TOP - BOTTOM &&
        !(i === 0 && categoryHeight + questionHeight > H - TOP - BOTTOM)
      )
        ensure(questionHeight);
      destinations.set("q-" + q.id, { page, y });
      paragraph(heading);
      for (const p of prompts) paragraph(p);
      if (report.productType !== "summary") {
        const answerHeading = (text: string) => {
          ensure(question.leading + question.after + 2 * body.leading);
          paragraph({ text, style: question });
        };
        if (report.formatVersion !== 4 && a.id.startsWith("pdf-extension-")) {
          answerHeading("回答提纲");
          paragraph({ text: a.chinese, style: body });
        } else if (answerUsesPoints(a)) {
          answerHeading("论述思路");
          for (const [j, point] of a.points.entries())
            paragraph({ text: `${j + 1}. ${point.zh}`, style: body });
          answerHeading("英文表达要点");
          for (const [j, point] of a.points.entries())
            paragraph({ text: `${j + 1}. ${point.en}`, style: body });
        } else {
          for (const [label, content] of [
            [
              a.answerMode === "written" ? "解答 / Solution" : "英文回答",
              a.english,
            ],
            ["中文对照", a.chinese],
          ])
            if (content) {
              answerHeading(label);
              paragraph({ text: content, style: body });
            }
        }
      }
      // Preserve existing legacy report links when retiring its HTML export.
      if (report.formatVersion !== 4) {
        const sources = referencedSources(report.sources, q.sourceIds);
        for (const [index, source] of sources.entries()) {
          const url = new URL(source.url);
          if (
            !["https:", "http:"].includes(url.protocol) ||
            url.username ||
            url.password
          )
            continue;
          const style = { size: 9, leading: 14, after: 5, bold: true };
          ensure(style.leading + style.after);
          const linkPage = page,
            linkY = y;
          paragraph({ text: `相关面经原帖 ${index + 1}`, style });
          linkPage.node.addAnnot(
            pdf.context.register(
              pdf.context.obj({
                Type: "Annot",
                Subtype: "Link",
                Rect: [LEFT, linkY - style.leading, LEFT + 110, linkY + 2],
                Border: [0, 0, 0],
                A: { S: "URI", URI: PDFHexString.fromText(url.href) },
              }),
            ),
          );
        }
      }
      y -= 7;
    }
  }

  for (const row of tocRows) {
    const destination = destinations.get(row.entry.key)!;
    row.lines.forEach((line, i) =>
      drawLine(
        row.page,
        line,
        LEFT + (row.entry.level === 2 ? 12 : 0),
        row.y - i * row.style.leading,
        row.style,
      ),
    );
    const pageNumber = String(pdf.getPages().indexOf(destination.page) + 1);
    const numberLine = runsFor(pageNumber, row.style);
    drawLine(
      row.page,
      numberLine,
      W - LEFT - numberLine.width,
      row.y,
      row.style,
    );
    const annotation = pdf.context.obj({
      Type: "Annot",
      Subtype: "Link",
      Rect: [
        LEFT,
        row.y - row.lines.length * row.style.leading,
        W - LEFT,
        row.y + 2,
      ],
      Border: [0, 0, 0],
      Dest: [
        destination.page.ref,
        PDFName.of("XYZ"),
        null,
        destination.y + 8,
        null,
      ],
    });
    row.page.node.addAnnot(pdf.context.register(annotation));
  }
  // PDF bookmarks mirror the clickable table of contents, without internal IDs.
  const outlines = pdf.context.obj({
    Type: "Outlines",
    Count: tocEntries.length,
  });
  const rootRef = pdf.context.register(outlines);
  const bookmarks = tocEntries.map((entry) => {
    const destination = destinations.get(entry.key)!;
    return pdf.context.register(
      pdf.context.obj({
        Title: PDFHexString.fromText(entry.text),
        Parent: rootRef,
        Dest: [
          destination.page.ref,
          PDFName.of("XYZ"),
          null,
          destination.y + 8,
          null,
        ],
      }),
    );
  });
  // Unicode titles use UTF-16BE strings rather than PDFDocEncoding.
  for (let i = 0; i < bookmarks.length; i++) {
    const node = pdf.context.lookup(bookmarks[i], PDFDict);
    if (i) node.set(PDFName.of("Prev"), bookmarks[i - 1]);
    if (i + 1 < bookmarks.length)
      node.set(PDFName.of("Next"), bookmarks[i + 1]);
  }
  if (bookmarks.length) {
    outlines.set(PDFName.of("First"), bookmarks[0]);
    outlines.set(PDFName.of("Last"), bookmarks.at(-1)!);
  }
  pdf.catalog.set(PDFName.of("Outlines"), rootRef);
  pdf.getPages().forEach((p, i) => {
    const footerY = 23 * mm;
    p.drawLine({
      start: { x: LEFT, y: footerY + 10 },
      end: { x: W - LEFT, y: footerY + 10 },
      thickness: 0.5,
      color: rgb(215 / 255, 223 / 255, 229 / 255),
    });
    const line = runsFor(String(i + 1), { ...body, size: 8 });
    drawLine(p, line, W - LEFT - line.width, footerY + 2, {
      ...body,
      size: 8,
      muted: true,
    });
  });
  return pdf.save();
}
