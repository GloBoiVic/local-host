# Generic CAPTCHA In-Place Handling — Architecture Contract

## Decision summary

The defect is at the challenge lifecycle seam, not in authentication or
outbound request policy: a child-frame widget is currently promoted to a
tab-level challenge. The smallest safe change is to make challenge evidence
frame-aware and to make only a confirmed **top-level interstitial** actionable.

- An embedded widget is an observation on the current page. It never closes,
  replaces, refocuses, or reparitions the tab and never creates a no-touch
  session.
- A genuine top-level interstitial continues to use the existing bounded
  human/no-touch fallback. That fallback is gated by the top-level
  classification and a navigation-generation check.
- Origin memory may retain historical challenge evidence, but historical
  evidence is not an active challenge. Active conservative state is finite and
  reversible; a widget alone cannot create it.
- Existing sandbox, origin authorization, outbound guarding, and security
  coverage remain in force. Challenge handling is not a bypass and there is no
  generic security-disable switch.
- The lifecycle core is provider- and application-independent. Provider URL,
  DOM, redirect, and completion recognizers remain utility-edge adapters and
  emit opaque signal codes, never application or identity-provider knowledge.

## Direct seams and ownership

Keep the change limited to the existing seams:

1. **Challenge utilities** — split evidence into frame-aware classifications;
   retain exact URL/path boundary helpers and safe completion recognition.
2. **Policy manager** — own tab navigation generations, origin leases, state
   transitions, stale-signal rejection, and cloned public snapshots.
3. **Main webview lifecycle** — pass main-frame versus subframe context to the
   policy manager; invoke the existing no-touch fallback only for an actionable
   top-level event.
4. **Stealth preload/frame boundary** — keep the frame preload and minimal
   early script. Apply early handling only to the challenge frame (or a genuine
   top-level challenge document), never to the host page merely because it has
   a widget.
5. **Security coverage lifecycle** — retain baseline coverage for widget pages;
   adapt coverage only for a confirmed top-level challenge and restore it after
   current-page revalidation.
6. **RequestDispatcher/NetworkInspector observability** — make request
   evidence advisory and terminally observable without changing security
   decisions or persisting secrets.

Do not change tab/session architecture, auth flows, outbound credential policy,
media policy, or unrelated application integrations.

## Classification contract

The utility-level classifier must return an explicit surface and frame role.
The exact TypeScript names may follow the existing vocabulary, but the contract
is fixed as:

```text
frameRole: main | subframe
surface:   embedded_widget | top_level_interstitial | unknown
actionable: true only for top_level_interstitial
signalCode: stable enum/code, never raw page text or a raw URL
```

### Evidence rules

1. A recognized challenge URL observed in a **main frame** is a top-level
   interstitial candidate. The existing full-page fallback may proceed only
   after the main-frame lifecycle confirms that the committed document is the
   challenge surface.
2. The same URL observed in a **subframe**, or a request whose resource type is
   `subFrame`, is embedded-widget evidence. It is never a tab-level challenge.
3. An ordinary page containing an iframe, challenge script, widget input, or a
   generic CAPTCHA-looking class is embedded/unknown evidence. None of these
   signals alone can trigger rerouting.
4. A main-document interstitial DOM marker may be actionable only when it is
   evaluated in the main frame and paired with independent interstitial
   evidence (for example, an exact recognized main-frame URL, or a dedicated
   interstitial marker plus a title/body marker). A title phrase alone is not
   enough.
5. Redirect and response-header observations are candidates. They must not
   trigger replacement before a committed main-frame result is available.
6. A challenge-looking query string, malformed URL, non-HTTP(S) URL, or
   unrecognized text is `unknown` and has no lifecycle side effect.

The selector inventory must be divided into two explicit sets. Iframe/script
references, widget inputs, and generic widget classes belong to embedded
evidence. Main-document interstitial selectors are separate and must not be
used as a broad `querySelector` boolean for the whole tab. Visibility or other
DOM checks may improve confidence, but no DOM probe may turn a child-frame
presence into an actionable event.

The policy manager must expose one non-actionable widget observation path and
one actionable top-level path. Only the latter may emit the existing
`challenge-detected` lifecycle event consumed by main and security managers.
The widget path may emit a separate diagnostic observation, but it must not
reuse the actionable event name.

## Tab and origin state

