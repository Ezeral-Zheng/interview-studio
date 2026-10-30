import { ApiError } from "./core";
import type { RuntimeEnv } from "./store";
export const ALIPAY_GATEWAY = "https://openapi.alipay.com/gateway.do";
const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
const encoder = new TextEncoder();
const problem = () =>
  new ApiError(
    502,
    "PAYMENT_PROVIDER_INVALID",
    "支付渠道响应未通过验证，请稍后核对",
  );
export function cents(value: unknown): number {
  const text =
    typeof value === "number" || typeof value === "string" ? String(value) : "";
  if (!/^(0|[1-9]\d*)(\.\d{1,2})?$/.test(text))
    throw new ApiError(
      400,
      "INVALID_PAYMENT_AMOUNT",
      "金额必须为精确的人民币元（最多两位小数）",
    );
  const [whole, fraction = ""] = text.split(".");
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(result) || result <= 0)
    throw new ApiError(400, "INVALID_PAYMENT_AMOUNT", "支付金额无效");
  return result;
}
export const yuan = (amount: number) =>
  `${Math.floor(amount / 100)}.${String(amount % 100).padStart(2, "0")}`;
export function canonical(
  fields: Record<string, string>,
  notification = false,
): string {
  return Object.keys(fields)
    .filter(
      (k) =>
        k !== "sign" &&
        (!notification || k !== "sign_type") &&
        fields[k] !== "",
    )
    .sort()
    .map((k) => `${k}=${fields[k]}`)
    .join("&");
}
function decode64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}
async function importKey(pem: string, privateKey: boolean) {
  const normalized = pem.replace(/\\n/g, "\n").trim();
  const label = privateKey ? "PRIVATE KEY" : "PUBLIC KEY";
  if (
    normalized.includes("-----") &&
    (!normalized.startsWith(`-----BEGIN ${label}-----`) ||
      !normalized.endsWith(`-----END ${label}-----`))
  )
    throw new ApiError(
      503,
      "PAYMENT_KEY_FORMAT",
      "支付宝仅支持 PKCS8 应用私钥和 SPKI 支付宝公钥，不支持 PKCS1 或证书模式",
    );
  try {
    const bytes = decode64(
      normalized
        .replace(`-----BEGIN ${label}-----`, "")
        .replace(`-----END ${label}-----`, "")
        .replace(/\s/g, ""),
    );
    const key = await crypto.subtle.importKey(
      privateKey ? "pkcs8" : "spki",
      bytes,
      algorithm,
      false,
      privateKey ? ["sign"] : ["verify"],
    );
    if ((key.algorithm as RsaKeyAlgorithm).modulusLength < 2048)
      throw Error("weak key");
    return key;
  } catch {
    throw new ApiError(
      503,
      "PAYMENT_KEY_FORMAT",
      "支付宝密钥格式无效，要求 RSA2048+ PKCS8/SPKI",
    );
  }
}
export async function rsaSign(text: string, privateKey: string) {
  const bytes = new Uint8Array(
    await crypto.subtle.sign(
      algorithm,
      await importKey(privateKey, true),
      encoder.encode(text),
    ),
  );
  return btoa(String.fromCharCode(...bytes));
}
export async function rsaVerify(
  text: string,
  signature: string,
  publicKey: string,
) {
  const key = await importKey(publicKey, false);
  try {
    return await crypto.subtle.verify(
      algorithm,
      key,
      decode64(signature),
      encoder.encode(text),
    );
  } catch {
    return false;
  }
}
export function alipayConfigured(env: RuntimeEnv) {
  if (
    ![
      env.ALIPAY_APP_ID,
      env.ALIPAY_SELLER_ID,
      env.ALIPAY_PRIVATE_KEY,
      env.ALIPAY_PUBLIC_KEY,
      env.APP_PUBLIC_URL,
    ].every((v) => typeof v === "string" && v.trim())
  )
    return false;
  try {
    const u = new URL(env.APP_PUBLIC_URL!);
    return (
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !u.search &&
      !u.hash &&
      u.pathname === "/" &&
      !["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)
    );
  } catch {
    return false;
  }
}
export function alipayConfig(env: RuntimeEnv) {
  if (!alipayConfigured(env))
    throw new ApiError(
      503,
      "PAYMENT_UNCONFIGURED",
      "支付宝官方商户支付尚未配置",
    );
  return {
    appId: env.ALIPAY_APP_ID!,
    sellerId: env.ALIPAY_SELLER_ID!,
    privateKey: env.ALIPAY_PRIVATE_KEY!,
    publicKey: env.ALIPAY_PUBLIC_KEY!,
    origin: new URL(env.APP_PUBLIC_URL!).origin,
  };
}
async function parameters(
  env: RuntimeEnv,
  method: string,
  biz: Record<string, unknown>,
  extra: Record<string, string> = {},
) {
  const config = alipayConfig(env);
  const fields: Record<string, string> = {
    app_id: config.appId,
    method,
    charset: "UTF-8",
    sign_type: "RSA2",
    timestamp: new Date(Date.now() + 8 * 3600000)
      .toISOString()
      .slice(0, 19)
      .replace("T", " "),
    version: "1.0",
    biz_content: JSON.stringify(biz),
    ...extra,
  };
  fields.sign = await rsaSign(canonical(fields), config.privateKey);
  return fields;
}
export async function checkoutUrl(
  env: RuntimeEnv,
  trade: string,
  amount: number,
  device: "desktop" | "mobile",
  expiresAt: string,
  orderId?: string,
) {
  const { origin, sellerId } = alipayConfig(env);
  const returnUrl = orderId
    ? origin +
      "/studio?order=" +
      encodeURIComponent(orderId) +
      "&payment_return=1"
    : origin + "/";
  const fields = await parameters(
    env,
    device === "desktop" ? "alipay.trade.page.pay" : "alipay.trade.wap.pay",
    {
      out_trade_no: trade,
      total_amount: yuan(amount),
      subject: "硕士面试准备报告",
      product_code:
        device === "desktop" ? "FAST_INSTANT_TRADE_PAY" : "QUICK_WAP_WAY",
      // Both official PC/WAP models support an absolute China Standard Time deadline.
      time_expire: new Date(Date.parse(expiresAt) + 8 * 3600000)
        .toISOString()
        .slice(0, 19)
        .replace("T", " "),
      ...(device === "mobile"
        ? { quit_url: returnUrl, seller_id: sellerId }
        : {}),
    },
    {
      notify_url: origin + "/api/payments/webhooks/alipay",
      return_url: returnUrl,
    },
  );
  return ALIPAY_GATEWAY + "?" + new URLSearchParams(fields).toString();
}
// Parse JSON structurally, rejecting duplicate keys, and keep the exact signed node bytes.
// Parsing and re-serializing a response changes whitespace/escaping and invalidates RSA2.
function responseSlices(text: string): Map<string, string> {
  let position = 0;
  const root = new Map<string, string>();
  const whitespace = () => {
    while (/\s/.test(text[position] || "") && position < text.length)
      position++;
  };
  const string = () => {
    const start = position++;
    while (position < text.length) {
      const c = text[position++];
      if (c === "\\") {
        position++;
        continue;
      }
      if (c === '"') return JSON.parse(text.slice(start, position)) as string;
    }
    throw problem();
  };
  const value = (depth: number): void => {
    if (depth > 40) throw problem();
    whitespace();
    const c = text[position];
    if (c === "{") {
      position++;
      whitespace();
      const seen = new Set<string>();
      if (text[position] === "}") {
        position++;
        return;
      }
      while (position < text.length) {
        whitespace();
        if (text[position] !== '"') throw problem();
        const key = string();
        if (seen.has(key)) throw problem();
        seen.add(key);
        whitespace();
        if (text[position++] !== ":") throw problem();
        whitespace();
        const start = position;
        value(depth + 1);
        if (depth === 0) root.set(key, text.slice(start, position));
        whitespace();
        const separator = text[position++];
        if (separator === "}") return;
        if (separator !== ",") throw problem();
      }
    } else if (c === "[") {
      position++;
      whitespace();
      if (text[position] === "]") {
        position++;
        return;
      }
      while (position < text.length) {
        value(depth + 1);
        whitespace();
        const separator = text[position++];
        if (separator === "]") return;
        if (separator !== ",") throw problem();
      }
    } else if (c === '"') {
      string();
      return;
    } else {
      const match =
        /^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(
          text.slice(position),
        );
      if (!match) throw problem();
      position += match[0].length;
      return;
    }
    throw problem();
  };
  value(0);
  whitespace();
  if (position !== text.length) throw problem();
  return root;
}
export async function signedResponse(
  text: string,
  method: string,
  publicKey: string,
): Promise<Record<string, unknown>> {
  try {
    if (text.length > 128000) throw problem();
    const slices = responseSlices(text),
      raw = slices.get(method.replaceAll(".", "_") + "_response"),
      signature = slices.get("sign");
    if (
      !raw ||
      !signature ||
      !(await rsaVerify(raw, JSON.parse(signature), publicKey))
    )
      throw problem();
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data))
      throw problem();
    return data as Record<string, unknown>;
  } catch {
    throw problem();
  }
}
export async function alipayRequest(
  env: RuntimeEnv,
  method: string,
  biz: Record<string, unknown>,
) {
  const config = alipayConfig(env);
  const fields = await parameters(env, method, biz);
  try {
    const response = await fetch(ALIPAY_GATEWAY, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
      },
      body: new URLSearchParams(fields).toString(),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw problem();
    return await signedResponse(
      await response.text(),
      method,
      config.publicKey,
    );
  } catch {
    throw problem();
  }
}
export async function notificationFields(request: Request, env: RuntimeEnv) {
  if (
    !request.headers
      .get("Content-Type")
      ?.toLowerCase()
      .startsWith("application/x-www-form-urlencoded")
  )
    throw problem();
  const raw = await request.text();
  if (raw.length > 32000) throw problem();
  const fields: Record<string, string> = {};
  for (const [key, value] of new URLSearchParams(raw)) {
    if (Object.hasOwn(fields, key)) throw problem();
    Object.defineProperty(fields, key, { value, enumerable: true });
  }
  if (
    fields.sign_type !== "RSA2" ||
    !fields.sign ||
    !(await rsaVerify(
      canonical(fields, true),
      fields.sign,
      alipayConfig(env).publicKey,
    ))
  )
    throw problem();
  return fields;
}
