import { env, waitUntil } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { handleApi } from "@/lib/api";
import type { RuntimeEnv } from "@/lib/store";
async function dispatch(request: Request) {
  return handleApi(
    request,
    env as RuntimeEnv,
    (env as RuntimeEnv).AUTH_MODE === "email" ? null : await getChatGPTUser(),
    (promise) => waitUntil(promise),
  );
}
export {
  dispatch as GET,
  dispatch as POST,
  dispatch as PATCH,
  dispatch as DELETE,
};