Retain the existing public policy modes for compatibility, but redefine their
meaning around the current top-level surface:

| Mode | Meaning | May cause fallback? | Sensitive coverage? |
|---|---|---:|---:|
| `normal` | No active top-level challenge for this navigation | No | No, subject to ordinary policy |
| `challenge_detected` | Confirmed top-level interstitial is active | Yes, once per generation | Existing challenge-scoped adaptation |
| `human_required` | Explicit handoff is pending for that top-level challenge | Yes, once per generation | Existing challenge-scoped adaptation |
| `post_clearance` | Completion evidence was observed; page still needs normal-page revalidation | No | Only while the bounded origin lease remains valid |

The public `challengeDetected` flag means **active actionable top-level
interstitial**, never “a widget was seen.” A diagnostic `widgetDetected` (or an
equivalent observation field) may be exposed separately and must be scoped to
the current navigation.

### Navigation generation

Each tracked `webContentsId` has a monotonically increasing navigation
generation. `onMainFrameNavigation` must:

- advance the generation before accepting signals for the new document;
- set the current URL and normalized origin;
- clear the prior navigation's widget and active-challenge flags unless the
  new committed main-frame document itself is classified as an interstitial;
- never copy `challengeSeen` history into `challengeDetected`; and
- emit snapshots/events containing only the safe signal code and generation.

Signals from an old generation, a closed webContents, a different current
origin, or a URL that is no longer the current main-frame document are ignored.
An event arriving after a replacement has started is also ignored unless its
generation still matches the source tab. Repeated signals in one generation
are idempotent and must not schedule multiple fallbacks.

### Origin memory and stale-state handling

Origin policy is retained as small historical memory plus a bounded active
lease, not as a permanent challenge flag. It may contain:

- historical `challengeSeen` and `clearanceSeen` facts;
- the last safe signal code and timestamp; and
- an active conservative lease with a finite expiry.

Only confirmed top-level interstitial evidence may create or renew the
conservative lease. A widget, a subframe URL, a title-only match, a canceled
request, or a failed request cannot create or renew it. Use a named, internal
finite lease constant of **5 minutes by default** (not an unbounded map entry);
it is covered by fake-clock tests and is not an API-configurable security
switch. If the implementation can prove that no tab for the origin has an
active challenge, an ordinary committed main-frame navigation may end the
lease immediately; otherwise expiry is the hard upper bound.

The following transitions are deterministic:

```text
normal
  ├─ embedded_widget_seen ───────────────► normal (observation only)
  ├─ top_level_interstitial_confirmed ───► challenge_detected
  └─ ordinary committed navigation ──────► normal (new generation)

challenge_detected
  ├─ explicit human handoff ─────────────► human_required
  ├─ validated completion evidence ──────► post_clearance
  ├─ ordinary committed navigation ──────► normal (origin lease may remain bounded)
  └─ stale/invalid signal ───────────────► unchanged

human_required
  ├─ resume ─────────────────────────────► challenge_detected
  ├─ validated completion evidence ──────► post_clearance
  └─ stale/invalid signal ───────────────► unchanged

post_clearance
  ├─ ordinary committed navigation + revalidation ► normal
  ├─ new confirmed interstitial ──────────────────► challenge_detected
  └─ lease expiry ────────────────────────────────► historical origin memory only
```

“Validated completion evidence” is an opaque, origin-matched adapter signal.
The generic policy core must not assume that a particular provider cookie,
DOM input, or token is universal clearance. A cookie observer may inspect only
the cookie name and origin needed by its adapter; it must never retain or emit
the value. Absence of a widget is not completion evidence.

Closing a tab removes its tab policy and pending generation state. It may leave
bounded origin history, but a late event cannot recreate tab state or trigger a
fallback. Different scheme, host, or port means a different origin.

## Main webview lifecycle and fallback

The existing `promoteTabToCloudflareNoTouchSession` behavior remains available
for a confirmed top-level interstitial, including its safe destination choice,
stable origin-derived partition, and source cleanup. Its invocation contract
changes as follows:

- `embedded_widget` and `unknown` events must never call it, close a tab, open a
  replacement, focus another tab, or change a partition.
- A fallback request carries `webContentsId` and navigation generation. Before
  opening or closing anything, main re-reads the source tab and verifies that
  the tab, current webContents, origin, URL generation, and actionable surface
  still match.
