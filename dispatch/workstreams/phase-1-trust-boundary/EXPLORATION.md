# Exploration — Phase 1: Trust Boundary
- Role: `solo-worker:explore` (opencode/muse-spark-1.2, fresh context)
- Workstream: `dispatch/workstreams/phase-1-trust-boundary/`
- Date: 2026-08-24 | Base SHA: `d28b654`

## Relevant files
- `src/api/server.ts:136-662` — `TandemAPI` Express setup, `authorizeRequest` (Bearer token), `classifyCaller`, `setupRoutes` mounting 19 route files + `security/routes.ts`; `PUBLIC_ROUTE_PATHS`, `AGENT_STARTUP_ALLOWED_PATHS`, `mountMcpRoute` (`POST/GET/DELETE /mcp` via `McpHttpTransportManager`). **Auth + CORS chokepoint.**
- `src/api/context.ts:90-173` — `getActiveWC`, `getSessionWC`, `resolveRequestedTab`, `agentIdFromRequest`, `getSessionPartition`. Tab resolution priority: `X-Tab-Id` header > `body.tabId` > `query.tabId` > `X-Session` partition > active tab.
- `src/api/interaction.ts:42-91` — `resolveEffectiveTabTarget`, `buildInteractionScope`, `EffectiveTabTarget`. Single helper every page route imports.
- `src/tabs/manager.ts:53-824` — `TabManager` (`Map<id, Tab{url, webContentsId, title, partition}>`, `listTabs`, `getTab`, `getActiveTab`, `getWebContents`, `updateTab`, `openTab`, `closeTab`, `focusTab`). `updateTab` is async via `TAB_UPDATE` IPC → stale vs `webContents.getURL()` drift window.
- `src/main.ts:564-816` — `app.on('web-contents-created')` wiring: `did-navigate`/`dom-ready`/`did-frame-navigate`/`will-navigate` (unmanaged → new tab), `setWindowOpenHandler` (auth `BrowserWindow` vs new tab), `before-input-event` behavior capture, sidebar partitions. **Navigation lifecycle.**
- `src/bootstrap/runtime.ts:183-562` — `initializeRuntimeManagers` — 46 managers wired via `createManagerRegistry` (`ManagerRegistry` in `src/registry.ts:57-156`); `TAB_UPDATE` → `eventStream`/`contextBridge`. Managers never import each other.
- `src/mcp/server.ts:1-138` / `src/mcp/register-all.ts` — stdio `McpServer` shares `registerAllTools` with HTTP MCP; `src/mcp/api-client.ts:16-55` — `apiCall()` does `fetch(http://127.0.0.1:<port><route>, Authorization: Bearer <api-token>, X-Tab-Id)`. **MCP is HTTP client — no direct manager bypass.** `src/mcp/tools/snapshots.ts` + `content.ts` exemplify `tabHeaders(tabId)` pattern.
- `src/api/routes/snapshots.ts:32-303` — 7 handlers all call `resolveEffectiveTabTarget` then `ctx.snapshotManager.*` / `locatorFinder`. Needs guard before manager.
- `src/api/routes/browser.ts:85-787` — `/navigate` (uses `wc.loadURL`), `/page-content`, `/page-html`, `/click`, `/type`, `/execute-js`, `/screenshot` (`wc.capturePage`), `/scroll`, `/press-key*`, `/wait`, `/links`, `/forms`. Input via `humanizedClick/Type` → `sendInputEvent`.
- `src/api/routes/devtools.ts:61-445` — 12 CDP routes (`/devtools/status|console|network|dom|storage|evaluate|cdp|screenshot/element`).
- `src/api/routes/network.ts`, `content.ts`, `sessions.ts`, `agents.ts`, `tabs.ts` — network inspector, extractors, session targeting, agents.
- `src/ipc/handlers.ts:148-152` — `TAB_UPDATE` → `tabManager.updateTab` + `contextBridge.updateTabs`; confirms async mirror.
- `src/registry.ts:57-156` — `ManagerRegistry` type — authoritative manager list, all accessed as `ctx.*` in routes.
- `src/devtools/manager.ts:602`, `src/input/humanized.ts`, `src/snapshot/manager.ts:152` — live `wc.getURL()`, `executeJavaScript`, `sendInputEvent` examples.
- `context/ROADMAP.md:19-26` — Phase 1 objective/scope/exit; `context/ARCHITECTURE.md:23-48` — `classifyOrigin` + `Agent Execution Boundary`; `context/SECURITY.md:46-48` — per-operation validation; `context/AGENT-POLICY.md:44-47` — shared boundary; `context/CONTENT-POLICY.md:8-11` — LOCAL/REMOTE definitions (private LAN stays REMOTE).

