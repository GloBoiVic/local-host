# Validation Receipt — Packaged Developer Preview / OpenCode Local Interface

## Result

**PASS.** The packaged macOS developer preview and installed-launcher workflow
are validated. No Phase 2 work was started.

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
- `npm run build -- --mac dmg zip --x64` — **PASS**; the Intel x64 macOS artifact was built. Packaging is unsigned because no Developer ID identity is available.
- `release/mac/Local Host.app` — **PASS**; the packaged app exists and contains the executable `Resources/local-host-mcp`.
- Installed `/Applications/Local Host.app` launcher — **PASS**; invoking the installed launcher with stdin closed exits cleanly, and the installed app launches normally.
- `lsof` — **PASS** after normal installed-app launch; the API is listening on `127.0.0.1:8765`.
- OpenCode configuration — **PASS**; it points to the installed launcher and contains no token.

## Live curated smoke evidence

Run using OpenCode against the installed launcher, with the unrelated local app
at `http://localhost:4174`:

1. The curated server exposed exactly **12 tools**, all `localhost_*`; no
   inherited `tandem_*` tools were exposed.
2. **Discover** located the localhost tab and returned its stable tab scope.
3. **Snapshot** returned the interactive accessibility structure.
4. **Console/network diagnosis** returned bounded diagnostic evidence without
   headers, bodies, or other secret-bearing fields.
5. **Click** completed through the trusted interaction path.
6. **Type** completed through the trusted input path.
7. **Verify** returned the expected post-action assertion/evidence.
8. Attempting curated **open** with `https://example.com` was denied before navigation,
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
- The packaged artifact is an unsigned Intel x64 developer preview; no
  Developer ID identity was available. The smoke used the installed launcher
  and did not modify source, package, or OpenCode configuration during this
  validation. No Phase 2 work was started.

**Conclusion:** the packaged-launcher and installed daily-workflow receipts
close the packaged preview validation blocker. Only this owned `VALIDATION.md`
artifact was changed.
