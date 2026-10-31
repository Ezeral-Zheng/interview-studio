import { AlipaySdk, type ProxyAgent } from "alipay-sdk";
import { createAlipayFetchDispatcher } from "./alipay-transport";
import { ApiError } from "./core";
import type { RuntimeEnv } from "./store";
export const ALIPAY_GATEWAY = "https://openapi.alipay.com/gateway.do";
export const ALIPAY_SANDBOX_GATEWAY =
  "https://openapi-sandbox.dl.alipaydev.com/gateway.do";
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
      (u.protocol === "https:" ||
        (env.ALIPAY_ENV === "sandbox" &&
          u.protocol === "http:" &&
          ["localhost", "127.0.0.1"].includes(u.hostname))) &&
      !u.username &&
      !u.password &&
      !u.search &&
      !u.hash &&
      u.pathname === "/" &&
      (env.ALIPAY_ENV === "sandbox" ||
        !["localhost", "127.0.0.1", "[::1]"].includes(u.hostname))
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
    gateway:
      env.ALIPAY_ENV === "sandbox" ? ALIPAY_SANDBOX_GATEWAY : ALIPAY_GATEWAY,
  };
}
export function alipaySdk(env: RuntimeEnv) {
  const config = alipayConfig(env);
  return new AlipaySdk({
    appId: config.appId,
    privateKey: config.privateKey,
    alipayPublicKey: config.publicKey,
    gateway: config.gateway,
    proxyAgent: createAlipayFetchDispatcher((raw, method) =>
      signedResponse(raw, method, config.publicKey),
    ) as unknown as ProxyAgent,
    keyType: "PKCS1",
    signType: "RSA2",
    camelcase: false,
    timeout: 10000,
  });
}
function alipayTime(value: number) {
  return new Date(value + 8 * 3600000)
    .toISOString()
    .slice(0, 19)
    .replace("T", " ");
}
export async function checkoutUrl(
  env: RuntimeEnv,
  trade: string,
  amount: number,
  _device: "desktop" | "mobile",
  expiresAt: string,
  orderId?: string,
  returnPath = "/payments/return",
) {
  const config = alipayConfig(env);
  const options = {
    timestamp: alipayTime(Date.now()),
    returnUrl:
      config.origin +
      returnPath +
      (orderId ? "?order=" + encodeURIComponent(orderId) : ""),
    ...(env.ALIPAY_NOTIFY_URL ? { notifyUrl: env.ALIPAY_NOTIFY_URL } : {}),
    bizContent: {
      out_trade_no: trade,
      total_amount: yuan(amount),
      subject: "硕士面试准备报告",
      product_code: "FAST_INSTANT_TRADE_PAY",
      time_expire: alipayTime(Date.parse(expiresAt)),
    },
  };
  return alipaySdk(env).pageExec("alipay.trade.page.pay", "POST", options);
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
  try {
    return await alipaySdk(env).exec(
      method,
      { bizContent: biz, timestamp: alipayTime(Date.now()) },
      { validateSign: true },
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
  const config = alipayConfig(env);
  if (
    fields.app_id !== config.appId ||
    fields.sign_type !== "RSA2" ||
    !fields.sign ||
    !alipaySdk(env).checkNotifySignV2(fields)
  )
    throw problem();
  return fields;
}
