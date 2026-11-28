// Local companion or a separately hosted scheduler. Runtime keepalive is not a scheduler.
import { setTimeout as delay } from "node:timers/promises";
/** @param {string[]} args @param {{MAINTENANCE_TOKEN?:string}} env */
export function maintenanceOptions(args, env = process.env) {
  const flags = new Map();
  for (let i = 0; i < args.length; i += 2) {
    if (!["--url", "--interval"].includes(args[i]) || !args[i + 1])
      throw new Error(
        "Use --url <origin> --interval <milliseconds>; credentials belong in MAINTENANCE_TOKEN.",
      );
    flags.set(args[i], args[i + 1]);
  }
  const url = new URL(flags.get("--url") || "http://127.0.0.1:5178");
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    throw new Error(
      "Maintenance URL must be an HTTPS origin or local loopback HTTP origin.",
    );
  const interval = Number(flags.get("--interval") || 30000);
  if (!Number.isInteger(interval) || interval < 1000 || interval > 3600000)
    throw new Error("Interval must be 1000–3600000 milliseconds.");
  if (!env.MAINTENANCE_TOKEN || env.MAINTENANCE_TOKEN.length < 32)
    throw new Error(
      "Set a strong MAINTENANCE_TOKEN environment variable (at least 32 characters).",
    );
  return {
    url: new URL("/api/internal/maintenance", url),
    interval,
    token: env.MAINTENANCE_TOKEN,
  };
}
export async function maintenanceRequest(options, fetcher = fetch, signal) {
  const response = await fetcher(options.url, {
    method: "POST",
    headers: { Authorization: "Bearer " + options.token },
    redirect: "error",
    signal,
  });
  if (!response.ok)
    throw new Error("Maintenance returned HTTP " + response.status);
  // Never log response/provider data, request headers, secrets or URL credentials.
  return response.json();
}
async function main() {
  const options = maintenanceOptions(process.argv.slice(2));
  const controller = new AbortController();
  let stopped = false;
  const stop = () => {
    stopped = true;
    controller.abort();
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  while (!stopped) {
    try {
      await maintenanceRequest(options, fetch, controller.signal);
      console.info(new Date().toISOString() + " maintenance complete");
    } catch {
      if (stopped) break;
      console.error(
        new Date().toISOString() +
          " maintenance failed; inspect protected readiness",
      );
    }
    if (!stopped) await delay(options.interval);
  }
}
if (import.meta.url === new URL(process.argv[1] || "", "file:").href)
  main().catch(() => {
    console.error(
      "Invalid maintenance configuration; use an HTTPS/local origin and an environment credential.",
    );
    process.exitCode = 1;
  });
