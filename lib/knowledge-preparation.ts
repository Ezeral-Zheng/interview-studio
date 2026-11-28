import { imageReadComplete } from "./post-image-status";
import type { Programme } from "./types";

// Internal diagnostics: unfinished reads are not evidence of too few questions.
export function knowledgePreparationIssues(
  p: Programme,
  providerConfigured: boolean,
) {
  const unread = (p.sources ?? []).flatMap((s) =>
    (s.images ?? [])
      .filter((image) => !imageReadComplete(image))
      .map((image) => `${s.id}:图片${image.index}`),
  );
  return [
    ...(unread.length
      ? [
          {
            code: "KNOWLEDGE_READ_INCOMPLETE",
            message: `${unread.length}张面经图片尚未完整读取，须先恢复读取或核验来源；不能按候选题数判断题量不足。`,
            references: unread,
          },
        ]
      : []),
    ...(p.formatVersion !== 4 && !providerConfigured
      ? [
          {
            code: "KNOWLEDGE_SERVICE_UNCONFIGURED",
            message:
              "题库尚未完成整理，且DeepSeek整理服务未配置；请在服务设置配置密钥后整理已有资料，不要重新采集。",
            references: [],
          },
        ]
      : []),
  ];
}
