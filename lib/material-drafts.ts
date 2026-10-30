import type { Material } from "./types";
export type DraftMaterial = { material: Material; file?: File; text?: string };
export function makeMaterialDraft(
  kind: Material["kind"],
  file?: File,
  text?: string,
  name?: string,
): DraftMaterial {
  return {
    file,
    text,
    material: {
      id: crypto.randomUUID(),
      kind,
      name: file?.name || name || kind + ".txt",
      size: file?.size ?? new TextEncoder().encode(text || "").length,
      type: file?.type || "text/plain",
      parsed: false,
      createdAt: new Date().toISOString(),
    },
  };
}
export function submissionDrafts(
  drafts: DraftMaterial[],
  invitationText: string,
): DraftMaterial[] {
  const base = drafts.filter((d) => d.material.kind !== "invitation");
  return invitationText.trim()
    ? [
        ...base,
        makeMaterialDraft(
          "invitation",
          undefined,
          invitationText.trim(),
          "面试邀请.txt",
        ),
      ]
    : base;
}
export function validateExtraFiles(materials: Material[], files: File[]) {
  if (files.some((f) => !/\.(pdf|docx)$/i.test(f.name)))
    throw new Error("额外经历材料支持 PDF 和 Word（.docx）文件");
  if (files.some((f) => !f.size || f.size > 10 * 1024 * 1024))
    throw new Error("每份文件需介于1字节和10MB之间");
  if (
    materials.length + files.length > 10 ||
    materials.reduce((sum, m) => sum + m.size, 0) +
      files.reduce((sum, f) => sum + f.size, 0) >
      30 * 1024 * 1024
  )
    throw new Error("每单最多10份材料，总计不超过30MB");
}
export function appendExtraFiles(
  drafts: DraftMaterial[],
  files: File[],
  invitationText = "",
) {
  validateExtraFiles(
    submissionDrafts(drafts, invitationText).map((d) => d.material),
    files,
  );
  return [...drafts, ...files.map((f) => makeMaterialDraft("extra", f))];
}
