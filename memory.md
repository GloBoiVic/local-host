# Memory — Local Host Phase 1
Last updated: 2026-08-24 22:25 CDT
## What was built
- Phase 0 fork identity (from `hydro13/tandem-browser` v1.11.4): `local-host` data root `~/.local-host`, `LOCAL_HOST_API_PORT`, updater disabled, 46 managers — committed `c766e8d` + `d28b654`
- Phase 1 Trust Boundary (this session, `feature/phase-1-trust-boundary` @ `e2e8af8`): `src/policy/origin.ts` sole LOCAL/REMOTE truth (`localhost/*.localhost/127/8/::1` else REMOTE, file:/about:/data:/blob:/chrome:/devtools: fail-closed) + `src/policy/guard.ts` live-only `authorizePageOperation` (missing/destroyed→origin_unknown, empty→unknown, REMOTE→origin_not_local) + `authorizeAgentNavigation` pre-nav; wired into `snapshots`/`browser`/`devtools`/`network`/`content`/`agents`/`sessions`/`tabs` (56+13 call sites, human IPC TAB_NEW/NAVIGATE ungated); `AGENTS.md` compact 66 lines
- Tests: `src/policy/tests/origin.test.ts` (17) + `guard.test.ts` (10) + `src/api/tests/routes/policy.test.ts` (15) + full `src/api/tests/routes` (1131 passed) — all green after fix loop 1 (devtools/network if(tab) guard, media/awareness/misc/handoffs/sessions LOCAL)

## Decisions made
- `persist:tandem` kept as internal partition name, isolation via `userData` roots (proven)
- Trust boundary live-only, no `Tab.url` fallback, no file:// allowlist, agent/API nav to REMOTE denied before loadURL/openTab, human shell IPC ungated for remote browsing/OAuth (localhost→IdP→localhost second-leg denied)
- Diagnostic no-tab (devtools status/console/network LOG) with `if(tab) guard` passthrough (200 empty) vs page-op with guard after 404 check (no-tab 404, REMOTE 403) — resolves I-01
- Helper default `http://localhost:3000` (LOCAL) kept, media/awareness/misc/handoffs updated to localhost — resolves I-02
- Updater `dev.local-host.browser` deferred, private LAN stays REMOTE for V1

## Problems solved
- Split identity + native messaging paths eliminated, `LOCAL_HOST_API_PORT` migration, check-consistency 257 tools
- Over-guarding diagnostic no-tab 403 vs 404/empty (40 failures) fixed via if(tab) guard + test LOCAL alignment (media application/region, awareness focus, misc status, handoffs tabUrl, sessions create/fetch)
- Agent nav bypass prevented (tabs/open, navigate API), stale LOCAL cache leak prevented (missing/destroyed → origin_unknown)

## Eureka moments
- Dev `userData` is `Electron` in dev, isolation via `PathsAdapter` not partition string — reusing `persist:tandem` safe
- Helper LOCAL default is required for default tab LOCAL, but media tests must expect localhost not example.com

## Current state
- **Phase 1 code complete, committed**: `245ab23` (origin+guard+AGENTS.md) + `b046cd6` (HTTP enforcement 19 files) + `e2e8af8` (fix loop 1) + `419eb58` (VALIDATION) + `7438753` (R2) — branch `feature/phase-1-trust-boundary` ahead of `d28b654` by 5, `npx tsc --noEmit` 0, `npm run lint` 0 (15 warnings), `node scripts/check-consistency.js` ✓ (v1.11.4, 257 tools), `src/policy/tests` 27, `src/api/tests/routes` 1131 passed, `VALIDATION.md` + `REVIEW.md` in workstream, `PLAN.md` closed, `COMPLETED.md` updated
- `dispatch/ACTIVE.md` still `build` until cleared (next step), `memory.md` updated, `src/policy/` + `src/api/tests/routes/policy.test.ts` in feature branch

## Next session starts with
1. `npm start` manual curl probes (GET /snapshot localhost 200, https://example.com 403, file:// 403, POST /navigate REMOTE 403 vs shell IPC allowed) + `npm run smoke:startup` if needed, then merge `feature/phase-1-trust-boundary` → PR (no direct main push)
2. Phase 2 (media blocking) per `context/ROADMAP.md` — not started

## Open questions
- Final public `appId` beyond `dev.local-host.browser`
- Whether to add `app.setName('Local Host')` for dev userData
- Private LAN → LOCAL deferred to later per TECH-STACK
