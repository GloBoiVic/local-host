# TASK-01 Foundation Receipt

## Result

Implemented the OpenCode interface foundation only.

- API bind resolution now defaults to `127.0.0.1` when no host is configured.
- Explicit `apiListenHost` values remain unchanged.
- Added a separate stdio curated MCP entrypoint.
- Curated registration exposes exactly 12 `localhost_*` tool names and does not
  invoke or import `registerAllTools`.
- Curated handlers are compile-safe `NOT_IMPLEMENTED` placeholders for TASK-02;
  no browser automation or manager behavior was added.
- Legacy `src/mcp/server.ts` and HTTP MCP registration remain unchanged.

## Changed files

- `src/api/server.ts`
- `src/api/tests/listen-host.test.ts`
- `src/mcp/register-curated.ts`
- `src/mcp/curated-server.ts`
- `src/mcp/tests/register-curated.test.ts`
- `dispatch/workstreams/opencode-local-interface/TASK-01-foundation.md`

## Validation

- `npx tsc --noEmit` — passed
- `npx vitest run src/api/tests/listen-host.test.ts` — passed (2 tests)
- `npx vitest run src/mcp/tests/register-curated.test.ts` — passed (1 test)
- Focused ESLint on changed application/test files — passed

## Blockers

None for TASK-01. Tool behavior and adapter wiring remain intentionally
deferred to TASK-02. No OpenCode configuration file was modified.

## Review fix — Critical finding 1

- `resolveApiListenHost()` now fails closed unless the configured host is
  exactly `127.0.0.1`; an unset host still resolves to loopback.
- `TandemAPI.start()` therefore cannot expose the API on `0.0.0.0`, `::`, or
  another explicit address during curated rollout. Bearer authentication,
  CORS, and legacy MCP registration were preserved.
- Startup metadata now uses the actual bound port, allowing the focused
  ephemeral-port integration test to assert the real listening address.

Additional validation:

- `npx vitest run src/api/tests/listen-host.test.ts` — passed (3 tests),
  including actual listening on `127.0.0.1` and wider-host rejection.
- `npx vitest run src/mcp/tests/register-curated.test.ts` — passed (3 tests)
- `npx tsc --noEmit` — passed
- Focused ESLint on changed API files — passed
