# T001 — Curated MCP Tab Lifecycle

Status: DONE

## Goal

Make the curated OpenCode-facing MCP surface support an explicit agent tab lifecycle without changing the underlying meaning of `POST /tabs/open`.

## Planned changes

- Update `localhost_interact_open` in `src/mcp/tools/curated/index.ts` to accept optional `workspaceId` and `focus` (with an agent-safe non-focused default), pass only supported values to `/tabs/open`, and preserve the returned tab handle.
- Add an explicit `localhost_interact_close` operation by `tabId`.
- Keep all target-sensitive operations using `tabHeaders(tabId)`.

## Constraints

- Do not add a second tab-reuse interpretation to `localhost_interact_open`.
- Preserve authenticated API routing and existing LOCAL-only enforcement.
- Do not close by URL, active tab, or implicit ownership.

## Checks

- Implementation must preserve the existing curated MCP contract shape except for the approved lifecycle additions.
- Targeted TypeScript and lint checks.

## Completion receipt

- Files changed: `src/mcp/tools/curated/index.ts`, `src/mcp/tests/register-curated.test.ts`, and this task receipt.
- Implementation: curated open remains an explicit new-tab operation, defaults to `focus: false`, accepts optional `workspaceId`/`focus`, forwards supported fields, and preserves the API tab handle; curated close targets only an explicit `tabId`.
- Checks: focused MCP tests (`register-curated.test.ts`, `tabs.test.ts`: 27 passed); `npx tsc --noEmit` (passed); targeted ESLint (passed). Node 20 could not load the installed Vitest ESM dependency; checks passed with Node 24.18.0.
- Concerns: none within T001 scope.

## Targeted remediation packet

- Classification: PRODUCT
- Trigger: live check showed that the curated adapter sends `X-Tab-Id`, while `/navigate` reads only `req.body.tabId`; with curated open defaulting to `focus:false`, navigation can land on the active user tab instead of the returned agent tab.
- Required fix: make `/navigate` resolve the explicit `X-Tab-Id` target with existing body/session compatibility, and preserve not-found/fail-closed behavior.
- Second blocker: the preliminary `isSafeNavigationUrl()` check rejects `localhost` before `authorizeAgentNavigation()` can allow the LOCAL origin. Permit policy-approved LOCAL HTTP(S) navigation without weakening non-HTTP or REMOTE rejection.
- Affected files/seams: `src/api/routes/browser.ts`, `src/utils/security.ts`, focused browser/security tests, and curated navigation contract coverage.
- Invalidated evidence: live navigation behavior and the existing targeted navigation acceptance claim.
- Required revalidation: targeted route/security/curated tests and a targeted rereview of only these changes; no broad feature rereview unless the fix materially expands policy authority.

## Targeted remediation completion receipt

- Status: DONE
- Files changed: `src/api/routes/browser.ts`, `src/utils/security.ts`, `src/api/tests/routes/browser.test.ts`, `src/api/tests/routes/policy.test.ts`, `src/utils/tests/security.test.ts`, and this task receipt.
- Implementation: `/navigate` now honors `X-Tab-Id` through explicit tab/WebContents resolution, returns the existing 404 shape for unknown header/body targets, preserves body-tab focus and non-default `X-Session` behavior, and fails closed when target WebContents is unavailable. The URL precheck explicitly permits policy-approved LOCAL HTTP(S) hosts for this agent route while retaining non-HTTP/private-host rejection and the existing REMOTE authorization gate.
- Checks: focused Vitest route/security suites (`browser.test.ts`, `policy.test.ts`, `security.test.ts`: 138 passed); curated contract suite (`register-curated.test.ts`: 12 passed); `npx tsc --noEmit` passed; targeted ESLint passed with pre-existing `no-explicit-any` warnings in `browser.ts`; `git diff --check` passed.
- Concerns: no concerns within the remediation scope. Checks used Node 24.18.0 via the repository's installed toolchain because `npx` is not on the shell PATH by default; no packaged Electron app was started or rebuilt.
