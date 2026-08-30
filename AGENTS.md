# AGENTS.md — Local Host (fork of Tandem Browser)

> Compact agent guide. Every line here is something an agent would miss without help.
> Product vision: `PROJECT.md` + `context/PROJECT.md`. System wiring: `ARCHITECTURE.md` + `context/ARCHITECTURE.md`. Fork rules: `context/TANDEM-TO-LOCAL-HOST.md`.

## Project

- **This repo is `local-host`** (`GloBoiVic/local-host`, `local-host@1.11.4`) — a fork of `hydro13/tandem-browser`. Upstream `README.md` still says "Tandem Browser"; the code is authoritative.
- **Stack:** Electron 41 + TypeScript (strict) + Express on `127.0.0.1:8765` + MCP server (270 tools) + Vitest (v8 coverage). Node >=20.
- **Version + tool count are enforced** by `scripts/check-consistency.js` (run via `npm run verify`). It checks `package.json`, `package-lock.json`, `README.md`, `PROJECT.md`, `docs/index.html`, etc. Trust `src/mcp/tools/` (grep `server.tool(`) and `src/registry.ts` over prose counts.
- **Entry points:** `src/main.ts` → `src/bootstrap/` → `src/registry.ts` (46 managers). API: `src/api/routes/` (19 files) + `src/api/server.ts`. MCP: `src/mcp/tools/` (32 files) + `src/mcp/server.ts`. Shell: `shell/index.html` + `shell/js/` + `shell/css/`. Preload sandbox bridged via `src/preload/` + `src/shared/ipc-channels.ts`.

## Commands

```bash
npm start                  # ONLY launcher — compiles, clears quarantine, kills stale port holder, clears SW cache, starts Electron
npm run verify             # CI gate: compile + lint + test + check-consistency  (must be green before PR)
npx tsc --noEmit           # typecheck (strict, no any without justification)
npm run lint               # eslint src/ shell/  (config: eslint.config.mjs)
npm test                   # vitest run — all tests
npx vitest run src/<domain>/tests/<file>.test.ts   # single file
npm run test:security      # vitest run src/security/tests/
npm run test:extensions    # vitest run src/extensions/tests/
npx vitest run --coverage  # v8 coverage (excludes Electron-only dirs — see vitest.config.ts)
npm run smoke:startup      # boots app + polls http://127.0.0.1:8765/status (CI runs on macos + windows)
node scripts/check-consistency.js --fix  # auto-fix version/tool-count drift
```

- `npm start` === `node scripts/start.js`. Never run `electron .` or `npm run dev` directly — you skip quarantine + port cleanup + SW cache logic.
- **macOS quarantine:** `scripts/start.js` runs `xattr -cr node_modules/electron/dist/Electron.app` on darwin. After any `npm install` that re-downloads Electron, that step is required or Gatekeeper SIGKILLs in ~4s.
- Port resolution order: `LOCAL_HOST_API_PORT` env → `~/.local-host/api-port` → `~/.local-host/config.json:general.apiPort` → `8765`. `TANDEM_API_PORT` / `~/.tandem/*` are dead — no fallback.

## Architecture (what filenames don't tell you)

- **Three layers** (see `ARCHITECTURE.md` diagram): `src/` (main, all logic) → `shell/` (renderer, via `contextBridge` only) → `webview` (Chromium, `persist:tandem`). AI lives in layers 1-2, never injected into layer 3. Interaction is `webContents.sendInputEvent()` (trusted OS input) + minimal `executeJavaScript()` from main — not `el.click()`/canvas in the page.
- **Managers never import each other.** Dependencies via constructor/setter injection + `ManagerRegistry` as `RouteContext` (`ctx.manager`). Add a manager: `src/<domain>/manager.ts` → type in `src/registry.ts` → instantiate in `src/bootstrap/` → cleanup on `will-quit`. Add a route: `src/api/routes/<domain>.ts:registerXRoutes(router, ctx)` → register in `src/api/server.ts`. Add MCP tools: `src/mcp/tools/<domain>.ts` → `src/mcp/server.ts` — reuse same manager methods as HTTP.
- **State on disk** via `tandemDir()` adapter (name is legacy). Actual roots: `~/.local-host` (mac/linux) and `%APPDATA%\Local Host` (win) — see `src/platform/paths/index.ts:localHostRoot()`. `persist:tandem` is the *internal Chromium partition name* only; isolation is via distinct `userData` roots (`.../Local Host/Partitions/tandem`), not the partition string.
- **Tests live next to code:** `src/<domain>/tests/*.test.ts`, API tests `src/api/tests/routes/`, MCP tests `src/mcp/tests/`. `src/api/tests/setup.ts` patches supertest for IPv4. Mock `electron` + `fs/promises` for manager tests; test the same public methods routes/MCP call.
- **Generated/bundled:** `npm run compile` = `tsc` + `npm run bundle:preload` (esbuild bundles `dist/preload/index.js` for `sandbox:true`). Don't edit `dist/`.

