# PLAN — Phase 1: Trust Boundary
- Workstream root: `dispatch/workstreams/phase-1-trust-boundary/`
- Owner: `solo:intake` (opencode/muse-spark-1.2)
- Classification: Architecture / Security-sensitive (origin authorization, fail-closed, no media blocking)
- Created: 2026-08-24 | Base SHA: `d28b654d7bd40e53c2c4c6ad739ae539e85510d3` (Phase 0 complete, main)
- Scope: One centralized trust model LOCAL vs REMOTE and enforcement that page-level agent capabilities are LOCAL-only

### Objective
Introduce `classifyOrigin(url): 'local'|'remote'` (LOCAL = `localhost`, `*.localhost`, `127.0.0.0/8`, `::1`; everything else REMOTE including private LAN for V1), authoritative per-tab current-origin derived from live `webContents.getURL()`, and per-operation authorization shared by HTTP API and MCP (transitively). Revoke on LOCAL→REMOTE, restore on REMOTE→LOCAL after revalidation, fail-closed on unknown/stale, human browsing unaffected.

### Out of scope (explicit)
Phase 2 raster/video/audio blocking, UI redesign, tool-surface curation (`localhost_*` adapter is Phase 3), `<webview>` migration, MCP/API architecture replacement, behavior profiling/humanization removal, private LAN → LOCAL, remote/Tailscale browsing, unrelated Tandem cleanup.

### Constraints
- Preserve `src/registry.ts` ManagerRegistry (46 managers), `src/bootstrap/*`, `persist:tandem` partition model, `~/.local-host` data root, `LOCAL_HOST_API_PORT` — no runtime migration.
- No new `process.platform` branches; reuse `src/platform/` adapters if needed (none expected).
- Guard at smallest common point — do not patch 257 tools individually if HTTP guard suffices; code-graph verification confirms all page-control paths reach guarded routes.
- Per-operation revalidation live-only: `resolve target → resolve live webContents → deny if missing/destroyed → read live getURL() → deny if cannot be established → classify → allow/deny` (see `context/SECURITY.md`); no cached `Tab.url` fallback for authorization (diagnostics only).
- LOCAL is exactly `localhost`, `*.localhost`, `127.0.0.0/8`, `::1` — `file:`, `about:`, `data:`, `blob:`, `chrome:`, `devtools:`, malformed/unknown fail closed; no `file://` allowlist.
- Agent/API navigation (`POST /tabs/open`, `POST /navigate` API/MCP) to REMOTE denied before navigation; human shell IPC (`TAB_NEW`, `NAVIGATE`) stays ungated for remote browsing/OAuth.
- Secrets: no tokens/keys in dispatch artifacts.

### Acceptance Criteria (Phase 1 exit)
1. Single `src/policy/origin.ts` exists and is sole source of LOCAL/REMOTE truth (no `file://` allowlist).
2. `src/policy/guard.ts` live-only `authorizePageOperation` + `authorizeAgentNavigation` + call sites in every page-level route and agent navigation endpoints enforce before any manager/`executeJavaScript`/`sendInputEvent`/`capturePage`/`loadURL`/`openTab`.
3. Permanent tests: localhost, `*.localhost`, `127/8`, `::1` → LOCAL; private LAN, public host, `file:`/`about:`/`data:`/`blob:`/malformed/unknown → REMOTE; LOCAL page op 200, REMOTE page op 403 `origin_not_local`; agent/API `POST /tabs/open` to REMOTE → 403 and `POST /navigate` LOCAL→REMOTE → 403 before navigation; LOCAL→REMOTE page ops revoke, REMOTE→LOCAL restores; redirect/popup cannot bypass; missing `webContents` + stale LOCAL cache → 403; destroyed `webContents` + stale LOCAL → 403; MCP and HTTP consistent; human shell IPC navigation to REMOTE still works and OAuth `localhost→IdP→localhost` succeeds for human (second-leg agent ops denied).
4. `npm run verify` green; manual: `npm start` → `GET /snapshot` on `http://localhost:3000` 200, on `https://example.com` 403, on `file://…/newtab.html` 403, `POST /navigate` to `https://example.com` via API 403 without navigation, via shell IPC allowed; navigation flip immediate.

### Ordered Implementation (approved — proceed after READY.md receipt)
1. **Policy core** — `src/policy/origin.ts` + tests (unit, pure, no file:// allowlist). Owner: solo-worker:build. Validates: `npx vitest run src/policy/tests/origin.test.ts`.
2. **Guard helper** — `src/policy/guard.ts` live-only `authorizePageOperation` + `authorizeAgentNavigation` (no Tab.url fallback). Owner: solo-worker:build. Validates: `npx vitest run src/policy/tests/guard.test.ts` incl. missing/destroyed + stale LOCAL → denied.
3. **HTTP enforcement** — wire `authorizePageOperation` into `src/api/routes/snapshots.ts`, `browser.ts` (page handlers), `devtools.ts`, `network.ts`, `content.ts`, `agents.ts`, `sessions.ts`; wire `authorizeAgentNavigation` into `src/api/routes/tabs.ts:POST /tabs/open` and `src/api/routes/browser.ts:POST /navigate` (API only; leave `src/ipc/handlers.ts` TAB_NEW/NAVIGATE ungated for human). Owner: solo-worker:build (sequential, one task; respects artifact ownership). Validates: `npx vitest run src/api/tests/routes/policy.test.ts` incl. agent/open-navigate REMOTE denied, missing/destroyed cases.
4. **Integration & regression** — MCP consistency test, human-browsing regression, `npm run verify`, smoke `npm run smoke:startup` + `curl` probes. Owner: solo-worker:tester → `VALIDATION.md`.
5. **Review** — R2 (security-sensitive) → `REVIEW.md`, fix loop ≤2. Owner: solo-worker:reviewer-premium.

### Inputs
- `context/ROADMAP.md`, `ARCHITECTURE.md`, `SECURITY.md`, `AGENT-POLICY.md`, `CONTENT-POLICY.md`, `TANDEM-BASELINE.md`, `TANDEM-TO-LOCAL-HOST.md`
- `src/api/server.ts`, `src/api/context.ts`, `src/api/interaction.ts`, `src/tabs/manager.ts`, `src/mcp/server.ts`, `src/mcp/api-client.ts`, `src/main.ts`, `src/bootstrap/runtime.ts`, `src/ipc/handlers.ts`

### Model metadata
- Intake model: `opencode/muse-spark-1.2` | Tasks default to same model (`solo-worker`, no variant) | Sequential writers only | Bounded explore fan-out ≤3 (not needed, graph unavailable)

### Status
- [x] Intake complete (this PLAN.md)
- [x] Explore complete → `EXPLORATION.md`
- [x] Architect complete → `ARCHITECTURE.md` (approved 2026-08-24 + 3 corrections)
- [x] Worktrees READY → `READY.md` (feature-branch `feature/phase-1-trust-boundary` @ `d28b654`)
- [x] Build tasks 1-3 → `245ab23` (origin+guard) + `b046cd6` (HTTP enforcement) + `e2e8af8` (fix loop 1)
- [x] Validation → `VALIDATION.md` (tsc 0, lint 0, check-consistency 257 tools, policy 42, full routes 1131 passed)
- [x] Review (R2) → `REVIEW.md` (conditional pass → fix loop 1 → pass)
- [x] Closure (`COMPLETED.md` + `/remember save` receipt + clear `ACTIVE.md`) — done 2026-08-24
