# Implementation Blueprint — Minimum OpenCode Local Interface

## Outcome

Provide a harness-agnostic, curated MCP adapter for the OpenCode V1 workflow:
`discover → observe → diagnose → interact → verify`. The public surface is 12
bounded tools over the existing authenticated Local Host HTTP routes and MCP
client boundary. It is LOCAL-only for page operations, preserves scanner
stop-signals, and does not expose inherited `registerAllTools` by default.

Out of scope: a second browser-automation implementation, raw JS/CDP/storage,
HAR or request-body tools, remote/Tailscale control, OpenCode-specific logic in
managers/policy, and Phase 2 work.

## Agreed language

- **LOCAL (confirmed):** `localhost`, `*.localhost`, `127.0.0.0/8`, or `::1`.
- **REMOTE (confirmed):** every other origin, including private LAN addresses;
  all page-level agent operations against it fail closed.
- **Current origin (confirmed):** the live top-level URL from the target
  `webContents`, never cached `Tab.url`.
- **Curated adapter (confirmed):** a separate explicit MCP registration
  allowlist, not a renamed or filtered presentation of all inherited tools.
- **OpenCode config (assumed, confidence medium):** OpenCode can register an
  MCP server with a command/URL and tool permissions. Exact key names and
  transport details remain deferred until validated against the supported
  OpenCode version.

## Decisions

### Public tools and contracts

All requests accept optional `tabId`; absent means the active tab. Responses
include `{ ok, scope: { tabId, url, trust }, ... }` where applicable. Error
responses are concise `{ ok:false, error:{ code, message, url?, trust? } }`.
Bounds below are defaults and must be overrideable only within hard server caps.

| Tool | Selection-oriented description | Request shape | Concise response shape | Existing mapping |
|---|---|---|---|---|
| `localhost_discover_tabs` | Find usable localhost tabs and their stable IDs; does not read REMOTE page content. | `{ includeRemote?: boolean }` (default false) | `{ ok, tabs:[{tabId,title,url,trust,active,loading,viewport}], activeTabId? }` | `GET /active-tab/context`, `TabManager.listTabs/getActiveTab`; classify live URLs before returning agent-usable entries. REMOTE metadata may be listed only when explicitly requested and never includes excerpts. |
| `localhost_discover_active` | Resolve the active tab and report whether it is currently agent-eligible. | `{}` | `{ ok, scope, title, loading, viewport, eligible }` | `GET /active-tab/context`, `getActiveWC`, `TabManager.getActiveTab`; do not treat its existing best-effort excerpt as a read primitive. |
| `localhost_interact_open` | Open a new tab directly at an explicit localhost URL. | `{ url:string }` | `{ ok, scope, completion }` | `POST /tabs/open` → `TabManager.openTab`; require `authorizeAgentNavigation` before opening. Do not allow implicit `about:blank` as the public operation. |
| `localhost_interact_navigate` | Navigate the selected tab to a localhost URL. | `{ tabId?:string, url:string }` | `{ ok, scope, completion, postAction }` | `POST /navigate`; live authorization via `authorizeAgentNavigation`, then navigation through existing tab/input plumbing. |
| `localhost_read_page` | Read bounded visible/meaningful page text when debugging a localhost app. | `{ tabId?:string, maxWords?:number }` (default 1,000; hard cap 2,000) | `{ ok, scope, text, truncated, security:{ warning?, blocked? } }` | `GET /page-content` → `authorizePageOperation`, `DevToolsManager` evaluation/session execution, scanner and `wrapWithSecurityContext`. Scanner metadata must pass through unchanged. |
| `localhost_read_snapshot` | Inspect interactive accessibility structure; prefer this before clicking or typing. | `{ tabId?:string, compact?:boolean, interactive?:boolean, selector?:string, depth?:number }` (defaults compact+interactive, bounded depth) | `{ ok, scope, snapshot, count, truncated? , security? }` | `GET /snapshot` and existing snapshot manager/routes; shared live authorization plus scanner wrapper. No raw HTML by default. |
| `localhost_read_screenshot` | Capture a bounded visual checkpoint of the selected localhost page. | `{ tabId?:string, selector?:string }` (full page only when explicitly requested) | `{ ok, scope, image:{ mimeType, base64 }, dimensions? }` | `GET /screenshot` or element screenshot route; authorize immediately before capture. Images are explicit large output, never automatic in other tools. |
| `localhost_diagnose_console` | Return recent console errors/warnings relevant to a failing localhost app. | `{ tabId?:string, level?:"error"|"warning"|"all", limit?:number, sinceId?:string }` (default 20, hard cap 100) | `{ ok, scope, entries:[{level,text,timestamp}], nextSinceId? }` | `GET /devtools/console/errors` (and bounded logs where warning support exists), `DevToolsManager`; omit source blobs and unrelated history. |
| `localhost_diagnose_network` | Summarize failed or selected localhost requests without bodies or secrets. | `{ tabId?:string, failedOnly?:boolean, limit?:number, sinceId?:string }` (default failedOnly=true, 20, hard cap 100) | `{ ok, scope, requests:[{url,method,status,statusText,contentType,timing}], nextSinceId? }` | `GET /network/log` → `NetworkInspector.getLog`; use `/network/apis` only for a compact endpoint summary. Never return headers, POST bodies, HAR, or response bodies by default. |
| `localhost_interact_click` | Click a semantic element or snapshot `@ref`; use after a snapshot. | `{ tabId?:string, ref?:string, role?:string, text?:string, label?:string }` (exactly one locator) | `{ ok, scope, completion, postAction }` | `POST /snapshot/click` or `/find/click`; `resolveEffectiveTabTarget/buildInteractionScope`, live guard, `humanizedClick`/trusted input. No DOM `.click()`. |
| `localhost_interact_type` | Fill a semantic input or snapshot `@ref` with developer-provided text. | `{ tabId?:string, ref?:string, label?:string, placeholder?:string, text:string, clear?:boolean }` | `{ ok, scope, completion, postAction }` | `POST /snapshot/fill` or `/find/fill`; existing target resolution and `humanizedType`/trusted input. Never expose saved credentials or form-memory behavior. |
| `localhost_verify` | Make one concise post-action assertion instead of asking OpenCode to compose raw inspection calls. | `{ tabId?:string, assertion:"text"|"element"|"no_console_errors"|"request", text?:string, locator?:{role?:string,text?:string,label?:string}, request?:{url:string,status?:number}, timeoutMs?:number }` (default 2,000; hard cap 10,000) | `{ ok, scope, passed, assertion, evidence?:{match?,count?,status?,errors?} }` | Compose bounded `/snapshot` or `/snapshot/text`, `/devtools/console/errors`, and `/network/log` through the adapter; each underlying operation reauthorizes live origin. No arbitrary selector/JS assertion. |

