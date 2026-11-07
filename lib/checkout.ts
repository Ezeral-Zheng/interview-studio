import { ApiError } from "./core";
import type { Store } from "./store";
import type { Order } from "./types";
import { assertSummaryKnowledge } from "./programme-summary";
import {
  checkoutMaterialIssue,
  isProgrammePurchasable,
  purchasableProgrammeStatuses,
} from "./checkout-policy";
// Correlate with the current orders row in the payment transaction, not its earlier API snapshot.
export const checkoutEligibilitySql =
  "(json_extract(orders.data,'$.productType')='summary' OR (EXISTS(SELECT 1 FROM materials WHERE order_id=orders.id AND json_extract(data,'$.kind')='ps' AND json_extract(data,'$.expiredAt') IS NULL) AND EXISTS(SELECT 1 FROM materials WHERE order_id=orders.id AND json_extract(data,'$.kind')='cv' AND json_extract(data,'$.expiredAt') IS NULL) AND NOT EXISTS(SELECT 1 FROM materials WHERE order_id=orders.id AND json_extract(data,'$.expiredAt') IS NOT NULL))) AND EXISTS(SELECT 1 FROM programmes WHERE programmes.id=json_extract(orders.data,'$.programmeId') AND json_extract(programmes.data,'$.status') IN (" +
  purchasableProgrammeStatuses.map((s) => "'" + s + "'").join(",") +
  "))";
export async function assertCheckoutEligibility(store: Store, order: Order) {
  const issue =
    order.productType === "summary"
      ? null
      : checkoutMaterialIssue(order.materials);
  if (issue) throw new ApiError(409, issue.code, issue.message);
  const programme = await store.programme(order.programmeId);
  if (!isProgrammePurchasable(programme.status))
    throw new ApiError(
      409,
      "PROGRAMME_NOT_READY",
      "该项目暂时停止接单，请联系运营者或选择其他项目",
    );
  if (order.productType === "summary" && programme.status === "ready")
    assertSummaryKnowledge(programme);
  return programme;
}
