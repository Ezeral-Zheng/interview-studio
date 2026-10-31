import Link from "next/link";
export default async function PaymentReturn({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  const { order } = await searchParams;
  const destination = order
    ? "/studio?order=" + encodeURIComponent(order) + "&payment_return=1"
    : "/studio";
  return (
    <main style={{ maxWidth: 640, margin: "12vh auto", padding: 32 }}>
      <p className="eyebrow">PAYMENT STATUS</p>
      <h1>正在确认支付结果</h1>
      <p role="status">
        返回此页不代表付款成功。请进入订单，由服务端向支付宝核对付款结果。
      </p>
      <p>核对前请勿重复付款；如付款状态暂未更新，你的订单仍会保留。</p>
      <Link href={destination}>进入我的订单，核对付款结果 →</Link>
    </main>
  );
}
