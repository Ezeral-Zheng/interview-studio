// Server-only adapter. Import from API/auth modules, never from client components.
import type { RuntimeEnv } from "./store";
import { ApiError } from "./core";

export function emailDeliveryConfigured(env: RuntimeEnv) {
  return !!(env.EMAIL_API_KEY?.trim() && env.EMAIL_FROM?.trim());
}

export function localEmailPreview(env: RuntimeEnv, request?: Request) {
  if (env.AUTH_LOCAL_PREVIEW !== "true" || !request) return false;
  return ["localhost", "127.0.0.1", "[::1]", "::1"].includes(
    new URL(request.url).hostname,
  );
}

export async function sendLoginCode(
  env: RuntimeEnv,
  email: string,
  code: string,
) {
  if (!emailDeliveryConfigured(env))
    throw new ApiError(503, "EMAIL_UNAVAILABLE", "登录邮件服务尚未配置");
  try {
    // Resend official HTTP API: https://resend.com/docs/api-reference/emails/send-email
    const result = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.EMAIL_API_KEY!.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM!.trim(),
        to: [email],
        subject: "面试准备平台登录验证码",
        text: `您的登录验证码是 ${code}，10 分钟内有效。如非本人操作，请忽略。`,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!result.ok) throw new Error("Mail provider rejected request");
    const data = (await result.json()) as { id?: unknown };
    if (typeof data.id !== "string" || !data.id)
      throw new Error("Invalid mail receipt");
    return data.id;
  } catch {
    // Provider error bodies may contain private metadata; never relay them to clients.
    throw new ApiError(
      503,
      "EMAIL_UNAVAILABLE",
      "登录邮件暂时无法发送，请稍后重试",
    );
  }
}
