const encoder = new TextEncoder();
async function key(secret: string) {
  if (!secret) throw new Error("APP_ENCRYPTION_KEY 未配置");
  return crypto.subtle.importKey(
    "raw",
    await crypto.subtle.digest("SHA-256", encoder.encode(secret)),
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );
}
function b64(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes));
}
export async function encryptSecret(value: string, secret: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await key(secret),
    encoder.encode(value),
  );
  return "v1." + b64(iv) + "." + b64(new Uint8Array(ciphertext));
}
export async function decryptSecret(value: string, secret: string) {
  const [v, nonce, data] = value.split(".");
  if (v !== "v1" || !nonce || !data) throw new Error("密钥密文格式无效");
  const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  return new TextDecoder().decode(
    await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: bytes(nonce) },
      await key(secret),
      bytes(data),
    ),
  );
}
