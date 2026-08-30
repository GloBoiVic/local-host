# VALIDATION — Agent Tab Lifecycle

Status: PASS
Validated: 2026-08-30
Branch: `solo/agent-tab-lifecycle`
Base: `6fa3cabc73c4c9d20288667cd6cd05a7864e8dcf`

## Scope and evidence

Validation independently compared `PLAN.md`, all three BUILD receipts, the working diff, and repository constraints. The implementation stays within the approved scope:

- `localhost_interact_open` remains an explicit new-tab operation, defaults to `focus:false`, forwards optional `workspaceId`/`focus`, and preserves the returned tab handle.
- `localhost_interact_close` requires an explicit `tabId` and preserves the API's `{ ok: false }` not-found response; it does not infer an active tab or close by URL.
- Curated navigation, page reads, snapshots, screenshots, diagnostics, interactions, and verification send `X-Tab-Id` when a target is supplied. Repeated navigation therefore uses the existing tab and does not call `/tabs/open`.
- `tandem_research` captures and validates its opened tab ID, targets search navigation, page content, links, result navigation, result reads, and cleanup with that ID, and closes in a guarded `finally` after successful creation. Success and intermediate-failure paths preserve task/error behavior.
- Bootstrap operating rules, toolbox, and selection hints now describe open-once/navigate-many/close-temporary behavior. The shared metadata feeds the `/skill`, `/agent`, and `/agent/bootstrap` contracts without a separate generated-output edit.
- The diff's documentation changes are limited to the required 270-tool consistency updates and the active workstream state.

## Acceptance checks

| Check | Result | Evidence |
| --- | --- | --- |
| Curated registration and lifecycle | PASS | `register-curated.test.ts`: registration allowlist, non-focused open, workspace/focus forwarding, explicit close, unknown-tab response, and retained-ID targeting all pass. |
| Research targeting and cleanup | PASS | `window.test.ts`: success path scopes all four tab operations and failure path closes the owned tab with its explicit ID. |
| Bootstrap contract | PASS | `bootstrap.test.ts`: operating rules, `/tabs/close`, `X-Tab-Id` navigation guidance, manifest hints, and `/skill` text pass. |
| TypeScript | PASS | `npx tsc --noEmit` passed using installed Node v24.18.0. |
| Focused tests | PASS | 3 files, 33 tests passed. |
| Lint | PASS | `npm run lint` completed with 0 errors and 15 existing warnings in `src/api/routes/browser.ts`, outside this diff. |
| Tool/version consistency | PASS | `node scripts/check-consistency.js`: v1.11.4, 270 tools, all files consistent. |
| Full verification | PASS | `npm run verify`: compile/bundle passed; 157 files, 3,083 passed and 39 skipped; lint passed; consistency passed. |
| Patch hygiene | PASS | `git diff --check` passed. |

## Browser-visible validation

Local Host was not running (`localhost_discover_tabs` returned the documented “Start Local Host with `npm start`” response), so no live tab UI/manual flow was possible. This is an environment limitation only; automated route/MCP coverage and the full verification gate passed.

## Findings

No PRODUCT or REGRESSION findings.

### TOOLING-001 — Node tools absent from the default shell PATH

- **Impact:** Bare `node`, `npm`, and `npx` commands initially failed in the validation shell.
- **Disposition:** Non-blocking. Validation reran with `/Users/vike/.nvm/versions/node/v24.18.0/bin` explicitly added to `PATH`; all required checks passed.
- **Remediation packet:** Ensure the worker/CI shell exports a Node >=20 installation before dispatch, or provide the approved Node path in the validation harness. Re-run `node --version`, focused tests, and `npm run verify` without an inline PATH override.

### TOOLING-002 — Live Local Host unavailable

- **Impact:** Browser-visible curated open/navigate/read/close behavior could not be manually exercised.
- **Disposition:** Non-blocking validation limitation, not an implementation failure.
- **Remediation packet:** In an Electron-capable session, run `npm start`, confirm `/status`, then execute one curated flow: open once, retain `tabId`, navigate twice with that ID, inspect/verify, and close that ID; separately force a research intermediate failure and confirm the temporary tab is gone.

### TOOLING-003 — Existing lint warnings remain

- **Impact:** `npm run lint` reports 15 warnings for explicit `any` uses in `src/api/routes/browser.ts`; there are no lint errors and the file is outside this workstream diff.
- **Disposition:** Non-blocking pre-existing warning set.
- **Remediation packet:** Track the browser route typing cleanup separately; do not broaden this workstream's scope to alter unrelated code.

## Targeted remediation validation — 2026-08-30

**Status: PASS**

This section validates only the two remediation blockers recorded in `PLAN.md` and
the T001 remediation packet. No Electron app was started or rebuilt, and no broad
feature validation was run.

### Blocker checks

| Check | Result | Evidence |
| --- | --- | --- |
| `/navigate` honors `X-Tab-Id` | PASS | `browser.test.ts`: a header-selected background tab resolves its own WebContents, receives `loadURL`, is marked as the target, and does not call the active-WebContents path. |
| Body `tabId` compatibility | PASS | `browser.test.ts`: body-target navigation still focuses the requested tab before navigation; route inspection confirms body resolution remains enabled when no header target exists. |
| `X-Session` compatibility | PASS | `browser.test.ts`: non-default sessions still create a partitioned tab when absent and focus an existing partition tab when present. Header targeting takes precedence without falling back to the session/active path. |
| Unknown target and fail-closed behavior | PASS | `browser.test.ts`: unknown `X-Tab-Id` returns the existing 404 shape and does not touch the active tab; no active WebContents returns 500 without navigation. Route inspection confirms a present header target with unavailable WebContents returns before active fallback. |
| LOCAL HTTP(S) preliminary URL check | PASS | `browser.test.ts` and `policy.test.ts`: `http://localhost:...` navigation reaches the route and returns 200; `security.test.ts` confirms `localhost`, `*.localhost`, `127/8`, and `::1` pass only with `{ allowLocal: true }`. |
| Non-HTTP, private/invalid, and REMOTE denial | PASS | `browser.test.ts` rejects file/javascript/data/chrome/devtools/private-IP destinations before `loadURL`; `security.test.ts` covers malformed, private/link-local/loopback inputs; REMOTE `https://example.com` remains 403 with `origin_not_local` in route/policy tests. |

### Targeted checks run

| Check | Result | Evidence |
| --- | --- | --- |
| Focused Vitest | PASS | `src/api/tests/routes/browser.test.ts`, `src/api/tests/routes/policy.test.ts`, `src/utils/tests/security.test.ts`, and `src/mcp/tests/register-curated.test.ts`: 4 files and 150 tests passed. |
| TypeScript | PASS | `PATH="/Users/vike/.nvm/versions/node/v24.18.0/bin:$PATH" npx tsc --noEmit` exited successfully. |
| Targeted ESLint | PASS | Affected route/security/test files: 0 errors and 15 existing `no-explicit-any` warnings in `browser.ts`. |
| Diff hygiene | PASS | `git diff --check` exited successfully. |

### Findings / remediation packets

No PRODUCT or REGRESSION findings were identified in this targeted scope. The
existing Node-path and lint-warning tooling notes above remain non-blocking; no
additional remediation packet is required.
