import { zipSync, strToU8 } from "fflate";
import { questionGroups, answerUsesPoints } from "./document-format";
import type { Report, QuestionCard } from "./types";
import { referencedSources } from "./post-links";
import { reportInterviewFlow, flowBasisLabel } from "./interview-flow";
import { reportWrittenExam, writtenExamStatus } from "./written-exam";
import { studentReportOverview, studentSourceType } from "./student-copy";
const xml = (value: string) =>
  value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
export function reportDocx(report: Report): Uint8Array {
  const relationships: string[] = [];
  const run = (text: string) =>
    text
      .split(/\r?\n/)
      .map(
        (line, i) =>
          `${i ? "<w:r><w:br/></w:r>" : ""}<w:r><w:t xml:space="preserve">${xml(line)}</w:t></w:r>`,
      )
      .join("");
  const p = (text: string, style = "Normal") =>
    `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr>${run(text)}</w:p>`;
  const link = (title: string, url: string) => {
    try {
      const parsed = new URL(url);
      if (
        !/^https?:$/.test(parsed.protocol) ||
        parsed.username ||
        parsed.password
      )
        return p(title);
    } catch {
      return p(title);
    }
    const id = `link${relationships.length + 1}`;
    relationships.push(
      `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${xml(url)}" TargetMode="External"/>`,
    );
    return `<w:p><w:hyperlink r:id="${id}"><w:r><w:rPr><w:rStyle w:val="Hyperlink"/></w:rPr><w:t>${xml(title + " — " + url)}</w:t></w:r></w:hyperlink></w:p>`;
  };
  const sources = (ids: string[]) =>
    referencedSources(report.sources, ids)
      .map((source) => link("相关小红书帖子：" + source.title, source.url))
      .join("");
  const flow = reportInterviewFlow(report);
  const exam = reportWrittenExam(report);
  const writtenBody = [
    p("笔试情况与题目", "Heading1"),
    p(writtenExamStatus[exam.status]),
    ...exam.evidence.flatMap((e) => [
      p((e.imageIndex ? `图片${e.imageIndex}：` : "") + e.quote),
      sources([e.sourceId]),
    ]),
    ...exam.questions.flatMap((q, i) => [
      p(`笔试题 ${i + 1}`, "Heading2"),
      p(q.text),
      ...(q.locations?.length
        ? [
            p(
              "图片依据：" +
                q.locations
                  .map(
                    (l) =>
                      `${report.sources.find((s) => s.id === l.sourceId)?.title || "相关面经原帖"} 图片${l.imageIndex}`,
                  )
                  .join("；"),
            ),
          ]
        : []),
      p(
        q.completeness === "partial"
          ? "考点或不完整回忆，题目条件尚不完整。"
          : "历史题目回忆；具体条件以原帖为准。",
      ),
      sources(q.sourceIds),
    ]),
    ...(exam.questions.length
      ? []
      : [p("本报告暂未收录笔试题目，可查看相关面经原帖。")]),
  ];
  const pageBreak = '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
  let bookmarkId = 0;
  const bookmark = (name: string, title: string, style: string) =>
    `<w:p><w:pPr><w:pStyle w:val="${style}"/><w:keepNext/></w:pPr><w:bookmarkStart w:id="${++bookmarkId}" w:name="${name}"/>${run(title)}<w:bookmarkEnd w:id="${bookmarkId}"/></w:p>`;
  const groups = report.formatVersion === 4 ? questionGroups(report) : [];
  const anchor = (name: string, title: string) =>
    `<w:p><w:hyperlink w:anchor="${name}">${run(title)}</w:hyperlink></w:p>`;
  const currentBody =
    report.formatVersion === 4
      ? [
          p(report.programmeLabel ?? ""),
          p(
            report.productType === "summary" ? "面试总结" : "面试准备",
            "Title",
          ),
          pageBreak,
          p("目录", "Heading1"),
          anchor("interview_flow", "面试流程"),
          ...groups.flatMap((g, gi) => [
            anchor("category_" + gi, g.title),
            ...g.questions.map((q, qi) =>
              anchor(`question_${gi}_${qi}`, `${qi + 1}. ${q.title ?? q.zh}`),
            ),
          ]),
          pageBreak,
          bookmark("interview_flow", "面试流程", "Heading1"),
          p(flow.overview),
          p("笔试情况：" + (exam.status === "present" ? "有笔试" : "无笔试")),
          ...flow.steps.flatMap((s, i) => [
            p(`${i + 1}. ${s.title}`, "Heading2"),
            p(s.description),
          ]),
          ...flow.variations.map((v) => p(v)),
          pageBreak,
          ...groups.flatMap((g, gi) => [
            bookmark("category_" + gi, g.title, "Heading1"),
            ...g.questions.flatMap((q, qi) => {
              const a = q as QuestionCard;
              return [
                bookmark(
                  `question_${gi}_${qi}`,
                  `${qi + 1}. ${q.title ?? q.zh}`,
                  "Heading2",
                ),
                p(q.zh),
                ...(q.en && q.en !== q.zh ? [p(q.en)] : []),
                ...(report.productType === "summary"
                  ? []
                  : answerUsesPoints(a)
                    ? [
                        p("论述思路", "Heading2"),
                        ...a.points.map((v, i) => p(`${i + 1}. ${v.zh}`)),
                        p("英文表达要点", "Heading2"),
                        ...a.points.map((v, i) => p(`${i + 1}. ${v.en}`)),
                      ]
                    : [
                        p(
                          a.answerMode === "written"
                            ? "解答 / Solution"
                            : "英文回答",
                          "Heading2",
                        ),
                        ...a.english.split(/\n+/).map((v) => p(v)),
                        p("中文对照", "Heading2"),
                        ...a.chinese.split(/\n+/).map((v) => p(v)),
                      ]),
              ];
            }),
          ]),
        ].join("")
      : null;
  const body =
    currentBody ??
    (report.productType === "summary"
      ? [
          p(report.title, "Title"),
          p(report.summary),
          p(`报告版本 ${report.version} · ${report.createdAt.slice(0, 10)}`),
          p("项目面经概览", "Heading1"),
          p(studentReportOverview(report)),
          p("历史题目与考察意图", "Heading1"),
          ...(report.summaryQuestions ?? []).flatMap((q) => [
            p(q.zh, "Heading2"),
            p(q.en),
            p("考察意图：" + q.intent),
            sources(q.sourceIds),
          ]),
          ...writtenBody,
          p("来源列表", "Heading1"),
          ...report.sources.flatMap((s) => [
            link(s.title, s.url),
            p(`${s.publishedAt ?? ""} · ${studentSourceType(s.type)}`),
            p(s.excerpt),
          ]),
          p("资料说明", "Heading1"),
          ...report.gaps.map((g) => p(g)),
        ]
      : [
          p(report.title, "Title"),
          p(report.summary),
          p(
            `报告版本 ${report.version} · ${report.createdAt.slice(0, 10)}${report.fictional ? " · 虚构样例" : ""}`,
          ),
          p("一、面试流程情况", "Heading1"),
          p(flow.overview),
          ...flow.steps.flatMap((step, index) => [
            p(`${index + 1}. ${step.title}`, "Heading2"),
            p("依据：" + flowBasisLabel[step.basis]),
            p(step.description),
            p("你可以准备：" + step.preparation),
            ...(step.basis === "invitation"
              ? [p("依据材料：已提交的面试邀请")]
              : []),
            sources(step.sourceIds),
          ]),
          p("场次差异与未确认事项", "Heading2"),
          ...flow.variations.map((item) => p("• " + item)),
          p("优先练习", "Heading1"),
          ...report.priorities.map((item) => p("• " + item)),
          p("二、项目面经概览", "Heading1"),
          p(studentReportOverview(report)),
          ...report.themes.map((theme) =>
            p(`${theme.name}：${theme.intent}\n避免：${theme.avoid}`),
          ),
          p("三、个人定位", "Heading1"),
          p(report.positioning),
          ...report.strengths.map((strength) =>
            p(`${strength.title}：${strength.evidence}`),
          ),
          p("四、核心双语问答", "Heading1"),
          ...report.core.flatMap((question) => [
            p(question.zh, "Heading2"),
            p(question.en),
            p("考察意图：" + question.intent),
            p("回答逻辑：" + question.logic.join(" → ")),
            p("English script"),
            p(question.english),
            p("中文逐字稿"),
            p(question.chinese),
            ...question.tips.map((tip) => p("表达提示：" + tip)),
            ...question.evidence.flatMap((id) => {
              const fact = report.facts.find((f) => f.id === id);
              return fact ? [p("材料原文：" + fact.quote)] : [];
            }),
            sources(question.sourceIds),
          ]),
          p("五、扩展追问", "Heading1"),
          ...report.extensions.flatMap((question) => [
            p(question.zh, "Heading2"),
            p(question.en),
            p("考察意图：" + question.intent),
            p("回答思路：" + question.outline.join(" → ")),
            sources(question.sourceIds),
          ]),
          p("六、练习计划", "Heading1"),
          ...report.plan.flatMap((day) => [
            p(day.day, "Heading2"),
            ...day.tasks.map((task) => p("• " + task)),
          ]),
          ...writtenBody,
          p("待核实与限制", "Heading1"),
          ...report.gaps.map((gap) => p(gap)),
          p("个人事实依据", "Heading1"),
          ...report.facts.map((fact) => p(fact.quote)),
          p("来源列表", "Heading1"),
          ...report.sources.flatMap((source) => [
            p(
              `${source.title} · ${studentSourceType(source.type)}${source.publishedAt ? " · " + source.publishedAt : ""}`,
            ),
            p(source.excerpt),
            link(source.title, source.url),
          ]),
          p(
            "历史原始链接可能失效，依据为已保存历史记录。报告不保证命中面试题或录取。",
          ),
        ]
    ).join("");
  const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const content: Record<string, string> = {
    "[Content_Types].xml":
      declaration +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>',
    "_rels/.rels":
      declaration +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="document" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    "word/document.xml":
      declaration +
      `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>`,
    "word/styles.xml":
      declaration +
      '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Microsoft YaHei"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:pPr><w:keepNext/><w:spacing w:before="300"/></w:pPr><w:rPr><w:b/><w:sz w:val="28"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:pPr><w:keepNext/></w:pPr><w:rPr><w:b/><w:sz w:val="24"/></w:rPr></w:style><w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr><w:color w:val="0563C1"/><w:u w:val="single"/></w:rPr></w:style></w:styles>',
    "word/_rels/document.xml.rels":
      declaration +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="styles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${relationships.join("")}</Relationships>`,
  };
  return zipSync(
    Object.fromEntries(
      Object.entries(content).map(([key, value]) => [key, strToU8(value)]),
    ),
    { level: 6 },
  );
}
