# TASK-02 Adapter Receipt

## Result

Implemented the approved exactly-12 `localhost_*` stdio MCP adapters over the
authenticated Local Host HTTP API. The adapters preserve route authorization
and injection-scanner stop metadata, provide LOCAL-aware discovery without
returning REMOTE page content, and keep page, snapshot, console, and network
responses bounded. Network diagnostics deliberately omit headers, request
bodies, response bodies, HAR, and raw CDP. Verification is limited to text,
element, no-console-errors, and request checks; no arbitrary JavaScript or
generic assertion surface was added.

## REVIEW.md findings 2–7 addressed

- Discovery reports cached-origin eligibility as `unknown` and never uses it as
  an authorization claim; page routes remain responsible for live checks.
- Snapshots have a 12,000-character hard bound and explicit truncation marker.
- Contract tests cover all page-level adapters with simulated live REMOTE denial,
  oversized snapshots, and ambiguous target behavior.
- Click/type reject multiple locators; verification kinds are limited to `role`,
  `text`, `label`, and `placeholder`.
- Misleading `timeoutMs`, `sinceId`, and `clear` inputs were removed rather than
  pretending to honor unsupported route behavior.
- Network diagnostics retain only selected LOCAL request summaries and redact
  query strings; third-party/REMOTE requests are excluded.

## Final review fixes

- Added the smallest authenticated `/curated/discover-tabs` route. It uses each
  tab's live WebContents URL plus the existing `classifyOrigin` policy helper,
  so the adapter honors `includeRemote`, filters LOCAL by default, and never
  uses cached `Tab.url` for eligibility.
- Console diagnostics now expose only `{level, text, timestamp}` per entry.
- Request verification requires a localhost `request.url`, optionally an
  integer status, matches only LOCAL scoped requests, and returns bounded
  evidence; empty or unrelated requests cannot pass.
- Verification applies the same URL filtering and query redaction as network
  diagnostics.

## Changed files

- `src/mcp/tools/curated/index.ts`
- `src/mcp/register-curated.ts` (connects TASK-01 registrations to adapters)
- `src/mcp/tests/register-curated.test.ts`
- `dispatch/workstreams/opencode-local-interface/TASK-02-adapters.md`

## Validation

- `npx vitest run src/mcp/tests/register-curated.test.ts` — passed (7 tests)
- `npx tsc --noEmit` — passed
- Focused ESLint on curated adapter and contract-test files — passed

## Blockers

The Critical loopback-binding finding (1) remains outside this TASK-02 scope;
API/server foundation files were intentionally not modified. `ACTIVE.md` was
also absent from the supplied workstream root.
