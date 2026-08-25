/** The deliberately small OpenCode-facing MCP allowlist. */
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerCuratedAdapters } from './tools/curated/index.js';

/** Register exactly the allowlisted OpenCode tools, never the legacy surface. */
export function registerCuratedTools(server: McpServer): void {
  registerCuratedAdapters(server);
}
