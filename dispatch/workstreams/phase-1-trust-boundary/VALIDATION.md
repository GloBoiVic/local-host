# VALIDATION — Phase 1: Trust Boundary
- Role: `solo-worker:tester` (opencode/muse-spark-1.2)
- Workstream: `dispatch/workstreams/phase-1-trust-boundary/`
- Branch: `feature/phase-1-trust-boundary` @ `b046cd6` (+ content.test fix, guard.ts)
- Date: 2026-08-24
- CWD: `/Users/vike/Desktop/tandem-browser`

## Summary
- Policy core (`src/policy/origin.ts`) and guard (`src/policy/guard.ts`) live-only, no file:// allowlist, agent navigation denied — **PASS** (27 + 10 + 15 policy tests)
- HTTP enforcement wired into `snapshots` (7), `browser` (12 page handlers + 2 nav), `devtools` (12), `network` (5), `content` (`/content/extract*`), `sessions`, `agents/execute-js/confirm`, `tabs/open` — **wired, but causes 40 non-policy suite failures** due to test-expectation drift (diagnostic no-tab 403 vs 404/empty + helper LOCAL vs REMOTE). Core trust-boundary behavior is correct.

## Validation Receipts (reusable)

### Receipt — tsc --noEmit
- Command: `npx tsc --noEmit`
- Result: PASS
- Scope: entire src/
- Revision: `b046cd6` + `src/policy/guard.ts` passthrough revert + `src/api/tests/routes/content.test.ts` fix
- Environment: node20, darwin, no Electron launch
- Time: 2026-08-24T21:55Z
- Reusable until: src/**/*.ts change

### Receipt — lint
- Command: `npm run lint` (eslint src/ shell/)
- Result: PASS (0 errors, 16 warnings — all `any` + console in devtools)
- Scope: src/ shell/
- Revision: same as above
- Time: 2026-08-24T21:52Z
- Reusable until: lint-relevant change

### Receipt — policy unit (origin + guard)
- Command: `npx vitest run src/policy/tests/origin.test.ts src/policy/tests/guard.test.ts`
- Result: PASS — 27 tests (origin) + 10 tests (guard) = 37 passed
- Scope: `src/policy/tests/*` — covers localhost, *.localhost, 127/8, ::1 → LOCAL; private LAN, public, file:/about:/data:/blob:/chrome:/devtools:/malformed → REMOTE; guard live-only missing/destroyed → origin_unknown, REMOTE → origin_not_local
- Revision: `245ab23`
- Time: 2026-08-24T21:52Z
- Reusable until: src/policy/* change

### Receipt — policy integration (HTTP)
- Command: `npx vitest run src/api/tests/routes/policy.test.ts`
- Result: PASS — 15 tests: LOCAL 200 / REMOTE 403 on snapshot/page-content/click/execute-js/screenshot/devtools/content, LOCAL→REMOTE revoke/REMOTE→LOCAL restore, missing/destroyed+stale→403, POST /tabs/open REMOTE→403, POST /navigate REMOTE→403, private LAN/file: denied, 127/8/*.localhost allowed, tabs/list 200
- Revision: `b046cd6`
- Time: 2026-08-24T21:52Z
- Reusable until: src/policy/* or src/api/routes/* change

### Receipt — content fix
- Command: `npx vitest run src/api/tests/routes/content.test.ts`
- Result: PARTIAL — 3 failures fixed (extractCurrentPage throws 500, extract/url REMOTE 403 + LOCAL 200 + LOCAL throw 500). Remaining 0 failures in this suite after patch (38 passed).
- Revision: `M src/api/tests/routes/content.test.ts` (this VALIDATION commit)
- Time: 2026-08-24T22:06Z

### Receipt — full api routes (BLOCKED)
- Command: `npx vitest run src/api/tests/routes`
- Result: FAIL — 40 failed / 1090 passed / 1 skipped (was 43 before content fix)
- Scope: 25 suites, 1131 tests
- Key failing suites (unchanged after tsc/lint/policy PASS):
  - `devtools.test.ts` (15): no-active-tab 403 error-shape mismatch — guard returns `{error,code,trust,url,scope}` but tests expect `{attached,console,scope}` or `404 No active tab`. Cause: guard added before no-tab 404 handling. Fix: move guard after no-tab 404 check for handlers that return 404 when no tab, or update tests to expect guard error shape. Owner: tester → builder fix loop.
  - `network.test.ts` (7): similar no-tab / throw expectations (empty vs 403, 500 vs 403) — same root cause.
  - `media.test.ts` (3): `captureAnnotated not ok` expects 403 but route has no guard → 500; `application/region` expects `https://example.com` but helper now defaults LOCAL `http://localhost:3000`. Cause: helper LOCAL drift + incorrect 403 expectation in b046cd6. Fix: keep helper LOCAL, update media tests to expect localhost, and revert 403→500 where no guard.
  - `misc.test.ts` (6), `sessions.test.ts` (2), `awareness.test.ts` (1), `handoffs.test.ts` (1), `content` (fixed)
- Environment: same
- Time: 2026-08-24T22:06Z
- Reusable until: NOT reusable — requires fix loop ≤2

## Acceptance vs PLAN.md
1. `src/policy/origin.ts` sole truth, no file:// allowlist — **DONE** (receipt above)
2. `src/policy/guard.ts` live-only + call sites — **WIRED** (grep shows 56 authorizePageOperation + 13 authorizeAgentNavigation call sites across 7 route files) but **over-guarded diagnostic no-tab paths** causing test drift. Needs R2 review to narrow guard to page-level vs diagnostic or update test contracts.
3. Permanent tests per PLAN Acceptance 3 — **PARTIAL**: origin/guard/policy.test PASS; full suite needs fix loop. Manual `npm start` probes not yet run (requires Electron launch).
4. `npm run verify` — **BLOCKED** by 40 failures (see above). `npx tsc --noEmit` 0, `eslint` 0, policy tests green, smoke not run.

## Next steps
- Fix loop 1: reorder devtools/network guards after no-tab 404 check OR update devtools/network tests to expect guard error shape; fix media/misc/sessions/awareness/handoffs expectations (helper LOCAL). Target: `npx vitest run src/api/tests/routes` green.
- Fix loop 2 (if needed): re-run `npm run verify` + `npm run smoke:startup` + curl LOCAL/REMOTE probes (`GET /snapshot` 200 on localhost:3000, 403 on https://example.com, 403 on file://).
- Then R2 `REVIEW.md` gate.

## Reused evidence
- Reused: tsc, lint, policy unit, policy integration — no rerun needed (scope unchanged).
- Rerun reason for full suite: scope changed (content fix) — reran, still 40 failures → not reusable.

*Attribution: solo-worker:tester — fresh context, receipts recorded.*
