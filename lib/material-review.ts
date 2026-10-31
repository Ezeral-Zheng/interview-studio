import { ApiError, assertProcessable, assertMaterialsSubmitted } from "./core";
import { validateMaterialText } from "./parser";
import { now, uid, type Store } from "./store";
import { enqueueStatement } from "./work-queue";
import type { Material, Order } from "./types";

export type MaterialDecision = {
  id: string;
  action: "confirm" | "supplement" | "replace";
  text?: string;
};
export function reviewableParseError(code: string) {
  return (
    /^(BAIDU_|DOCUMENT_|PDF_|TEXT_|OCR_|EML_|DOCX_)/.test(code) ||
    ["MATERIAL_TOO_LONG", "PARSE_RESULT_TOO_LARGE"].includes(code)
  );
}
export function effectiveMaterialText(
  material: Material,
  decision: MaterialDecision,
) {
  const base = material.text || "";
  if (!["confirm", "supplement", "replace"].includes(decision.action))
    throw new ApiError(
      400,
      "INVALID_REVIEW_ACTION",
      "请选择确认、补充遗漏或重新粘贴全文",
    );
  if (
    decision.action !== "confirm" &&
    (typeof decision.text !== "string" || !decision.text.trim())
  )
    throw new ApiError(422, "REVIEW_TEXT_REQUIRED", "请填写补充内容或完整正文");
  const text =
    decision.action === "confirm"
      ? base
      : decision.action === "replace"
        ? decision.text!
        : base + "\n\n用户补充内容：\n" + decision.text!;
  return validateMaterialText(
    text,
    ["ps", "cv"].includes(material.kind) ? 30 : 1,
  );
}
export async function confirmMaterialReview(
  store: Store,
  order: Order,
  input: Record<string, unknown>,
) {
  assertProcessable(order);
  assertMaterialsSubmitted(order);
  if (input.version !== order.materialVersion)
    throw new ApiError(
      409,
      "ORDER_CHANGED",
      "材料版本已变化，请刷新后重新核对",
    );
  if (!order.materials.length || order.materials.some((m) => m.expiredAt))
    throw new ApiError(409, "MATERIAL_EXPIRED", "材料已过期或缺失，请重新上传");
  if (
    !["ps", "cv"].every((kind) => order.materials.some((m) => m.kind === kind))
  )
    throw new ApiError(
      409,
      "CORE_MATERIALS_REQUIRED",
      "请补齐 PS 和 CV 后再核对材料",
    );
  if (
    !order.materials.every((m) => m.review) ||
    !order.materials.some((m) => m.review?.status === "pending")
  )
    throw new ApiError(
      409,
      "MATERIAL_REVIEW_NOT_READY",
      "请等待材料解析完成后再确认",
    );
  if (
    !Array.isArray(input.materials) ||
    input.materials.length !== order.materials.length
  )
    throw new ApiError(400, "ALL_MATERIALS_REQUIRED", "请逐份核对全部材料");
  const choices = input.materials as MaterialDecision[];
  if (
    choices.some((d) => !d || typeof d.id !== "string") ||
    new Set(choices.map((d) => d.id)).size !== choices.length ||
    choices.some((d) => !order.materials.some((m) => m.id === d.id))
  )
    throw new ApiError(
      400,
      "INVALID_REVIEW_MATERIALS",
      "材料清单已变化，请刷新后重新核对",
    );
  const texts = order.materials.map((m) =>
    effectiveMaterialText(m, choices.find((d) => d.id === m.id)!),
  );
  if (texts.reduce((n, t) => n + t.length, 0) > 80000)
    throw new ApiError(422, "INPUT_BUDGET", "全部材料正文请控制在80000字以内");
  const rows = await store.all<{ id: string; data: string }>(
    "SELECT id,data FROM materials WHERE order_id=?",
    order.id,
  );
  if (
    rows.length !== order.materials.length ||
    rows.some((r) => !order.materials.some((m) => m.id === r.id))
  )
    throw new ApiError(
      409,
      "ORDER_CHANGED",
      "材料清单已变化，请刷新后重新核对",
    );
  const guard = store.orderGuard(order, order.materialVersion),
    nonce = uid(),
    timestamp = now();
  const unchanged = rows
    .map(
      () =>
        "EXISTS(SELECT 1 FROM materials WHERE order_id=orders.id AND id=? AND data=?)",
    )
    .join(" AND ");
  const batch = [
    store.db
      .prepare(
        `UPDATE orders SET data=json_set(data,'$.materialReviewNonce',?) WHERE ${guard.sql} AND (SELECT COUNT(*) FROM materials WHERE order_id=orders.id)=? AND NOT EXISTS(SELECT 1 FROM materials WHERE order_id=orders.id AND json_extract(data,'$.expiredAt') IS NOT NULL) AND ${unchanged}`,
      )
      .bind(
        nonce,
        ...guard.params,
        order.materials.length,
        ...rows.flatMap((r) => [r.id, r.data]),
      ),
  ];
  for (let index = 0; index < order.materials.length; index++) {
    const m = order.materials[index],
      decision = choices.find((d) => d.id === m.id)!;
    const stored = JSON.parse(
      rows.find((r) => r.id === m.id)!.data,
    ) as Material;
    delete stored.text;
    stored.parsed = true;
    stored.review = {
      ...m.review!,
      status: "confirmed",
      source:
        decision.action === "confirm"
          ? m.review?.source || "parsed"
          : decision.action === "replace"
            ? "manual"
            : "supplemented",
      confirmedAt: timestamp,
    };
    batch.push(
      store.db
        .prepare(
          "UPDATE materials SET parsed_text=?,data=? WHERE id=? AND order_id=? AND EXISTS(SELECT 1 FROM orders WHERE id=? AND material_version=? AND json_extract(data,'$.materialReviewNonce')=?)",
        )
        .bind(
          texts[index],
          JSON.stringify(stored),
          m.id,
          order.id,
          order.id,
          order.materialVersion,
          nonce,
        ),
    );
  }
  batch.push(
    store.db
      .prepare(
        "UPDATE orders SET status='paid',material_version=material_version+1,data=json_remove(json_set(data,'$.awaitingMaterials',json('false'),'$.updatedAt',?),'$.materialReviewNonce') WHERE id=? AND material_version=? AND json_extract(data,'$.materialReviewNonce')=?",
      )
      .bind(timestamp, order.id, order.materialVersion, nonce),
  );
  const updateIndex = batch.length - 1;
  batch.push(enqueueStatement(store, order.id, order.materialVersion + 1));
  const results = await store.db.batch(batch);
  if (!results[0].meta.changes || !results[updateIndex].meta.changes)
    throw new ApiError(
      409,
      "ORDER_CHANGED",
      "订单、付款或材料已变化，请刷新后重新确认",
    );
  await store.audit(
    order.userId,
    "confirm_material_review",
    order.id + ":" + (order.materialVersion + 1),
  );
}
