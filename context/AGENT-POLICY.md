# Local Host — Agent Policy

## Purpose and Core Rule

Local Host narrows inherited Tandem infrastructure into a LOCAL-only, developer-first surface:

```
LOCAL  → agent-capable    REMOTE → human-controlled (V1: all page-level agent ops denied)
```

## Reference Harness

Harness-agnostic core; OpenCode is the primary V1 reference. Optimize for OpenCode without embedding harness-specific code in managers or policy.

## Inherited Infrastructure

Reuse MCP, authenticated local HTTP API, a11y snapshots with `@ref`, content/DOM inspection, console/network/HAR, screenshots/CDP, trusted input, and tab targeting. Do not rebuild.

## Public Tool Surface

Do not expose the full ~257-tool inventory by default. Provide a curated ~10–25 tools via a Local Host adapter over existing managers.

| Family | Examples |
|--------|----------|
| **Discover** | list LOCAL pages, get active LOCAL page, page metadata |
| **Observe** | snapshot, find element, visible text, targeted DOM/a11y, screenshot |
| **Diagnose** | console errors/warnings, failed network requests, request details, load failures |
| **Interact** | reload, navigate (LOCAL only), click, type, select, hover, scroll, keyboard |
| **Verify** | element/text exists, request succeeded, no console errors, expected state changed |

Prefer predictable permission-friendly names: `localhost_read_*`, `localhost_diagnose_*`, `localhost_interact_*`, `localhost_verify_*`. Exact names are implementation decisions.

## Token Efficiency

Prefer targeted tools, filtered results, concise structured output, pagination, bounded sizes, and semantic lookup. Avoid defaulting to full DOM/HTML, complete HAR, all console history, all bodies, or large screenshots. For network, default to URL/method/status/content-type/timing; bodies only on explicit request.

## LOCAL Capabilities

Authorized agents may: read URL/title, a11y snapshot, relevant DOM/visible text, console and runtime errors, network failures plus selected request details, screenshots/bounds; and interact via reload, LOCAL navigation, click/type/select/hover/scroll/keyboard, forms, and LOCAL tab targeting.

## REMOTE Denial

All page-level agent operations targeting REMOTE are denied: snapshot, content extraction, screenshot, console/network, click/type, execute-JS, and agent-driven navigation.

## Enforcement

Authorization at a shared target/execution boundary — do not patch tools individually. Revalidate the CURRENT top-level URL on every operation. `executeJavaScript`, if retained, is LOCAL-only, explicitly authorized, and browser-context only (never a Node/Electron bridge). LOCAL→REMOTE revokes immediately; REMOTE→LOCAL may restore after validation.

## Scope Limits

- Do not expand multi-agent orchestration in V1.
- Remote/Tailscale agent access is out of V1.
- Audit inherited stealth/humanization as an explicit Phase 3 item; do not remove behavior profiling/humanization before the audit (see `TANDEM-TO-LOCAL-HOST.md`).
- Remain provider-independent: no coupling to OpenAI/Anthropic/OpenCode/Cursor/Claw internals.

## OpenCode Integration

Ship documented MCP setup, example config, permission guidance (including keeping unused tools disabled), and project instructions for the verification workflow:

```
edit → run tests → inspect LOCAL page → diagnose console/network → interact → verify → fix → reverify → complete
```

Minimal manual browser relay is the goal.

## Related Policy

Origin classification and trust revocation are defined in `ARCHITECTURE.md` and `SECURITY.md`; media policy in `CONTENT-POLICY.md`.
