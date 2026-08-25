# Exploration — OpenCode local interface

## Relevant files

- `context/ROADMAP.md:41-53` — Phase 3 requires a curated, token-efficient OpenCode adapter with `discover / observe / diagnose / interact / verify`; the exit criterion is a complete LOCAL-only workflow.
- `context/ARCHITECTURE.md:11-47` and `context/AGENT-POLICY.md:15-47` — authoritative flow is target resolution → current live top-level URL → `classifyOrigin` → allow LOCAL/deny REMOTE. Existing snapshots, content/DOM, console/network, screenshots, CDP and trusted input are explicitly reusable.
- `context/SECURITY.md:37-48`, `context/TANDEM-TO-LOCAL-HOST.md:42-50` — every privileged operation must revalidate live origin; no OpenCode security bypass; LOCAL→REMOTE revokes immediately.
- `src/policy/origin.ts:1-79` (`classifyOrigin`, `isLocalHostname`) — sole LOCAL definition: `localhost`, `*.localhost`, `127.0.0.0/8`, `::1`; private LAN and non-http schemes are REMOTE.
- `src/policy/guard.ts:14-150` (`authorizePageOperation`, `authorizeAgentNavigation`) — live `webContents.getURL()` authorization, fail-closed for missing/destroyed contents or unknown URL; returns structured `code`, `trust`, `url`, `reason`.
- `src/api/context.ts:55-166` (`resolveRequestedTab`, `getActiveWC`, `getSessionWC`) and `src/api/interaction.ts:7-90` (`resolveEffectiveTabTarget`, `buildInteractionScope`) — tab targeting via `X-Tab-Id`, optional body/query/session, and explicit scope metadata.
- `src/api/routes/misc.ts:255-356` (`GET /active-tab/context`) — existing discovery endpoint returns workspace-scoped active tab, all tabs, title/URL, loading, viewport, 1,500-character text excerpt, workspace and actor/source context. It currently does best-effort page JS without a policy precheck, so it is suitable for tab discovery but should not be treated as the curated page-read primitive without review.
- `src/api/routes/tabs.ts:14-92` — `POST /tabs/open` and `GET /tabs/list`; open validates `authorizeAgentNavigation` for explicit URLs (with special `about:blank` behavior), list remains human-safe on REMOTE.
- `src/api/routes/browser.ts:91-188,194-320,323-415,452-646,728-854` — existing `/navigate`, `/page-content`, `/page-html`, `/click`, `/type`, `/execute-js`, `/screenshot`, scroll/key/wait, links/forms. Navigation and page operations call policy; interaction uses `humanizedClick`/`humanizedType` and trusted input rather than DOM `.click()`.
- `src/api/routes/snapshots.ts:28-342` — `/snapshot`, `/snapshot/text`, `/find`, `/snapshot/click`, `/snapshot/fill`, `/find/click`, `/find/fill`; each relevant target is resolved and authorized. Snapshot result includes `{ok, scope, snapshot, count, url}` and interaction results include completion/post-action metadata.
- `src/api/routes/devtools.ts:57-502` — scoped `/devtools/status`, console logs/errors/clear, CDP network and response body, DOM query/XPath, storage, performance, evaluate, raw CDP, element screenshot. Each target route authorizes via `authorizePageOperation`; default limits are 50/100 depending endpoint.
- `src/api/routes/network.ts:54-251` — lighter `/network/log`, `/network/apis`, `/network/domains`, `/network/har`; target-scoped and authorized. `src/network/inspector.ts:117-340` provides `getLog`, `getApis`, `getDomains`, `toHar`.
- `src/api/server.ts:579-623` — all HTTP routes are mounted on one authenticated API; `/mcp` is already Streamable HTTP and uses the same MCP registration. Note `start()` currently selects configured host default `0.0.0.0` (`:625-639`), which conflicts with the security/context statement that the API binds loopback only and is an exposure risk for a local-only interface.
- `src/mcp/api-client.ts:6-89` — MCP tools are thin authenticated HTTP clients, read `api-token`, add `X-Tab-Id`, convert image responses to base64, and truncate page text by words. This is the correct reuse boundary; no manager coupling is needed.
- `src/mcp/register-all.ts:11-83,85-233` — all ~257 inherited tools/resources are registered centrally. A curated adapter should be a separate registration module, not a per-manager OpenCode dependency or a default exposure of `registerAllTools`.
- `src/mcp/tools/tabs.ts:25-128`, `content.ts:6-169`, `navigation.ts:15-161`, `snapshots.ts`, `devtools.ts:6-232`, `network.ts:6-137` — existing MCP wrappers cover most requested loop primitives but retain `tandem_*` names and frequently stringify unbounded-ish JSON responses.
- `src/mcp/tools/_security-context.ts:24-122` — content tools preserve injection scanner warnings/blocks; `/page-content`, `/page-html`, `/snapshot`, `/snapshot/text` are scanner-integrated. A curated read must preserve this stop-signal rather than flattening it away.
- `src/api/routes/bootstrap.ts:64-174` and `skill/SKILL.md:84-146` — generated/manual bootstrap documents currently describe Tandem, legacy `~/.tandem` paths, and full 250+ MCP setup. They are the existing integration/configuration points but require Local Host identity and curated config updates.
- `src/mcp/server.ts:34-44,50-119` — stdio server uses `registerAllTools`; event SSE refreshes `tandem://page/current`, `tandem://tabs/list`, etc. It reads the local token from `tandemDir('api-token')`.

