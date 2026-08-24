# Local Host — Project Definition

## Product

Local Host is an open-source, developer-first desktop browser built from Tandem Browser.

It provides:

1. a powerful local-development browser for humans and coding agents;
2. a deliberately media-restricted remote web for work-oriented browsing (search, docs, GitHub, articles, auth).

Local Host does not aim to replace a general entertainment browser.

## Mission

Help developers build software without the browser competing for their attention.

## Core Promise

**Powerful on localhost. Quiet on the web.**

## LOCAL

Trusted loopback development origins only:

- `localhost`, `*.localhost`, `127.0.0.0/8`, `::1`
- Private LAN addresses remain REMOTE for V1.

LOCAL has full rendering and agent capabilities (see `CONTENT-POLICY.md` and `AGENT-POLICY.md`).

## REMOTE

Every non-LOCAL origin.

REMOTE retains normal HTML/CSS/JS/SVG, fonts, forms, auth, fetch, WebSockets, canvas, and layout. Raster images, video, and audio are blocked. Agent access is denied in V1 (see `CONTENT-POLICY.md`, `AGENT-POLICY.md`).

## Rendering Philosophy

Local Host changes capabilities, not authorship. The Chromium runtime renders sites normally; Local Host does not rewrite markup, generate reader modes, strip JS/CSS, or replace sites with summaries.

## Developer Philosophy

Agents must verify their own work on LOCAL via `implement → observe → diagnose → interact → verify → correct` — inspecting rendering, a11y/DOM, console, network, and screenshots (see `AGENT-POLICY.md`).

## Agent Ecosystem

Core integration is harness-agnostic. OpenCode is the primary V1 reference harness — optimize for it without coupling core managers or policy to any vendor (see `AGENT-POLICY.md`).

## Privacy

Local-first. Local Host sends no browsing telemetry and does not proxy developer data through a Local Host cloud service. Agent observations are exposed locally to a user-selected agent only (see `SECURITY.md`).

## Accounts

No Local Host account in V1. Users authenticate to websites normally via Chromium sessions.

## Storage

All website and Local Host-owned state persists locally. No cloud sync required (see `ARCHITECTURE.md`).

## Open Source

MIT-licensed Tandem code attribution is preserved. The core browser and baseline LOCAL agent capabilities remain useful without proprietary infrastructure (see `TECH-STACK.md`).

## Platform Requirement

macOS 13 Ventura Intel x64 must remain buildable and usable. Do not silently drop it (see `TECH-STACK.md`).

## V1 Success

V1 succeeds when: (1) it runs reliably on Ventura Intel, (2) auth persists, (3) REMOTE raster/video/audio are blocked while SVG and web apps work, (4) LOCAL retains full rendering and agent observability/interaction, (5) origin changes immediately change capabilities and REMOTE cannot use agent tools, (6) OpenCode works via a curated low-context surface usable by other harnesses, (7) no browsing telemetry is sent and the app is distributable as open source. See `ROADMAP.md` for phase exit criteria.

## Non-Goals

V1 is not a new engine, Chromium fork, general autonomous web agent, entertainment browser, ad/tracker blocker, password manager, cloud browser, account/sync platform, or embedded LLM — and is not OpenCode-only or a parental-control/timer product.
