/** OpenCode-facing stdio MCP entrypoint with the curated localhost allowlist. */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { registerCuratedTools } from './register-curated.js';

export function createCuratedServer(): McpServer {
  const server = new McpServer({ name: 'local-host', version: '1.0.0' });
  registerCuratedTools(server);
  return server;
}

async function main(): Promise<void> {
  const server = createCuratedServer();
  await server.connect(new StdioServerTransport());
}

if (process.argv[1]?.endsWith('curated-server.js')) {
  main().catch((error: unknown) => {
    // MCP protocol uses stdout; diagnostics must stay on stderr.
    // eslint-disable-next-line no-console
    console.error('[LocalHostCuratedMcp]', error);
    process.exitCode = 1;
  });
}
