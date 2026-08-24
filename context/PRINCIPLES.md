# Local Host — Product and Engineering Principles

1. **Developer first** — Remote browsing supports development; it does not define the product.
2. **Powerful localhost** — LOCAL gets the richest browser and agent capabilities.
3. **Quiet remote web** — REMOTE stays useful but blocks raster images, video, and audio; keep everything else unless evidence requires change (see `CONTENT-POLICY.md`).
4. **No media modes** — No focus/media modes, temporary allowances, or per-domain media allowlists. Origin determines policy.
5. **Do not rewrite websites** — Control capabilities, not markup or layout.
6. **Trust follows current origin** — A tab is not permanently trusted; capabilities derive from the current top-level URL (see `ARCHITECTURE.md`, `AGENT-POLICY.md`).
7. **Agents are powerful but constrained** — LOCAL agents verify real software without unrestricted Electron/Node/filesystem/OS access (see `AGENT-POLICY.md`, `SECURITY.md`).
8. **Humans own the remote web** — V1 agents do not observe or manipulate REMOTE pages.
9. **OpenCode first, not OpenCode only** — Optimize for OpenCode without embedding harness-specific code in managers or policy.
10. **Curated tools over huge surfaces** — Expose ~10–25 high-value tools, not the full inherited inventory.
11. **Metadata before payload** — Prefer summaries, filters, counts, and pagination over full DOM/HAR/console dumps. Token efficiency is a product requirement.
12. **Local-first by default** — No hosted infrastructure for convenience.
13. **Do not spy** — No browsing telemetry.
14. **Preserve working Tandem infrastructure** — Reuse browser, session, API, observability, interaction, and security systems when they fit.
15. **Simplify deliberately** — Remove conflicting or high-maintenance inherited features only after dependency analysis (see `TANDEM-TO-LOCAL-HOST.md`).
16. **Media policy ≠ security policy** — Image blocking is not a security control.
17. **Browser security is continuous** — Electron/Chromium updates are ongoing obligations.
18. **Intel Ventura is a real constraint** — Do not add requirements that silently eliminate macOS 13 Intel x64 (see `TECH-STACK.md`).
19. **Open core means useful core** — The open-source product must remain genuinely useful without a subscription.
20. **Four phases after fork identity** — Do not add major phases without approval (see `ROADMAP.md`).