The adapter may internally call the authenticated HTTP API using the existing
`src/mcp/api-client.ts:apiCall`; it must not call managers directly or duplicate
input, target resolution, scanner, or policy logic. `tabId` should be explicit
for background work; active-tab fallback is convenience only.

### Adapter/server decision

Implement a new curated registration module (for example
`src/mcp/register-curated.ts`) and a small tool module under
`src/mcp/tools/curated/`. Reuse the existing Streamable HTTP MCP transport and
the existing stdio entrypoint infrastructure, but give OpenCode a curated
registration path that calls only these 12 registrations. Keep
`registerAllTools` available for backward compatibility and explicit legacy
use; it must not be the default OpenCode server. Do not add a second HTTP
server, browser protocol, WebSocket automation layer, or manager graph.

The registration layer owns names, schemas, descriptions, output shaping, and
hard bounds. HTTP routes/managers remain the execution authority. If a new
route is unavoidable for `localhost_verify`, it must be a shared bounded route
with the same `resolveRequestedTab` → live guard sequence, not an MCP-only
browser path.

### Token-efficiency defaults

- Return structured JSON, not stringified nested JSON.
- Default to active/explicit one-tab scope, compact interactive snapshots,
  visible text capped at 1,000 words, 20 console/network records, and
  failed-only network summaries.
- Support `sinceId`/bounded pagination where the underlying inspector supports
  it; otherwise return a truncation marker and avoid silent loss.
- Exclude HTML, raw DOM, raw CDP, headers, cookies, bodies, HAR, storage,
  screenshots, and source maps unless a future separately approved tool adds
  them. Screenshots are returned only on direct request.
- Descriptions must tell the model when to choose each tool (snapshot before
  interaction; diagnose after failed load/action; verify after mutation).

### Security and scanner boundaries

Every page operation follows exactly:
`resolve target → obtain live top-level URL → classifyOrigin → authorize
capability → execute`. Use `resolveRequestedTab`, `getActiveWC`/
`getSessionWC`, `resolveEffectiveTabTarget`, and
`buildInteractionScope` rather than new target logic. The shared
`authorizePageOperation` and `authorizeAgentNavigation` are the sole LOCAL
gate. Missing/destroyed contents, unknown URLs, redirects, popups, and
LOCAL→REMOTE transitions fail closed; REMOTE→LOCAL may become eligible only
after a fresh check.

REMOTE denial applies to discoverable page reads, snapshots, screenshots,
console/network diagnostics, navigation, click, type, and verification. It is
independent of Content Policy media blocking. Scanner warnings and hard blocks
from content/snapshot reads must remain explicit in the response; never flatten
them into ordinary text or retry around a block. No OpenCode-specific bypass,
trust grant, injection override, raw JS, or Electron/Node bridge is permitted.

The HTTP/MCP service remains authenticated with the local Bearer token, binds
to `127.0.0.1` only, and retains strict CORS. The existing default
`0.0.0.0` mismatch in `src/api/server.ts:start` is a release blocker: correct
or explicitly gate it before enabling the curated interface. Credentials remain
invisible to page JS and no data is uploaded automatically.

### Minimal OpenCode configuration

