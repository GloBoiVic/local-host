# Validation Receipt — TASK-05 API Listen Host / OpenCode Local Interface

## Result

**PASS.** TASK-05 is validated as a loopback-only migration. The current review
is R2 PASS, and no Phase 2 work was started.

## Receipts

- `npx tsc --noEmit` — **PASS**.
- `npm run lint -- --quiet` — **PASS** (no errors).
- `npx vitest run src/config/tests/config.test.ts src/api/tests/listen-host.test.ts src/api/tests/server-auth.test.ts src/mcp/tests/register-curated.test.ts src/api/tests/routes/policy.test.ts` — **PASS**, 5 files / 91 tests.
- `npx vitest run src/mcp/tests/register-curated.test.ts src/api/tests/routes/policy.test.ts src/api/tests/listen-host.test.ts src/api/tests/routes/browser.test.ts src/api/tests/routes/devtools.test.ts src/api/tests/routes/network.test.ts src/api/tests/routes/snapshots.test.ts src/policy/tests/guard.test.ts src/security/tests/prompt-injection-guard.test.ts` — **PASS**, 9 files / 398 tests.
- `npx vitest run src/mcp/tests/register-curated.test.ts src/api/tests/routes/misc.test.ts` — **PASS**, 190 passed / 1 skipped.
- `npm run compile` — **PASS**, including the preload bundle.
- `npm run verify` — **PASS** (reused exact receipt): 157 files / 3,073 passed / 39 skipped; consistency passed at `v1.11.4, 269 tools`. Existing lint warnings only; no errors.
- `npm run mcp:curated </dev/null` — **PASS**; curated stdio startup exited cleanly on closed stdin.
- `src/api/tests/listen-host.test.ts` — **PASS**; unset config resolves to `127.0.0.1`, explicit `0.0.0.0` is rejected, and an actual started server reports bound address `127.0.0.1`.
- `OPENCODE_CONFIG=docs/examples/opencode-local-host.json opencode debug config` — **PASS** on OpenCode 1.18.23; `local-host` resolves as a local MCP command with `localhost_*` permission. The example `cwd` is intentionally a placeholder.

## Live curated smoke evidence

Previously obtained against the curated interface and recorded here as the
workflow receipt for `http://localhost:4173`:

1. **Discovery** located the localhost tab and returned its stable tab scope.
2. **Snapshot** returned the interactive accessibility structure.
3. **Console/network diagnosis** returned bounded diagnostic evidence without
   headers, bodies, or other secret-bearing fields.
4. **Click** completed through the trusted interaction path.
5. **Type** completed through the trusted input path.
6. **Verify** returned the expected post-action assertion/evidence.
7. Attempting curated **open** with a REMOTE URL was denied before navigation,
   with structured policy code `origin_not_local`.

## Boundary checks and limitations

- Config load/update normalizes missing, legacy (`0.0.0.0`/`::`), external, and
  invalid hosts to `127.0.0.1`; already-normalized values remain idempotent.
- Runtime host resolution rejects every configured host other than
  `127.0.0.1`. Bearer authentication and strict CORS remain in place.
- Curated registration contains exactly the 12 `localhost_*` tools and does
  not import or call `registerAllTools`.
- Policy/scanner validation covers live LOCAL authorization, REMOTE and
  missing/destroyed fail-closed behavior, live-origin revocation, and scanner
  warning/block stop-signals. No raw JS/CDP/storage/cookie/script/style or
  network-mock tool is exposed.
- The live smoke evidence above was reused from the already-obtained browser
  run; this validation did not start a destructive Local Host process, modify
  user configuration/tokens, or run Phase 2. The example OpenCode `cwd` remains
  a placeholder and cross-platform runtime startup was not re-run here.

**Conclusion:** no TASK-05 blocker or introduced failure observed. Only this
owned `VALIDATION.md` artifact was changed.
