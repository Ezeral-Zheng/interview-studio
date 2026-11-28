import { z } from "zod";
const text = z
  .string()
  .min(1)
  .refine((value) => value.trim().length > 0, "Non-empty text required");
const id = z
  .string()
  .min(1)
  .max(200)
  .refine((value) => value.trim().length > 0, "Non-empty ID required");
const ids = z.array(id);
export const writtenExamSchema = z.object({
  status: z.enum([
    "present",
    "absent",
    "not_reported_for_session",
    "conflicting",
    "unknown",
  ]),
  confirmation: z
    .object({ note: text, scope: text, confirmedAt: text })
    .optional(),
  evidence: z.array(
    z.object({
      sourceId: id,
      quote: text,
      finding: z.enum(["present", "absent"]),
      imageIndex: z.number().int().positive().optional(),
    }),
  ),
  questions: z.array(
    z.object({
      id,
      text,
      sourceIds: ids.min(1),
      completeness: z.enum(["recall", "partial"]),
      locations: z
        .array(
          z.object({ sourceId: id, imageIndex: z.number().int().positive() }),
        )
        .optional(),
    }),
  ),
});
const source = z.object({
  images: z
    .array(
      z.object({
        index: z.number().int().positive(),
        status: z.enum(["complete", "empty", "failed", "unavailable"]),
        text: text.optional(),
      }),
    )
    .optional(),
  id,
  title: text,
  url: z
    .string()
    .url()
    .refine((value) => {
      try {
        return new URL(value).protocol === "https:";
      } catch {
        return false;
      }
    }, "HTTPS source URL required"),
  excerpt: text,
  type: text,
  publishedAt: z.string().optional(),
});
const question = z.object({
  knowledgeQuestionId: id.optional(),
  category: text.optional(),
  title: text.optional(),
  phase: z.enum(["oral", "written"]).optional(),
  answerMode: z
    .enum(["personal", "knowledge", "discussion", "debate", "mixed", "written"])
    .optional(),
  originalQuestion: text.optional(),
  points: z.array(z.object({ zh: text, en: text })).optional(),
  id,
  zh: text,
  en: text,
  type: z.enum(["history", "personal", "practice"]),
  priority: text,
  intent: text,
  logic: z.array(text).min(1),
  english: text,
  chinese: text,
  tips: z.array(text).min(1),
  sourceIds: ids,
  evidence: ids,
});
const reportObject = z.object({
  formatVersion: z.literal(4).optional(),
  documentPrefix: text.optional(),
  programmeLabel: text.optional(),
  id,
  version: z.number().int().positive(),
  title: text,
  programmeId: id,
  fictional: z.boolean(),
  createdAt: z.string().datetime({ offset: true }),
  knowledgeVersion: z.number().int().positive(),
  summary: text,
  writtenExam: writtenExamSchema.optional(),
  priorities: z.array(text).min(1),
  overview: text,
  interviewFlow: z
    .object({
      overview: text,
      steps: z
        .array(
          z.object({
            title: text,
            description: text,
            preparation: text,
            basis: z.enum(["invitation", "history", "unknown"]),
            sourceIds: ids,
            materialIds: ids,
          }),
        )
        .min(1),
      variations: z.array(text),
    })
    .optional(),
  themes: z.array(z.object({ name: text, intent: text, avoid: text })).min(1),
  positioning: text,
  strengths: z.array(z.object({ title: text, evidence: text })).min(1),
  core: z.array(question),
  extensions: z.array(
    z.object({
      zh: text,
      en: text,
      intent: text,
      outline: z.array(text).min(1),
      sourceIds: ids,
    }),
  ),
  plan: z.array(z.object({ day: text, tasks: z.array(text).min(1) })).min(1),
  gaps: z.array(text),
  sources: z.array(source).min(1),
  facts: z.array(z.object({ id, materialId: id, quote: text })).min(2),
  checks: z.array(z.object({ name: text, passed: z.boolean(), detail: text })),
  model: text,
});
export const reportSchema = reportObject.superRefine((report, ctx) => {
  if (
    report.formatVersion !== 4 &&
    (report.core.length < 8 ||
      report.core.length > 12 ||
      report.extensions.length < 12 ||
      report.extensions.length > 20)
  )
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["core"],
      message: "Legacy question counts invalid",
    });
  if (
    report.formatVersion === 4 &&
    (!report.documentPrefix || !report.interviewFlow || !report.core.length)
  )
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["formatVersion"],
      message: "Complete current-format report required",
    });
  uniqueReportIds(report, ctx);
});
function uniqueReportIds(
  report: {
    core: { id: string }[];
    sources: { id: string }[];
    facts: { id: string }[];
  },
  ctx: z.RefinementCtx,
) {
  for (const [name, items] of [
    ["core", report.core],
    ["sources", report.sources],
    ["facts", report.facts],
  ] as const) {
    const seen = new Set<string>();
    for (let i = 0; i < items.length; i++) {
      if (seen.has(items[i].id))
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [name, i, "id"],
          message: "Duplicate ID",
        });
      seen.add(items[i].id);
    }
  }
}

export const currentReportSchema = reportObject
  .extend({
    formatVersion: z.literal(4),
    documentPrefix: text,
    programmeLabel: text,
    summary: z.string(),
    priorities: z.array(text),
    overview: z.string(),
    themes: z.array(reportObject.shape.themes.element),
    positioning: z.string(),
    strengths: z.array(reportObject.shape.strengths.element),
    plan: z.array(reportObject.shape.plan.element),
    core: z
      .array(
        question.extend({
          knowledgeQuestionId: id,
          category: text,
          title: text,
          priority: z.string(),
          intent: z.string(),
          logic: z.array(text),
          tips: z.array(text),
        }),
      )
      .min(1),
    interviewFlow: z.object({
      overview: text,
      steps: z
        .array(
          z.object({
            title: text,
            description: text,
            preparation: z.string(),
            basis: z.enum(["invitation", "history"]),
            sourceIds: ids,
            materialIds: ids,
          }),
        )
        .min(1),
      variations: z.array(text),
    }),
    writtenExam: writtenExamSchema,
    facts: z.array(reportObject.shape.facts.element),
  })
  .superRefine(uniqueReportIds);

export function schemaIssuePaths(error: z.ZodError) {
  return [
    ...new Set(error.issues.map((issue) => issue.path.join(".") || "report")),
  ]
    .slice(0, 8)
    .join("、");
}
