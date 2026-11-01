# Interview Flow Implementation Plan

> Execute inline under the existing autonomous local development authorization with test-driven-development. Preserve the current branch and runtime; do not deploy.

**Goal:** Add a separate student-facing interview flow section to generated reports, web, Word and print exports, with explicit evidence and legacy fallback.

**Architecture:** Add optional `Report.interviewFlow` for stored legacy compatibility. New generation and publication require it. Each step carries `title`, `description`, `preparation`, `basis` (`invitation|history|unknown`), `sourceIds` and `materialIds`. The enclosing object has `overview`, nonempty `steps` and `variations`. Missing legacy sections render an explicit unknown notice, never inferred arrangements.

**Tech stack:** TypeScript, Zod, React, existing OOXML exporter and Node test runner.

## Tasks

- [x] Write failing tests in `tests/interview-flow.test.ts` for missing flow publication rejection, valid history/invitation evidence, unknown/foreign references, malformed flow and safe legacy export. Run `node --import ./tests/register.mjs --experimental-strip-types --test tests/interview-flow.test.ts` and observe missing-feature failures.
- [x] Add `InterviewFlow` to `lib/types.ts`; add the matching optional schema in `lib/report-schema.ts`; require valid citations in `lib/core.ts`. Implement `lib/interview-flow.ts` with `reportInterviewFlow(report)` and shared Chinese basis labels. Use conservative unknown steps for legacy and fictional examples.
- [x] Update `lib/model.ts` generation and audit prompts. Require overview to cover format, language, duration and group size where known; steps to explain sequence, activities and student preparation; variations to distinguish sessions. Invitation facts require invitation material references; history requires existing source references. Unknown facts must remain unknown. Reject newly generated output without the field.
- [x] Add the flow to `lib/sample.ts`, before the project overview in `app/components/report.tsx`, and before other numbered sections in both `lib/report-docx.ts` and `lib/api.ts` print output. Reuse existing link rendering and escape all export text. Number the remaining sections consistently.
- [x] Verify schema and citation tests plus both export routes. Run full tests, typecheck, changed-source ESLint, and production build. Check local student report visually at desktop and narrow width, using fictional data only.
- [x] Record the contract and local verification evidence; commit a separate rollback checkpoint on the existing branch. Do not deploy or alter real order/payment/material state.

## Verification evidence

254/254 tests passed. Typecheck, changed-source ESLint, production build and diff check passed. Browser sample includes the new first section; 390px layout has no horizontal overflow. Runtime cold restart restored the local Vite page after dependency/HMR cache invalidation. Existing branch is retained for the authorized local checkpoint; no remote deployment.