## Existing patterns and call paths

- Discover: MCP `tandem_list_tabs` → `apiCall('GET', '/active-tab/context')` → `misc` route → `TabManager.listTabs()`/`getActiveTab()` plus best-effort active-page excerpt. `tandem_open_tab` → `/tabs/open`; explicit URL is denied before `TabManager.openTab` if REMOTE.
- Observe: MCP `tandem_read_page` → `/page-content` → target resolution + `authorizePageOperation` → `DevToolsManager.evaluateInTab`/session execution → scanner metadata → `wrapWithSecurityContext`; `tandem_snapshot`/find wrappers similarly route through snapshot APIs. Screenshot wrappers use `/screenshot` or element/application media routes.
- Diagnose: MCP DevTools/network wrappers → `/devtools/*` or `/network/*` → resolve target → live authorization → `DevToolsManager`/`NetworkInspector`. Prefer filtered console errors and bounded network summaries; response bodies/HAR/raw CDP are high-volume or higher-risk opt-ins.
- Interact: MCP navigation/click/type/key wrappers → `/navigate`, `/click`, `/type`, `/press-key*`; browser routes use `authorizeAgentNavigation` for intended navigation and `authorizePageOperation` immediately before page action. Snapshot refs/finders provide more reliable targeting than arbitrary selectors.
- Verify: no dedicated `verify` family exists. Existing post-action response fields (`completion`, `postAction`, scope) and read/snapshot/console/network endpoints are reusable primitives, but a curated adapter likely needs bounded assertions (text/element presence, expected state change, request success, no console errors) rather than asking OpenCode to compose raw queries.
- Most route code currently has repeated local target/auth checks (e.g. `browser.ts`, `snapshots.ts`, `devtools.ts`, `network.ts`). The existing shared guard is the security boundary; do not duplicate LOCAL detection in new tools.

## Token/output observations

- `tandem_read_page` caps at 2,000 words (`src/mcp/api-client.ts:74-79`); active context caps excerpt at ~1,500 chars (`misc.ts:261-262,305-308`). These are useful baselines for `localhost_read_*`.
- Snapshot supports `compact`, `interactive`, `selector`, and `depth` (`snapshots.ts:38-62`), and interaction returns explicit scope/completion/post-action (`snapshots.ts:88-95,121-129`). Curated defaults should select compact/interactive and bound depth/count.
- Console/network defaults are generally 50/100 entries (`devtools.ts:116-127,145-149,186-206`; network route `:74-80`); CDP network advertises full headers and POST bodies (`mcp/tools/devtools.ts:58-76`), so curated diagnostics should omit bodies/headers unless explicitly requested.
- `api-client.ts:16-49` returns complete JSON for most endpoints and complete base64 images. A curated surface should return concise structured summaries, pagination/since IDs, and only explicit large payloads/screenshots.

## Tests and likely implementation coverage

