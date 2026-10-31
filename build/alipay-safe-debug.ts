import type { Plugin } from "vite";

// Worker's debuglog shim enables every namespace. SDK diagnostics include
// signed request parameters, so suppress only payment SDK/HTTP debug calls.
export function alipaySafeDebug(): Plugin {
  return {
    name: "alipay-safe-debug",
    enforce: "pre",
    transform(code, id) {
      if (!/node_modules\/(?:alipay-sdk|urllib)\//.test(id)) return;
      const safe = code.replace(
        /\bdebuglog\((["'])[a-zA-Z0-9:/_-]+\1\)/g,
        "Object.assign(() => {}, { enabled: false })",
      );
      return safe === code ? undefined : { code: safe, map: null };
    },
  };
}
