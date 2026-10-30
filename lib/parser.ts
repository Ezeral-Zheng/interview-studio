import { unzipSync, strFromU8 } from "fflate";
import { extractText, getDocumentProxy } from "unpdf";
import { ApiError } from "./core";
export async function parseMaterial(
  bytes: Uint8Array,
  name: string,
  type: string,
  minimumLength = 30,
) {
  const ext = name.split(".").pop()?.toLowerCase();
  let text = "";
  if (
    type.startsWith("image/") ||
    ["png", "jpg", "jpeg", "webp"].includes(ext ?? "")
  )
    throw new ApiError(
      422,
      "OCR_UNAVAILABLE",
      "当前未配置图片OCR。请补交清晰文字版PDF、DOCX或粘贴文本；邀请截图也需要补交文字。",
    );
  if (ext === "docx") {
    let files: Record<string, Uint8Array>;
    try {
      files = unzipSync(bytes, {
        filter: (file) => {
          if (file.name !== "word/document.xml") return false;
          if (file.originalSize > 5 * 1024 * 1024)
            throw new ApiError(
              422,
              "DOCX_EXPANSION_BUDGET",
              "DOCX解压后的正文超过安全预算，请精简文档或粘贴文本",
            );
          return true;
        },
      });
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(
        422,
        "DOCUMENT_INVALID",
        "DOCX文件损坏或格式无效，请重新导出或粘贴正文",
      );
    }
    const xml = files["word/document.xml"];
    if (!xml)
      throw new ApiError(422, "DOCUMENT_INVALID", "DOCX缺少正文，请重新导出");
    text = strFromU8(xml)
      .replace(/<\/w:p>/g, "\n")
      .replace(/<w:tab[^>]*\/>/g, " ")
      .replace(/<[^>]+>/g, "")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'");
  } else if (ext === "pdf") {
    try {
      const pdf = await getDocumentProxy(bytes);
      const result = await extractText(pdf, { mergePages: true });
      text = String(result.text);
      await pdf.destroy();
    } catch {
      throw new ApiError(
        422,
        "PDF_UNREADABLE",
        "PDF无法读取，可能已加密或损坏。请补交文字版PDF、DOCX或粘贴文本",
      );
    }
  } else {
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      throw new ApiError(
        422,
        "TEXT_ENCODING_UNSUPPORTED",
        "文本文件不是有效UTF-8，请另存为UTF-8文本后重传或直接粘贴正文",
      );
    }
    if (ext === "eml") {
      if (
        /Content-Type:\s*multipart/i.test(text) ||
        /Content-Transfer-Encoding:\s*(base64|quoted-printable)/i.test(text)
      )
        throw new ApiError(
          422,
          "EML_COMPLEX",
          "该邮件使用复杂MIME编码，请粘贴已脱敏的邮件正文；不会加载远程图片、链接或附件",
        );
      text = text
        .split(/\r?\n\r?\n/)
        .slice(1)
        .join("\n\n");
    }
  }
  return validateMaterialText(text, minimumLength);
}
export function validateMaterialText(text: string, minimumLength = 30) {
  text = text.replace(/\u0000/g, "").trim();
  if (text.length < minimumLength)
    throw new ApiError(
      422,
      "TEXT_INSUFFICIENT",
      "材料正文不足或为扫描件。请提供可复制文字的文件或粘贴文本",
    );
  if (text.length > 24000)
    throw new ApiError(
      422,
      "MATERIAL_TOO_LONG",
      "正文超出单份处理预算，请精简到24000字以内并保留核心经历",
    );
  return text;
}
