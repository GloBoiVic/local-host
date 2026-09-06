# Generic CAPTCHA In-Place Handling

## Outcome

Allow an interactive CAPTCHA or human-verification widget to complete in the
same visible tab, webContents, browser partition, and page state. Local Host
must not invalidate the challenge by replacing the tab or moving it to a fresh
session merely because a challenge iframe is present.

## Classification

- Class: Critical
- Reason: This changes security/stealth/challenge lifecycle behavior and must
  preserve the boundary against untrusted pages while avoiding destructive
  session changes during a human interaction.

## Diagnosis and evidence

The active local page is currently reported by `GET /status` as
`challenge_detected: true` with `clearance_seen: false`, even though the visible
page has no CAPTCHA and the browser console is clean. Host-level HTTPS reachability
to the Cloudflare challenge host and the observed Clerk host succeeds.

Current Local Host behavior treats the presence of an embedded Cloudflare
challenge iframe as a tab-level challenge. `main.ts` then promotes the tab into
a new `persist:cf-human-*` partition and closes the original tab. The policy
state is also retained at origin level until a `cf_clearance` cookie appears.
This can invalidate widget state and leave ordinary pages permanently marked as
challenge-sensitive.

The earlier `TypeError: Failed to fetch` on a credential-bearing cross-origin
request is retained as a separate generic outbound-policy concern, not folded
into this CAPTCHA workstream.

## Scope

### In scope

- Define a distinction between an embedded human-verification widget and a
  top-level challenge/interstitial at the Local Host challenge lifecycle seam.
- Prevent embedded-widget detection from closing/replacing the live tab or
  changing its partition.
- Define bounded challenge state transitions, including what clears stale state
  when no active challenge remains, without assuming one provider's cookie is
  universal completion evidence.
- Preserve the existing full-page challenge fallback unless the architect finds
  that it is inseparable from the embedded-widget defect.
- Add focused policy/helper tests and a redacted browser regression using a
  generic/non-production challenge surface.
- Keep diagnostics privacy-safe; never record CAPTCHA tokens, cookies, passwords,
  or full request bodies.

### Out of scope

- Any Clerk, GrantFlow, tenant, publishable-key, or application-specific code.
- Provider-specific auth exceptions or broad outbound credential allowlists.
- Changes to `OutboundGuard` credential policy, firewall configuration, CORS,
  TLS, cookies outside the challenge lifecycle, or auth-provider requests.
- CAPTCHA bypass, token extraction, challenge solving automation, or device/
  fingerprint spoofing.
- A broad stealth rewrite or hardware-fingerprint changes. Existing challenge
  frame behavior may be reconsidered only with direct regression evidence.
- General tab/session architecture changes unrelated to challenge handling.

## Acceptance criteria

- An embedded CAPTCHA widget does not trigger tab replacement, partition change,
  loss of cookies/localStorage, or loss of the user’s in-progress page state.
- A genuine top-level challenge remains protected by an explicitly tested,
  bounded behavior; no security weakening is introduced for ordinary pages.
- Challenge state cannot remain permanently active solely because a widget iframe
  was once present, and completion/failure transitions are deterministic.
- Existing Cloudflare policy, stealth, security-gating, and no-touch fallback
  tests remain green unless an approved contract change is documented.
- No CAPTCHA token, cookie value, password, or full URL/query credential is
  emitted into logs, events, fixtures, or browser artifacts.
- Browser validation demonstrates the widget can be interacted with in-place
  and the page remains in the same tab/session afterward.
- Type checking, focused tests, lint, and `npm run verify` pass before closure.

## Architecture status

- Status: FROZEN in `ARCHITECTURE.md`
- Contract summary: a child-frame widget is observation-only; only a confirmed
  top-level interstitial can invoke the existing bounded fallback. Challenge
  state is navigation-generation scoped, reversible, and cannot be made active
  by a widget, title-only match, canceled request, or stale signal. The original
  tab/session remains in place for widgets, and existing security/outbound
  enforcement is not bypassed.
- Required evidence: frame-aware utility and policy tests, main lifecycle race
  tests, security/stealth boundary tests, privacy-safe dispatcher/inspector
  diagnostics, `/status` coverage, and a redacted local generic browser
  fixture. The full architecture contract is in the canonical artifact.
- Architect concerns carried forward: the current widget selector is too broad,
  `cf_clearance` is not universal widget completion evidence, human handoff
  state is incomplete, and failed/canceled request observability is weak.

## Execution state

- Phase: DEVELOPER_APPROVAL
- Approval: Not yet granted
- Branch: Not started; current planning branch is `feature/developer-preview-package`
- Base SHA: `3d07c4891086208f938219b9362b7ba395c30892`
- Task state: No BUILD tasks may be created before architecture reconciliation,
  explicit developer implementation approval, and GIT START.
- Next action: Obtain explicit developer implementation approval for the
  reconciled PLAN and ARCHITECTURE. After approval, perform GIT START and create
  the first BUILD task.

## Concerns

- The current selector list is intentionally broad and treats any
  `challenges.cloudflare.com` iframe as a challenge; this is the primary
  false-positive seam.
- `cf_clearance` is not a universal completion signal for embedded widgets.
- `human_required` and `noteResumed` state exist but are not wired into a
  complete human handoff lifecycle.
- The browser currently lacks reliable failure diagnostics for requests canceled
  before the NetworkInspector consumer or removed on `onErrorOccurred`.
- Any relaxation of security coverage must be challenge-scoped and reversible;
  a CAPTCHA-looking DOM element alone must not disable protection broadly.
