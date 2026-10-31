# Material confirmation implementation plan

> Execute inline with superpowers:executing-plans and test-driven-development. Preserve the existing local checkout and runtime; no deployment.

**Goal:** Let students inspect every parsed material, confirm it, append missing content, or replace incorrect extraction before knowledge collection and report generation.

**Architecture:** Keep payment-before-parsing. Store extraction and confirmation metadata on each private material, expose text only in paid owner/admin order detail, and pause the current job at `review` without consuming generation attempts. A version-checked, all-material confirmation transaction writes the effective text and advances the input version before durable processing resumes. Existing failed parsing orders can explicitly enter a fresh review version while retaining Baidu task IDs and cumulative model accounting.

**Tech stack:** TypeScript, React/Vinext, D1 transactional batches, R2, existing Baidu parser and Node test runner.

## Task 1 — Preserve extraction with warnings

Files: `lib/baidu-parser.ts`, `lib/types.ts`, `tests/baidu-parser.test.ts`.

- [x] Add a failing test for partial extraction: a text page plus an unread page returns preview text and a page warning through `parseWithBaidu`, caches the result, and never resubmits on reuse. Keep strict `textFromBaiduResult` available to existing callers.
- [x] Implement `inspectBaiduResult` returning `{text, emptyPages, pageCount}`. Extend parser return metadata; preserve empty page warnings rather than treating them as complete extraction.
- [x] Add `Material.review` metadata (`pending|confirmed`, warning/page information, source, confirmation timestamp). Do not place private text in history rows.
- [x] Run `node --import ./tests/register.mjs --experimental-strip-types --test tests/baidu-parser.test.ts`.

## Task 2 — Enforce owner confirmation on the server

Files: new `lib/material-review.ts`, `lib/process.ts`, `lib/store.ts`, `lib/api.ts`, `lib/presentation.ts`, new `tests/material-review.test.ts`.

- [x] Test that paid real text uploads pause at `MATERIAL_REVIEW_REQUIRED`, with zero model calls/knowledge collection; repeated processing cannot bypass confirmation.
- [x] Test `POST /orders/:id/material-review` with `{version, materials:[{id,action:'confirm'|'supplement'|'replace',text?}]}`. Require every exact current material, payment, owner, editable state, nonexpired content, minimum lengths and 24,000 characters per material / 80,000 total.
- [x] Test supplement preserves extraction, replacement excludes incorrect text, and stale/foreign/incomplete/oversized submissions leave the transaction unchanged.
- [x] Persist confirmation atomically with version advancement; use existing order guards so upload/refund/payment races cannot apply stale text. Resume existing durable work only after the transaction succeeds.
- [x] Expose paid text in full order detail; bootstrap/history remain light and provider task IDs stay private.
- [x] Convert recoverable parsing failures into reviewable material warnings; keep async parsing waits and fatal storage/lease guards intact. Confirmation waits do not burn processing attempts.
- [x] Add explicit `POST /orders/:id/material-preview` recovery for failed parsing jobs, retaining provider state and usage records. Test it cannot reopen delivered/cancelled/refunding orders or reset generation budget failures.
- [x] Run new API tests and existing privacy, queue, lease and retention tests; update expectations where real uploads now intentionally wait for confirmation.

## Task 3 — Add the student confirmation screen

Files: new `app/components/material-review.tsx`, `app/components/studio.tsx`, `app/components/ui.tsx`, `app/globals.css`, `tests/presentation.test.ts`.

- [x] Render one card per material with filename, full extracted text, page warnings and three explicit choices: `结果正确`, `有遗漏，补充内容`, `有错误，重新粘贴全文`.
- [x] Keep extraction visible while supplementing. Start replacement input empty and clearly indicate it replaces the full extraction. Preview the effective content before final submission.
- [x] Disable final `确认材料并继续` until every material has a valid choice; show actionable validation, busy/error states, and preserve drafts after request failures.
- [x] Route paid orders awaiting confirmation to this screen; add `查看并核对材料` recovery for existing parser failures. Stop polling during user review and retain existing request-scope logout isolation.
- [x] Include review in progress labels and make checkout copy explain the next confirmation step without claiming generation has started.

## Task 4 — Verify and preserve

- [x] Run complete tests, typecheck, changed-file lint and production build.
- [x] Use isolated fictional browser data to verify confirm/supplement/replace, refresh persistence of confirmed text, stale submission rejection and narrow viewport layout. Do not send real student text to a model during QA.
- [x] Open the local student page for review. Save public/fictional screenshots under ignored `outputs/`; keep actual material previews private.
- [x] Record the new confirmation contract and local-only limitations. Commit changes separately from the preceding Alipay checkpoint; retain rollback tags and do not deploy.

## Completion evidence

247/247 tests, typecheck, changed-file ESLint and build passed. Isolated fictional browser QA verified all three choices and persisted confirmed text; mobile 390px has no horizontal overflow. Detailed contract and local-only limitations: `docs/material-confirmation.md`. Local checkpoint retains the current branch; no deployment or remote push.
