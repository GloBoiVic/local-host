# Tandem Baseline — Repository Context (2026-08-24)

> Grounded in `v1.11.4` (Electron 41.10.3, Node >=20). Verified on macOS Ventura 13.7.8 Intel x64.

## 1. Layer Model

Three processes, one app (`src/main.ts` → `dist/main.js`):

```
Layer 3: Webview (Chromium) — what sites see
Layer 2: Shell (Renderer)  — shell/index.html + shell/js/* + shell/css/*
Layer 1: Main Process (Node) — managers, Express API, MCP stdio, security, stealth
  ↕ MCP (stdio) / HTTP (127.0.0.1:8765) / WS → Agent
```

Invariant: agent never injects into Layer 3; interaction via `webContents.sendInputEvent()` (`isTrusted===true`), reading via minimal `executeJavaScript()`, screenshots via `webContents.capturePage()`.

## 2. Source Tree

```
src/main.ts, registry.ts, bootstrap/runtime.ts, bootstrap/tab-session.ts, preload.ts
src/api/server.ts + src/api/routes/* (19 route files, Express, 127.0.0.1 only)
src/mcp/server.ts + src/mcp/tools/* (35 files, ~257 tools)
src/security/* (8-layer shield)
src/stealth/manager.ts (hide Electron only; real HW fingerprint preserved)
src/tabs, sidebar, workspaces, sessions, snapshot, input, etc.
shell/ (tab bar, sidebar, Wingman, draw canvas, newtab/settings/about)
cli/ (@hydro13/tandem-cli)  scripts/start.js  scripts/check-consistency.js
```

**Managers:** 46 in `src/registry.ts`. Lifecycle: `constructor → init() → public methods → setSyncManager? → cleanup()`. No manager imports another; wiring via `ManagerRegistry` (`RouteContext`).

## 3. Runtime and Shell

- Electron 41.10.3, `app.setName('Google Chrome')`, `js-flags --max-old-space-size=4096`
- TypeScript 5.9 strict, CommonJS, `esbuild` bundles `dist/preload/index.js`
- Shell: `shell/index.html` frame + `shell/js/tabs.js`, `browser-tools.js`, `draw.js`, `window-chrome.js`, `shortcut-router.js`; pages `newtab/settings/about/bookmarks.html`
- IPC: `src/preload.ts` `contextBridge` + `src/shared/ipc-channels.ts` (`tandem:*`)

## 4. Tabs and Sessions

- One `BrowserWindow` with `<webview partition:persist:tandem>` per tab; `TabManager` tracks `Map<id, Tab>`. Messenger sidebars use `persist:telegram` … `persist:x`.
- `app.on('web-contents-created')` registers stealth, dispatcher, security, context menu, workspace assignment, `before-input-event` capture, `will-navigate`, `setWindowOpenHandler` (auth popups → `BrowserWindow`, others → new tab).
- Sessions: `persist:tandem` default; `SessionManager` supports `X-Session`/`X-Tab-Id` targeting; Cloudflare no-touch ephemeral partitions; `~/.tandem/Partitions`.

## 5. Navigation

- Shell `<webview>.loadURL` observed via `did-navigate/dom-ready/did-frame-navigate/will-navigate/will-redirect`.
- `TabManager.openTab/focusTab/closeTab/listTabs`
- `CloudflarePolicyManager` probes challenge selectors; `isAuthPopupUrl` allows real popup windows for OAuth.

## 6. Agent / API

- HTTP API: Express on `127.0.0.1:8765`, Bearer token at `~/.tandem/api-token`, 19 route files + 34 security routes.
- MCP: stdio, 35 modules (~257 tools) mirroring API.
- Tab targeting: active tab default, or `X-Tab-Id`/`X-Session`.
- Coordination: `TabLockManager`, `HandoffManager`, `TaskManager`, `PairingManager` (Tailscale).

## 7. Observability and Interaction

- Snapshot via CDP Accessibility + `@ref` map; content extraction via `executeJavaScript`+turndown; HAR via CDP Network/Fetch; `ScriptGuard`/`BehaviorMonitor`/`EventBurstAnalyzer`.
- Screenshots via `capturePage()`; draw overlay is shell canvas.
- Interaction via `sendInputEvent` (+ `src/input/humanized.ts` sampling `~/.tandem/behavior/profile.json`); no `el.click()` in page; keyboard/mouse via API and `shortcut-router.js`.

## 8. Storage

- Root: `~/.tandem/` (macOS/Linux) or `%APPDATA%/Tandem Browser`.
- Files: `api-token`, `api-port`, `config.json`, `sidebar-config.json`, `workspaces.json`, `bookmarks/`, `history/`, `sessions/`, `extensions/`, `passwords/` (AES-256-GCM), `form-memory/`, `site-memory/`, `behavior/` (JSONL+profile), `watches.json`, `security/blocklists/*`, `gatekeeper.secret`.

## 9. Security

- Isolation: `nodeIntegration:false`, `contextIsolation:true`, `sandbox:true`, `webviewTag:true`; `contextBridge` only.
- Binding: `127.0.0.1` only, strict CORS.
- Stealth: `navigator.webdriver=false`, remove `window.process/require`, ensure `window.chrome`; no canvas/WebGL/audio/font spoofing.
- 8 shields: NetworkShield (478k domains), OutboundGuard, ContentAnalyzer, ScriptGuard, BehaviorMonitor, Gatekeeper WS, EvolutionEngine, PromptInjectionGuard. Dispatcher priorities: Stealth (10) → CookieFix (10) → ShellApiAuth (55) → Guardian → Security layers.

## 10. Build / Run

```bash
npm install        # Electron dist + better-sqlite3 prebuilds + ffmpeg-static via install.js
npm run compile    # tsc + esbuild preload
npm start          # scripts/start.js: compile → xattr -cr → kill stale :8765 → clear SW cache → Electron
npm run verify     # compile + lint + test + check-consistency
npm test           # vitest (152 files, 3018 tests on this machine)
```

- Binary: `node_modules/electron/dist/Electron.app/Contents/MacOS/Electron` (`Mach-O x86_64`, `LSMinimumSystemVersion 12.0`).
- `xattr -cr` after every Electron download; `scripts/start.js` does it; `electron-rebuild -f -w better-sqlite3` postinstall.

## 11. Ventura Intel Findings

- Darwin 22.6.0 i5-7267U, Node 24: Electron x64 downloads/runs correctly; `better-sqlite3` prebuilds exist; `ffmpeg-static` fetch is the only network-dependent step; `src/platform` is arch-neutral (`process.platform` only); package `build.artifactName` uses `${arch}` so Intel `x64.{dmg,zip}` emits without code change.
- No code change beyond docs/capabilities label was needed to run; app launches and API responds (`GET /status 200`).

> Verified against `src/main.ts`, `src/registry.ts`, `src/bootstrap/*`, `src/api/server.ts`, `src/mcp/tools/*`, `src/security/*`, `src/platform/*`, `src/tabs/manager.ts`, `scripts/start.js`, `package.json`, live probes.
