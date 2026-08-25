# READY — OpenCode Local Interface Worktree

- **mode:** `feature-branch`
- **root:** `/Users/vike/Desktop/local-host`
- **path:** `/Users/vike/Desktop/local-host`
- **branch:** `feature/opencode-local-interface`
- **SHA:** `2a4f0effd7b2aed5b2772144cd734f7ad19a1615`
- **scope:** Design-only Minimum Daily-Use OpenCode Integration; define a curated, harness-agnostic LOCAL-only interface over existing capabilities. No Phase 2 implementation, product redesign, inherited full MCP exposure, or policy bypass.
- **status:** READY. Exact feature-branch checkout and required context verified. Implementation has not begun: the workstream contains only `PLAN.md`, `EXPLORATION.md`, and `ARCHITECTURE.md`; no application-code changes are present. Phase 2 remains explicitly blocked pending the human confirmations recorded in `PLAN.md` and `ARCHITECTURE.md`.

## Context manifest

- source: `/Users/vike/Desktop/local-host/AGENTS.md`
  destination: `/Users/vike/Desktop/local-host/AGENTS.md`
  method: `committed-baseline`
  verified: true
- source: `/Users/vike/Desktop/local-host/context/ROADMAP.md`
  destination: `/Users/vike/Desktop/local-host/context/ROADMAP.md`
  method: `committed-baseline`
  verified: true
- source: `/Users/vike/Desktop/local-host/context/ARCHITECTURE.md`
  destination: `/Users/vike/Desktop/local-host/context/ARCHITECTURE.md`
  method: `committed-baseline`
  verified: true
- source: `/Users/vike/Desktop/local-host/context/SECURITY.md`
  destination: `/Users/vike/Desktop/local-host/context/SECURITY.md`
  method: `committed-baseline`
  verified: true
- source: `/Users/vike/Desktop/local-host/context/AGENT-POLICY.md`
  destination: `/Users/vike/Desktop/local-host/context/AGENT-POLICY.md`
  method: `committed-baseline`
  verified: true
- source: `/Users/vike/Desktop/local-host/context/TANDEM-TO-LOCAL-HOST.md`
  destination: `/Users/vike/Desktop/local-host/context/TANDEM-TO-LOCAL-HOST.md`
  method: `committed-baseline`
  verified: true
- source: `/Users/vike/Desktop/local-host/dispatch/workstreams/opencode-local-interface/PLAN.md`
  destination: `/Users/vike/Desktop/local-host/dispatch/workstreams/opencode-local-interface/PLAN.md`
  method: `committed-task-context`
  verified: true
- source: `/Users/vike/Desktop/local-host/dispatch/workstreams/opencode-local-interface/EXPLORATION.md`
  destination: `/Users/vike/Desktop/local-host/dispatch/workstreams/opencode-local-interface/EXPLORATION.md`
  method: `committed-task-context`
  verified: true
- source: `/Users/vike/Desktop/local-host/dispatch/workstreams/opencode-local-interface/ARCHITECTURE.md`
  destination: `/Users/vike/Desktop/local-host/dispatch/workstreams/opencode-local-interface/ARCHITECTURE.md`
  method: `committed-task-context`
  verified: true

## Recovery

Use `/Users/vike/Desktop/local-host` as the complete source of truth and confirm
`feature/opencode-local-interface` at SHA
`2a4f0effd7b2aed5b2772144cd734f7ad19a1615` before resuming. Preserve all
uncommitted work; do not reset, clean, switch branches, commit, push, merge, or
delete the branch automatically. If interrupted, return to this path, inspect
`git status` and the full SHA, and re-run the required context manifest checks.
Any missing context or unexpected branch/SHA is a BLOCKED state requiring
restoration from the listed paths before implementation can begin.
