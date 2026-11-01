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
const source = z.object({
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
  evidence: ids.min(1),
});
export const reportSchema = z
  .object({
    id,
    version: z.number().int().positive(),
    title: text,
    programmeId: id,
    fictional: z.boolean(),
    createdAt: z.string().datetime({ offset: true }),
    knowledgeVersion: z.number().int().positive(),
    summary: text,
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
    core: z.array(question).min(8).max(12),
    extensions: z
      .array(
        z.object({
          zh: text,
          en: text,
          intent: text,
          outline: z.array(text).min(1),
          sourceIds: ids,
        }),
      )
      .min(12)
      .max(20),
    plan: z.array(z.object({ day: text, tasks: z.array(text).min(1) })).min(1),
    gaps: z.array(text),
    sources: z.array(source).min(1),
    facts: z.array(z.object({ id, materialId: id, quote: text })).min(2),
    checks: z.array(
      z.object({ name: text, passed: z.boolean(), detail: text }),
    ),
    model: text,
  })
  .superRefine((report, ctx) => {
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
  });
export function schemaIssuePaths(error: z.ZodError) {
  return [
    ...new Set(error.issues.map((issue) => issue.path.join(".") || "report")),
  ]
    .slice(0, 8)
    .join("、");
}
