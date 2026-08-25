# TASK-07 — Packaged ASAR launcher fix

## Result

PASS — removed the curated-server `-f` existence check from the packaged macOS
launcher. `app.asar` is a virtual archive, so the shell filesystem test could
incorrectly reject the valid bundled entrypoint before Electron was invoked.

The launcher still requires the installed `Local Host` executable to be
executable, sets `ELECTRON_RUN_AS_NODE=1`, and invokes only
`app.asar/dist/mcp/curated-server.js`. No legacy MCP server path is referenced
or invoked.

## Changed files

- `scripts/local-host-mcp` — removed only the invalid ASAR file-existence check.
- `dispatch/workstreams/opencode-local-interface/TASK-07-asar-launcher-fix.md` —
  this report.

## Validation receipts

- `sh -n scripts/local-host-mcp` — passed.
- Static launcher assertions — passed: strict `-x` executable check retained,
  `ELECTRON_RUN_AS_NODE=1` retained, curated ASAR entrypoint retained, legacy
  `dist/mcp/server.js` absent, and the invalid curated `-f` check absent.
- `test -x scripts/local-host-mcp` — passed.
- `package.json` extra-resource mapping assertion — passed:
  `scripts/local-host-mcp` maps to packaged resource `local-host-mcp`.

Full electron-builder packaging/install validation was not run because it would
build/copy an application, which is outside this task's allowed operations.
