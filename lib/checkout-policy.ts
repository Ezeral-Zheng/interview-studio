import type { Material, ProductType } from "./types";
export const purchasableProgrammeStatuses = [
  "ready",
  "accepted",
  "collecting",
  "needs_review",
  "insufficient",
] as const;
export function isProgrammePurchasable(status: string | undefined): boolean {
  return purchasableProgrammeStatuses.some((value) => value === status);
}
export type CheckoutIssue = {
  code: "MATERIAL_EXPIRED" | "CORE_MATERIALS_REQUIRED" | "PROGRAMME_NOT_READY";
  message: string;
};
export function checkoutMaterialIssue(
  materials: Material[],
): CheckoutIssue | null {
  const expired = materials.filter((material) => material.expiredAt);
  if (expired.length)
    return {
      code: "MATERIAL_EXPIRED",
      message:
        "材料已过保存期限，请删除后重新上传：" +
        expired.map((m) => m.name).join("、"),
    };
  if (
    !["ps", "cv"].every((kind) =>
      materials.some((m) => m.kind === kind && !m.expiredAt),
    )
  )
    return {
      code: "CORE_MATERIALS_REQUIRED",
      message: "付款前请先补齐有效的 PS 和 CV",
    };
  return null;
}
export function checkoutIssue(
  materials: Material[],
  programmeStatus: string | undefined,
  productType: ProductType = "personalized",
): CheckoutIssue | null {
  return (
    (productType === "summary" ? null : checkoutMaterialIssue(materials)) ||
    (isProgrammePurchasable(programmeStatus)
      ? null
      : {
          code: "PROGRAMME_NOT_READY",
          message: "该项目暂时无法接单，请联系运营者或选择其他项目",
        })
  );
}
