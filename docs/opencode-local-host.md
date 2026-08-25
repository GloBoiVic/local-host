# OpenCode + Local Host (curated MCP)

OpenCode 1.18.23 supports local MCP servers over stdio with a `type: "local"`
configuration and a required string-array `command`. The supported optional
keys used here are `cwd`, `enabled`, and `timeout`; environment variables use
the `environment` object. Tool permissions are supported by the top-level
`tools` object, whose values are booleans and whose keys may be patterns.

Copy `docs/examples/opencode-local-host.json` into the OpenCode project config
as `opencode.json`, then replace `/absolute/path/to/local-host` with the
absolute checkout path. Build Local Host first:

```sh
npm run compile
```

The stable command is:

```sh
npm run mcp:curated
```

It starts only `dist/mcp/curated-server.js` and exposes the twelve curated
`localhost_*` tools. The legacy `npm run mcp` entrypoint and the authenticated
HTTP MCP endpoint are unchanged.

For a packaged macOS developer preview, use the installed launcher instead:

```text
/Applications/Local Host.app/Contents/Resources/local-host-mcp
```

The launcher runs the bundled app with `ELECTRON_RUN_AS_NODE=1` and starts only
`app.asar/dist/mcp/curated-server.js`; it does not invoke the legacy server.

## Authentication and scope

Do not put an API token in `opencode.json`. The curated server reads the Local
Host API token from the normal Local Host data directory, just like the other
local MCP client code. Start Local Host normally before using the MCP server.
The API remains loopback-bound and authenticated, and page operations remain
LOCAL-only; REMOTE targets are denied by the shared policy guard.

The `tools` entry contains only the curated namespace permission:
`localhost_*: true`. It does not grant raw CDP, JavaScript, storage, HAR,
request-body, or inherited full-Tandem tools. OpenCode's other built-in tools
are not changed by this example. Keep this server entry separate from any
legacy full MCP configuration; do not migrate existing config generations.

## Validated OpenCode schema

The schema and CLI were checked against installed OpenCode **1.18.23** on 25
August 2026. `opencode mcp add --help` confirms local-server environment
support, and the installed schema at `https://opencode.ai/config.json` defines
the local form as:

```json
{
  "type": "local",
  "command": ["command", "argument"],
  "cwd": "/absolute/working/directory",
  "environment": {"NAME": "value"},
  "enabled": true,
  "timeout": 5000
}
```

The example intentionally uses no `environment` value because Local Host
obtains authentication from its own local data directory. `cwd` is required
in practice when OpenCode is launched outside the Local Host checkout.
