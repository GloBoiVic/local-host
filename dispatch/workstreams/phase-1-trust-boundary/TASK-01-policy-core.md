# TASK-01 — Policy core: `src/policy/origin.ts` + unit tests
- Role: `solo-worker:build` (opencode/muse-spark-1.2)
- Workstream: `dispatch/workstreams/phase-1-trust-boundary/`
- Worktree CWD: `/Users/vike/Desktop/tandem-browser`
- Branch: `feature/phase-1-trust-boundary` @ `d28b654`
- Required inputs: `PLAN.md`, `EXPLORATION.md`, `ARCHITECTURE.md` (approved with 3 corrections), `context/CONTENT-POLICY.md`, `context/SECURITY.md`
- Forbidden: rewrite `ARCHITECTURE.md`/`EXPLORATION.md`, touch `src/api/routes/*` or `src/policy/guard.ts` (next task), dispatch sub-agents
- Owned artifact: this `TASK-01-policy-core.md` + application files `src/policy/origin.ts`, `src/policy/tests/origin.test.ts`
- Scope: Pure classifier `classifyOrigin(url): 'local'|'remote'` — LOCAL = `localhost`, `*.localhost`, `127.0.0.0/8`, `::1`; everything else REMOTE including `file:`, `about:`, `data:`, `blob:`, `chrome:`, `devtools:`, malformed/unknown, private LAN. No `file://` allowlist, no `Tab.url` fallback.
