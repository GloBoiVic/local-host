# T003 — Tests, Documentation, and Consistency

Status: DONE

## Goal

Make the intended open-once/navigate-many/close-temporary workflow discoverable and protect it with regression coverage.

## Planned changes

- Update `src/api/agent-bootstrap.ts` operating rules/tool selection guidance with the lifecycle and explicit `tabId` requirement.
- Update the generated `/skill` contract source if needed through its shared constants, without hand-editing generated output.
- Add or adjust tests for curated registration, tab targeting, cleanup, and any changed tool schemas/descriptions.
- Check consistency-sensitive documentation or tool counts and update only files required by the implementation.

## Checks

- Focused MCP/API tests.
- `npx tsc --noEmit`.
- `npm run lint`.
- `npm run verify` during validation.

## Completion receipt

- Files changed: `src/api/agent-bootstrap.ts`, `src/api/tests/routes/bootstrap.test.ts`, `src/mcp/tests/register-curated.test.ts`, `src/mcp/tests/window.test.ts`, consistency-required count updates in `AGENTS.md`, `PROJECT.md`, `README.md`, `TODO.md`, `docs/api.html`, `docs/index.html`, `docs/public-launch.md`, and `skill/SKILL.md`, plus this task receipt.
- Implementation: shared bootstrap/tool-selection metadata now prescribes open-once, retained `tabId`, explicit `X-Tab-Id` targeting for subsequent navigation/read/interaction, and explicit temporary-tab cleanup. Regression tests cover curated lifecycle targeting and `tandem_research` targeting/cleanup on success and failure.
- Checks: focused Vitest (`register-curated.test.ts`, `window.test.ts`, `bootstrap.test.ts`: 33 passed); `npx tsc --noEmit` (passed); targeted ESLint (passed); full `npm run lint` (passed with 15 pre-existing warnings); `node scripts/check-consistency.js` (passed at 270 tools after required count fix); `git diff --check` (passed).
- Concerns: no implementation concerns. The environment required adding the installed Node v24.18.0 directory to `PATH` because the default shell PATH has no `node`/`npx`; full `npm run verify` remains validation-owned.
