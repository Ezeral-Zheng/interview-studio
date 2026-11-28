import type { Material } from "./types";

// Quotes are selected from student text by the server, never invented by the model.
export function studentFactPool(materials: Material[]) {
  return materials.flatMap((material, index) => {
    const text = material.text ?? "";
    const facts = [];
    for (let offset = 0; offset < text.length; offset += 500) {
      const quote = text.slice(offset, offset + 600).trim();
      if (quote)
        facts.push({
          id: `material-${index}-span-${offset}`,
          materialId: material.id,
          quote,
        });
    }
    return facts;
  });
}

const text = { type: "string" };
const strings = { type: "array", items: text };
const object = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

// DeepSeek strict function schemas require every property to be required.
// Empty arrays/strings express optional data without ambiguous missing fields.
export function answerSubmissionTool(factIds: string[], questionIds: string[]) {
  return {
    type: "function",
    function: {
      name: "submit_interview_answers",
      description:
        "Submit complete bilingual answers for precisely the supplied questions. This function only formats the report; it performs no external action.",
      strict: true,
      parameters: object({
        needsInput: text,
        answers: {
          type: "array",
          items: object({
            knowledgeQuestionId: { type: "string", enum: questionIds },
            answerMode: {
              type: "string",
              enum: [
                "personal",
                "knowledge",
                "discussion",
                "debate",
                "mixed",
                "written",
              ],
            },
            english: text,
            chinese: text,
            evidence: {
              type: "array",
              items: {
                type: "string",
                enum: factIds.length ? factIds : ["NO_STUDENT_FACTS"],
              },
            },
            points: { type: "array", items: object({ zh: text, en: text }) },
          }),
        },
        invitationFlows: {
          type: "array",
          items: object({
            overview: text,
            steps: {
              type: "array",
              items: object({
                title: text,
                description: text,
                materialId: text,
                quote: text,
              }),
            },
            variations: strings,
          }),
        },
      }),
    },
  };
}
