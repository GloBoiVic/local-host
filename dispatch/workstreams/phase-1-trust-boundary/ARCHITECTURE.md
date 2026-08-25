# Implementation Blueprint — Phase 1: Trust Boundary
- Role: `solo-worker:architect` (opencode/muse-spark-1.2, fresh context)
- Workstream: `dispatch/workstreams/phase-1-trust-boundary/`
- Date: 2026-08-24 | Base SHA: `d28b654`
- Status: **Blueprint approved 2026-08-24 — corrections applied; proceeding to `worktrees`/`build`**
- Approved corrections: no `file://` LOCAL exception, agent/API navigation to REMOTE denied (human browsing stays allowed), live `webContents.getURL()` only (no cached `Tab.url` fallback).

## Outcome
- **Built:** One authoritative `classifyOrigin(url): 'local'|'remote'` (LOCAL = `localhost`, `*.localhost`, `127.0.0.0/8`, `::1` strictly — `file:`, `about:`, `data:`, `blob:`, `chrome:`, `devtools:`, malformed/unknown all fail closed, no `file://` allowlist). Plus one shared `authorizePageOperation` that resolves target → resolves live `webContents` → denies if missing/destroyed → reads `webContents.getURL()` live → denies if URL cannot be established → classifies → allows LOCAL / denies REMOTE (403 `origin_not_local` or `origin_unknown`). Plus `authorizeAgentNavigation(url): 403 if REMOTE` guarding `POST /tabs/open` and `POST /navigate` API/MCP paths (human shell IPC `TAB_NEW`/`NAVIGATE` stays ungated). Enforcement covers MCP + local HTTP API via single HTTP chokepoint (`src/mcp/api-client.ts` fetch wrapper); redirect/popup OAuth flows succeed for human but leave REMOTE top-level page agent-denied. Fail-closed, live-only.
- **Out of scope:** Phase 2 raster/video/audio blocking (RequestDispatcher), UI redesign, tool-surface curation (`localhost_*` adapter Phase 3), `<webview>`→`WebContentsView` migration, MCP/API architecture replacement, behavior/humanization removal, private LAN→LOCAL, remote/Tailscale browsing, unrelated Tandem cleanup.

## Agreed language
- **LOCAL:** `localhost`, `*.localhost`, `127.0.0.0/8`, `::1` only — `context/CONTENT-POLICY.md:8`.
- **REMOTE:** every non-LOCAL origin, including private LAN (`10/8`, `172.16/12`, `192.168/16`, `0.0.0.0`) for V1 — deferred to later per `TECH-STACK.md`.
- **Origin:** hostname (+ IPv4 literal) of the current top-level URL; port/path/query are irrelevant to trust.
- **Trust follows current origin:** capabilities derive from the live `webContents.getURL()` at operation time — `context/PRINCIPLES.md:6`.
- **Fail-closed:** unknown, empty, malformed, `about:blank`/`file:`/`data:`/`blob:`/`chrome:`/`devtools:` or destroyed `webContents` → REMOTE/deny. No `file://` exception — `shell/newtab.html` is REMOTE for agent ops (browser-chrome agent access must be designed separately if needed later).

