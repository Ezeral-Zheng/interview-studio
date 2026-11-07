import { createRoot } from "react-dom/client";
import { Studio } from "../../app/components/studio";
import { Admin } from "../../app/components/admin";
import Privacy from "../../app/privacy/page";
import Terms from "../../app/terms/page";
import "../../app/globals.css";

function App() {
  switch (location.pathname.replace(/\/$/, "") || "/") {
    case "/":
    case "/studio":
      return <Studio />;
    case "/admin":
      return <Admin />;
    case "/privacy":
      return <Privacy />;
    case "/terms":
      return <Terms />;
    case "/payments/return": {
      const order = new URLSearchParams(location.search).get("order");
      return (
        <main style={{ maxWidth: 640, margin: "12vh auto", padding: 32 }}>
          <h1>正在确认支付结果</h1>
          <p>
            返回网站不代表付款成功，请进入订单，由服务端核对支付宝付款结果。
          </p>
          <a
            href={
              order
                ? "/studio?order=" +
                  encodeURIComponent(order) +
                  "&payment_return=1"
                : "/studio"
            }
          >
            进入订单，核对付款结果 →
          </a>
        </main>
      );
    }
    default:
      return (
        <main style={{ padding: 40 }}>
          <h1>页面不存在</h1>
          <a href="/studio">返回面试准备</a>
        </main>
      );
  }
}
createRoot(document.getElementById("root")!).render(<App />);