## Existing patterns
- **Routes:** `export function registerXRoutes(router: Router, ctx: RouteContext): void` with `try { ctx.manager.method() } catch { handleRouteError }` — see `src/api/routes/tabs.ts:12`. Add guard as first lines after target resolution.
- **Tab targeting:** `resolveEffectiveTabTarget(ctx, req, {allowBody, allowQuery, allowSession})` + `sendRequestedTabNotFound` — uniform across routes; guard will sit right after.
- **MCP thin wrapper:** `server.tool(name, desc, zodShape, async (args) => apiCall('GET|POST', '/route', body, tabHeaders(tabId)))` — no duplication if HTTP is guarded.
- **Tests next to code:** `src/<domain>/tests/*.test.ts`, API tests `src/api/tests/routes/`, MCP tests `src/mcp/tests/`; Vitest v8, `npx vitest run src/<domain>/tests/<file>.test.ts` single file. Mock `electron` (`vi.mock('electron')` providing `webContents.fromId`, `getURL`), `fs/promises`.
- **CodeGraph not available** (no `.codegraph/` index) — verified via direct read/grep; `AGENTS.md` confirms repo uses grep/source for this fork.

## Dependencies
- `electron@41.10.3` — `webContents.fromId`, `wc.getURL()`, `wc.executeJavaScript`, `wc.sendInputEvent`, `wc.capturePage` — relevant for guard's live URL read.
- `express@4.22.2` + `cors` — API server; public routes set in `server.ts:51-63`.
- `@modelcontextprotocol/sdk@1.27.1` — MCP stdio + HTTP transport; not directly changed.
- `zod@*` — MCP tool schemas, unrelated to trust boundary.

## Context gaps
- `file://` `shell/newtab.html` classification as LOCAL UI vs REMOTE per spec (spec says loopback only) — needs product decision. Phase 1 exit assumes single allowlist entry for `file:///**/shell/newtab.html`. Owner: developer confirm.
- Whether `POST /navigate` to REMOTE should itself be denied (human browsing spec says REMOTE human-browsable) — current plan allows navigate to REMOTE, guards next page op. Owner: developer confirm (default: allow navigate, guard subsequent read/interact).

## Risks
- Stale `Tab.url` vs live `getURL()` — if guard reads cache, LOCAL→REMOTE race window leaks. Mitigation: guard reads `webContents.getURL()` at call time, fail-closed if null/destroyed.
- `X-Session`/`X-Tab-Id` sibling-tab confusion — mitigate by reusing existing resolution helpers (single code path).
- Over-gating (`tabs/list`, `tabs/open`) would break human REMOTE browsing — mitigate via page-level allowlist in guard.
- New route without guard bypass — mitigate via grep/test in validation: assert every `src/api/routes/*` page handler imports `authorizePageOperation`.

## Recommendations
- New pure module `src/policy/origin.ts` (`classifyOrigin(url): Trust`) — sole truth; reuse across guard and future media policy (Phase 2). Add `src/policy/guard.ts` with `authorizePageOperation`.
- Per-handler guard insertion (7 + 12 + 10 call sites) is smallest correct change; middleware alternative is acceptable but less auditable via grep.
- Keep `src/mcp/*` unchanged — HTTP guard transitively covers MCP via `api-client.ts`.
- Add `src/policy/tests/origin.test.ts` covering localhost, `*.localhost`, `127/8`, `::1`, deceptive, private LAN, public host, malformed/unknown per spec.
- Add `src/api/tests/routes/policy.test.ts` integration covering LOCAL 200 / REMOTE 403, revocation/restoration, popup/redirect, and MCP consistency.

*Attribution: solo-worker:explore — read-only, no code written.*
