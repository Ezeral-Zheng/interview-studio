# Local consumer-product verification

Verified locally on 2026-10-30, before any deployment. The first verified UI milestone is `f725114` on `codex/product-launch-20261030`. The original rollback tag remains `snapshot-2026-10-30`.

## Scope of the evidence

The real local HTTP/browser checks used an isolated source checkout with its own D1/R2 state, fictional files, preview-only OTP codes and **no email, Alipay, model, TikHub or Baidu credentials**. They therefore did not incur provider charges or move funds. Signed payment, model, parser and collector boundary tests use simulated network responses; they do not prove that a live account is approved or reachable.

The main preview keeps the existing private runtime configuration and original data. Migrations 0002–0004 were applied only to local storage after the separately verified runtime backup. No remote Git push, hosting deployment or merchant activation was performed.

## Actual browser and HTTP checks

- Anonymous selection accepted a PS TXT, CV TXT, two DOCX extras and invitation text. Both cancelling login and successful email OTP sign-in preserved all five inputs and the selected PolyU AFA project. Submission uploaded them before entering a distinct checkout screen; it did not automatically pay.
- A separate, explicitly fictional AFA fixture completed the zero-fund test checkout, displayed persisted preparation stages, and was accessible from owner history after leaving the waiting view. Search by short order ID plus the delivered filter returned the expected row.
- The Word button downloaded a 9,971-byte `.docx` through the browser. All XML/relationship entries parsed successfully, both script languages were present, and 53 external source hyperlink relationships were preserved. Core question UI displayed separate, clickable Xiaohongshu post URLs. Print/PDF links remained distinct browser-print exports.
- An anonymous direct order link opened email login and resumed the same owner order afterward. Student access to the admin surface was denied. Server HTTP checks returned 401 for anonymous private order access and 403 for a student's readiness request.
- The operator email account accessed actual readiness, actionable counts, source-version usage and collection-request metrics. A fictional test refund moved from requested to test-refunded through the admin tools, and the actionable refund count returned from one to zero. No real funds were involved.
- A published fixture opened a material revision. An independent maintenance call did not create new work or change the published report while `awaitingMaterials` was true. Explicit submission then progressed automatically to V4; V2 and V3 remained listed, and selecting V2 changed the Word URL to its exact published version.
- Logout cleared the private report and returned to the anonymous `/studio` page. Deferred-response tests additionally cover results arriving after logout/account changes.
- The form and report had no horizontal document overflow at a 390×844 viewport. At 1920×1080, the author's fixed card top was 284px and the form top was 283.9375px (difference 0.0625px). The narrow author card remained collapsed and expandable. Temporary viewport overrides were reset after QA.

Screenshots and the downloaded fictional example are local ignored artifacts under `outputs/product-qa/`; test session files remain only in the ignored isolated QA workspace, not Git.

## Automated coverage

At the UI milestone, 213 tests passed along with TypeScript, changed-file ESLint and an exact-source isolated production build. Tests include atomic OTP/session consumption and origin checks; exact payment amounts, pinned RSA2 signatures, replay/concurrent notifications, original-route refunds and approval/rejection arbitration; durable work recovery, shared collection identity, source waiting, lease/publication fences and cumulative usage; retention and authenticated DOCX exports; held material edits, stale/exhausted submissions, polling states and request invalidation.

Final validation commands, resulting Git checkpoint and restore proof are recorded in the local version history/checkpoint outputs when the branch is closed out.

## Remaining external activation

Local code/configuration checks do not establish personal Alipay eligibility, product signing, domain/site approval or actual payment/refund settlement. Those require the operator's approved account/app/domain/keys and a deliberate live acceptance test. Live email also requires a configured sender/provider and delivery verification. Public operation requires HTTPS, non-preview email mode, test payment disabled, and an independently supervised scheduler capable of keeping maintenance requests alive. Keep secrets in runtime configuration; do not put private keys or raw student materials in Git.

## Final reviewed checkpoint

Final code: `4afb52e9fe8b52919d32116c0fc9d082e54fd5fc`. A final integration review passed after blocking expired attachments and paused programmes in both real and test payment preflight/atomic writes. Accepted uncollected projects remain eligible for their first collection after payment. Fresh root verification passed **233/233 tests**, TypeScript, ESLint for all **44 changed source files**, and the production build. A scan of 251 source files and 21 browser assets found no configured secret values and no tracked raw documents/databases/private env files.

The local checkpoint is `product-local-mvp-2026-10-30`; the Git bundle/archive and fresh-clone recovery proof are stored only in ignored `outputs/checkpoints/`. See `local-version-history.md` for source recovery and runtime-backup boundaries.
