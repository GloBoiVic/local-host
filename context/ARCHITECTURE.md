# Local Host — Architecture

## Model

Local Host is a Tandem fork. Reuse the Electron runtime, tab/webview architecture, sessions, API, MCP, observability, interaction, and security systems where appropriate.

## Components

1. Electron main process 2. inherited shell 3. `webContents`/webviews 4. manager system 5. local HTTP API 6. MCP 7. Origin Policy 8. Content Policy 9. Agent Policy 10. curated agent adapter 11. local persistence

## Policy Flow

```
Current top-level URL → Origin Policy → LOCAL (full rendering + agent) | REMOTE (content policy + no agent)
```

Media and agent enforcement must consume the single shared Origin Policy (`classifyOrigin(url): "local"|"remote"`). Do not duplicate localhost detection.

## Inherited Infrastructure

Keep Electron/tab/session/MCP/API implementations initially; do not migrate runtime, webview→WebContentsView, or session architecture without a concrete blocker. Preserve session isolation primitives (default `persist:tandem`, messenger/no-touch partitions) as policy integration points.

## Origin Policy

One authoritative classifier. All capability decisions derive from the current top-level URL (see `SECURITY.md` for per-operation validation).

## Media Policy

Integrate at Tandem's centralized request/network path (`src/network/dispatcher.ts`):

1. resolve browsing context → 2. classify origin → 3. bypass for LOCAL → 4. block prohibited REMOTE media (allow SVG) → 5. record metrics

Media policy stays separate from security.

## Agent Policy

Reuse accessibility snapshots, refs, DOM/console/network/screenshots, CDP, and trusted input. Add a curated adapter over managers, scoped to `discover / observe / diagnose / interact / verify`, with origin-aware authorization at a shared execution boundary (see `AGENT-POLICY.md`).

OpenCode is the V1 reference harness; core managers must not depend on it.

## Agent Execution Boundary

```
Agent request → resolve target → read CURRENT top-level URL → Origin Policy → allow (LOCAL) / deny (REMOTE)
```

Trust revokes on LOCAL→REMOTE and may restore on REMOTE→LOCAL after revalidation (see `AGENT-POLICY.md`, `SECURITY.md`).

## Sessions and OAuth

Preserve Tandem's persistent session architecture; do not force a LOCAL/REMOTE partition split unless origin-based enforcement proves insufficient. Auth must stay functional (`localhost → remote IdP → localhost` temporarily denies agent access for the REMOTE leg).

## Shell

Progressively refocus existing shell on navigation, tabs, localhost visibility, blocked-media state, agent status, DevTools, and diagnostics. No full UI rewrite at fork.

## Persistence

Retain required browser persistence. Audit `~/.tandem/` and drop state tied only to removed features. No server database. See `TECH-STACK.md`.

## Runtime

Electron remains the V1 runtime. No Chromium fork, Tauri, alternative engine, or cloud backend without architectural approval.
