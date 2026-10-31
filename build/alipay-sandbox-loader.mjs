import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Loaded at local server startup only. Never import from application/client code.
export const sandboxConfigPath = fileURLToPath(
  new URL("../.alipay-sandbox.json", import.meta.url),
);
export function loadAlipaySandboxConfig() {
  const info = statSync(sandboxConfigPath);
  if (!info.isFile() || info.mode & 0o077)
    throw new Error("Sandbox configuration must be owner-only");
  const config = JSON.parse(readFileSync(sandboxConfigPath, "utf8"));
  const app = config.appIds?.[0];
  if (
    !app ||
    !["appId", "appPrivatePkcsKey", "alipayPublicKey", "pid"].every(
      (key) => typeof app[key] === "string" && app[key].trim(),
    )
  )
    throw new Error("Sandbox configuration is incomplete");
  return {
    ALIPAY_ENV: "sandbox",
    ALIPAY_APP_ID: app.appId,
    ALIPAY_PRIVATE_KEY: app.appPrivatePkcsKey,
    ALIPAY_PUBLIC_KEY: app.alipayPublicKey,
    ALIPAY_SELLER_ID: app.pid,
    APP_PUBLIC_URL: "http://localhost:5173",
  };
}
