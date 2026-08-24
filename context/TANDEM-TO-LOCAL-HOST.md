# Tandem → Local Host Transformation

## Purpose

Local Host is a fork of Tandem, not a greenfield browser. Tandem supplies the runtime, tabs/sessions, API/MCP, observability, interaction, and security plumbing. Local Host changes the trust model and product philosophy (see `PROJECT.md`, `PRINCIPLES.md`).

LOCAL and REMOTE are defined in `CONTENT-POLICY.md` and `AGENT-POLICY.md`. Do not redefine them here.

---

# 1. Transformation Rule

Before changing inherited code, classify each subsystem as **KEEP / MODIFY / REMOVE / DEFER**. Do not refactor merely because a greenfield design would differ; keep working implementations until they cause a concrete product, security, or maintenance problem.

---

# 2. KEEP

Keep without immediate change (see `TECH-STACK.md`, `ARCHITECTURE.md`):

- **Electron/Chromium runtime** — already validated on Ventura Intel.
- **Tab/webview architecture** — no migration to `WebContentsView`.
- **Session architecture** — shared partitions; no forced LOCAL/REMOTE split without proof that origin-based policy is insufficient. Auth/OAuth compatibility outranks purity.
- **MCP (~257 tools) + local HTTP API** (`127.0.0.1`, Bearer token, tab targeting) — do not rebuild.
- **Observability** — snapshots/`@ref`, content extraction, DOM/console/network/HAR, screenshots, CDP/DevTools, activity streams.
- **Interaction** — click/type/hover/keyboard/mouse/forms/scroll/navigation via existing `sendInputEvent` primitives.
- **Local API security** — loopback binding, tokens, IPC/sandbox/context isolation.
- **Local-first storage** — no account, cloud sync, or telemetry (see `SECURITY.md`).

---

# 3. MODIFY

## Origin Classification

Add one authoritative service (`classifyOrigin(url): "local"|"remote"`). All capability decisions consume it. LOCAL is `localhost`, `*.localhost`, `127.0.0.0/8`, `::1` only; private LAN addresses remain REMOTE for V1. See `ARCHITECTURE.md`.

## Remote Media Policy

Hook Tandem's `RequestDispatcher` to block REMOTE raster/video/audio, allow SVG, bypass LOCAL, and record blocked counts. No CSS/DOM/site-specific implementation. See `CONTENT-POLICY.md`.

## Agent Authorization

Most important change. Make MCP/API origin-aware at a shared execution boundary (not per-tool patches):

`resolve target → read current top-level URL → classify → deny unless permitted` (V1: LOCAL allowed, REMOTE denied). See `ARCHITECTURE.md`, `AGENT-POLICY.md`, `SECURITY.md`.

## Trust Revocation

Trust follows current origin. LOCAL→REMOTE revokes immediately and safely rejects pending privileged ops; REMOTE→LOCAL may restore after revalidation. Every privileged op revalidates.

## Browser UI

Refocus existing shell on tabs/navigation, localhost visibility, blocked-media state, agent status, DevTools, and diagnostics. No full rewrite; UI follows functional transformation.

## Storage

Audit `~/.tandem/` and retain only what the product justifies. Principles: data stays local, no cloud sync or telemetry, no auto-upload of DOM/network/screenshots, secrets protected.

## Security Shield

Keep useful layers but separate **security policy** from **media policy** — image blocking is not a security event (see `SECURITY.md`, `CONTENT-POLICY.md`).

---

# 4. REMOVE

Remove/disable only after dependency analysis; do not break normal website auth:

- **Password vault / form credential memory** — no built-in manager in V1.
- **Audio capture / transcription / voice browsing** — contradicts quiet-web and is unnecessary for localhost development.
- **General video recording** — screenshots remain; developer-specific recording may be reconsidered later.
- **Remote agent browsing** — agents must not operate arbitrary REMOTE pages.
- **Remote/Tailscale pairing** — V1 agents operate locally.

---

# 5. AUDIT BEFORE KEEPING OR REMOVING

- **Behavior profiling / humanization** — Explicit Phase 3 audit item. Do not remove before the audit; evaluate whether LOCAL testing needs impersonation and keep reliable input if profiling is dropped.
- **Stealth** — hide Electron/automation with real HW fingerprint preserved; audit whether anything beyond that is needed for human REMOTE browsing and simplify if not.
- **Extensions** — do not expand; audit for dependencies.
- **Sidebar integrations** (Gmail/Slack/Discord/Instagram etc.) — misaligned with developer scope; likely remove after audit.
- **Cloudflare-specific logic** — retain only if needed for human browsing compatibility, not for agent automation.

---

# 6. DEFER

Not in initial conversion: Local Host account/cloud sync, hosted AI/embedded LLM, remote autonomous browsing or pairing, Windows/Linux releases, engine or WebContentsView migration, extension-ecosystem redesign, password manager, ad/tracker blocking, advanced compatibility scoring, unsupported-site blocking, visual regression/CI/hosted automation, monetization.

---

# 7. Inherited Constraints

- **Auth:** Preserve Chromium-managed sessions, cookies, storage; `localhost → remote IdP → localhost` OAuth must work with agent access suspended on the REMOTE leg (see `SECURITY.md`).
- **Privacy:** No collection of URLs/history/DOM/screenshots/logs/cookies; Dev Bridge exposes local data only to a user-authorized agent (see `SECURITY.md`).
- **Open source:** Preserve Tandem MIT attribution; defer final Local Host licensing structure to Phase 4.
- **Intel Ventura:** Must remain buildable/usable on macOS 13 Intel x64 — no Apple-Silicon-only deps (see `TECH-STACK.md`).

---

# 8. Implementation Philosophy

Prefer `existing capability → central Local Host policy → reuse` over delete-and-rebuild. The test is: does it support the developer-first, local-first, quiet-web vision?

Sequence: (1) working Tandem baseline, (2) origin classification, (3) agent enforcement, (4) media restriction, (5) auth/navigation validation, (6) simplify conflicts, (7) refocus UI, (8) validate privacy/security, (9) package/release. Do not start with branding or UI redesign.

---

# 9. Success State

Fork is complete when LOCAL has full-fidelity rendering, deep observability/interaction, and verification workflows with no cloud dependency, while REMOTE has human-only HTML/CSS/JS/SVG with persistent auth, no raster/video/audio, and no agent control — under an open-source, local-first product with no telemetry or account, compatible with Intel Ventura (see `PROJECT.md` § V1 Success, `ROADMAP.md`).
