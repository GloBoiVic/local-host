# PLAN — Agent Tab Lifecycle

- Workstream root: `dispatch/workstreams/agent-tab-lifecycle/`
- Owner: `solo:intake`
- Classification: Feature
- Phase: READY_FOR_USER — targeted validation and rereview passed; awaiting merge approval
- Branch: `solo/agent-tab-lifecycle`
- Base SHA: `6fa3cabc73c4c9d20288667cd6cd05a7864e8dcf`
- Architecture status: no separate architecture artifact required; this is a bounded MCP/API contract and lifecycle correction with existing tab ownership/security boundaries preserved.

## Objective

Prevent avoidable accumulation of live agent tabs during Local Host sessions. Preserve the intentional model in which an agent can open an isolated tab/workspace, while making subsequent navigation reuse that tab, making temporary tabs closable through the curated MCP surface, and ensuring built-in research cleanup is reliable.

## Findings driving the plan

- `TabManager.openTab()` always allocates a new `tab-N`; it has no URL or target-tab reuse behavior.
- `localhost_interact_open` always calls `POST /tabs/open`, so repeated use necessarily creates tabs. It currently exposes only `url`, defaults to focused creation through the route, and does not expose close.
- `localhost_interact_navigate` can reuse a tab when the agent supplies `tabId` (`X-Tab-Id`); without it, most operations fall back to the active tab.
- The agent bootstrap contract already recommends dedicated workspaces and explicit tab targeting, but does not state the open-once/navigate-many/close-temporary lifecycle strongly enough.
- `tandem_research` opens one temporary tab and navigates repeatedly, but its close is not in `finally`, so failures before normal completion can leak that tab.
- Non-auth popups and `target="_blank"` navigations are intentionally redirected to new tabs and remain out of scope for automatic same-tab conversion.

## Scope

### In scope

1. Curated MCP lifecycle:
   - retain `localhost_interact_open` as an explicit new-tab operation;
   - allow optional `workspaceId` and `focus` so agent-owned helpers can be opened in the intended workspace without stealing focus;
   - add a curated close operation by explicit tab ID;
   - return/document the tab ID as the handle to use for all later navigation and inspection;
   - update descriptions and bootstrap rules to say: open once, reuse with `tabId`, close temporary tabs.
2. Research lifecycle:
   - pass the research tab ID on navigation/read/link calls instead of relying on whichever tab is active;
   - guarantee cleanup of the temporary research tab on success and failure.
3. Contract and regression tests for the new MCP behavior and research cleanup.

### Out of scope

- Changing `/tabs/open` semantics: explicit open remains a new tab.
- URL deduplication or silently reusing a tab requested as “open”.
- Changing intentional popup/auth/new-window behavior.
- Automatic tab quotas, tab snoozing, or memory suspension.
- Changes to LOCAL/REMOTE authorization, workspace ownership, or security policy.

## Acceptance criteria

- A normal agent flow can open one agent tab, capture its returned `tabId`, navigate through multiple URLs in that same tab, inspect/interact using that same target, and close it when temporary work is complete.
- Curated open supports workspace assignment and non-focused creation without weakening existing authorization.
- Curated MCP exposes an explicit close operation; it cannot close an unknown tab without returning the existing not-found behavior.
- Repeated same-tab navigation does not call `/tabs/open` or increase tab count.
- `tandem_research` targets its own tab for every operation and closes it even when navigation, content, or link collection fails.
- Existing full API, popup, auth, and user-tab behaviors remain unchanged.
- Targeted tests cover valid/invalid tab lifecycle requests, explicit tab targeting, cleanup on success, cleanup on failure, and the updated curated registration contract.
- `npx tsc --noEmit`, focused Vitest suites, `npm run lint`, and `npm run verify` pass during validation.

## Planned BUILD tasks

- [x] `T001` — Curated MCP tab lifecycle and agent contract (DONE)
- [x] `T002` — Research tab targeting and guaranteed cleanup (DONE)
- [x] `T003` — Tests, documentation, and consistency updates (DONE)

## Risks and concerns

- Defaulting curated helper creation to `focus:false` changes which tab is visible immediately after an agent open; the returned explicit ID and navigation contract must be clear.
- A close tool increases agent control over tabs, so it must remain explicit by tab ID and must not encourage closing user-owned tabs; descriptions should reinforce ownership.
- Legacy full-MCP tools and curated tools have different surfaces. Tests must ensure the curated server remains the intended OpenCode entrypoint.
- Review MINOR-001: `ARCHITECTURE.md` and `docs/INDEX.md` retain historical 236-tool references; not blocking, but should be corrected in a follow-up.
- Review MINOR-002: cleanup regression coverage is strongest for navigation failure; content/link failure cases remain a non-blocking test-depth follow-up.

## Post-review live-check findings — resolved

- The curated adapter sent `X-Tab-Id` for `/navigate`, but the current `/navigate` route read only `req.body.tabId`; this was corrected with explicit header-target resolution while preserving body/session compatibility.
- The `/navigate` safety precheck rejected `localhost`, while `authorizeAgentNavigation()` and the Local Host policy explicitly allow LOCAL origins; this was corrected with policy-approved LOCAL precheck support while retaining unsafe-scheme and REMOTE rejection.
- The running packaged app listens on `127.0.0.1:8765`, while `~/.local-host/api-port` points MCP clients at `50031`; the MCP browser tools therefore reported Local Host as unavailable. The running `/skill` response also predates this workstream's lifecycle guidance.

## Targeted remediation — complete

- Owning task: `T001` (reopened for remediation)
- Classification: PRODUCT
- Required fix: make `/navigate` honor the existing `X-Tab-Id` contract used by curated MCP, while preserving body/session compatibility; allow LOCAL navigation through the preliminary URL validation and leave LOCAL-only enforcement to `authorizeAgentNavigation()`.
- Affected seams: `src/api/routes/browser.ts`, `src/utils/security.ts`, their focused tests, and the curated navigation contract tests.
- Evidence: targeted validation and rereview passed; 150 focused tests, TypeScript, targeted lint, and diff checks passed. No Electron rebuild was required for this targeted remediation.

## Approval gate

All BUILD tasks are done, targeted validation is PASS, and targeted rereview is PASS with no unresolved findings. Await explicit merge approval before GIT END.
