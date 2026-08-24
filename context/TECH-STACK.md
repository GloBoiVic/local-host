# Local Host — Technology Stack

## Strategy

Inherit Tandem's working stack. Do not replace it to match greenfield preferences.

## Platform Floor

- Required: macOS 13 Ventura Intel x64. Apple Silicon must remain viable.
- No dependencies or runtime requirements that silently eliminate this floor.

## Runtime and Language

- **Runtime:** Electron + Chromium (V1), `app.setName('Google Chrome')`.
- **Language:** TypeScript strict. Preserve Tandem manager architecture.

## Shell and Tabs

Preserve current shell (`shell/index.html` + `shell/js/*`) and webview tab implementation initially. Do not migrate to WebContentsView or introduce a React rewrite without concrete justification.

## Agent Interfaces

Preserve MCP, authenticated local HTTP API (`127.0.0.1`), and event/WebSocket infrastructure. Add a small curated developer adapter over managers: token-efficient, origin-enforcing, predictable names, OpenCode-friendly, harness-compatible (see `AGENT-POLICY.md`).

## Instrumentation

Reuse CDP, a11y snapshots, DOM/content extraction, console/network/HAR, screenshots, and trusted input.

## Persistence

Preserve browser-managed website state. Audit `~/.tandem/`; do not introduce PostgreSQL/Prisma/Redis/cloud DB or account system. No cloud sync.

## App Identity

Local Host needs its own app name, bundle identifier, data root, and release identity (see `ROADMAP.md` Phase 0).

## Licensing

Preserve Tandem MIT attribution; defer final Local Host licensing structure to Phase 4.

## Native Dependencies

Do not add native deps without clear need; remove those tied only to removed features.

## Testing

Preserve Tandem's Vitest stack. Required Local Host coverage:

- **Origin:** `localhost`, `*.localhost`, `127/8`, `::1`, deceptive localhost-like domains, private LAN
- **Media:** REMOTE raster/video/audio blocked & SVG allowed; LOCAL all allowed
- **Agent:** LOCAL read/interact allowed, REMOTE read/interact denied, navigation revokes/restores correctly
- **Adapter/OpenCode:** curated tools map correctly, outputs bounded, permissions distinguish families, no REMOTE bypass
- **Auth:** persistent sessions and LOCAL→REMOTE→LOCAL OAuth

## Build and Packaging

Preserve Tandem pipeline (`tsc` + `esbuild` preload, `electron-builder`). Initial target: macOS Ventura+ Intel x64; keep ARM64 viable.

## Explicitly Excluded (V1)

No Chromium fork, Tauri, Next.js/Python/FastAPI, Docker, cloud backend, embedded LLM, cloud auth, telemetry, or new DB stack.
