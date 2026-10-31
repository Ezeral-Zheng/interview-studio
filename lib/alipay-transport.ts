import type { Dispatcher } from "undici";

// Alipay SDK's documented proxyAgent option accepts an Undici dispatcher.
// Use the Worker fetch transport while the SDK retains request signing and
// response verification. Node's TLS ALPN option is unavailable in Workers.
export function createAlipayFetchDispatcher(
  validateEnvelope: (raw: string, method: string) => Promise<unknown>,
): Pick<Dispatcher, "dispatch"> {
  return {
    dispatch(options, handler) {
      const controller = new AbortController();
      const timer = setTimeout(
        () => controller.abort(),
        options.headersTimeout || 10000,
      );
      const execute = async () => {
        try {
          handler.onConnect?.(() => controller.abort());
          const url = new URL(options.path, String(options.origin));
          if (
            url.protocol !== "https:" ||
            ![
              "openapi.alipay.com",
              "openapi-sandbox.dl.alipaydev.com",
            ].includes(url.hostname) ||
            url.pathname !== "/gateway.do"
          )
            throw new Error("Unsupported payment gateway");
          const headers = new Headers();
          if (Array.isArray(options.headers)) {
            for (let i = 0; i < options.headers.length; i += 2)
              headers.append(
                String(options.headers[i]),
                String(options.headers[i + 1]),
              );
          } else if (options.headers && typeof options.headers === "object") {
            for (const [key, value] of Object.entries(options.headers)) {
              if (Array.isArray(value))
                value.forEach((v) => headers.append(key, v));
              else if (value !== undefined) headers.append(key, String(value));
            }
          }
          const body = options.body;
          if (
            body != null &&
            typeof body !== "string" &&
            !(body instanceof Uint8Array)
          )
            throw new Error("Unsupported payment request body");
          const response = await fetch(url, {
            method: options.method,
            headers,
            body:
              body instanceof Uint8Array ? new Uint8Array(body).buffer : body,
            signal: controller.signal,
            redirect: "manual",
          });
          if (response.status >= 300 && response.status < 400)
            throw new Error("Payment gateway redirect rejected");
          const data = new Uint8Array(await response.arrayBuffer());
          if (data.byteLength > 128000)
            throw new Error("Payment response exceeded limit");
          await validateEnvelope(
            new TextDecoder().decode(data),
            url.searchParams.get("method") || "",
          );
          const rawHeaders: Buffer[] = [];
          response.headers.forEach((value, key) =>
            rawHeaders.push(Buffer.from(key), Buffer.from(value)),
          );
          handler.onHeaders?.(
            response.status,
            rawHeaders,
            () => {},
            response.statusText,
          );
          handler.onData?.(Buffer.from(data));
          handler.onComplete?.([]);
        } catch {
          handler.onError?.(new Error("Payment transport failed"));
        } finally {
          clearTimeout(timer);
        }
      };
      void execute();
      return true;
    },
  };
}