- The fallback is at most once per source generation. If the source changed,
  was destroyed, or the safe destination is unavailable, do nothing and leave
  the live page intact.
- A source tab is closed only after a replacement was successfully created and
  focused/reconciled. A failed replacement never destroys the source.
- A widget always stays in the original visible tab, webContents, partition,
  cookie jar, localStorage, and in-progress DOM/page state.

This preserves the existing full-page human fallback without allowing a
subframe detector to invoke it. No fallback is added for an unknown or merely
credential/error-related network signal.

## Stealth and frame boundaries

The session preload registered as `type: 'frame'` remains the earliest frame
boundary. The preload may synchronously ask main for a disposition, but the
page receives no privileged bridge beyond the existing constrained preload
contract.

- A recognized challenge subframe receives only the existing minimal early
  script. It must remain free of DOM traversal, canvas/WebGL/audio changes,
  timing changes, device/fingerprint spoofing, token handling, or challenge
  solving logic.
- The widget host/main page continues normal existing stealth and security
  handling. A child-frame observation must not cause the parent to skip full
  stealth, skip all coverage, or become early-only.
- A genuine top-level challenge may use the existing early/full-page fallback
  boundary. It is not a reason to broaden early handling to every frame in the
  origin.
- `did-frame-navigate` and request signals must use their frame role. Full
  stealth injection must never be executed inside a recognized challenge frame;
  recursive frame walking must not use a parent tab-level boolean to classify
  every child.
- Main-process frame events are the instrumentation boundary. Do not add
  MutationObserver or page-side challenge reporting, and do not read challenge
  tokens or cookies from page JavaScript.

## Security coverage invariants

1. `nodeIntegration:false`, `contextIsolation:true`, `sandbox:true`, and
   `webSecurity:true` remain unchanged.
2. The existing origin classifier and per-operation LOCAL/REMOTE revalidation
   remain authoritative. A challenge surface never grants agent capability to
   a REMOTE page and never changes media policy.
3. Widget evidence does not call the security policy-change/de-escalation path.
   Baseline security domains, script monitoring, and resource monitoring for
   the host page remain active exactly as for an ordinary page.
4. Top-level challenge adaptation is challenge-scoped and reversible. It may
   stop the existing page monitors where the current implementation requires
   that for an interstitial, but it must not disable Guardian, outbound
   enforcement, sandboxing, or authorization globally.
5. On validated return to an ordinary current main-frame document, security
   coverage is restored only after reading the current URL and generation.
   LOCAL→REMOTE revocation still wins; pending privileged operations fail
   safely.
6. A blocked/canceled challenge request is an observation outcome, not a
   permission change, completion signal, or reason to bypass a guard.

## Dispatcher, inspector, and privacy-safe diagnostics

Challenge policy consumes advisory metadata, not raw diagnostic records:

- `webContentsId`, frame role/resource type, current navigation generation,
  normalized origin, status class, timing, and a stable signal/error code are
  sufficient.
- `onBeforeRedirect` and response headers may identify a candidate or
  name-only completion signal, but cannot directly make a subframe actionable.
  A main-frame commit remains the authority for top-level classification.
- The dispatcher must expose a terminal outcome to non-blocking observers even
  when an earlier security consumer cancels a request. Observer execution must
  not delay or alter the guard decision. `onErrorOccurred` must emit/store a
  safe failure outcome before pending state is discarded.
- Network-inspector presence or absence must never be the policy source of
  truth. A canceled or missing inspector record cannot resurrect or clear
  challenge state.

For challenge-related records and events, the allowed payload is the normalized
origin (or a local opaque origin label), frame role, resource type, status/error
class, timing, tab/webContents correlation ID, generation, and signal code.
The following are forbidden in logs, events, fixtures, HAR output, and browser
artifacts:

- CAPTCHA or clearance token values;
- cookie values, `Cookie`/`Set-Cookie` values, authorization credentials, or
  passwords;
- request or response bodies;
- full URLs with query or fragment; and
- raw title/body text or referrers that may contain user data.

At the inspector persistence boundary, challenge records must use a redacted
URL representation with no query/fragment (origin plus a fixed challenge
label is safest), omit sensitive header values, and export an empty query
string in HAR. Sensitive header names should be omitted/redacted for all
records, not only recognized challenges. Existing non-challenge diagnostics may
retain their current useful fields only where this rule is satisfied.

