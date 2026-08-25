# R2 Security Review — TASK-05 API Listen Host

## Verdict

**PASS — no blocker remains for the approved loopback API host migration.**
The reviewed changes enforce loopback at defaults, configuration load/update,
and the actual listener, while retaining the existing authentication and CORS
boundary. The curated interface remains a separate 12-tool allowlist. No Phase
2 implementation is present in the reviewed scope.

## Evidence reviewed

- `src/config/manager.ts:137-151,331-366,400-425`: default is
  `127.0.0.1`; missing, legacy (`0.0.0.0`/`::`), external, and invalid values
  converge one-way to loopback. Existing non-loopback config is rewritten once
  during load; already-normalized config is not rewritten. Runtime updates are
  normalized as well.
- `src/api/server.ts:136-144,635-653`: runtime resolution fails closed for
  any configured host other than `127.0.0.1`, and `start()` passes the resolved
  host to `app.listen`. The bootstrap endpoint uses the actual bound port.
- `src/api/server.ts:162-213`: existing Bearer-token authorization middleware
  remains in the API path; strict CORS allows only no-origin/file origins and
  installed extension origins, rejecting other origins.
- `src/config/tests/config.test.ts:294-340`: covers missing, legacy,
  external, invalid, persistence, loopback preservation, and repeated-load
  idempotence.
- `src/api/tests/listen-host.test.ts:5-27`: verifies default resolution,
  explicit wider-host rejection, and the actual server address
  `127.0.0.1`.
- `src/mcp/tests/register-curated.test.ts:17-36`: verifies exactly the 12
  `localhost_*` registrations. `src/mcp/register-curated.ts` imports no
  `registerAllTools`; legacy registration remains separate.
- `dispatch/workstreams/opencode-local-interface/VALIDATION.md:9-28` records
  the full validation receipt, including 3,073 passing tests, compile, curated
  stdio startup, OpenCode config resolution, loopback rejection/actual-address
  checks, Bearer/CORS and policy/scanner checks.

## Findings

| Severity | Finding | Disposition |
|---|---|---|
| None | No security finding remains within TASK-05 and the approved curated-surface preservation check. | Closed / PASS |

## Validation receipts from this review

- `npx vitest run src/config/tests/config.test.ts src/api/tests/listen-host.test.ts src/api/tests/server-auth.test.ts src/mcp/tests/register-curated.test.ts` — **PASS**, 4 files / 76 tests.
- `npx tsc --noEmit` — **PASS**.
- `npm run lint -- --quiet` — **PASS**.
- Final workstream receipt: `npm run verify` — **PASS** (see
  `VALIDATION.md:11-16`).

## Scope guard

This review does not approve remote/Tailscale exposure, guessed OpenCode
configuration, inherited full-MCP exposure, or Phase 2 work. No source, test,
OpenCode configuration, or other dispatch artifact was modified by this
review.
