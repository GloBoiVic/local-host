# Local Host — Security Model

## Goal

Arbitrary REMOTE content can load while powerful agent capabilities remain available only for LOCAL pages. Untrusted sites must not reach desktop or agent privilege.

## Boundary

```
REMOTE website → Chromium sandbox ✕ Electron/Node/OS → privileged services / agent interfaces
```

## REMOTE Is Untrusted

REMOTE pages must not receive: Node, raw Electron, filesystem/shell, arbitrary IPC, Local Host secrets or API/MCP credentials, privileged manager access, or agent observation/control.

## Renderer Hardening

Retain `nodeIntegration:false`, `contextIsolation:true`, `sandbox:true`, `webSecurity:true`. No weakening without architectural review.

## LOCAL Pages

LOCAL has full rendering and authorized agent tooling, but webpage JS still does not receive Node/Electron, arbitrary filesystem/OS access, or raw agent credentials.

## Authentication

User authentication is Chromium-managed. Local Host has no password manager in V1 — disable inherited vault/form-memory features after dependency analysis without breaking normal sessions (see `TANDEM-TO-LOCAL-HOST.md`).

## Permissions

REMOTE defaults to deny for camera, microphone, screen capture, geolocation, notifications, MIDI, Bluetooth, USB, serial, and HID unless deliberately supported.

## Navigation and Protocols

All navigation paths (address bar, links, redirects, popups, `_blank`, `window.open`, new tabs, auth windows) remain under Origin Policy. Do not auto-hand external schemes to the OS; fail closed or require explicit handling.

## Local API / MCP

Privileged and origin-gated:

- bind `127.0.0.1` only, strict CORS
- authenticated (Bearer token), credentials invisible to page JS
- target validation + current-origin revalidation per operation (see `AGENT-POLICY.md`)
- capability-scoped operations, no arbitrary Electron/OS execution

## Per-Operation Validation

Every privileged page operation: resolve target → read current top-level URL → classify via Origin Policy → authorize capability → execute only if allowed. LOCAL→REMOTE revokes observation/interaction immediately; pending privileged ops must fail safely; REMOTE→LOCAL may restore eligibility after revalidation.

## Media Policy Is Not Security

Image/video/audio blocking does not substitute for sandboxing. See `CONTENT-POLICY.md`.

## TLS, Downloads, Privacy

Use Chromium certificate validation; do not normalize ignoring cert errors. Explicit downloads are allowed but untrusted and never auto-executed. Local Host does not upload browsing or developer data; local observability may expose sensitive dev info but must not be auto-transmitted to any model provider (see `PROJECT.md`).

## Integration Constraints

- No special security bypass for OpenCode or any harness.
- Stay on supported Electron/Chromium releases compatible with macOS 13 Intel.
- Keep dependency surface conservative; never commit tokens, credentials, signing keys, or browser data.

## Open-Source Release Checklist

Before public release: security-reporting process, dependency scan, no secrets/user data, documented threat boundaries, preserved third-party license notices (see `ROADMAP.md`).
