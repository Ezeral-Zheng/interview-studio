import type { ReactNode } from "react";
import { Brand } from "./ui";
export function ServicePage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="prepare-app">
      <header className="site-header prepare-header">
        <Brand />
        <a href="/studio" className="text-link">
          返回面试准备
        </a>
      </header>
      <main className="policy-main">
        <h1>{title}</h1>
        <article className="paper policy-copy">{children}</article>
        <footer className="prepare-footer">
          <a href="/studio">开始准备</a>
          <a href="/terms">服务说明</a>
          <a href="/privacy">隐私说明</a>
        </footer>
      </main>
    </div>
  );
}
