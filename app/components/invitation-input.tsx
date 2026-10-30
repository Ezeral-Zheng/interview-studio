"use client";
import { useState } from "react";
import { ChevronDown, X } from "lucide-react";
import type { Material } from "@/lib/types";
import { Button } from "./ui";
export function InvitationInput({
  value,
  onChange,
  disabled,
  materials = [],
  onSave,
  onDelete,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  materials?: Material[];
  onSave?: () => void;
  onDelete?: (id: string) => void;
}) {
  return (
    <details
      className="optional-materials invitation-section"
      open={materials.length ? true : undefined}
    >
      <summary>
        面试邀请（选填）
        <ChevronDown size={15} />
      </summary>
      <p className="optional-material-hint">
        可以去掉申请号、链接、面试时间等隐私信息，保留面试形式、语言和准备要求。
      </p>
      <textarea
        className="invitation-textarea"
        aria-label="面试邀请内容"
        placeholder="将面试邀请内容粘贴到这里…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={24000}
        disabled={disabled}
      />
      {materials.length > 0 && (
        <div className="saved-invitations">
          {materials.map((m) => (
            <div key={m.id}>
              <span>{m.name}</span>
              <button
                aria-label={"删除" + m.name}
                disabled={disabled}
                onClick={() => onDelete?.(m.id)}
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
      {onSave && (
        <Button
          variant="secondary"
          disabled={disabled || !value.trim()}
          onClick={onSave}
        >
          保存面试邀请
        </Button>
      )}
    </details>
  );
}
export function SavedInvitationInput({
  materials,
  disabled,
  onSave,
  onDelete,
}: {
  materials: Material[];
  disabled: boolean;
  onSave: (text: string) => void;
  onDelete: (id: string) => void;
}) {
  const [text, setText] = useState("");
  return (
    <InvitationInput
      value={text}
      onChange={setText}
      disabled={disabled}
      materials={materials}
      onSave={() => onSave(text)}
      onDelete={onDelete}
    />
  );
}
