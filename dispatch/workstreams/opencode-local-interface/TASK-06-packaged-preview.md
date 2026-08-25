# TASK-06 — Packaged developer-preview launcher

## Result

PASS — added a macOS-stable packaged launcher for the curated Local Host MCP
server. The launcher is installed at `Local Host.app/Contents/Resources/local-host-mcp`,
invokes the installed `Local Host.app/Contents/MacOS/Local Host` executable with
`ELECTRON_RUN_AS_NODE=1`, and supplies only
`app.asar/dist/mcp/curated-server.js` as its application entrypoint. It does not
invoke the legacy MCP server.

`electron-builder` now copies the launcher through `extraResources`. Existing
application files, state/auth storage, loopback/policy behavior, and the existing
macOS/Intel x64 packaging configuration were left unchanged. Curated tool
registrations and Phase 2 were not modified.

## Changed files

- `scripts/local-host-mcp` — executable packaged launcher with path/existence checks.
- `package.json` — adds the launcher to `build.extraResources`.
- `docs/opencode-local-host.md` — documents the installed macOS launcher path and
  its curated-only entrypoint.
- `dispatch/workstreams/opencode-local-interface/TASK-06-packaged-preview.md` — this receipt.

## Validation receipts

- `chmod +x scripts/local-host-mcp` — launcher marked executable for packaging.
- `sh -n scripts/local-host-mcp` — passed.
- `node -e "const p=require('./package.json'); const r=p.build.extraResources.find(x=>x.to==='local-host-mcp'); if (!r || r.from!=='scripts/local-host-mcp') throw new Error('extraResources mapping missing'); if (JSON.stringify(p.build.mac.target)!==JSON.stringify(['dmg','zip'])) throw new Error('mac targets changed'); console.log(JSON.stringify({extraResource:r, macTargets:p.build.mac.target}, null, 2));"` — passed; `build.extraResources` maps `scripts/local-host-mcp` to `local-host-mcp`, and the macOS targets remain `dmg` and `zip` without changing the existing architecture configuration.
- `node -e "const fs=require('fs'); const s=fs.readFileSync('scripts/local-host-mcp','utf8'); if (!s.includes('ELECTRON_RUN_AS_NODE=1')) throw new Error('missing node mode'); if (!s.includes('app.asar/dist/mcp/curated-server.js')) throw new Error('wrong entrypoint'); if (s.includes('dist/mcp/server.js')) throw new Error('legacy entrypoint referenced'); if (!s.includes('../MacOS/Local Host')) throw new Error('wrong executable'); console.log('launcher static validation passed');"` — passed.
- `npm run compile` — passed (TypeScript and preload bundle).
- `npx tsc --noEmit` — passed.
- `npx vitest run src/mcp/tests/register-curated.test.ts` — passed (7 tests).
- `npx eslint src/mcp/curated-server.ts src/mcp/register-curated.ts src/mcp/tests/register-curated.test.ts` — passed.

Full electron-builder packaging was not run because it downloads/builds native
distribution artifacts and would install/copy an app, which is explicitly
outside this task's allowed operations. The source launcher and builder mapping
were inspected instead.

## Blockers

None for the approved packaged preview slice. A real packaged-app smoke test
still requires a separately built/installable macOS artifact; no app was
installed or copied here.
