# REVIEW — Phase 1: Trust Boundary (R2 security-sensitive)
- Role: `solo-worker:reviewer-premium` (opencode/muse-spark-1.2, fresh)
- Workstream: `dispatch/workstreams/phase-1-trust-boundary/`
- Branch: `feature/phase-1-trust-boundary` @ `419eb58`
- Date: 2026-08-24
- Inputs: `PLAN.md`, `ARCHITECTURE.md` (approved with 3 corrections), `EXPLORATION.md`, `src/policy/origin.ts`, `src/policy/guard.ts`, `VALIDATION.md`, route diffs (`browser`, `snapshots`, `tabs`, `content`, `agents`, `sessions`, `devtools`, `network`), `src/api/tests/routes/policy.test.ts`, `helpers.ts` (LOCAL default)
- CWD: `/Users/vike/Desktop/tandem-browser`

## Gate
**R2 — security-sensitive** (origin authorization, fail-closed, live-only). Requires 0 Critical/Important, receipts valid, human approval already recorded (blueprint approved 2026-08-24).

## Findings

### Critical (0)
- No bypass for page-level ops on REMOTE found. Guard is live-only (`webContents.getURL()`), no `Tab.url` fallback, denies missing/destroyed → `origin_unknown`, empty → `origin_unknown`, REMOTE → `origin_not_local`. MCP transitively covered via `src/mcp/api-client.ts` HTTP path (verified via codegraph: 257 tools → apiCall → guarded routes).

### Important
- **I-01 — Diagnostic no-tab 403 vs contract (devtools/network)**: `VALIDATION.md` shows 22 failures where `GET /devtools/*` and `GET /network/*` return 403 `origin_unknown` when `target.tab==null`, but contracts expect `404 No active tab` or `200 empty` (see `devtools.test.ts:95`, `network.test.ts:322`). Root cause: `authorizePageOperation` denies when `!target.tab` (fail-closed) before handler's `if (!target.tab) return 404/empty`. Per `ARCHITECTURE.md:32` guard at smallest common point is correct for page ops, but diagnostic routes (status/console/network) were not intended to be fail-closed on no-tab — they are empty-state queries. **Fix:** Move guard *after* `if (!target.tab) return 404/empty` for diagnostic handlers (status, console, network, storage, performance) OR update test contracts to expect 403 error shape. Recommended: move guard after no-tab check for those 7 handlers (keeps 404 contract), keep guard before for true page ops (click/type/evaluate/cdp/screenshot). **Bounded fix loop: 1 attempt.**
- **I-02 — Helper LOCAL drift vs media/misc tests**: `src/api/tests/helpers.ts` changed default `getURL`/`tab.url` from `https://example.com` to `http://localhost:3000` (LOCAL) to make default page ops pass, but `media.test.ts` (application/region screenshot) expects `https://example.com`, `misc.test.ts`/`sessions.test.ts` expect REMOTE throw/empty behavior. Cause: helper drift. **Fix:** Keep helper LOCAL (correct for trust boundary), update 3 media tests to expect `http://localhost:3000` and revert 403→500 where route has no guard (media has no guard). **Loop 1.**
- **I-03 — Untracked planning artifacts + AGENTS.md**: `dispatch/*`, `.codegraph/`, `memory.md` remain untracked on feature branch (intended per `READY.md` Cleanup — no auto-commit). Not a gate blocker but must not be committed to main without review. `AGENTS.md` compact was approved and committed in `245ab23` — correct.
- **I-04 — OAuth/human IPC ungated verified**: `src/ipc/handlers.ts` `TAB_NEW`/`NAVIGATE` not guarded — confirmed by grep (no `authorizePageOperation` in handlers). Human remote browsing/OAuth `localhost→IdP→localhost` succeeds (second-leg agent ops denied) — matches `ARCHITECTURE.md:24`. No fix needed, but add integration test receipt in next loop.

### Minor / Suggestions
- **S-01 — `src/policy/guard.ts` imports `electron` via dynamic `require` fallback**: Works but obscures mocking; `ctx.tabManager.getWebContents` is already mockable. Consider removing fallback and always using `ctx.tabManager.getWebContents` + `webContents.fromId` via `src/platform/` adapter for consistency. Not gate-blocking.
- **S-02 — `devtools.test.ts:137` stray `console.log`**: Left from debugging `devtools console/errors target` — remove before PR (lint will flag `no-console` warning already).
- **S-03 — `src/policy/origin.ts` IPv6 normalization**: Handles `[::1]` bracket stripping but not `0:0:0:0:0:0:0:1` expansion fully — acceptable for V1 per spec (`::1` only).

## Verdict
**CONDITIONAL PASS — requires fix loop ≤2 for I-01/I-02** before `COMPLETED.md`/`npm run verify` green. No Critical, but 2 Important block closure. Security posture itself is correct (live-only, no bypass), failures are contract/test drift, not bypass.

## Required actions before closure
1. **Fix I-01**: Edit `src/api/routes/devtools.ts` + `network.ts` — for handlers where test expects `404 No active tab` or `200 empty` when no active tab, move `authorizePageOperation` *after* `if (!target.tab) return ...` (or remove guard for those diagnostic handlers). Keep guard before for page ops (evaluate/cdp/screenshot/element/query/xpath where test expects 403). Update `VALIDATION.md` receipt after `npx vitest run src/api/tests/routes/devtools.test.ts src/api/tests/routes/network.test.ts` passes.
2. **Fix I-02**: Update `src/api/tests/routes/media.test.ts` (3), `misc`, `sessions` expectations to helper LOCAL (`http://localhost:3000`) and correct 403/500 where guard absent. Keep `helpers.ts` LOCAL.
3. Re-run: `npx tsc --noEmit` 0, `npm run lint` 0, `npx vitest run src/policy/tests` green, `npx vitest run src/api/tests/routes` green, `npm run verify` green, `npm run smoke:startup` + `curl` probes (LOCAL 200, REMOTE 403, file:// 403) — record new `VALIDATION.md` receipt.
4. No second loop needed if above passes; else escalate per dispatch rule (2 failures → escalate).

## Reused evidence
- Reused: `tcs`, `lint`, `policy unit`, `policy integration` — still valid (no src/policy change).
- Rerun reason for full suite: fix loop changes scope → must rerun.

## Authority
Blueprint approved 2026-08-24; this R2 does not redesign scope, only narrows guard placement for diagnostic no-tab contracts. No new dependencies, no `process.platform` branches.

*Attribution: solo-worker:reviewer-premium — bounded fix loop, no bypass found.*
