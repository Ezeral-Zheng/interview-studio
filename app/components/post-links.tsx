import type { Source } from "@/lib/types";
import { External } from "./ui";
export function PostLinks({ sources }: { sources: Source[] }) {
  if (!sources.length) return null;
  return (
    <div className="question-post-links">
      <h4>相关小红书帖子</h4>
      <ul>
        {sources.map((source) => (
          <li key={source.id}>
            <span>{source.title}</span>
            <External href={source.url}>{source.url}</External>
          </li>
        ))}
      </ul>
    </div>
  );
}
