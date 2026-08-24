# Local Host — Roadmap

## Delivery Constraint

Phase 0 (fork identity) + four product phases. No additional major phases without approval.

---

# Phase 0 — Fork Identity

**Objective:** Separate operationally from Tandem without changing browser behavior.

**Scope:** App/package/bundle identity, user-data root and namespaces, release/update identity (or safely disabled), minimal dev docs. Preserve attribution; no cosmetic redesign.

**Exit:** (1) launches as Local Host, (2) uses independent profile state, (3) Tandem data untouched, (4) inherited browsing still works, (5) tests healthy.

---

# Phase 1 — Trust Boundary

**Objective:** Centralize LOCAL/REMOTE policy and constrain inherited agent capabilities (see `ARCHITECTURE.md`, `AGENT-POLICY.md`, `SECURITY.md`).

**Scope:** Authoritative origin classification, current-origin resolution, centralized authorization at shared MCP/API boundary, trust revocation on navigation (including tabs, redirects, popups, `_blank`, auth flows).

**Exit:** One origin authority exists; LOCAL tools work and REMOTE equivalents fail; navigation changes privileges immediately; human remote browsing and auth still work; automated policy tests exist.

---

# Phase 2 — Quiet Remote Web

**Objective:** Implement REMOTE media restriction (see `CONTENT-POLICY.md`).

**Scope:** REMOTE raster/video/audio blocked, SVG preserved, LOCAL bypassed, metrics tracked; blocked-resource indicator; explicit downloads and PDFs remain allowed; favicons allowed as browser-chrome exception (see `CONTENT-POLICY.md`).

**Compatibility:** Validate search, GitHub, docs, forums, articles, Gmail, auth providers, common web apps, and media-first sites.

**Exit:** Remote raster/video/audio consistently blocked; SVG works; LOCAL media works; auth works within documented limits; blocked metrics work; work-oriented remote browsing remains usable.

---

# Phase 3 — Developer-First + OpenCode

**Objective:** Focus the inherited surface into Local Host's development experience (see `AGENT-POLICY.md`, `TANDEM-TO-LOCAL-HOST.md`).

**Agent:** Curated adapter (`discover / observe / diagnose / interact / verify`), small and token-efficient.

**OpenCode:** First-class MCP setup, example config, permission guidance, consistent `localhost_*` naming, repo instructions for verification workflow; validate with OpenCode.

**UI:** Prioritize tabs/navigation, localhost visibility, agent/blocked-media status, DevTools, diagnostics.

**Simplification:** After dependency analysis, remove/disable misaligned inherited features (vault, form memory, audio capture, general video recording, remote pairing, messenger integrations, unnecessary stealth). Behavior profiling/humanization is an explicit audit item in this phase — evaluate but do not remove before the audit (see `TANDEM-TO-LOCAL-HOST.md`).

**Exit:** OpenCode connects to curated tools only; `implement → observe → diagnose → interact → verify` works on LOCAL with bounded outputs; REMOTE remains agent-inaccessible; UI serves developer workflows; conflicting features removed or intentionally retained; Intel Ventura healthy.

---

# Phase 4 — Harden and Open-Source Release

**Objective:** Trustworthy public release (see `SECURITY.md`, `TECH-STACK.md`).

**Validate:** Sandboxing/Node isolation/IPC/permissions/protocols/downloads/API authorization/origin checks/revocation/OAuth/REMOTE denial/media enforcement; OpenCode install/discovery/permissions/workflow/bounded outputs; compatibility with representative sites and localhost frameworks; clean install on Ventura Intel.

**Open source:** Preserve Tandem MIT attribution; defer final Local Host licensing structure to this phase; deliver README/build/contribution/security/privacy/OpenCode docs with no secrets or user data in repo.

**Distribution:** macOS Intel x64 build; keep ARM64 viable.

**Exit:** Clean Intel Ventura install works; policies have automated coverage; no known REMOTE agent-control path; quiet-web and LOCAL fidelity as designed; OpenCode workflow reliable; privacy/security documented; another developer can build; distributable exists.

---

# Deferred (not in V1)

Cloud sync/accounts, hosted AI/embedded LLM, remote autonomous control or pairing, Windows/Linux releases, engine or WebContentsView migration, extension-ecosystem redesign, password manager, ad/tracker blocking, advanced compatibility scoring, team orchestration, hosted automation/CI, billing/monetization, visual regression service.
