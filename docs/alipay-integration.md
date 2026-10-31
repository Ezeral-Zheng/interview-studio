# Alipay AI web application payment

The server uses `alipay-sdk` for `alipay.trade.page.pay` (desktop and mobile), transaction query, close, refund, refund query, and notification signature verification. Browser checkout renders and submits the SDK's POST form. Amounts, ownership, merchant identity, payment state, and fulfilment are checked against the persisted financial ledger; a browser return never proves payment.

## Local sandbox

Run `npm run dev` and open `http://localhost:5173/payments/sandbox`. The server startup loader reads the owner-only, Git-ignored `.alipay-sandbox.json` directly from the project root, mapping `appIds[0].appId`, `appPrivatePkcsKey`, `alipayPublicKey`, and `pid`. It does not copy keys into source or environment files. The loader is enabled only for local development; production builds do not include the sandbox values.

The standalone local experience creates a ¥0.01 sandbox transaction, binds it to an HttpOnly browser cookie, and queries the real sandbox gateway. It does not generate reports. Its API rejects production mode, remote hostnames, and cross-origin requests. The normal report checkout retains its material, login, and service-readiness requirements.

Local sandbox requests omit `notify_url`. Payment and notification handling code is implemented; public HTTPS notification delivery remains to be verified before launch. The neutral return page is `/payments/return`; sandbox transactions return to `/payments/sandbox`. Both show payment as unconfirmed until a server query or verified notification confirms it.

## Runtime transport and logging

Cloudflare Workers does not implement the TLS ALPN option used by the SDK's default Node HTTP client. The SDK's documented `proxyAgent` extension delegates HTTP transport to Worker `fetch`; signing and response verification remain in the SDK. A separate raw-envelope check rejects duplicate JSON keys and tampered response bytes. Redirects and oversized responses are rejected.

The Vite plugin suppresses SDK/urllib debug namespaces because the Worker `debuglog` shim enables them by default and these namespaces contain signed payment parameters. Application errors remain generic and never include provider response bodies or key material.

## Production configuration

Use one approved production application and merchant. Configure `ALIPAY_ENV=production`, `APP_PUBLIC_URL`, `ALIPAY_APP_ID`, `ALIPAY_SELLER_ID`, `ALIPAY_PRIVATE_KEY` (raw PKCS#1), `ALIPAY_PUBLIC_KEY`, and a public HTTPS `ALIPAY_NOTIFY_URL` pointing to `/api/payments/webhooks/alipay`. Set runtime secrets through the hosting environment. Sandbox configuration is not used by production builds.

The authenticated order API exposes `payment`, `payment-sync`, and `payment-close`; refund approval and reconciliation use the existing administrator/maintenance paths. Full refunds reuse a stable refund request number and cannot exceed the recorded paid amount. An unconfirmed refund remains processing until a later refund query confirms it.

Production signing, application/domain approval, public notification delivery, and deliberate live payment/refund acceptance are separate launch requirements. Local verification does not establish production readiness.

## Verification

`npm run typecheck`, changed-file ESLint, `npm test`, and `npm run build` cover the implementation. Tests include real SDK form signing, SDK response verification over the Worker fetch adapter, tampering/duplicate-envelope/redirect rejection, ownership and origin protection, nonpayment notification filtering, unknown transaction states, close restrictions, refund idempotency, and sandbox session binding.
