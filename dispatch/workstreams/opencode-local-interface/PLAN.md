# PLAN — Minimum Daily-Use OpenCode Integration
- Workstream root: `dispatch/workstreams/opencode-local-interface/`
- Owner: `solo:intake`
- Classification: Architecture / security-sensitive (curated agent surface over LOCAL-only policy)
- Scope: Curated 12-tool OpenCode interface only; no Phase 2 implementation and no product redesign.

## Objective
Specify the smallest harness-agnostic Local Host interface that lets OpenCode repeat: edit code → inspect localhost → diagnose console/network → interact → verify → fix, while preserving the Phase 1 LOCAL-only authorization boundary and excluding the inherited full Tandem MCP surface.

## Acceptance criteria for the design
- Proposes roughly 8–15 public tools with names, selection-oriented descriptions, request/response shapes, and exact existing capability mappings.
- Covers discovery, LOCAL open/navigate, bounded visible reads, console/network diagnosis, click/type, screenshot, and concise verification.
- Explicitly preserves live-origin authorization, REMOTE denial, scanner stop-signals, and loopback/auth requirements.
- Defines minimal OpenCode MCP configuration without coupling core policy to OpenCode.
- Identifies implementation symbols/files, tests, risks, and the smallest ordered implementation sequence.
- No application code is changed; Phase 2 is not started.

## Inputs
- `dispatch/workstreams/opencode-local-interface/EXPLORATION.md`
- `context/ROADMAP.md`, `context/ARCHITECTURE.md`, `context/SECURITY.md`, `context/AGENT-POLICY.md`, `context/TANDEM-TO-LOCAL-HOST.md`
- Existing MCP/HTTP route and manager source identified by exploration.

## Status
- [x] Intake and exploration complete
- [x] Architecture blueprint complete → `ARCHITECTURE.md`
- [x] Human confirmation received (stdio; loopback required; 12-tool surface)
- [x] Implementation complete
- [x] Validation complete → `VALIDATION.md`
- [x] Review complete → `REVIEW.md` (R2 pass)
