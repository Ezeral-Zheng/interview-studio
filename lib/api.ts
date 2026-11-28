import { sandboxPayment } from "./alipay-sandbox";
import { alipayConfigured } from "./alipay";
import { assertCheckoutEligibility, checkoutEligibilitySql } from "./checkout";
import { operationsReadiness, cacheMetrics } from "./readiness";
import { documentFilename, assertDeliveryKnowledge } from "./document-format";
import { reportDocx } from "./report-docx";
import { programmeWrittenExam } from "./written-exam";
import { authorizeMaintenance, runMaintenance } from "./maintenance";
import {
  authMode,
  requireSameOrigin,
  sessionIdentity,
  requestEmailCode,
  verifyEmailCode,
  logoutSession,
} from "./auth";
import {
  createAlipayPayment,
  assertNoLivePayment,
  closeAlipayPayment,
  paymentForOrder,
  syncAlipayPayment,
  receiveAlipayWebhook,
  approveAlipayRefund,
  paymentExceptions,
} from "./payments";
import { Store, uid, now } from "./store";
import type { RuntimeEnv } from "./store";
import { ApiError, assertProcessable, assertMaterialsSubmitted } from "./core";
import { sampleMaterials, makeSampleReport } from "./sample";
import { makeProgrammeSummary } from "./programme-summary";
import { encryptSecret } from "./crypto";
import { testProvider } from "./model";
import { processOrder } from "./process";
import { confirmMaterialReview, reviewableParseError } from "./material-review";
import {
  enqueueWork,
  enqueueStatement,
  drainWorkQueue,
  resumeRejectedRefundStatement,
  submitMaterials,
} from "./work-queue";
import { deleteMaterialObjects } from "./baidu-parser";
import { usageJobDataSql } from "./usage";
import { withQuestionPostLinks } from "./post-links";
import { resolveOrderProgramme } from "./order-programme";
import {
  assertProgrammeAvailable,
  isProgrammeUnavailable,
  programmeUnavailableMessage,
  interviewQuestionCount,
  MIN_INTERVIEW_QUESTIONS,
  applyInterviewQuestionMinimum,
} from "./programme-availability";
import { refundUnavailableProgrammeOrders } from "./knowledge-refund";
import type {
  User,
  Order,
  Material,
  Programme,
  Feedback,
  Refund,
  Job,
  Source,
  KnowledgeQuestion,
} from "./types";
export type Identity = { userId: string; email: string; displayName: string };
type Retain = (promise: Promise<unknown>) => void;
async function runProcess(store: Store, id: string, retain?: Retain) {
  await enqueueWork(store, id);
  if (store.env.BACKGROUND_PROCESSING === "true") {
    if (retain) retain(drainWorkQueue(store, 1).catch(() => {}));
    return;
  }
  const promise = processOrder(store, id);
  retain?.(promise);
  await promise;
  if (retain) {
    const current = await store.order(id);
    if (
      current.job?.status === "pending" &&
      current.job.errorCode === "DOCUMENT_PARSE_WAITING"
    ) {
      // Continue querying persisted tasks until completion or cancellation.
      retain(
        (async () => {
          while (true) {
            const order = await store.order(id).catch(() => null);
            if (
              !order ||
              order.status !== "processing" ||
              order.job?.status !== "pending" ||
              order.job.errorCode !== "DOCUMENT_PARSE_WAITING"
            )
              return;
            const delay = Math.max(0, (order.job.nextRunAt || 0) - Date.now());
            await new Promise((resolve) => setTimeout(resolve, delay));
            await processOrder(store, id);
          }
        })().catch(() => {}),
      );
    }
  }
}
const response = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
function required(value: unknown, name: string, max = 1000) {
  if (typeof value !== "string" || !value.trim() || value.length > max)
    throw new ApiError(
      400,
      "INVALID_INPUT",
      name + "不能为空且长度不能超过" + max,
    );
  return value.trim();
}
async function body(req: Request) {
  try {
    return (await req.json()) as Record<string, unknown>;
  } catch {
    throw new ApiError(400, "INVALID_JSON", "请求正文格式无效");
  }
}
function requirePaid(o: Order) {
  assertProcessable(o);
}
function checkSources(sources: Source[], questions: KnowledgeQuestion[]) {
  if (!Array.isArray(sources) || !Array.isArray(questions))
    throw new ApiError(400, "INVALID_KNOWLEDGE", "来源和问题必须为数组");
  const ids = new Set<string>();
  for (const s of sources) {
    required(s.id, "来源ID", 100);
    required(s.title, "来源标题", 200);
    required(s.excerpt, "必要短摘要", 500);
    const u = new URL(s.url);
    if (
      u.protocol !== "https:" ||
      u.username ||
      u.password ||
      u.search ||
      /xsec_token|user_id/i.test(s.url)
    )
      throw new ApiError(
        400,
        "UNSAFE_SOURCE",
        "来源须为不含令牌或分享参数的HTTPS链接",
      );
    if (ids.has(s.id))
      throw new ApiError(400, "DUPLICATE_SOURCE", "来源ID重复");
    ids.add(s.id);
  }
  for (const q of questions) {
    required(q.zh, "问题中文");
    required(q.en, "问题英文");
    if (!Array.isArray(q.sourceIds) || q.sourceIds.some((id) => !ids.has(id)))
      throw new ApiError(400, "INVALID_REFERENCE", "题目引用了不存在的来源");
  }
}
async function identityUser(
  s: Store,
  identity: Identity | null,
): Promise<User | null> {
  if (!identity) return null;
  const emails = (s.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);
  const claim = await s.first<{ user_id: string }>(
    "SELECT user_id FROM admin_claim WHERE id=?",
    "singleton",
  );
  return {
    id: identity.userId,
    email: identity.email,
    name: identity.displayName,
    isAdmin:
      emails.includes(identity.email.toLowerCase()) ||
      claim?.user_id === identity.userId,
  };
}
function requireUser(user: User | null): User {
  if (!user) throw new ApiError(401, "AUTH_REQUIRED", "请先登录");
  return user;
}
function requireAdmin(user: User | null): User {
  const u = requireUser(user);
  if (!u.isAdmin)
    throw new ApiError(403, "ADMIN_REQUIRED", "此操作需要管理员权限");
  return u;
}
async function materialBytes(
  store: Store,
  o: Order,
  mid: string,
  actor: string,
) {
  requirePaid(o);
  const m = await store.first<{ object_key: string; data: string }>(
    "SELECT object_key,data FROM materials WHERE id=? AND order_id=?",
    mid,
    o.id,
  );
  if (!m) throw new ApiError(404, "MATERIAL_NOT_FOUND", "材料不存在");
  const object = await store.env.BUCKET?.get(m.object_key);
  if (!object)
    throw new ApiError(404, "MATERIAL_MISSING", "材料已清理，请重新上传");
  await store.audit(actor, "view_paid_material", mid);
  const metadata: Material = JSON.parse(m.data);
  return new Response(await object.arrayBuffer(), {
    headers: {
      "Content-Type": metadata.type || "application/octet-stream",
      "Content-Disposition":
        "attachment; filename*=UTF-8''" + encodeURIComponent(metadata.name),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
async function editable(store: Store, o: Order) {
  if (
    await store.first(
      "SELECT id FROM payment_intents WHERE order_id=? AND status='pending'",
      o.id,
    )
  )
    throw new ApiError(
      409,
      "CHECKOUT_PENDING",
      "支付宝收银台付款待确认，请先同步支付状态后再修改材料",
    );
  if (["refunding", "refunded", "cancelled"].includes(o.status))
    throw new ApiError(409, "ORDER_LOCKED", "订单已退款或取消，不能修改材料");
  if (o.status === "delivered")
    throw new ApiError(409, "REVISION_REQUIRED", "请先创建修订版本再修改材料");
  if (o.job?.status === "running")
    throw new ApiError(
      409,
      "JOB_RUNNING",
      "正在处理材料，请等待当前任务完成或由管理员取消",
    );
  if (!store.env.BUCKET)
    throw new ApiError(503, "STORAGE_UNAVAILABLE", "私人文件存储未配置");
}
async function upload(store: Store, o: Order, req: Request) {
  await editable(store, o);
  let kind: string, name: string, type: string, bytes: Uint8Array;
  if (req.headers.get("Content-Type")?.includes("multipart/form-data")) {
    const form = await req.formData();
    kind = String(form.get("kind") ?? "");
    const file = form.get("file");
    if (!(file instanceof File))
      throw new ApiError(400, "FILE_REQUIRED", "请上传文件");
    name = file.name;
    type = file.type;
    bytes = new Uint8Array(await file.arrayBuffer());
  } else {
    const b = await body(req);
    kind = String(b.kind ?? "");
    name = required(b.name, "文件名", 160);
    type = "text/plain";
    bytes = new TextEncoder().encode(required(b.text, "粘贴文本", 80000));
    if (!/\.txt$/i.test(name)) name += ".txt";
  }
  if (!["ps", "cv", "invitation", "extra"].includes(kind))
    throw new ApiError(400, "INVALID_KIND", "材料类别无效");
  if (
    name.length > 180 ||
    name.startsWith("虚构学生-") ||
    /[\x00-\x1f]/.test(name)
  )
    throw new ApiError(
      400,
      "INVALID_FILENAME",
      "文件名无效或使用了样例保留名称",
    );
  if (!/\.(txt|md|docx|pdf|eml|png|jpe?g|webp)$/i.test(name))
    throw new ApiError(
      400,
      "FILE_TYPE_UNSUPPORTED",
      "支持TXT、DOCX、PDF、邮件正文或图片",
    );
  if (bytes.byteLength === 0 || bytes.byteLength > 10 * 1024 * 1024)
    throw new ApiError(400, "FILE_SIZE", "文件需介于1字节和10MB之间");
  const retained = o.fictional
    ? []
    : kind === "invitation"
      ? o.materials.filter((m) => m.kind !== "invitation")
      : o.materials;
  if (
    retained.length >= 10 ||
    retained.reduce((sum, m) => sum + m.size, 0) + bytes.length >
      30 * 1024 * 1024
  )
    throw new ApiError(400, "UPLOAD_BUDGET", "每单最多10份材料、总计30MB");
  // Receiving bytes for private storage is permitted before payment; no semantic parser is invoked here.
  const expectedVersion = o.materialVersion,
    guard = store.orderGuard(o, expectedVersion);
  const oldRows = o.fictional
    ? await store.all<{ object_key: string }>(
        "SELECT object_key FROM materials WHERE order_id=?",
        o.id,
      )
    : kind === "invitation"
      ? await store.all<{ object_key: string }>(
          "SELECT object_key FROM materials WHERE order_id=? AND json_extract(data,'$.kind')='invitation'",
          o.id,
        )
      : [];
  const m: Material = {
      id: uid(),
      kind: kind as Material["kind"],
      name,
      type: type || "application/octet-stream",
      size: bytes.byteLength,
      parsed: false,
      createdAt: now(),
    },
    key = "private/" + o.userId + "/" + o.id + "/" + m.id;
  await store.env.BUCKET!.put(key, bytes);
  const mutations: D1PreparedStatement[] = [];
  if (o.fictional)
    mutations.push(
      store.db
        .prepare(
          `DELETE FROM materials WHERE order_id=? AND EXISTS(SELECT 1 FROM orders WHERE ${guard.sql})`,
        )
        .bind(o.id, ...guard.params),
    );
  else if (kind === "invitation")
    mutations.push(
      store.db
        .prepare(
          `DELETE FROM materials WHERE order_id=? AND json_extract(data,'$.kind')='invitation' AND EXISTS(SELECT 1 FROM orders WHERE ${guard.sql})`,
        )
        .bind(o.id, ...guard.params),
    );
  mutations.push(
    store.db
      .prepare(
        `INSERT INTO materials(id,order_id,object_key,data,parsed_text) SELECT ?,?,?,?,NULL FROM orders WHERE ${guard.sql}`,
      )
      .bind(m.id, o.id, key, JSON.stringify(m), ...guard.params),
  );
  o.fictional = false;
  o.materialVersion++;
  o.status = o.paymentStatus === "unpaid" ? "draft" : "paid";
  o.awaitingMaterials = o.paymentStatus !== "unpaid";
  try {
    await store.mutateOrder(o, expectedVersion, mutations);
  } catch (error) {
    await store.env.BUCKET!.delete(key);
    throw error;
  }
  for (const row of oldRows)
    await deleteMaterialObjects(store.env, row.object_key);
  return store.order(o.id);
}

export async function handleApi(
  request: Request,
  env: RuntimeEnv,
  identity: Identity | null,
  retain?: Retain,
): Promise<Response> {
  try {
    const store = new Store(env);
    await store.init();
    const url = new URL(request.url),
      path = url.pathname
        .replace(/^\/api\/?/, "")
        .split("/")
        .filter(Boolean),
      method = request.method;
    if (url.pathname === "/api/payments/sandbox" && method === "POST")
      return await sandboxPayment(store, request);
    if (url.pathname === "/api/payments/webhooks/alipay" && method === "POST") {
      try {
        const result = await receiveAlipayWebhook(store, request);
        if (result.confirmed && retain)
          retain(runProcess(store, result.orderId, retain).catch(() => {}));
        return new Response("success", {
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "no-store",
          },
        });
      } catch {
        return new Response("fail", {
          status: 400,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "no-store",
          },
        });
      }
    }
    if (url.pathname === "/api/internal/maintenance" && method === "POST") {
      await authorizeMaintenance(store, request);
      return response(await runMaintenance(store));
    }
    if (authMode(env) === "email") requireSameOrigin(request);
    const user = await identityUser(
      store,
      authMode(env) === "email"
        ? await sessionIdentity(store, request)
        : identity,
    );
    if (path[0] === "auth" && path.length === 2 && authMode(env) === "email") {
      if (path[1] === "code" && method === "POST")
        return response(
          await requestEmailCode(store, request, await body(request)),
        );
      if (path[1] === "verify" && method === "POST") {
        const verified = await verifyEmailCode(
          store,
          request,
          await body(request),
        );
        const result = response({
          user: await identityUser(store, verified.identity),
        });
        result.headers.set("Set-Cookie", verified.cookie);
        return result;
      }
      if (path[1] === "session" && method === "GET") return response({ user });
      if (path[1] === "logout" && method === "POST") {
        const result = response({ ok: true });
        result.headers.set("Set-Cookie", await logoutSession(store, request));
        return result;
      }
    }
    if (path[0] === "bootstrap" && method === "GET") {
      const history = user
        ? await store.orderHistory(user.id)
        : { orders: [], nextCursor: null };
      return response({
        user,
        programmes: await store.list<Programme>("programmes"),
        settings: await store.publicSettings(request),
        orders: history.orders,
        nextCursor: history.nextCursor,
      });
    }
    if (path[0] === "programmes" && path[1] && method === "GET")
      return response({ programme: await store.programme(path[1]) });
    if (path[0] === "sample" && method === "GET") {
      const programme = await store.programme(
        url.searchParams.get("programmeId") ?? "afa",
      );
      if (!programme.sources?.length)
        throw new ApiError(
          409,
          "SAMPLE_KNOWLEDGE_UNAVAILABLE",
          "Sample programme knowledge is not yet available",
        );
      const report =
        programme.formatVersion === 4
          ? makeProgrammeSummary(programme, 1)
          : makeSampleReport(programme);
      return response({ report });
    }
    if (path[0] === "admin" && path[1] === "activate" && method === "POST") {
      const u = requireUser(user),
        b = await body(request);
      if (
        !env.ADMIN_BOOTSTRAP_TOKEN ||
        typeof b.token !== "string" ||
        b.token !== env.ADMIN_BOOTSTRAP_TOKEN
      )
        throw new ApiError(
          403,
          "INVALID_BOOTSTRAP_TOKEN",
          "管理员激活凭据无效",
        );
      const result = await store.run(
        "INSERT OR IGNORE INTO admin_claim(id,user_id,email,created_at) VALUES(?,?,?,?)",
        "singleton",
        u.id,
        u.email,
        now(),
      );
      if (!result.meta.changes)
        throw new ApiError(
          409,
          "ADMIN_ALREADY_CLAIMED",
          "管理员身份已被激活，不能重复认领",
        );
      await store.audit(u.id, "admin_activated", "singleton");
      return response({ ok: true });
    }
    if (path[0] === "admin") {
      const u = requireAdmin(user);
      return await adminApi(store, request, path.slice(1), u, retain);
    }
    if (path[0] === "feedback" && method === "POST") {
      const u = requireUser(user),
        b = await body(request);
      const f: Feedback = {
        id: uid(),
        orderId: "",
        userId: u.id,
        type: required(b.type, "反馈类型", 50),
        message: required(b.message, "反馈内容", 3000),
        status: "open",
        createdAt: now(),
      };
      await store.run(
        "INSERT INTO feedbacks(id,order_id,data) VALUES(?,?,?)",
        f.id,
        "",
        JSON.stringify(f),
      );
      return response({ ok: true });
    }
    if (path[0] === "orders") {
      const u = requireUser(user);
      if (path.length === 1 && method === "GET")
        return response(await store.orderHistory(u.id, url.searchParams));
      if (path.length === 1 && method === "POST") {
        const b = await body(request);
        if (
          b.productType !== undefined &&
          b.productType !== "personalized" &&
          b.productType !== "summary"
        )
          throw new ApiError(
            400,
            "INVALID_PRODUCT_TYPE",
            "请选择有效的服务类型",
          );
        const p = await resolveOrderProgramme(store, b);
        const s = await store.settings();
        const o: Order = {
          productType: b.productType || "personalized",
          id: uid(),
          userId: u.id,
          programmeId: p.id,
          school: p.school,
          programmeName: p.name,
          status: "draft",
          paymentStatus: "unpaid",
          amount:
            b.productType === "summary" ? (s.summaryPrice ?? 19.9) : s.price,
          testMode: true,
          fictional: false,
          createdAt: now(),
          updatedAt: now(),
          materialVersion: 1,
          materials: [],
        };
        await store.createOrder(o);
        return response({ order: o });
      }
      const adminExport =
        u.isAdmin &&
        ["export", "export.docx", "export.pdf"].includes(path[2]) &&
        method === "GET";
      const o = await store.order(path[1], adminExport ? undefined : u.id);
      if (
        o.productType === "summary" &&
        method !== "GET" &&
        [
          "materials",
          "sample-materials",
          "material-review",
          "material-preview",
          "revise",
        ].includes(path[2])
      )
        throw new ApiError(
          409,
          "SUMMARY_MATERIALS_UNSUPPORTED",
          "项目面经汇总无需提交个人材料",
        );
      if (adminExport) {
        requirePaid(o);
        await store.audit(u.id, "export_paid_report", o.id);
      }
      if (path.length === 2 && method === "GET") {
        if (
          o.status === "processing" &&
          ((o.job?.status === "pending" &&
            ["DOCUMENT_PARSE_WAITING", "KNOWLEDGE_IMAGES_WAITING"].includes(
              o.job.errorCode ?? "",
            ) &&
            (!o.job.nextRunAt || o.job.nextRunAt <= Date.now())) ||
            (o.job?.status === "running" &&
              o.job.stage === "parse" &&
              Number(
                (o.job as Job & { leaseExpiresAt?: number }).leaseExpiresAt ||
                  0,
              ) <= Date.now()))
        ) {
          requirePaid(o);
          await runProcess(store, o.id, retain);
          return response({ order: await store.order(o.id) });
        }
        return response({ order: o });
      }
      if (path.length === 2 && method === "DELETE") {
        await store.run(
          "UPDATE orders SET status='cancelled' WHERE id=?",
          o.id,
        );
        await store.run(
          "UPDATE jobs SET status='cancelled' WHERE order_id=?",
          o.id,
        );
        for (const row of await store.all<{ object_key: string }>(
          "SELECT object_key FROM materials WHERE order_id=?",
          o.id,
        ))
          await deleteMaterialObjects(env, row.object_key);
        await store.db.batch(
          ["materials", "reports", "jobs", "feedbacks", "refunds"].map(
            (table) =>
              store.db
                .prepare(`DELETE FROM ${table} WHERE order_id=?`)
                .bind(o.id),
          ),
        );
        await store.run("DELETE FROM orders WHERE id=?", o.id);
        await store.audit(u.id, "delete_private_data", o.id);
        return response({ deleted: true });
      }
      if (
        path.length === 3 &&
        path[2] === "material-review" &&
        method === "POST"
      ) {
        requirePaid(o);
        await editable(store, o);
        await confirmMaterialReview(store, o, await body(request));
        await runProcess(store, o.id, retain);
        return response({ order: await store.order(o.id) });
      }
      if (
        path.length === 3 &&
        path[2] === "material-preview" &&
        method === "POST"
      ) {
        requirePaid(o);
        assertMaterialsSubmitted(o);
        await editable(store, o);
        const b = await body(request);
        if (b.version !== o.materialVersion)
          throw new ApiError(
            409,
            "ORDER_CHANGED",
            "材料版本已变化，请刷新后再试",
          );
        if (
          o.fictional ||
          o.job?.stage !== "parse" ||
          !reviewableParseError(o.job?.errorCode || "")
        )
          throw new ApiError(
            409,
            "PREVIEW_NOT_RECOVERABLE",
            "当前任务不能重新进入材料解析，请核对任务状态",
          );
        o.materialVersion++;
        o.status = "paid";
        o.awaitingMaterials = false;
        await store.saveOrder(o);
        await store.audit(u.id, "recover_material_preview", o.id);
        await runProcess(store, o.id, retain);
        return response({ order: await store.order(o.id) });
      }
      if (path[2] === "materials" && path.length === 3 && method === "POST")
        return response({ order: await upload(store, o, request) });
      if (path[2] === "materials" && path[3] && method === "GET")
        return await materialBytes(store, o, path[3], u.id);
      if (path[2] === "materials" && path[3] && method === "DELETE") {
        await editable(store, o);
        const row = await store.first<{ object_key: string }>(
          "SELECT object_key FROM materials WHERE id=? AND order_id=?",
          path[3],
          o.id,
        );
        if (!row) throw new ApiError(404, "MATERIAL_NOT_FOUND", "材料不存在");
        const expectedVersion = o.materialVersion,
          guard = store.orderGuard(o, expectedVersion);
        o.materialVersion++;
        o.status = o.paymentStatus === "unpaid" ? "draft" : "paid";
        o.awaitingMaterials = o.paymentStatus !== "unpaid";
        await store.mutateOrder(o, expectedVersion, [
          store.db
            .prepare(
              `DELETE FROM materials WHERE id=? AND order_id=? AND EXISTS(SELECT 1 FROM orders WHERE ${guard.sql})`,
            )
            .bind(path[3], o.id, ...guard.params),
        ]);
        await deleteMaterialObjects(env, row.object_key);
        return response({ order: await store.order(o.id) });
      }
      if (path[2] === "sample-materials" && method === "POST") {
        await editable(store, o);
        if (o.materials.some((m) => !m.name.startsWith("虚构学生-")))
          throw new ApiError(
            409,
            "REAL_MATERIALS_PRESENT",
            "请先删除真实材料，再载入虚构示例",
          );
        const expectedVersion = o.materialVersion,
          guard = store.orderGuard(o, expectedVersion),
          oldRows = await store.all<{ object_key: string }>(
            "SELECT object_key FROM materials WHERE order_id=?",
            o.id,
          ),
          newKeys: string[] = [],
          mutations: D1PreparedStatement[] = [
            store.db
              .prepare(
                `DELETE FROM materials WHERE order_id=? AND EXISTS(SELECT 1 FROM orders WHERE ${guard.sql})`,
              )
              .bind(o.id, ...guard.params),
          ];
        try {
          for (const f of sampleMaterials(o.programmeId)) {
            const { text, ...meta } = f;
            meta.id = uid();
            meta.parsed = false;
            meta.size = new TextEncoder().encode(text).length;
            const key = "private/" + o.userId + "/" + o.id + "/" + meta.id;
            newKeys.push(key);
            await env.BUCKET!.put(key, text!);
            mutations.push(
              store.db
                .prepare(
                  `INSERT INTO materials(id,order_id,object_key,data) SELECT ?,?,?,? FROM orders WHERE ${guard.sql}`,
                )
                .bind(
                  meta.id,
                  o.id,
                  key,
                  JSON.stringify(meta),
                  ...guard.params,
                ),
            );
          }
          o.fictional = true;
          o.materialVersion++;
          await store.mutateOrder(o, expectedVersion, mutations);
        } catch (error) {
          for (const key of newKeys) await env.BUCKET!.delete(key);
          throw error;
        }
        for (const row of oldRows)
          await deleteMaterialObjects(env, row.object_key);
        return response({ order: await store.order(o.id) });
      }
      if (path.length === 3 && path[2] === "payment-close" && method === "POST")
        return response(await closeAlipayPayment(store, o.id));
      if (path.length === 3 && path[2] === "payment" && method === "GET")
        return response({
          order: o,
          payment: await paymentForOrder(store, o.id),
        });
      if (
        path.length === 3 &&
        path[2] === "payment-sync" &&
        method === "POST"
      ) {
        const result = await syncAlipayPayment(store, o.id);
        if (result.confirmed && retain)
          retain(runProcess(store, o.id, retain).catch(() => {}));
        return response({
          order: await store.order(o.id),
          payment: result.payment,
        });
      }
      if (path[2] === "pay" && method === "POST") {
        const b = await body(request);
        if (b.provider === "alipay")
          return response(await createAlipayPayment(store, o, b));
        await assertNoLivePayment(store, o.id);
        if (b.provider !== "test" || env.TEST_PAYMENTS_ENABLED !== "true")
          throw new ApiError(
            409,
            "PAYMENT_UNCONFIGURED",
            "正式支付渠道尚未配置；当前仅可使用明确标注的测试付款",
          );
        if (o.paymentStatus !== "unpaid") {
          requirePaid(o);
          return response({ order: o });
        }
        if (o.status !== "draft")
          throw new ApiError(
            409,
            "PAYMENT_STATE_CONFLICT",
            "当前订单不可发起付款",
          );
        await assertCheckoutEligibility(store, o);
        const key = required(b.idempotencyKey, "支付幂等键", 160);
        const existing = await store.first<{ order_id: string }>(
          "SELECT order_id FROM payment_events WHERE idempotency_key=?",
          key,
        );
        if (existing && existing.order_id !== o.id)
          throw new ApiError(
            409,
            "PAYMENT_KEY_REUSED",
            "该支付幂等键已用于其他订单",
          );
        await store.db.batch([
          store.db
            .prepare(
              `INSERT OR IGNORE INTO payment_events(id,order_id,idempotency_key,amount,status,created_at) SELECT ?,id,?,?,'test_paid',? FROM orders WHERE id=? AND payment_status='unpaid' AND status='draft' AND material_version=? AND ${checkoutEligibilitySql} AND NOT EXISTS(SELECT 1 FROM payment_intents WHERE order_id=orders.id)`,
            )
            .bind(uid(), key, o.amount, now(), o.id, o.materialVersion),
          store.db
            .prepare(
              `UPDATE orders SET payment_status='test_paid',status='paid',data=json_set(data,'$.updatedAt',?) WHERE id=? AND payment_status='unpaid' AND status='draft' AND EXISTS(SELECT 1 FROM payment_events WHERE order_id=orders.id AND idempotency_key=?) AND material_version=? AND ${checkoutEligibilitySql}`,
            )
            .bind(now(), o.id, key, o.materialVersion),
          enqueueStatement(store, o.id),
        ]);
        const paid = await store.order(o.id);
        if (paid.paymentStatus === "unpaid") {
          await assertCheckoutEligibility(store, paid);
          throw new ApiError(
            409,
            "PAYMENT_STATE_CONFLICT",
            "订单或材料状态已变化，请刷新后重试",
          );
        }
        await runProcess(store, o.id, retain);
        return response({ order: await store.order(o.id) });
      }
      if (path[2] === "process" && method === "POST") {
        requirePaid(o);
        if (o.productType !== "summary") await submitMaterials(store, o);
        await runProcess(store, o.id, retain);
        return response({ order: await store.order(o.id) });
      }
      if (path[2] === "report" && method === "GET") {
        const v = url.searchParams.get("version");
        const report = v
          ? o.reports?.find((r) => r.version === Number(v))
          : o.report;
        if (!report)
          throw new ApiError(404, "REPORT_NOT_READY", "报告尚未交付");
        return response({ report });
      }
      if (
        ["export", "export.docx", "export.pdf"].includes(path[2]) &&
        path.length === 3 &&
        method === "GET"
      ) {
        requirePaid(o);
        if (!adminExport) await store.audit(u.id, "export_paid_report", o.id);
        const v = url.searchParams.get("version");
        const report = v
          ? o.reports?.find((r) => r.version === Number(v))
          : o.report;
        if (!report)
          throw new ApiError(
            404,
            "REPORT_NOT_READY",
            "报告尚未交付或该版本不存在",
          );
        if (path[2] !== "export.docx") {
          const { reportPdf } = await import("./report-pdf");
          return new Response((await reportPdf(report)) as BodyInit, {
            headers: {
              "Content-Type": "application/pdf",
              "Content-Disposition":
                "attachment; filename*=UTF-8''" +
                encodeURIComponent(
                  report.formatVersion === 4
                    ? documentFilename(report)
                    : report.title + ".pdf",
                ),
              "Cache-Control": "private, no-store",
              "X-Content-Type-Options": "nosniff",
            },
          });
        }
        if (path[2] === "export.docx")
          return new Response(reportDocx(report) as BodyInit, {
            headers: {
              "Content-Type":
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
              "Content-Disposition":
                "attachment; filename*=UTF-8''" +
                encodeURIComponent(
                  report.formatVersion === 4
                    ? documentFilename(report, "docx")
                    : report.title + "-v" + report.version + ".docx",
                ),
              "Cache-Control": "private, no-store",
              "X-Content-Type-Options": "nosniff",
            },
          });
      }
      if (path[2] === "feedback" && method === "POST") {
        const b = await body(request);
        const f: Feedback = {
          id: uid(),
          orderId: o.id,
          userId: u.id,
          type: required(b.type, "反馈类型", 50),
          message: required(b.message, "反馈内容", 3000),
          status: "open",
          createdAt: now(),
        };
        await store.run(
          "INSERT INTO feedbacks(id,order_id,data) VALUES(?,?,?)",
          f.id,
          o.id,
          JSON.stringify(f),
        );
        return response({ order: await store.order(o.id) });
      }
      if (path[2] === "refund" && method === "POST") {
        const b = await body(request);
        if (o.status === "refunding") return response({ order: o });
        requirePaid(o);
        const refund: Refund = {
          id: uid(),
          orderId: o.id,
          reason: required(b.reason, "退款原因", 2000),
          status: "requested",
          amount: o.amount,
          createdAt: now(),
        };
        await store.db.batch([
          store.db
            .prepare(
              "INSERT INTO refunds(id,order_id,status,data) SELECT ?,id,?,? FROM orders WHERE id=? AND status NOT IN ('refunding','refunded','cancelled')",
            )
            .bind(refund.id, refund.status, JSON.stringify(refund), o.id),
          store.db
            .prepare(
              "UPDATE orders SET status='refunding' WHERE id=? AND status NOT IN ('refunded','cancelled')",
            )
            .bind(o.id),
          store.db
            .prepare(
              "UPDATE jobs SET status='cancelled' WHERE order_id=? AND status!='done'",
            )
            .bind(o.id),
        ]);
        return response({ order: await store.order(o.id) });
      }
      if (path[2] === "revise" && method === "POST") {
        requirePaid(o);
        if (!o.report)
          throw new ApiError(
            409,
            "REPORT_NOT_READY",
            "报告交付后才能创建修订版本",
          );
        if (o.materialVersion > o.report.version)
          throw new ApiError(
            409,
            "REVISION_ALREADY_OPEN",
            "已有修订版本，请补充材料并生成",
          );
        o.materialVersion++;
        o.status = "paid";
        o.awaitingMaterials = true;
        await store.saveOrder(o);
        await store.audit(u.id, "open_revision", o.id);
        return response({ order: await store.order(o.id) });
      }
    }
    throw new ApiError(404, "NOT_FOUND", "接口不存在");
  } catch (error) {
    if (error instanceof ApiError)
      return response({ error: error.message, code: error.code }, error.status);
    return response(
      {
        error: "服务暂时不可用，请稍后重试或联系运营者",
        code: "INTERNAL_ERROR",
      },
      500,
    );
  }
}
async function adminApi(
  store: Store,
  request: Request,
  path: string[],
  user: User,
  retain?: Retain,
): Promise<Response> {
  const method = request.method;
  if (path[0] === "collection-runs" && path[1] && method === "GET") {
    const { readCollectionArchive } = await import("./collection-archive");
    if (path.length === 2) return response(await readCollectionArchive(store, path[1]));
    if (path.length === 4 && path[2] === "responses") {
      const row = await store.first<{ data: string }>("SELECT data FROM collection_requests WHERE id=? AND run_id=?", path[3], path[1]);
      if (!row) throw new ApiError(404, "COLLECTION_RESPONSE_NOT_FOUND", "原始响应记录不存在");
      const object = await store.env.BUCKET?.get(JSON.parse(row.data).rawKey);
      if (!object) throw new ApiError(404, "COLLECTION_RESPONSE_NOT_FOUND", "原始响应尚未存档成功，请查看请求记录");
      return new Response(await object.arrayBuffer(), { headers: {
        "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store",
        "Content-Disposition": "attachment; filename=collection-response.txt",
      } });
    }
  }
  if (path.length === 1 && path[0] === "readiness" && method === "GET")
    return response({
      readiness: await operationsReadiness(store),
      cacheMetrics: await cacheMetrics(store),
    });
  if (path.length === 0 && method === "GET") {
    const programmes = await store.list<Programme>("programmes"),
      ids = await store.all<{ id: string }>(
        "SELECT id FROM orders ORDER BY rowid DESC LIMIT 200",
      ),
      orders = await Promise.all(ids.map((r) => store.order(r.id))),
      jobs = (
        await store.all<{ data: string; status: string }>(
          "SELECT data,status FROM jobs ORDER BY rowid DESC LIMIT 500",
        )
      ).map((row) => ({ ...JSON.parse(row.data), status: row.status }) as Job),
      feedbacks = await store.list<Feedback>("feedbacks"),
      refunds = await store.list<Refund>("refunds"),
      audits = (
        await store.all<{
          id: string;
          actor: string;
          action: string;
          target: string;
          created_at: string;
        }>("SELECT * FROM audits ORDER BY rowid DESC LIMIT 200")
      ).map((a) => ({ ...a, createdAt: a.created_at }));
    return response({
      programmes,
      orders,
      jobs,
      feedbacks,
      refunds,
      readiness: await operationsReadiness(store),
      cacheMetrics: await cacheMetrics(store),
      paymentExceptions: await paymentExceptions(store),
      audits,
      settings: await store.publicSettings(request),
      stats: {
        paid: orders.filter((o) =>
          ["paid", "test_paid"].includes(o.paymentStatus),
        ).length,
        delivered: orders.filter((o) => o.status === "delivered").length,
        failed: orders.filter((o) =>
          ["failed", "needs_input"].includes(o.status),
        ).length,
        refunds: refunds.filter((r) => r.status === "requested").length,
        sources: programmes.reduce((sum, p) => sum + p.sourceCount, 0),
        tokens: jobs.reduce((sum, j) => sum + (j.tokens ?? 0), 0),
        collections: (
          await store.all<{ programme_id: string }>(
            "SELECT programme_id FROM collections",
          )
        ).length,
      },
    });
  }
  if (path[0] === "programmes" && path.length === 1 && method === "POST") {
    const b = await body(request),
      school = required(b.school, "学校", 160),
      name = required(b.name, "专业名称", 200);
    const existing = (await store.list<Programme>("programmes")).find(
      (p) =>
        p.school.toLowerCase() === school.toLowerCase() &&
        p.name.toLowerCase() === name.toLowerCase(),
    );
    if (existing)
      throw new ApiError(409, "PROGRAMME_EXISTS", "该学校专业已存在");
    const p: Programme = {
      id: uid(),
      school,
      name,
      shortName: required(b.shortName, "项目简称", 100),
      aliases: Array.isArray(b.aliases)
        ? b.aliases.map((a) => required(a, "别名", 100)).slice(0, 20)
        : [],
      status: "pending",
      sourceCount: 0,
      questionCount: 0,
      summary: "项目待评估与首次资料采集，尚未开放购买",
      version: 1,
      updatedAt: now(),
      sources: [],
      questions: [],
    };
    await store.programmeSave(p);
    await store.audit(user.id, "create_programme", p.id);
    return response({ programme: p });
  }
  if (path[0] === "programmes" && path[1]) {
    let p = await store.programme(path[1]);
    if (path.length === 3 && path[2] === "collection-runs" && method === "GET") {
      const rows = await store.all<{ id: string; status: string; created_at: string; data: string }>("SELECT id,status,created_at,data FROM collection_runs WHERE programme_id=? ORDER BY rowid DESC LIMIT 50", p.id);
      return response({ runs: rows.map((r) => ({ id: r.id, status: r.status, createdAt: r.created_at, ...JSON.parse(r.data) })) });
    }
    if (path.length === 3 && path[2] === "recollect" && method === "POST") {
      const b = await body(request);
      if (!Number.isInteger(b.expectedVersion) || !["read", "cached-only"].includes(String(b.imageMode ?? "read")))
        throw new ApiError(400, "INVALID_RECOLLECTION", "请提供当前专业版本及有效图片处理方式");
      const { collectProgramme } = await import("./collection");
      const programme = await collectProgramme(store, p, user.id, fetch, undefined, {
        recollect: { idempotencyKey: required(b.idempotencyKey, "采集批次标识", 100), expectedVersion: b.expectedVersion as number },
        imageMode: (b.imageMode ?? "read") as "read" | "cached-only",
      });
      return response({ programme });
    }
    if (path.length === 2 && method === "GET")
      return response({ programme: p });
    if (path.length === 3 && path[2] === "resume" && method === "POST") {
      assertProgrammeAvailable(p);
      if (p.status !== "paused")
        throw new ApiError(
          409,
          "PROGRAMME_NOT_PAUSED",
          "项目未暂停，请刷新后查看当前状态",
        );
      const previousCollection = await store.first<{ status: string }>(
        "SELECT status FROM collections WHERE programme_id=?",
        p.id,
      );
      p.status =
        p.sources?.length && p.questions?.length
          ? "ready"
          : p.sources?.length || p.questions?.length
            ? "needs_review"
            : previousCollection
              ? "insufficient"
              : "accepted";
      if (p.status === "ready" && p.questionMinimumPolicy === 1)
        p = applyInterviewQuestionMinimum(p);
      checkSources(p.sources ?? [], p.questions ?? []);
      programmeWrittenExam(p);
      if (p.status === "ready" && p.formatVersion === 4)
        assertDeliveryKnowledge(p);
      p.version++;
      p.updatedAt = now();
      await store.programmePatch(p, p.version - 1);
      if (isProgrammeUnavailable(p))
        await refundUnavailableProgrammeOrders(store, p);
      await store.audit(user.id, "resume_programme", p.id + ":" + p.version);
      return response({ programme: p });
    }
    if (path.length === 3 && path[2] === "curate" && method === "POST") {
      const { curateKnowledge } = await import("./knowledge-curation");
      const collection = await store.first<{ status: string; data: string }>("SELECT status,data FROM collections WHERE programme_id=?", p.id);
      const state = collection ? JSON.parse(collection.data) : {};
      let input = p;
      if (state.candidateKnowledgeKey) {
        if (collection?.status !== "completed" || state.readsComplete === false)
          throw new ApiError(409, "COLLECTION_NOT_COMPLETE", "采集尚未完整结束，请先核查原始资料");
        const object = await store.env.BUCKET?.get(state.candidateKnowledgeKey);
        if (!object) throw new ApiError(404, "COLLECTION_CANDIDATE_MISSING", "待核验资料快照不存在");
        input = JSON.parse(new TextDecoder().decode(await object.arrayBuffer()));
        if (input.id !== p.id) throw new ApiError(409, "COLLECTION_KEY_CONFLICT", "待核验资料归属不匹配");
        input = { ...input, version: p.version };
      }
      const next = await curateKnowledge(store, input);
      next.version = p.version + 1;
      next.updatedAt = now();
      await store.programmePatch(next, p.version);
      if (state.candidateKnowledgeKey)
        await store.db.batch([
          store.db.prepare("UPDATE collections SET data=json_remove(json_set(data,'$.publication','published'),'$.candidateKnowledgeKey') WHERE programme_id=? AND json_extract(data,'$.runId')=?").bind(p.id, state.runId),
          store.db.prepare("UPDATE collection_runs SET data=json_patch(data,?) WHERE id=? AND programme_id=?").bind(JSON.stringify({ publication: "published", knowledgeVersion: next.version }), state.runId, p.id),
        ]);
      if (isProgrammeUnavailable(next))
        await refundUnavailableProgrammeOrders(store, next);
      await store.audit(
        user.id,
        "curate_existing_knowledge",
        next.id + ":" + next.version,
      );
      return response({ programme: next });
    }
    if (path.length === 3 && path[2] === "resume-images" && method === "POST") {
      const b = await body(request);
      const grouped = new Map<string, (string | undefined)[]>();
      if (b.images !== undefined) {
        if (!Array.isArray(b.images) || b.images.length > 100)
          throw new ApiError(
            400,
            "INVALID_IMAGE_MANIFEST",
            "请按原帖图片序号补充地址",
          );
        const { imageUrl } = await import("./post-images");
        for (const value of b.images) {
          if (!value || typeof value !== "object" || Array.isArray(value))
            throw new ApiError(
              400,
              "INVALID_IMAGE_MANIFEST",
              "图片记录格式无效",
            );
          const item = value as {
            sourceId?: string;
            index?: number;
            url?: string;
          };
          const source = p.sources?.find((s) => s.id === item.sourceId);
          if (
            !source ||
            !/^xhs-[a-f0-9]{24}$/i.test(source.id) ||
            !Number.isInteger(item.index) ||
            item.index! < 1 ||
            item.index! > (source.images?.length ?? 0) ||
            !source.images?.some((i) => i.index === item.index) ||
            typeof item.url !== "string" ||
            item.url.length > 8192 ||
            !imageUrl(item.url)
          )
            throw new ApiError(
              400,
              "INVALID_IMAGE_MANIFEST",
              "原帖、图片序号或图片地址不匹配",
            );
          const noteId = source.id.slice(4);
          if (!grouped.has(noteId)) {
            const existing = await store.env.BUCKET?.get(
              `post-ocr/${noteId}/manifest.json`,
            );
            const urls = existing
              ? JSON.parse(
                  new TextDecoder().decode(await existing.arrayBuffer()),
                ).urls
              : new Array(source.images.length);
            if (!Array.isArray(urls) || urls.length !== source.images.length)
              throw new ApiError(
                422,
                "INVALID_IMAGE_MANIFEST",
                "图片地址检查点与原帖数量不一致，请核验原图",
              );
            grouped.set(noteId, urls);
          }
          grouped.get(noteId)![item.index! - 1] = item.url;
        }
      }
      const { resumeProgrammeImages } = await import("./knowledge-images");
      const result = await resumeProgrammeImages(store, p, {
        forceRetry: true,
        manifests: grouped,
      });
      await store.audit(user.id, "resume_programme_images", p.id);
      const { resumeWaitingProgramme } = await import("./process");
      await resumeWaitingProgramme(store, p.id);
      return response(result);
    }
    if (path.length === 2 && method === "PATCH") {
      const b = await body(request);
      const statusBeforeEdit = p.status;
      const contentChanged =
        b.questions !== undefined || b.sources !== undefined;
      if (contentChanged) p.questionMinimumPolicy = 1;
      if (b.summary !== undefined)
        p.summary = required(b.summary, "资料概述", 3000);
      if (b.writtenExam !== undefined)
        p.writtenExam = b.writtenExam as Programme["writtenExam"];
      if (b.interviewFlow !== undefined)
        p.interviewFlow = b.interviewFlow as Programme["interviewFlow"];
      if (b.formatVersion === 4) p.formatVersion = 4;
      if (b.sources !== undefined) p.sources = b.sources as Source[];
      if (b.questions !== undefined)
        p.questions = b.questions as KnowledgeQuestion[];
      if (b.questionLinks !== undefined) {
        const links = b.questionLinks as {
          questionId?: unknown;
          urls?: unknown;
        } | null;
        if (!links || typeof links !== "object")
          throw new ApiError(400, "INVALID_POST_LINK", "帖子关联格式无效");
        const next = withQuestionPostLinks(
          p,
          required(links.questionId, "题目ID", 100),
          links.urls,
        );
        p.sources = next.sources;
        p.questions = next.questions;
      }
      checkSources(p.sources ?? [], p.questions ?? []);
      programmeWrittenExam(p);
      if (b.status !== undefined) {
        if (isProgrammeUnavailable(p) && b.status !== "paused") {
          if (
            b.status !== "ready" ||
            interviewQuestionCount(p) < MIN_INTERVIEW_QUESTIONS
          )
            throw new ApiError(
              409,
              "PROGRAMME_UNAVAILABLE",
              programmeUnavailableMessage(),
            );
          // A complete replacement library can reopen the project after all existing ready checks.
          delete p.unavailability;
        }
        if (
          ![
            "pending",
            "accepted",
            "collecting",
            "needs_review",
            "ready",
            "paused",
            "insufficient",
          ].includes(String(b.status))
        )
          throw new ApiError(400, "INVALID_STATUS", "资料状态无效");
        if (b.status === "accepted") {
          required(p.school, "学校", 160);
          required(p.name, "专业名称", 200);
          const previousCollection = await store.first<{ status: string }>(
            "SELECT status FROM collections WHERE programme_id=?",
            p.id,
          );
          if (p.status === "ready" || p.sources?.length || previousCollection)
            throw new ApiError(
              409,
              "PROGRAMME_ALREADY_RESEARCHED",
              "已有资料或首次采集记录的项目不能改为新接单状态，请完善已有库或暂停服务",
            );
        }
        if (
          b.status === "ready" &&
          (!p.sources?.length || !p.questions?.length)
        )
          throw new ApiError(
            409,
            "KNOWLEDGE_INCOMPLETE",
            "来源与题目完整后才能开放购买",
          );
        if (b.status === "ready" && p.formatVersion === 4)
          assertDeliveryKnowledge(p);
        p.status = String(b.status);
      }
      if (
        (p.status === "ready" ||
          statusBeforeEdit === "ready" ||
          statusBeforeEdit === "paused" ||
          isProgrammeUnavailable(p)) &&
        contentChanged
      )
        p = applyInterviewQuestionMinimum(p);
      p.version++;
      p.updatedAt = now();
      p.sourceCount = p.sources?.length ?? 0;
      p.questionCount = p.questions?.length ?? 0;
      await store.programmePatch(p, p.version - 1);
      if (isProgrammeUnavailable(p))
        await refundUnavailableProgrammeOrders(store, p);
      await store.audit(
        user.id,
        "update_programme_version",
        p.id + ":" + p.version,
      );
      return response({ programme: p });
    }
    if (path[2] === "collect" && method === "POST") {
      const { collectProgramme } = await import("./collection");
      const programme = await collectProgramme(store, p, user.id);
      return response({ programme });
    }
  }
  if (path[0] === "settings" && path.length === 1 && method === "PATCH") {
    const b = await body(request),
      s = await store.settings();
    for (const key of ["price", "summaryPrice"] as const) {
      if (b[key] === undefined) continue;
      if (
        typeof b[key] !== "number" ||
        !Number.isFinite(b[key]) ||
        b[key] < 1 ||
        b[key] > 9999
      )
        throw new ApiError(400, "INVALID_PRICE", "价格须介于1与9999元之间");
      s[key] = Math.round(b[key] * 100) / 100;
    }
    if (b.contact !== undefined)
      s.contact = required(b.contact, "联系方式", 300);
    if (b.serviceDescription !== undefined)
      s.serviceDescription = required(b.serviceDescription, "服务说明", 3000);
    if (b.model !== undefined) s.model = required(b.model, "模型", 100);
    if (b.apiKey !== undefined && b.apiKey !== "") {
      const apiKey = required(b.apiKey, "API密钥", 300);
      if (!store.env.APP_ENCRYPTION_KEY)
        throw new ApiError(
          503,
          "ENCRYPTION_NOT_CONFIGURED",
          "服务端APP_ENCRYPTION_KEY尚未配置，无法安全保存密钥",
        );
      s.encryptedApiKey = await encryptSecret(
        apiKey,
        store.env.APP_ENCRYPTION_KEY,
      );
    }
    await store.saveSettings(s);
    await store.audit(user.id, "update_service_settings", "main");
    return response({ settings: await store.publicSettings(request) });
  }
  if (path[0] === "settings" && path[1] === "test" && method === "POST") {
    const result = await testProvider(store);
    await store.audit(user.id, "test_provider_connection", "deepseek");
    return response(result);
  }
  if (path[0] === "orders" && path[1]) {
    const o = await store.order(path[1]);
    if (
      path[2] === "payment-reconcile" &&
      path.length === 3 &&
      method === "POST"
    ) {
      const configured = alipayConfigured(store.env);
      const payment = await paymentForOrder(store, o.id);
      if (configured && payment?.status === "pending")
        await syncAlipayPayment(store, o.id);
      const current = await store.order(o.id);
      await store.audit(user.id, "reconcile_order_payment", o.id);
      return response({
        configured,
        attempted: configured && payment?.status === "pending",
        order: current,
        payment: await paymentForOrder(store, o.id),
        refunds: current.refunds,
      });
    }
    if (path[2] === "regenerate" && method === "POST") {
      requirePaid(o);
      assertMaterialsSubmitted(o);
      if (o.job?.status === "running")
        throw new ApiError(409, "JOB_RUNNING", "任务正在处理，请等待或取消");
      if (!o.report)
        throw new ApiError(
          409,
          "REPORT_NOT_READY",
          "请先恢复当前任务，交付后才能纠错重生成",
        );
      o.materialVersion++;
      o.status = "paid";
      await store.saveOrder(o);
      await store.audit(
        user.id,
        "regenerate_report_version",
        o.id + ":" + o.materialVersion,
      );
      await runProcess(store, o.id, retain);
      return response({ order: await store.order(o.id) });
    }
    if (path[2] === "materials" && path[3] && method === "GET")
      return await materialBytes(store, o, path[3], user.id);
    if (path[2] === "report" && method === "GET") {
      if (!o.report) throw new ApiError(404, "REPORT_NOT_READY", "报告未交付");
      if (!["paid", "test_paid", "test_refunded"].includes(o.paymentStatus))
        throw new ApiError(409, "PAYMENT_REQUIRED", "付款未确认，不能查看报告");
      await store.audit(user.id, "view_paid_report", o.id);
      return response({ report: o.report });
    }
  }
  if (path[0] === "jobs" && path[1] && method === "POST") {
    const row = await store.first<{
      order_id: string;
      data: string;
      status: string;
      version: number;
    }>("SELECT * FROM jobs WHERE id=?", path[1]);
    if (!row) throw new ApiError(404, "JOB_NOT_FOUND", "任务不存在");
    const job: Job = { ...JSON.parse(row.data), status: row.status };
    const o = await store.order(row.order_id);
    if (path[2] === "cancel") {
      if (job.status === "done")
        throw new ApiError(409, "JOB_COMPLETED", "任务已完成");
      job.status = "cancelled";
      job.error = "管理员已取消此任务";
      await store.jobSave(job);
      await store.run(
        "UPDATE orders SET status='cancelled' WHERE id=? AND status NOT IN ('refunding','refunded','delivered')",
        o.id,
      );
      await store.audit(user.id, "cancel_job", job.id);
      return response({ ok: true });
    }
    if (path[2] === "retry") {
      requirePaid(o);
      assertMaterialsSubmitted(o);
      if (row.version !== o.materialVersion)
        throw new ApiError(
          409,
          "STALE_INPUT",
          "任务材料版本已过期，请处理当前版本",
        );
      if (job.status === "done") return response({ ok: true });
      if (
        job.status === "running" &&
        Number((job as Job & { leaseExpiresAt?: number }).leaseExpiresAt ?? 0) >
          Date.now()
      )
        return response({ ok: true });
      if (job.status === "cancelled")
        throw new ApiError(409, "JOB_CANCELLED", "已取消的任务不能重试");
      await store.audit(user.id, "retry_job", job.id);
      await runProcess(store, o.id, retain);
      return response({ ok: true });
    }
  }
  if (path[0] === "feedback" && path[1] && method === "PATCH") {
    const f = await store.json<Feedback>("feedbacks", path[1]);
    if (!f) throw new ApiError(404, "FEEDBACK_NOT_FOUND", "反馈不存在");
    const b = await body(request);
    if (!["open", "processing", "resolved"].includes(String(b.status)))
      throw new ApiError(400, "INVALID_STATUS", "反馈状态无效");
    f.status = String(b.status);
    if (b.reply !== undefined) f.reply = required(b.reply, "回复", 3000);
    await store.run(
      "UPDATE feedbacks SET data=? WHERE id=?",
      JSON.stringify(f),
      f.id,
    );
    await store.audit(user.id, "reply_feedback", f.id);
    return response({ ok: true });
  }
  if (path[0] === "refunds" && path[1] && method === "POST") {
    const r = await store.json<Refund>("refunds", path[1]);
    if (!r) throw new ApiError(404, "REFUND_NOT_FOUND", "退款申请不存在");
    const b = await body(request),
      o = await store.order(r.orderId);
    r.note = required(b.note, "处理说明", 2000);
    if (
      (b.action === "reject" && r.status !== "requested") ||
      (b.action === "approve" && r.status === "rejected")
    )
      throw new ApiError(
        409,
        "REFUND_STATE_CONFLICT",
        "退款申请已被其他操作处理，请刷新后核对",
      );
    if (!o.testMode && b.action === "approve") {
      if (!["requested", "processing", "failed"].includes(r.status))
        return response({ ok: true });
      const result = await approveAlipayRefund(store, r);
      await store.audit(
        user.id,
        "refund_" + (result.refund?.status || "processing"),
        r.id,
      );
      return response({ ok: true, ...result, order: await store.order(o.id) });
    }
    if (r.status !== "requested") return response({ ok: true });
    if (b.action === "approve") {
      r.status = "test_refunded";
      await store.db.batch([
        store.db
          .prepare(
            "UPDATE refunds SET status=?,data=? WHERE id=? AND status='requested'",
          )
          .bind(r.status, JSON.stringify(r), r.id),
        store.db
          .prepare(
            "UPDATE orders SET status='refunded',payment_status='test_refunded' WHERE id=? AND status='refunding' AND EXISTS(SELECT 1 FROM refunds WHERE id=? AND status='test_refunded')",
          )
          .bind(o.id, r.id),
        store.db
          .prepare(
            "UPDATE payment_events SET status='test_refunded' WHERE order_id=? AND EXISTS(SELECT 1 FROM refunds WHERE id=? AND status='test_refunded')",
          )
          .bind(o.id, r.id),
      ]);
    } else if (b.action === "reject") {
      r.status = "rejected";
      // Only this request's winning CAS may restore order, job or queue state later in the batch.
      const rejectionDecisionId = uid();
      const currentReport = o.report?.version === o.materialVersion;
      const resumable =
        !o.awaitingMaterials &&
        o.job &&
        o.job.status === "cancelled" &&
        !currentReport;
      const restored = resumable
        ? {
            ...o.job,
            status: "pending",
            error: undefined,
            errorCode:
              o.job!.errorCode === "RETRY_BUDGET"
                ? undefined
                : o.job!.errorCode,
            leaseToken: uid(),
            leaseExpiresAt: 0,
            updatedAt: now(),
          }
        : undefined;
      const statements = [
        store.db
          .prepare(
            "UPDATE refunds SET status=?,data=? WHERE id=? AND status='requested' AND NOT EXISTS(SELECT 1 FROM payment_intents WHERE refund_id=refunds.id)",
          )
          .bind(r.status, JSON.stringify({ ...r, rejectionDecisionId }), r.id),
        store.db
          .prepare(
            "UPDATE orders SET status=? WHERE id=? AND status='refunding' AND EXISTS(SELECT 1 FROM refunds WHERE id=? AND status='rejected' AND json_extract(refunds.data,'$.rejectionDecisionId')=?)",
          )
          .bind(
            currentReport
              ? "delivered"
              : restored?.status === "failed"
                ? "failed"
                : "paid",
            o.id,
            r.id,
            rejectionDecisionId,
          ),
      ];
      if (restored)
        statements.push(
          store.db
            .prepare(
              `UPDATE jobs SET status=?,data=${usageJobDataSql} WHERE id=? AND version=? AND status='cancelled' AND EXISTS(SELECT 1 FROM refunds WHERE id=? AND status='rejected' AND json_extract(refunds.data,'$.rejectionDecisionId')=?) AND EXISTS(SELECT 1 FROM orders WHERE id=? AND payment_status IN ('paid','test_paid') AND status IN ('paid','failed') AND COALESCE(json_extract(orders.data,'$.awaitingMaterials'),0)=0)`,
            )
            .bind(
              restored.status,
              JSON.stringify(restored),
              restored.id,
              o.materialVersion,
              r.id,
              rejectionDecisionId,
              o.id,
            ),
        );
      statements.push(
        resumeRejectedRefundStatement(
          store,
          o.id,
          o.materialVersion,
          r.id,
          rejectionDecisionId,
        ),
      );
      const rejected = await store.db.batch(statements);
      if (!rejected[0].meta.changes)
        throw new ApiError(
          409,
          "REFUND_STATE_CONFLICT",
          "退款已进入处理，不能拒绝或恢复生成",
        );
      if (restored?.status === "pending") await runProcess(store, o.id, retain);
    } else throw new ApiError(400, "INVALID_ACTION", "请选择批准或拒绝");
    await store.audit(user.id, "refund_" + r.status, r.id);
    return response({ ok: true });
  }
  throw new ApiError(404, "NOT_FOUND", "管理接口不存在");
}
