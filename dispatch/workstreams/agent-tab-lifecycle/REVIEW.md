# REVIEW — Agent Tab Lifecycle

Status: PASS
Reviewed: 2026-08-30
Branch: `solo/agent-tab-lifecycle`
Base: `6fa3cabc73c4c9d20288667cd6cd05a7864e8dcf`

## Decision

PASS — no unresolved CRITICAL or IMPORTANT findings.

The implementation keeps `localhost_interact_open` as an explicit new-tab call to
`/tabs/open`; it does not add URL deduplication or implicit reuse. The returned tab
ID is preserved, curated target operations forward `X-Tab-Id`, and the explicit close
tool preserves the API's not-found result. Workspace/focus options use existing route
semantics. The existing API navigation/page guards remain the LOCAL-only enforcement
point; popup/new-window behavior and user tab APIs are untouched.

`tandem_research` now captures its opened tab ID, scopes navigation/read/link/close
calls to that tab, and closes it in a guarded `finally` for intermediate failures.
Bootstrap metadata and tests describe the open-once/navigate-many/close-temporary
contract. Ownership remains explicit-ID plus the documented prohibition on closing
tabs the agent did not create; no implicit active-tab ownership was introduced.

## Evidence

- Reviewed `PLAN.md`, all T001–T003 receipts, `VALIDATION.md`, repository guidance,
  relevant API/MCP code, tests, and the complete branch diff.
- `npm run verify`: passed — 157 files, 3,083 passed, 39 skipped; consistency passed
  at v1.11.4 / 270 tools.
- `git diff --check`: passed. Lint has only the documented 15 pre-existing warnings
  in `src/api/routes/browser.ts`.
- Live Electron/browser validation was unavailable in validation; automated coverage
  and the full verification gate passed.

## Findings

### MINOR-001 — Older current-facing docs retain stale MCP counts

`ARCHITECTURE.md` and `docs/INDEX.md` still say 236 tools (and other historical
documents contain older approximate counts), while the source of truth and enforced
docs now say 270. This predates the workstream and is excluded by
`check-consistency.js`, so it does not block this review, but it remains misleading
documentation.

Remediation: update current-facing architecture/index references to 270 or clearly
mark them historical; then rerun consistency checks.

### MINOR-002 — Failure coverage is narrower than the cleanup contract

The regression suite exercises cleanup after search navigation failure, but does not
explicitly inject `/page-content` or `/links` failure, nor a malformed open response.
The implementation's `finally` covers normal post-open failures; this is a test-depth
gap rather than an observed regression.

Remediation: add focused cases for content/link failures and document the expected
behavior when `/tabs/open` returns no usable tab ID.

## Targeted remediation rereview — 2026-08-30

### Decision

PASS — both T001 remediation blockers are resolved with no unresolved CRITICAL,
IMPORTANT, or MINOR finding in this targeted scope.

### Scope and evidence

This rereview covers only explicit `X-Tab-Id` targeting for `POST /navigate` and
the LOCAL URL preliminary-check/authorization seam. The remediation diff, T001
completion receipt, targeted validation section, affected tests, and
`CONTENT-POLICY.md`/`AGENT-POLICY.md` were inspected. The broader tab lifecycle,
documentation, popup behavior, and historical findings were not rereviewed.

- `resolveRequestedTab()` gives the header precedence, rejects an unknown header
  target with the existing 404 response, and the route resolves that tab's
  WebContents directly without active-tab fallback or focus. Body `tabId` and
  non-default `X-Session` compatibility remain conditional fallback paths.
- `isSafeNavigationUrl(url, { allowLocal: true })` still requires HTTP(S), admits
  only hosts recognized by the shared LOCAL classifier, and leaves REMOTE
  authorization to `authorizeAgentNavigation()`. Unsafe schemes/private
  non-LOCAL hosts remain precheck failures; public REMOTE URLs remain 403 with
  `origin_not_local`.
- Affected route, policy, utility, and curated-contract tests pass; no policy
  authority was expanded beyond the existing LOCAL classifier and navigation
  guard.

### Checks

- Focused Vitest: 4 files, 150 tests passed (`browser.test.ts`, `policy.test.ts`,
  `security.test.ts`, `register-curated.test.ts`).
- TypeScript: `npx tsc --noEmit` passed.
- Targeted ESLint: 0 errors; 15 existing `no-explicit-any` warnings in
  `browser.ts`.
- `git diff --check` passed.

### Findings / remediation packets

None. No CRITICAL, IMPORTANT, or MINOR finding was identified in the two
reviewed seams, so no remediation packet is required.
