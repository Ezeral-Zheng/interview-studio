import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "面试研习室 · 把你的经历，准备成好回答",
  description:
    "结合项目历史面经、个人陈述和简历，生成有依据、能练习的个人面试准备报告。",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
