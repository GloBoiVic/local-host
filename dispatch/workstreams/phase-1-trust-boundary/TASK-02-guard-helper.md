# TASK-02 — Guard helper: `src/policy/guard.ts` + unit tests
- Role: `solo-worker:build` (opencode/muse-spark-1.2)
- Workstream: `dispatch/workstreams/phase-1-trust-boundary/`
- Worktree CWD: `/Users/vike/Desktop/tandem-browser`
- Branch: `feature/phase-1-trust-boundary`
- Required inputs: `src/policy/origin.ts`, `ARCHITECTURE.md` (live-only, no cache fallback), `src/api/interaction.ts`, `src/api/context.ts`, `src/tabs/manager.ts`
- Forbidden: patch `src/api/routes/*` yet (next task), rewrite TASK-01 artifact, touch MCP tools
- Owned artifact: this `TASK-02-guard-helper.md` + application files `src/policy/guard.ts`, `src/policy/tests/guard.test.ts`
- Scope: Live-only `authorizePageOperation` (missing/destroyed → deny `origin_unknown`, live URL empty → deny, classify live URL only) + `authorizeAgentNavigation(targetUrl)` pre-navigation guard (classify target URL before loadURL/openTab). No Tab.url fallback; cached URL diagnostics-only.