## Valid, invalid, and boundary examples

| Observation | Classification/action |
|---|---|
| Recognized challenge URL committed in the main frame | `top_level_interstitial`; bounded fallback may run once |
| Same challenge URL in `did-frame-navigate` with `isMainFrame=false` | `embedded_widget`; no fallback or partition change |
| Ordinary page with a challenge iframe or challenge script | `embedded_widget`; host tab remains in place |
| Generic `.captcha`, widget input, or hidden response field alone | Embedded/unknown; no actionable state |
| Main-frame interstitial marker plus independent title/URL evidence | Top-level; existing fallback contract applies |
| “Please wait” title alone | `unknown`; no reroute |
| Challenge-looking URL only in a redirect or canceled request | Candidate/diagnostic only; await main-frame commit |
| Malformed, non-HTTP(S), query-only, or near-miss URL | `unknown`; no state mutation |
| Name-only, origin-matched adapter completion signal | Completion evidence; value is never read or stored |
| Widget disappears without validated completion evidence | Not clearance; normal widget observation may expire |
| Late signal after navigation or tab close | Ignored by generation/lifecycle check |
| Repeated signal in one frame/generation | Idempotent; no second fallback |
| Challenge on `https://host.example` versus `http://host.example` or another port | Separate origin policies |

URL helper boundary tests must include exact prefix matches and near misses:
`/challenge-platform` and `/challenge-platform/...` may match; a path such as
`/challenge-platform-evil`, a query containing the word, and an unrelated
subresource must not become a main-frame challenge by string inclusion.

## Required tests and evidence

### Unit tests

- Challenge utility tests cover main versus subframe classification, widget
  selectors versus interstitial selectors, exact URL/path boundaries, malformed
  and non-HTTP(S) input, safe origin normalization, and name-only completion
  recognition.
- Policy-manager tests cover widget-only state staying `normal` with no
  actionable event, top-level transitions, explicit handoff/resume,
  completion, ordinary-navigation stale clearing, finite lease expiry,
  generation mismatches, idempotency, origin separation, cloning, and close
  cleanup. Assert that historical origin memory does not set
  `challengeDetected`.
- Main lifecycle/coordinator tests prove a subframe signal does not invoke
  `openTab`, `closeTab`, `focusTab`, or partition logic; a top-level signal
  invokes the existing fallback at most once; and a navigation race leaves the
  current source tab alive.
- Security-manager tests prove widget observations do not de-escalate coverage
  and top-level transitions still use the existing challenge-scoped adaptation;
  resolution restores coverage only after current-page revalidation.
- Stealth tests prove the host page remains full-stealth, challenge frames use
  only the early script, and the early script contains no DOM/GPU/audio/canvas/
  timing/hardware-fingerprint changes or page-side reporting.
- Dispatcher/inspector tests prove terminal visibility for canceled and failed
  requests, that those outcomes do not mutate policy, and that challenge
  records/HAR contain no query, fragment, sensitive headers, cookies, body, or
  token value.
- `/status` route tests prove widget presence is not reported as active
  `challenge_detected` and that any new diagnostics remain redacted.

### Browser regression

Use a local, generic, non-production fixture with a normal page and an
embedded cross-origin challenge-like frame. The fixture must contain no real
CAPTCHA provider, token, credential, or production URL. Record before loading:
tab ID, webContents ID, partition, a harmless localStorage sentinel, and a
visible page-state sentinel. After the widget is detected and interacted with,
assert:

1. the same tab, webContents, partition, storage, and page state remain;
2. no replacement/close/focus operation occurred;
3. active policy is not `challenge_detected` solely from the frame; and
4. diagnostics and any HAR contain only redacted metadata.

The same fixture suite must include a genuine top-level interstitial-shaped
document to prove the old fallback remains bounded and a navigation-away case
to prove stale active state and the origin lease become reversible. Run the
existing startup/manual browser checks in addition to focused tests; final
closure still requires type checking, focused Vitest tests, lint, and
`npm run verify`.

## Explicit non-goals

This architecture does not bypass or solve a CAPTCHA, extract a token, inspect
credentials, spoof a device or hardware fingerprint, weaken the origin
boundary, add provider/application exceptions, or redesign tabs and sessions.
