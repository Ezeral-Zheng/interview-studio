export function deploymentRoutes(origin, secret) {
  const url = new URL(origin);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    throw new Error(
      "INTERVIEW_API_ORIGIN must be an HTTPS origin without credentials or path.",
    );
  if (!/^[a-f0-9]{64}$/.test(secret ?? ""))
    throw new Error(
      "INTERVIEW_ORIGIN_SECRET must be 32 random bytes encoded as hex.",
    );
  return {
    version: 3,
    routes: [
      {
        src: "/api(?:/(.*))?",
        dest: url.origin + "/api/$1",
        headers: {
          "Cache-Control": "no-store",
          "CDN-Cache-Control": "no-store",
          "Vercel-CDN-Cache-Control": "no-store",
        },
        transforms: [
          {
            type: "request.headers",
            op: "set",
            target: { key: "x-interview-origin-secret" },
            args: secret,
          },
        ],
      },
      {
        src: "/assets/(.*)",
        headers: { "Cache-Control": "public,max-age=31536000,immutable" },
        continue: true,
      },
      { handle: "filesystem" },
      {
        src: "/(.*)",
        dest: "/index.html",
        headers: { "Cache-Control": "no-cache" },
      },
    ],
  };
}
