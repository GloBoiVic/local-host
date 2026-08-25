# TASK-05 — API listen-host normalization

## Status

PASS — implemented and targeted validation is green.

## Files changed

- `src/config/manager.ts`
  - Changed `DEFAULT_CONFIG.general.apiListenHost` to `127.0.0.1`.
  - Replaced the inverse `127.0.0.1` → `0.0.0.0` migration with one-way loopback normalization.
  - Missing, legacy (`0.0.0.0`/`::`), non-loopback, and invalid values normalize to `127.0.0.1`.
  - Normalized values from an existing config are persisted once during load; already-normalized values are not rewritten.
  - Runtime config normalization also keeps updates loopback-only.
- `src/api/server.ts`
  - Clarified that runtime host resolution is fail-closed and loopback-only; Bearer auth, strict CORS, and MCP registration are unchanged.
- `src/config/tests/config.test.ts`
  - Updated conflicting legacy/default expectations.
  - Added coverage for missing, legacy/external/invalid values, persistence, loopback preservation, and repeated idempotent loading.

The existing `src/api/tests/listen-host.test.ts` permanent bind-address test remains in place and passes, verifying the actual server binds to `127.0.0.1`.

## Validation receipts

- `npx vitest run src/config/tests/config.test.ts src/api/tests/listen-host.test.ts src/config/tests/api-endpoints.test.ts`
  - PASS: 3 files, 64 tests.
- `npx tsc --noEmit`
  - PASS.
- `npm run lint -- --quiet`
  - PASS.

## Concerns

- No Phase 2 files, OpenCode configuration, curated MCP files, or unrelated dispatch artifacts were changed by this task.
- The runtime resolver intentionally continues to reject a wider host if called directly; persisted configuration is normalized before normal startup, preserving a fail-closed defense in depth.
