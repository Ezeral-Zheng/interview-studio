"use client";

import { useState } from "react";
import { ChevronDown, GraduationCap } from "lucide-react";

export function FounderProfile() {
  const [expanded, setExpanded] = useState(false);
  return (
    <aside
      className="founder-profile"
      data-expanded={expanded}
      aria-label="作者简介"
    >
      <div className="founder-profile-identity">
        <span className="founder-profile-mark" aria-hidden="true">
          <GraduationCap size={23} strokeWidth={1.5} />
        </span>
        <div>
          <p className="founder-profile-eyebrow">作者</p>
          <h2>Ezeral</h2>
          <p className="founder-profile-role">HKU ECIC</p>
        </div>
        <button
          type="button"
          className="founder-profile-toggle"
          aria-label={expanded ? "收起作者简介" : "展开作者简介"}
          aria-expanded={expanded}
          aria-controls="founder-profile-details"
          onClick={() => setExpanded((value) => !value)}
        >
          <ChevronDown size={18} />
        </button>
      </div>
      <div className="founder-profile-details" id="founder-profile-details">
        <section
          className="founder-profile-experience"
          aria-label="实习方向与经历"
        >
          <h3>AI Builder / 产品经理</h3>
          <p>
            <span className="founder-profile-internship-label">实习：</span>
            <span>网易</span>
            <span aria-hidden="true">→</span>
            <span>快手</span>
            <span aria-hidden="true">→</span>
            <span>字节</span>
          </p>
        </section>
        <p className="founder-profile-result">
          26 Fall · ECIC 面试辅导通过率 100%
        </p>
      </div>
    </aside>
  );
}