Recommend documenting one named `local-host` MCP server pointing to the
curated Local Host MCP transport (command or local Streamable HTTP URL), with
only `localhost_*` tools enabled and the inherited tool namespace disabled.
The exact OpenCode schema, command name, and whether stdio or Streamable HTTP
is the supported client path are **deferred** pending validation against the
target OpenCode release. Do not commit a guessed config that could silently
enable all tools. Ship an example with placeholders for the local endpoint and
token acquisition mechanism, never a token value, plus permission guidance.

## Constraints and risks

- **Confirmed policy constraint:** cached tab URLs are not authorization; test
  live navigation revocation and destroyed webContents.
- **Confirmed exposure risk:** loopback binding and Bearer auth are mandatory;
  no rollout before the `0.0.0.0` default is resolved.
- **Confirmed injection risk:** scanner stop-signals must survive adapter output
  shaping for page and snapshot reads.
- **Assumed OpenCode schema:** treat config generation as documentation work
  behind a compatibility check, not a core interface dependency.
- **Discovery risk:** `/active-tab/context` currently performs best-effort page
  JS without a policy precheck. Use it for metadata only, or add the shared
  guard/filter before exposing any excerpt.
- **Compatibility risk:** retain inherited full MCP registration for explicit
  legacy consumers, but test that the curated entrypoint cannot accidentally
  register it.
- **Rollback:** disable/remove the curated registration and OpenCode example;
  leave existing API/routes and legacy MCP behavior intact. If policy or
  binding changes are bundled, revert those independently and re-run denial and
  loopback tests.

## Ordered implementation

1. **Lock boundary and transport:** resolve loopback binding in
   `src/api/server.ts:start`; define curated registration entrypoint without
   changing `registerAllTools` or manager dependencies. Confirm the supported
   OpenCode transport/schema before documenting exact config.
2. **Add adapter contracts:** create curated tool schemas/descriptions and
   bounded output helpers in `src/mcp/register-curated.ts` and
   `src/mcp/tools/curated/*`, reusing `src/mcp/api-client.ts:apiCall`.
3. **Wire discovery and navigation:** map the first four tools to
   `src/api/routes/misc.ts`, `tabs.ts`, and `browser.ts`; preserve
   `TabManager` and `authorizeAgentNavigation` behavior.
4. **Wire reads and diagnostics:** map page/snapshot/screenshot/console/network
   tools to `content.ts`, `snapshots.ts`, `browser.ts`, `devtools.ts`, and
   `network.ts`; preserve `wrapWithSecurityContext` and bounded fields.
5. **Wire interaction and verification:** use existing snapshot/find routes and
   trusted humanized input. Implement `localhost_verify` as a bounded shared
   composition or route only if composition cannot provide a stable contract.
6. **Expose only curated OpenCode path:** add explicit server selection/config
   docs and permissions; verify no default path invokes `registerAllTools`.
7. **Validate, then rollout:** run focused tests, typecheck/lint, full verify,
   local workflow smoke test, and OpenCode compatibility check. Phase 2 remains
   untouched.

## Tests and acceptance

- Registration tests using `src/mcp/tests/mcp-test-helper.ts` prove exactly the
  12 curated names, schemas, descriptions, bounds, structured outputs, and no
  inherited registration.
- Adapter contract tests mock `apiCall` and assert concise shaping, truncation,
  `sinceId`, scanner warning/block preservation, and no headers/bodies/raw CDP.
- HTTP integration tests cover every tool on LOCAL and every page-level tool on
  REMOTE, missing/destroyed targets, stale cached URLs, redirect/pop-up/auth
  transitions, and LOCAL→REMOTE revocation. Reuse `src/api/tests/helpers.ts`
  and the existing policy suite patterns.
- Route/manager regression suites remain green for browser, content, snapshots,
  devtools, network, and tabs; no manager imports the adapter.
- Security acceptance: API listens only on `127.0.0.1`, Bearer auth remains
  required, strict CORS remains active, and no page receives credentials or
  Node/Electron access.
- Workflow acceptance: OpenCode can perform edit → inspect localhost →
  diagnose → click/type → verify with bounded output; the same request against
  a REMOTE page returns structured denial; scanner blocks halt observation.
- Run `npx tsc --noEmit`, focused Vitest suites, `npm run lint`, `npm run
  verify`, and a controlled `npm start`/smoke check before release.

## Rollout, rollback, and human decision

Roll out behind an explicit curated-server selection or feature flag, first to
the local developer workflow, then document the validated OpenCode config.
Monitor only local test outcomes and denial/error rates; do not add telemetry.
Rollback is removal/disablement of the curated entrypoint/config and, if
needed, revert the loopback fix separately; do not broaden the tool allowlist
to recover functionality.

**Explicit human confirmation required before Phase 2 implementation:**
confirm the target OpenCode release/config schema and preferred transport
(stdio versus Streamable HTTP), and confirm that correcting the API default to
loopback is required for this rollout. Until confirmed, these remain the two
implementation-shaping deferred decisions; no Phase 2 work should start.
