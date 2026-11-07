import { handleApi } from "../../lib/api";
import { Store } from "../../lib/store";
import { runMaintenance } from "../../lib/maintenance";
import { publicRequest, type BackendEnv } from "./request";
const backend = {
  async fetch(request: Request, env: BackendEnv) {
    try {
      const normalized = await publicRequest(request, env);
      if (!new URL(normalized.url).pathname.startsWith("/api/"))
        return new Response("Not found", { status: 404 });
      // Persistent queue + scheduled handler runs long work. HTTP requests do not drain it.
      return await handleApi(
        normalized,
        { ...env, BACKGROUND_PROCESSING: "true" },
        null,
      );
    } catch (error) {
      const denied =
        error instanceof Error && error.message === "ORIGIN_UNAUTHORIZED";
      return Response.json(
        {
          error: denied ? "访问未授权" : "服务配置尚未完成",
          code: denied ? "ORIGIN_UNAUTHORIZED" : "BACKEND_NOT_CONFIGURED",
        },
        {
          status: denied ? 403 : 503,
          headers: { "Cache-Control": "no-store" },
        },
      );
    }
  },
  async scheduled(
    _event: ScheduledController,
    env: BackendEnv,
    ctx: ExecutionContext,
  ) {
    if (env.AUTH_MODE !== "email" || env.AUTH_LOCAL_PREVIEW === "true")
      throw new Error("BACKEND_NOT_CONFIGURED");
    const store = new Store({ ...env, BACKGROUND_PROCESSING: "true" });
    ctx.waitUntil(store.init().then(() => runMaintenance(store)));
  },
};

export default backend;
