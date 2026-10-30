# Interview Studio Consumer Product Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Execute sequential implementation tasks with spec and quality reviews. Checkboxes track verified delivery.

**Goal:** Turn the existing local interview report application into a coherent student product with email sign-in, Alipay checkout, persistent processing, reusable programme knowledge, report history/downloads and an actionable operator console.

**Architecture:** Preserve the current student input form, catalogue identities, D1/R2 private storage and fenced report pipeline. Add isolated account, payment and durable-work modules around the existing API; server-confirmed payment enqueues processing and cached knowledge is resolved by school plus canonical programme. Real integrations fail closed when unconfigured; local simulations are explicitly marked and cannot acknowledge real funds.

**Tech Stack:** Existing Vinext/React/TypeScript, Cloudflare Web Crypto/D1/R2, fflate OpenXML export, TikHub, DeepSeek, Baidu parser, official Alipay RSA2, Resend-compatible transactional email.

## Verified baseline and scope

- Baseline tag `snapshot-2026-10-30`, commit `c872fcc7182531aed7954ef9488b89ad2f30c6f2`, tree `9bfc9a9ddc6dbf4f6b910c82c95bffcd80ed7799`.
- A fresh clone and checkout from the full-history local bundle recovered all 220 tracked files. Proof is in ignored `outputs/checkpoints/restore-verification.json`; bundle and tar are beside it.
- Work on `codex/product-launch-20261030`; preserve the baseline tag, local-only operation, all existing programme/source data, and private runtime secrets.
- Confirmed by user: TikHub XHS collection, email OTP login, no business licence, evaluate personal Alipay first. WeChat is not advertised as enabled without a qualified merchant integration.
- Formal payment activation requires the user's approved Alipay account/app/domain and private keys. Email delivery requires configured outbound credentials. Build and verify adapters using simulated network boundaries; never send an actual charge or a real verification email during automated tests.

## Task 1: Email accounts and trusted sessions

**Files:** Create `lib/auth.ts`, `lib/email.ts`, `drizzle/0002_email_auth.sql`, `tests/auth.test.ts`; modify `lib/store.ts`, `lib/api.ts`, `app/api/[...path]/route.ts`, `.env.example`. Student login UI wiring belongs to Task 4.

- [x] Define server session identity `{userId,email,displayName}`. `AUTH_MODE=email` ignores Sites/mock identity and resolves only an opaque cookie token whose SHA-256 hash is stored in D1; `AUTH_MODE=site` retains the existing hosted identity contract.
- [x] Test account creation, normalized email, expiry, single-use code consumption, five-guess lockout, resend cooldown, sign-out revocation, CSRF rejection and denial of forged identity headers. Real mail unavailable must return 503, not report successful delivery.

```ts
const denied = await call(env, '/orders', 'POST', {programmeId:'afa'}, null);
assert.equal(denied.status, 401);
// Session tests pass the actual Set-Cookie token back as Cookie, never a claimed user ID.
```

- [x] Implement `/auth/code`, `/auth/verify`, `/auth/logout` and `/auth/session`. Codes expire after 10 minutes, resend after 60 seconds, at most five guesses, bounded send rates. Hash codes with a server secret; use an atomic SQL claim to consume a code once. Cookies are HttpOnly, SameSite=Lax, Secure on HTTPS, path `/`, bounded lifetime; rotate/revoke existing sessions on successful verification.
- [x] Mail adapter uses the configured provider via server-only credentials. Local code preview is possible only with explicit local flags and a loopback request hostname; never expose codes for a public hostname.
- [x] Run new auth tests, all existing tests and typecheck; commit only owned task files. Review spec compliance, then code quality, and resolve findings before Task 2.

Task 1 implementation: `ca01eb5`; atomic recovery/resend fixes: `e50959c`. Independent spec and quality reviews passed; 128 tests/typecheck passed.

## Task 2: Alipay orders, confirmation and refunds

