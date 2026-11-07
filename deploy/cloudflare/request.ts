import type { RuntimeEnv } from "../../lib/store";
export type BackendEnv = RuntimeEnv & { INTERVIEW_ORIGIN_SECRET?: string };
export async function publicRequest(request: Request, env: BackendEnv) {
  const expected = env.INTERVIEW_ORIGIN_SECRET ?? "",
    provided = request.headers.get("x-interview-origin-secret") ?? "";
  if (!/^[a-f0-9]{64}$/.test(expected))
    throw new Error("BACKEND_NOT_CONFIGURED");
  const digest = async (s: string) =>
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)),
    );
  const [a, b] = await Promise.all([digest(expected), digest(provided)]);
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
  // Alipay cannot send our Vercel proxy credential. Only this exact POST path
  // is directly reachable; the existing handler independently verifies RSA2 and
  // checks the application, payee, order, amount and payment status.
  const directNotification =
    request.method === "POST" &&
    new URL(request.url).pathname === "/api/payments/webhooks/alipay";
  if (
    !directNotification &&
    (difference || provided.length !== expected.length)
  )
    throw new Error("ORIGIN_UNAUTHORIZED");
  if (env.AUTH_MODE !== "email" || env.AUTH_LOCAL_PREVIEW === "true")
    throw new Error("BACKEND_NOT_CONFIGURED");
  const origin = new URL(env.APP_PUBLIC_URL ?? "");
  if (
    origin.protocol !== "https:" ||
    origin.username ||
    origin.password ||
    origin.pathname !== "/" ||
    origin.search ||
    origin.hash
  )
    throw new Error("BACKEND_NOT_CONFIGURED");
  const url = new URL(request.url);
  url.protocol = origin.protocol;
  url.host = origin.host;
  const headers = new Headers(request.headers);
  headers.delete("x-interview-origin-secret");
  const clientIp = headers.get("x-real-ip");
  if (clientIp && clientIp.length <= 64 && /^[a-f0-9:.]+$/i.test(clientIp))
    headers.set("CF-Connecting-IP", clientIp);
  // Never trust caller-supplied Sites identity on the independent public application.
  for (const k of [...headers.keys()])
    if (k.startsWith("oai-authenticated-")) headers.delete(k);
  return new Request(url, {
    method: request.method,
    headers,
    body: request.body,
    redirect: "manual",
    ...(request.body ? { duplex: "half" } : {}),
  } as RequestInit);
}