## Decisions
- **Classifier location & purity — `src/policy/origin.ts`:** Pure function, no deps, sole import for all trust decisions. Rationale: `context/ARCHITECTURE.md` mandates single shared `classifyOrigin`; keeps media (Phase 2) and agent policy on same truth. Confidence: confirmed.
- **Enforcement point — HTTP handler guard, not per-tool:** Insert `authorizePageOperation(ctx, req, target)` after `resolveEffectiveTabTarget`/`resolveRequestedTab` and before first manager dispatch in each page-level route. Rationale: `src/mcp/api-client.ts` makes MCP a transitive HTTP client — 15 one-line call sites cover ~257 tools; manager-level guard would miss routes that call `wc.executeJavaScript` directly (`src/api/routes/browser.ts:323`, `devtools.ts:349`, `content.ts`). Confidence: confirmed via grep of `server.tool(` vs `apiCall`.
- **Live URL source — `webContents.fromId(...).getURL()` live-only (no `Tab.url` fallback):** Guard resolves live `wc` → denies if missing/destroyed → reads `wc.getURL()` → denies if URL cannot be established (empty/`about:blank`/destroyed) → classifies live URL. Cached `Tab.url` is diagnostics-only and must never grant LOCAL authority. Rationale: eliminates stale-LOCAL leak where missing/destroyed `webContents` with stale LOCAL cache would have been treated as LOCAL. Confidence: confirmed per correction.
- **`file://` / `about:` / `data:` / `blob:` / `chrome:` / `devtools:` — no LOCAL exception:** All such schemes and malformed/unknown fail closed as REMOTE. No allowlist for `shell/newtab.html`; browser-chrome agent access must be designed separately if needed rather than weakening LOCAL origin policy. Confidence: confirmed per correction.
- **Agent/API navigation to REMOTE — denied (human browsing stays allowed):** Distinguish browser/human navigation (shell IPC `TAB_NEW`, `NAVIGATE` via `ipcMain.handle`) from agent/API navigation (`POST /tabs/open` with `url` body, `POST /navigate` with `url` body, MCP tools `tandem_open_tab`/`tandem_navigate`). New helper `authorizeAgentNavigation(targetUrl)` classifies `targetUrl` via `classifyOrigin` and denies 403 `origin_not_local` before `TabManager.openTab`/`wc.loadURL`. LOCAL→LOCAL navigation allowed; LOCAL→REMOTE denied *before* navigation occurs. Normal browser redirects/ OAuth `localhost → IdP → localhost` remain functional — once top-level page is REMOTE, subsequent agent page ops are denied. Confidence: confirmed per correction.
- **Guard shape — helper + structured 403, not middleware:** Provide `src/policy/guard.ts:authorizePageOperation` returning `{allowed, trust, url, reason, code}` and let each handler `return res.status(403).json({error, code:'origin_not_local', trust:'remote', url, scope})`. Rationale: grep-auditable, explicit `scope` (via `buildInteractionScope`) preserves existing response contracts; middleware would risk over/under-matching new routes. Confidence: confirmed.

## Constraints and risks
- **Live-only, no cache fallback →** missing/destroyed `webContents` plus stale LOCAL cached URL must still deny (`origin_unknown`), even if `Tab.url` looks LOCAL; diagnosed via separate guard tests. `getURL()=null`/empty also denies.
- **Deceptive localhost bypass (`localhost.evil.com`, `127.0.0.1.evil.com`) →** classifier checks exact `localhost` OR suffix `\.localhost$` (case-folded, stripped port/trailing dot) and exact `127/8` octet validation (not substring); tests include these.
- **IPv6 `::1` forms →** normalize `hostname` for URL variants (`::1`, `[::1]` with port) — see `origin.ts` implementation note.
- **New-route bypass →** validation will grep-assert every `src/api/routes/(snapshots|browser|devtools|network|content|agents|sessions)` page handler calls `authorizePageOperation`; `VALIDATION.md` will record the grep receipt. Also assert `POST /tabs/open` and `POST /navigate` call `authorizeAgentNavigation` for target URL.
- **Over-gating human IPC →** agent guard applies only to HTTP/MCP API navigation (`POST /tabs/open`, `POST /navigate` API routes); shell IPC `TAB_NEW`/`NAVIGATE` (`src/ipc/handlers.ts`) remains ungated so human remote browsing and OAuth flows stay functional — validated by human-browsing integration test.
- **Concurrent navigation race (op starts LOCAL, page navigates REMOTE mid-`humanizedClick`) →** single entry read is sufficient for Phase 1; if proven flaky, add second read inside `snapshot/manager.ts` helpers before `sendInputEvent`.
- **Intel Ventura / Electron 41 compatibility →** use Node `net.isIP` or regex for `127/8`; no Apple-Silicon-only dep.

