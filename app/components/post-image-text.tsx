import { imageReadComplete } from "@/lib/post-image-status";
import type { Source } from "@/lib/types";
export function PostImageText({ source }: { source: Source }) {
  if (!source.images?.length) return null;
  const unread = source.images.filter((i) => !imageReadComplete(i)).length;
  return (
    <details className="mt">
      <summary>
        图片文字 · {source.images.length}张
        {unread ? ` · ${unread}张未完成识别` : " · 已读取"}
      </summary>
      <p className="small-copy">
        以下为图片文字识别结果，公式、代码和模糊文字需要对照原帖确认。
      </p>
      {source.images.map((i) => (
        <div key={i.index} className="summary-question">
          <strong>图片 {i.index}</strong>
          <p className="body-copy" style={{ whiteSpace: "pre-wrap" }}>
            {i.text ??
              (i.status === "empty"
                ? "未识别到文字，不代表图片没有信息。"
                : "本张图片尚未完成识别，不能据此排除遗漏内容。")}
          </p>
        </div>
      ))}
    </details>
  );
}
