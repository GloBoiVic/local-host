# R2 Security / Release Review — TASK-06/TASK-07 Packaged Developer Preview

## Verdict

**PASS — R2 blocker review closed.** Updated validation provides evidence for the
real macOS Intel x64 artifact, installed launcher, normal application startup,
authenticated loopback operation, and the complete curated OpenCode workflow.
No security or release blocker remains within this approved preview scope.
Phase 2 remains out of scope.

## Scope and layers

- Spec compliance: **PASS**.
- Task quality: **PASS** for source/package changes and release validation.
- Layer 1 — plan alignment: **PASS**. The launcher is separate, points only at
  the curated server, and does not alter the inherited server path.
- Layer 2 — system integrity: **PASS**. Token, endpoint, policy, CORS, and
  state/auth paths remain intact.
- Layer 3 — production readiness: **PASS** for the unsigned developer preview.

## Findings and disposition

| Severity | Finding | Disposition |
|---|---|---|
| Important — prior blocker | `TASK-06`/`TASK-07` previously lacked a real package/install check. `VALIDATION.md:19-22,54-57` now records `dmg zip --x64`, packaged `app.asar` and executable `Resources/local-host-mcp`, installed-launcher execution, and normal app launch. | **Closed — PASS.** |
| Important — prior blocker | `VALIDATION.md:25-40` now records OpenCode invoking the installed launcher: exactly 12 curated tools, discovery, snapshot, bounded console/network diagnosis, trusted click/type, verification, and structured REMOTE `origin_not_local` denial. | **Closed — PASS.** |

No Critical finding remains. The x64 ZIP layout independently records executable
mode for both the app binary and launcher. The unsigned status is expected for
this developer preview and is not a blocker for this scope.

## Positive security and release evidence

- `scripts/local-host-mcp:6-15` derives the executable from `Contents/Resources`,
  retains the strict executable check, sets `ELECTRON_RUN_AS_NODE=1`, and invokes
  only `app.asar/dist/mcp/curated-server.js`; no legacy path or invalid ASAR
  `-f` check is present.
- `package.json:96-100` maps the launcher through `extraResources`, while
  `build.files` packages `dist/**/*` and therefore the curated entrypoint.
- `VALIDATION.md:10-18` records typecheck, lint, tests, compile, full verify,
  curated stdio startup, and loopback enforcement.
- `VALIDATION.md:21-23` records installed launcher execution, normal app launch,
  `127.0.0.1:8765` binding, and token-free OpenCode configuration.
- Independent checks confirmed the x64 ZIP contains the app executable,
  `Resources/local-host-mcp`, and `Resources/app.asar`; the installed executable
  is Mach-O x86_64, the installed launcher exits cleanly, the existing
  `~/.local-host/api-token` authenticates `/status` with HTTP 200, and a normal
  installed-app launch binds `127.0.0.1:8765`.
- Curated registration remains an explicit 12-tool allowlist with no
  `registerAllTools` exposure; REMOTE denial and scanner stop-signals remain
  enforced by the shared policy boundary.

## Checks rerun by this review

- `sh -n scripts/local-host-mcp` and `test -x scripts/local-host-mcp` — **PASS**.
- Package assertion for `extraResources` and unchanged `dmg`/`zip` targets —
  **PASS**.
- Static launcher assertions for run-as-node, curated ASAR entrypoint, absent
  legacy path, and absent invalid ASAR check — **PASS**.
- `git diff --check` — **PASS**.

## Final decision

**PASS.** Prior blockers are closed by the updated receipts and review checks.
This approves only the reviewed unsigned macOS x64 developer-preview slice; it
does not approve remote/Tailscale exposure, inherited full-MCP exposure, or
Phase 2. No source, tests, OpenCode configuration, or other workstream artifact
was modified by this review; only this `REVIEW.md` was updated.
