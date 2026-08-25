# TASK-03 OpenCode configuration receipt

## Result

Added the stable package command and a validated OpenCode stdio configuration
example for the curated server only. No legacy MCP entrypoint, HTTP MCP route,
config generation, or policy behavior was changed.

## Changed files

- `package.json` — added `mcp:curated` (`node dist/mcp/curated-server.js`)
- `docs/examples/opencode-local-host.json` — exact schema-shaped example
- `docs/opencode-local-host.md` — setup, authentication, scope, and validation notes
- `dispatch/workstreams/opencode-local-interface/TASK-03-opencode-config.md`

## Exact config used

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "local-host": {
      "type": "local",
      "command": ["npm", "run", "mcp:curated"],
      "cwd": "/absolute/path/to/local-host",
      "enabled": true
    }
  },
  "tools": {
    "localhost_*": true
  }
}
```

`cwd` is a placeholder and must be replaced by the checkout path. No API token
is present. The server reads the existing Local Host token storage.

## Validation

- Installed OpenCode: `1.18.23` (`opencode --version`)
- `opencode mcp --help` — confirms MCP server management and local `--env`
  support; `opencode mcp add --help` confirms the local-server CLI path.
- Installed OpenCode schema — confirms `mcp.<name>.type = "local"`, required
  string-array `command`, optional `cwd`/`environment`/`enabled`/`timeout`, and
  top-level boolean-pattern `tools` permissions.
- `npm run compile` — passed (including preload bundle)
- `npx tsc --noEmit` — passed as part of compile
- `npx vitest run src/mcp/tests/register-curated.test.ts` — passed (3 tests)
- `npx eslint src/mcp/curated-server.ts src/mcp/register-curated.ts src/mcp/tests/register-curated.test.ts` — passed
- `node -e ...` package-script/example parse check — passed
- `npm run mcp:curated` with stdin closed after compile — exited 0; stdio entrypoint started successfully
- `OPENCODE_CONFIG=docs/examples/opencode-local-host.json opencode debug config` — passed; OpenCode 1.18.23 resolved the local server and `localhost_*` permission
- `npm run check-consistency` — pre-existing failure: 11 documentation references still say 257 tools while current source of truth is 269. No consistency files were changed because this task adds one script and must not rewrite unrelated counts.

## Blockers

No TASK-03 blocker. OpenCode must be run from a checkout containing the
compiled `dist/mcp/curated-server.js`; packaged distribution of a separate
global command is not part of this task. The repository-wide consistency check
remains red for the pre-existing 257→269 tool-count drift described above.