**Files:** Create `lib/payments.ts`, `lib/alipay.ts`, `drizzle/0003_payments.sql`, `tests/payments.test.ts`; modify `lib/api.ts`, `lib/store.ts`, `lib/types.ts`, `lib/knowledge-refund.ts`, `.env.example`.

- [x] Use official RSA2 webpage checkout (`alipay.trade.page.pay`, desktop; `alipay.trade.wap.pay`, mobile), official gateway only, server-owned amount and out_trade_no, signed notify_url and same-origin return URL. Return URL is navigation only and never proves payment.

```ts
export type PaymentProvider = 'test' | 'alipay';
export type Checkout = { id:string; provider:PaymentProvider; status:string; amount:number; currency:'CNY'; redirectUrl?:string; expiresAt:string };
```

- [x] Persist intents and provider event IDs; bind order, merchant/app, CNY amount in exact fen, paid state and refund state. Verify raw form notification signatures with the configured Alipay public key; reject duplicate form keys, wrong app/seller/currency/amount/order or unsupported trade status. Replay/parallel callbacks must create one paid transition and one generation dispatch.

```sql
CREATE UNIQUE INDEX payment_provider_event ON provider_events(provider,event_id);
CREATE UNIQUE INDEX payment_intent_trade ON payment_intents(provider,trade_no);
```

- [x] Keep explicit test payments only under TEST_PAYMENTS_ENABLED and mark them throughout. Configure public available methods without returning any key. Missing Alipay credentials yields an actionable unavailable state. Private keys stay in runtime env, never settings JSON/browser bundles.
- [x] Implement original-route refund/query with `alipay.trade.refund` / `alipay.trade.fastpay.refund.query`, a stable refund request ID, signed response verification and reconciliation. Do not mark real funds refunded until provider confirmation; preserve pending/error states and retry idempotently.
- [x] Tests cover tampering, callback idempotency, parallel confirmation, refund confirmation/failure and missing credentials. Run the full suite/typecheck, commit owned files, then spec and quality review.

Task 2 implementation: `c11601a`, types `966e122`; atomic refund arbitration fix `7efc00b`. Independent spec and quality reviews passed; payment tests 32/32 and full suite 160/160.

## Task 3: Persistent processing, cache identity, retention and downloads

**Files:** Create `lib/work-queue.ts`, `lib/maintenance.ts`, `lib/report-docx.ts`, `lib/readiness.ts`, `drizzle/0004_product_operations.sql`, `scripts/run-maintenance.mjs`, relevant tests; modify `lib/api.ts`, `lib/store.ts`, `lib/order-programme.ts`, `lib/collection.ts`, `lib/process.ts`, `lib/types.ts`, `.env.example` and `package.json` scripts.

- [x] Add a persistent D1 outbox for paid generation and retry/recovery; one pending work item per order/input version and atomic leases. Register bounded immediate execution but retain durable recovery independent of student GET polling. A private maintenance endpoint authenticates a strong server token and drains a bounded batch; a local worker and documented hosted scheduler invoke it.

```sql
CREATE UNIQUE INDEX work_order_version ON work_items(order_id,input_version);
```

- [x] Match catalogue choices and confirmed official aliases to a canonical school/programme key before collection; map equivalent choices to existing knowledge. Reuse ready knowledge across students and simultaneous orders. One unique first-collection claim remains authoritative; failures retain the prior paid request record and never silently recrawl. Expose cache hit/reuse and collection request counts only in operator views.
- [x] Tests: two equivalent programme submissions and multiple students share one TikHub collection; ready knowledge makes zero collection calls; restart recovers a paid job with an expired worker lease; cancelled/refunded jobs cannot publish; empty evidence triggers original-route refund.
- [x] Export the published report as an actual DOCX zip using existing fflate: `[Content_Types].xml`, root relations, document/styles and hyperlink relationships. Preserve all five sections, both script languages and clickable source links; authorize ownership and report version like print export.
- [x] Implement raw-material retention and a privacy policy grounded in actual cleanup. Expired raw objects and parsed text are erased; stored reports remain until the user deletes their order. Retrying an expired source requires re-upload rather than claiming it remains available.
- [x] Operator readiness reports booleans only: email, Alipay, model, TikHub, parser, admin access, HTTPS public URL, maintenance heartbeat and test mode. Add the last worker run/failure and instructions without returning secrets.
- [x] Run focused and full tests/typecheck, commit task files, then spec and quality reviews.

