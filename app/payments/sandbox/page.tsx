import { env } from "cloudflare:workers";
import { notFound } from "next/navigation";
import type { RuntimeEnv } from "@/lib/store";
import SandboxPayment from "./sandbox-payment";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  if ((env as RuntimeEnv).ALIPAY_ENV !== "sandbox") notFound();
  const { order } = await searchParams;
  return <SandboxPayment initialOrderId={order || ""} />;
}