- Policy regression: `src/api/tests/routes/policy.test.ts:51-225` proves LOCAL allow, REMOTE deny, live-origin revalidation, stale-cache fail-closed, navigation/open denial, and human `/tabs/list` on REMOTE.
- Route behavior suites: `src/api/tests/routes/{browser,content,devtools,network,snapshots,tabs}.test.ts`; manager coverage includes `src/snapshot/tests/manager.test.ts`, `src/network/tests/inspector.test.ts`, and `src/devtools/tests/*`.
- MCP wrapper suites: `src/mcp/tests/{navigation,tabs,content,snapshots,devtools,network}.test.ts`; `src/mcp/tests/mcp-test-helper.ts:10-67` captures registrations and invokes handlers directly. Add curated registration/response-bound tests here, plus API policy tests against each shared adapter route if an HTTP adapter is introduced.
- `src/api/tests/helpers.ts` supplies mock contexts/managers and mock WebContents; use it to test live LOCAL/REMOTE transitions and missing/destroyed contents.

## Risks and unknowns

- **Critical exposure mismatch:** `src/api/server.ts:625-630` defaults to `0.0.0.0`, while `context/SECURITY.md:41` and `AGENTS.md` require `127.0.0.1`. Confirm intended Phase 3 deployment before exposing an OpenCode local interface; loopback binding and auth must remain enforced.
- **Discovery trust:** `/active-tab/context` lists all tabs including REMOTE URLs and runs page JS without policy. Policy permits discovery of LOCAL pages, but curated “LOCAL tabs” must filter/classify using current live URLs and avoid presenting REMOTE page text as agent-readable content.
- **TOCTOU:** tab listing/cache `Tab.url` can be stale. Every operation must continue using `authorizePageOperation` live `webContents.getURL()`; do not authorize from discovery output.
- **Navigation mismatch:** `/tabs/open` permits default `about:blank` for shell flow, while `classifyOrigin` defines it REMOTE. Curated `localhost_open/navigate` should require explicit LOCAL URL (or document a narrowly scoped blank-tab creation followed by mandatory LOCAL navigation).
- **Prompt injection:** scanner metadata is only preserved by content tools that call `wrapWithSecurityContext`; new read/snapshot output must maintain warnings and hard blocks. REMOTE denial is separate from injection scanning.
- **Raw power remains reachable:** existing `tandem_execute_js`, CDP evaluate, raw CDP, storage/cookies, scripts/styles, and network mocks are not appropriate default curated tools. Their presence in `registerAllTools` means “curated” requires an explicit allowlist, not naming alone.
- **OpenCode integration unknown:** no `.opencode`, OpenCode config, or `localhost_*` implementation was found. Existing bootstrap/skill docs use Tandem naming and legacy `.tandem` paths; exact OpenCode permission/config schema and desired install location need product confirmation.
- **Existing source identity:** `src/mcp/server.ts` names the server `tandem-browser`; generated bootstrap and MCP descriptions also say Tandem. Consistency/version checks may require coordinated doc/config changes outside this workstream.

## Recommendations

- Build a separate small curated MCP registration module (approximately 10–25 tools) over the existing HTTP routes/client, with predictable `localhost_read_*`, `localhost_diagnose_*`, `localhost_interact_*`, and `localhost_verify_*` names. Keep core managers and policy harness-agnostic.
- Make discovery explicitly LOCAL-aware: list tabs with live trust classification and metadata, identify active LOCAL tab, and never treat REMOTE excerpts as observable agent content. Preserve tab IDs and require explicit target IDs for deterministic background work.
- Reuse existing snapshot/content/devtools/network/input routes rather than adding parallel manager paths. Centralize any missing assertion behavior behind a shared target/auth boundary; every operation must return scope and bounded output.
- Prefer snapshots/find-by-semantic locator for interaction; keep raw selector/JS/CDP/body/HAR operations out of the default allowlist or behind explicit user approval.
- Add end-to-end adapter tests covering the full loop on LOCAL plus denial for every read/diagnose/interact/verify operation on REMOTE, live navigation revocation, redirects/popups if applicable, and injection warning/block propagation.
- Resolve loopback binding and Local Host identity/config documentation before declaring OpenCode support. Update bootstrap/skill/example configuration only after confirming the intended OpenCode config schema; do not commit tokens or user data.