## Ordered implementation
1. **Policy core — `src/policy/origin.ts` + unit tests**
   - Files: `src/policy/origin.ts`, `src/policy/tests/origin.test.ts`
   - Interfaces: `export type Trust = 'local'|'remote'`; `classifyOrigin(rawUrl:string):Trust`, `isLocalHostname(hostname:string):boolean`, `isLocalIPv4(hostname:string):boolean`
   - Validation: `npx vitest run src/policy/tests/origin.test.ts` — covers localhost, `*.localhost`, `127/8`, `::1`, deceptive, private LAN, public host, malformed/unknown (`about:blank`, `data:`, `file:` variations). **No app launch required.**

2. **Guard helper — `src/policy/guard.ts` + wiring**
   - Files: `src/policy/guard.ts`, `src/policy/tests/guard.test.ts`
   - Interfaces: `authorizePageOperation(ctx:RouteContext, req:Request, target:EffectiveTabTarget): {allowed:boolean; trust:Trust; url:string|null; reason:string; code:string}` and `authorizeAgentNavigation(targetUrl:string): {allowed:boolean; trust:Trust; reason:string; code:string}`
   - Behavior (page ops): `resolveEffectiveTabTarget` → `wc=webContents.fromId(tab.webContentsId)` → if `!wc` or `wc.isDestroyed()` → deny `origin_unknown` (never read `Tab.url`); else `url=wc.getURL()` → if `!url`/empty → deny `origin_unknown` → `classifyOrigin(url)` → allow LOCAL, deny REMOTE `origin_not_local`. No coupling to OpenCode.
   - Behavior (agent navigation): `classifyOrigin(targetUrl)` on the *intended* URL body param (`url` for `/tabs/open`, `/navigate`) before any `wc.loadURL`/`openTab`; if REMOTE → 403 `origin_not_local` without navigating; human shell IPC bypasses this helper.
   - Validation: `npx vitest run src/policy/tests/guard.test.ts` with mocked `electron.webContents` — includes missing `webContents` + stale LOCAL cache → denied, destroyed `webContents` + stale LOCAL → denied.

3. **HTTP enforcement — call sites in page-level routes + agent navigation**
   - Files: `src/api/routes/snapshots.ts` (7 handlers), `src/api/routes/browser.ts` (12 page handlers: `page-content`, `page-html`, `click`, `type`, `execute-js`, `screenshot`, `scroll`, `press-key*`, `wait`, `links`, `forms`; plus 2 navigation handlers `POST /navigate` and `POST /tabs/open` in `tabs.ts` need `authorizeAgentNavigation` on target URL before navigation), `src/api/routes/devtools.ts` (12), `src/api/routes/network.ts` (5), `src/api/routes/content.ts` (`/content/extract*`), `src/api/routes/agents.ts` (`/execute-js/confirm` variant), `src/api/routes/sessions.ts` (session-targeted eval paths). Optionally `src/api/server.ts` for prefix set documentation.
   - Pattern per page handler (3-4 lines):
     ```ts
     const target = resolveEffectiveTabTarget(ctx, req, opts);
     if (target.requestedTabId && !target.tab) return sendRequestedTabNotFound(res, target.requestedTabId);
     const auth = authorizePageOperation(ctx, req, target);
     if (!auth.allowed) return res.status(403).json({error: auth.reason, code: auth.code, trust: auth.trust, url: auth.url, scope: buildInteractionScope(target)});
     ```
   - Pattern for agent navigation (`POST /tabs/open`, `POST /navigate` API routes only — not shell IPC):
     ```ts
     const targetUrl = req.body.url as string;
     const navAuth = authorizeAgentNavigation(targetUrl);
     if (!navAuth.allowed) return res.status(403).json({error: navAuth.reason, code: navAuth.code, trust: navAuth.trust, url: targetUrl});
     ```
   - Code-graph verification required: every inherited page-control path must reach a guarded route (do not patch MCP tools individually; MCP transitively uses same HTTP routes).
   - Validation: `src/api/tests/routes/policy.test.ts` integration (mocked `webContents.fromId` → `getURL`) — LOCAL page ops 200, REMOTE 403 on each page route; `X-Tab-Id`/`X-Session` targeting; LOCAL→REMOTE→LOCAL flip; redirect/popup (openTab REMOTE → snapshot 403); missing `webContents` + stale LOCAL cache → 403, destroyed `webContents` + stale LOCAL → 403; human browser `POST /tabs/open`/`POST /navigate` via IPC still works for REMOTE (validated separately); agent/API `POST /tabs/open` to REMOTE → 403, `POST /navigate` LOCAL→REMOTE → 403 before navigation; OAuth `localhost→IdP→localhost` succeeds for human but second leg agent ops denied.