Task 3 implementation: `99137ea`; wait-budget fix `c5f61f2`; refund recovery and canonical-name fixes `024133a`; stale refund-decision fences `6591073`. Independent spec and quality reviews passed; 185 tests/typecheck passed. Isolated local HTTP smoke verified OTP roles, fictional test-payment delivery, maintenance, owner history and a valid bilingual sourced DOCX.

## Task 4: Simple student flow and focused operator console

**Files:** Create `app/components/email-login.tsx`, `app/components/payment-checkout.tsx`, `app/privacy/page.tsx`, `app/terms/page.tsx` as needed; modify `app/components/studio.tsx`, `app/components/admin.tsx`, `app/components/ui.tsx`, `app/components/report.tsx`, `app/globals.css`, `lib/presentation.ts`, `docs/backend-runtime.md`, `docs/local-version-history.md`.

- [x] Keep the existing school/programme/material form and author card. Email login is a short modal and preserves form drafts. Support sign-out and return to report/order links after sign-in. Sites sign-in remains available only in explicit site-auth mode.
- [x] Submission has three clear stages: confirm project/materials and price; pay using an available method; watch persisted preparation progress. No model/TikHub/queue jargon in the student flow. Disable repeated submission, show unpaid expiry/cancel, support recovery from a closed tab and distinguish refund pending from confirmed refund.
- [x] History lists report/order status with a compact status filter and search, opens published report versions, downloads Word/PDF, permits feedback/refund and deletion. Waiting offers concrete next actions for failed parsing or missing materials and does not promise an invented completion time.
- [x] Admin overview prioritizes unpaid/refund/failed/needs-review work. Keep school knowledge editing, individual source links, orders/reports/jobs/support/settings; surface first collection vs reuse, failed maintenance, payment reconciliation and launch readiness. Permission checks remain on the server.
- [x] Service and privacy pages state material purposes, Baidu third-party parsing, bounded raw retention, report retention, deletion method, price/refund scope and historical-vs-predicted questions. Confirm consent before payment without resetting form fields.
- [x] Browser QA on wide and narrow viewports covers login/logout, new order/test checkout, wait/history, source links, actual Word download and admin visibility. Use local test fixtures only; no live payment or paid research/model calls during QA.
- [x] Run all tests, typecheck and build; review spec then quality, fix findings, commit and create a new named checkpoint. Record exact verified behaviour and remaining merchant/email/host configuration prerequisites.

Task 4 implementation: `05e0621`; checkout polling `64683d8`; private-request invalidation `dc008e8`; bounded resubmission and lifecycle timestamps `438ec7d`; submitted-revision polling `f725114`. Independent spec and quality reviews passed after fixes. 213 tests/typecheck and exact-source isolated build passed. Parent browser QA verified draft-preserving login, direct order resume, explicit fixture checkout, history/search, real DOCX download, revisions/history, role checks, test refund closure and wide/narrow layouts. Final review/checkpoint work remains below.

## Final verification

- [x] Original baseline tag still resolves to the same commit/tree; current changes are on the new branch.
- [x] Complete student test order is accessible only to its owner; test and real payment signals stay distinct.
- [x] Cached programme reuse makes zero additional TikHub requests.
- [x] Duplicate callbacks/retries and two concurrent workers cannot double-charge, recrawl or overwrite reports.
- [x] Readiness is honest about unconfigured live providers and worker scheduling.
- [x] No secrets, student materials, runtime databases or generated files are committed; no deployment occurs in this local-only task.

Final integration fixes: `4afb52e` blocks expired materials and paused programmes at checkout, including races. Final independent review approved. Root checks passed 233 tests, typecheck, 44-file ESLint and build; configured-secret scan was clean. Final checkpoint recovery proof is in ignored outputs and the local version history.
