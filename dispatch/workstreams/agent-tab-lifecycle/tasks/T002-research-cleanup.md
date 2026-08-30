# T002 — Research Tab Targeting and Cleanup

Status: DONE

## Goal

Ensure the built-in `tandem_research` workflow uses its own temporary tab throughout and never leaves it behind when an intermediate API call fails.

## Planned changes

- Capture the research tab ID from `/tabs/open`.
- Send `tabHeaders(researchTabId)` on research navigation, page-content, links, and any other tab-scoped calls.
- Move temporary-tab close into a `finally` path that is safe when opening the tab failed or the tab was already closed.
- Preserve the existing summary/error behavior and task status updates.

## Checks

- Implementation receipt must identify the cleanup and targeting seams changed; regression tests are owned by T003.

## Completion receipt

Implemented the built-in `tandem_research` lifecycle in `src/mcp/tools/window.ts`.

- Captures and validates the temporary research tab ID from `/tabs/open`.
- Sends `tabHeaders(researchTabId)` on search/result navigation, page-content, links, and cleanup calls so all research operations target the owned tab.
- Moves temporary-tab closure into a guarded `finally` path after successful tab creation; close failures remain non-fatal for already-closed tabs.
- Preserves task status updates, partial-finding error output, and successful summary behavior.

Checks: `git diff --check` passed. `npx tsc --noEmit` could not run because `npx` is unavailable in this environment. Regression tests are owned by T003 and were not changed here.

Concerns: T003 completed the previously unavailable TypeScript and regression checks successfully.