## Fork Gotchas (Phase 0 identity — easy to regress)

- **Data dirs are `.local-host` / `Local Host`, not `.tandem`.** `src/platform/paths/index.ts` forbids fallback (`PRODUCT_DATA_DIR='Local Host'`, `LOCAL_HOST_DATA_DIR='.local-host'`). `scripts/start.js:tandemDataDir()` and `src/platform/native-messaging/` mirror to `.../Local Host/NativeMessagingHosts`. If you add a path, wire it through `PathsAdapter` — never hardcode `~/.tandem` or `Tandem Browser`.
- **Env var is `LOCAL_HOST_API_PORT`.** Old `TANDEM_API_PORT` is gone. `src/config/io.ts` + `src/config/api-endpoints.ts` read only the new var.
- **Updater is disabled** via `createUnsupportedUpdaterAdapter` + `build.publish:null` in `package.json`. `dev.local-host.browser` is the dev bundle ID; final public ID is deferred.
- **`context/` is authority** for LOCAL/REMOTE, trust, and transformation sequence (classify origin → agent enforcement → media restriction). Don't redefine LOCAL/REMOTE outside `context/CONTENT-POLICY.md` + `context/AGENT-POLICY.md`.

## Constraints Agents Miss

- **Stealth — hide the AI, not the hardware.** Scrub `webdriver`/`window.process`/`window.require`/Electron UA/`window.chrome` (see `src/stealth/manager.ts`); leave canvas/WebGL/audio/screen/CPU/fonts/timing real. Never add fingerprint spoofing — it was removed deliberately (`TODO.md` Stealth section). All input via `sendInputEvent` + `src/input/humanized.ts` (Gaussian offset, hesitation, Bézier trajectory from `~/.local-host/behavior/profile.json`). Humanization learns passively via main-process events, never `MutationObserver` in the page.
- **Platform adapters, not branches.** No new `process.platform` in shared code — use `src/platform/` adapters. Don't put Unix shell syntax in `package.json` scripts; route through `scripts/start.js` or Node helpers. macOS Apple Silicon is the protected baseline; Windows 11 x64 is active target behind adapters.
- **Security bindings:** `nodeIntegration:false`, `contextIsolation:true`, webview `partition:'persist:tandem'`, API binds `127.0.0.1` only, strict CORS, shell never calls Node directly. Posture-weakening routes (`/security/guardian/mode`, `/security/domains/:domain/trust`, `/security/outbound/whitelist`, `/security/injection-override`) require Wingman-panel approval. See `src/security/guardian.ts:getGatekeeperFallbackAction()`.
- **Chat:** Wingman Chat uses direct WebSocket to OpenClaw gateway `ws://127.0.0.1:18789` via `shell/chat/openclaw-backend.js` (`ocChat`). Don't reintroduce cron polling or iframe/webview token injection — they were tried and removed.
- **Docs vs code:** when they disagree, code wins — fix the doc in the same change. Check `TODO.md` only for your task's section.

## Workflow

1. **Orient:** your `TODO.md` slice + `ARCHITECTURE.md` + `context/TANDEM-TO-LOCAL-HOST.md` KEEP/MODIFY/REMOVE classification. Check `docs/plans/` + `docs/implementations/` if a design doc exists.
2. **Explore blast radius:** the manager + its tests + wiring (`src/registry.ts`, `src/bootstrap/`) + callers (API routes, MCP tools).
3. **Change → `npx tsc --noEmit` → `npx vitest run` → `npm start` + manual check → `curl` new endpoints → `npm run verify`.**
4. **Branch + PR** (no direct `main` push unless Robin asks). Commit style: `feat:` (minor bump), `fix:` (patch), `chore:/docs:/refactor:/test:` (no bump). Example: `feat: tab groups (tabs)`. Keep `CHANGELOG.md` + `package.json` version in sync; `check-consistency` enforces it.
5. **English only** for repo content (code, docs, commits, handoffs); replies to Robin may be Dutch.

## References

- `CLAUDE.md` → points here. `CONTRIBUTING.md` for contributor flow. `SECURITY.md` (8 layers). `src/registry.ts` for manager list. `scripts/check-consistency.js` for enforced counts.