4. **Integration & regression (tester) → `VALIDATION.md`**
   - Commands (record receipts): `npx tsc --noEmit`, `npm run lint`, `npx vitest run src/policy/tests/`, `npx vitest run src/api/tests/routes/policy.test.ts`, `npx vitest run src/mcp/tests/policy.test.ts` (prove MCP denial same message), `npm run verify`, `npm run smoke:startup` + manual `curl -H "Authorization: Bearer $(cat ~/.local-host/api-token)" http://127.0.0.1:$(cat ~/.local-host/api-port)/snapshot` on LOCAL vs REMOTE.
   - Reusable PASS until scope/env change; rerun only affected paths after fixes.

5. **Review — R2 (security-sensitive) → `REVIEW.md` → fix loop ≤2 → escalate**
   - Gate: no unresolved Critical/Important, no pending approval, no missing receipt.

## Validation
- Unit: `localhost` (with port/path/query), `*.localhost` (`a.b.localhost`), `127.x.x.x` (`127.0.0.1`…`127.255.255.255`), `::1` (`[::1]:3000`) → LOCAL; deceptive (`localhost.evil.com`), private LAN (`192.168/16`, `10/8`, `172.16/12`, `0.0.0.0`), public HTTPS → REMOTE; malformed/empty/`about:blank`/`file:`/`data:`/`blob:`/`chrome:`/`devtools:` → REMOTE (no allowlist).
- Integration: LOCAL page ops 200, REMOTE same ops 403 `origin_not_local`; LOCAL→REMOTE revokes immediate, REMOTE→LOCAL restores; `X-Tab-Id` remote targeted denied vs local allowed; redirect (`will-redirect`) and popup (`setWindowOpenHandler` → new tab) cannot bypass; MCP `tandem_snapshot`/`tandem_read_page`/`tandem_screenshot` denial matches HTTP; human shell IPC navigation to REMOTE still works (browser redirect/OAuth `localhost→IdP→localhost` succeeds for human) but second-leg agent ops denied.
- Additional mandatory coverage: agent/API `POST /tabs/open` to REMOTE → 403; agent/API `POST /navigate` LOCAL→REMOTE → 403 before navigation; missing `webContents` + stale cached LOCAL → 403; destroyed `webContents` + stale cached LOCAL → 403; agent cannot bypass via `X-Tab-Id` with stale LOCAL cache.
- Gate: `npx tsc --noEmit` 0, `eslint` 0, `vitest` green, `npm run verify` green, smoke `GET /status` 200.

## Authority and approval
- **Requires explicit human confirmation of this blueprint + proposed workflow before any `worktrees`/`build` dispatch.** Workflow approval does not authorize Git: `worktrees` must establish a dedicated feature branch and obtain exact confirmation before each repo-changing command (solo rule). Builders start only after `READY.md` receipt (mode, root, path, branch, full SHA, scope, status, context, recovery) is valid. No automatic commit/push/merge is part of this blueprint.

### Assumptions — resolved by approval
- Deceptive localhost list (`localhost.evil.com`, `127.0.0.1.evil.com`) — **assumed** representative, extend in tests if missed.
- No `file://` LOCAL exception — **confirmed** (all `file:` fail closed).
- Agent/API navigation to REMOTE denied, human IPC navigation allowed — **confirmed**; classifier is same `classifyOrigin` on target URL.
- Live-only (no `Tab.url` fallback) — **confirmed**.
- `net.isIP` available in Electron main — **confirmed** (Node stdlib); fallback regex if not.
