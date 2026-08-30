import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { apiCall, tabHeaders, getMcpSource, logActivity } from '../../api-client.js';

type AnyRecord = Record<string, unknown>;
type ToolResult = { content: Array<{ type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string }>; isError?: boolean };

const MAX_PAGE_WORDS = 2000;
const DEFAULT_PAGE_WORDS = 1000;
const MAX_ITEMS = 100;
const DEFAULT_ITEMS = 20;
const MAX_SNAPSHOT_DEPTH = 10;
const MAX_SNAPSHOT_CHARS = 12000;
const SNAPSHOT_MARKER = '\n...[snapshot truncated]';

function text(data: unknown): ToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(data) }] };
}

function security(data: unknown): AnyRecord {
  if (!data || typeof data !== 'object') return {};
  const source = data as AnyRecord;
  const result: AnyRecord = {};
  for (const key of ['blocked', 'reason', 'riskScore', 'domain', 'message', 'findings', 'overrideUrl', 'injectionWarnings']) {
    if (source[key] !== undefined) result[key] = source[key];
  }
  return result;
}

function bounded(value: number | undefined, fallback: number, max: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(1, Math.min(max, Math.floor(value as number)));
}

function capWords(value: string, max: number): string {
  return value.trim().split(/\s+/).filter(Boolean).slice(0, max).join(' ');
}

function capSnapshot(value: string): { snapshot: string; truncated: boolean } {
  if (value.length <= MAX_SNAPSHOT_CHARS) return { snapshot: value, truncated: false };
  return { snapshot: value.slice(0, MAX_SNAPSHOT_CHARS - SNAPSHOT_MARKER.length) + SNAPSHOT_MARKER, truncated: true };
}

function localUrl(url: unknown): boolean {
  if (typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol)) return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'localhost' || host.endsWith('.localhost') || host === '[::1]' || host === '::1' ||
      (host.startsWith('127.') && host.split('.').every(part => /^\d+$/.test(part) && Number(part) <= 255));
  } catch { return false; }
}

function safeNetworkEntry(entry: AnyRecord): AnyRecord {
  const request = (entry.request && typeof entry.request === 'object' ? entry.request : {}) as AnyRecord;
  const response = (entry.response && typeof entry.response === 'object' ? entry.response : {}) as AnyRecord;
  const redactUrl = (value: unknown): string | undefined => localRequestUrl(value);
  return {
    request: { id: request.id, url: redactUrl(request.url), method: request.method, resourceType: request.resourceType, timestamp: request.timestamp, tabId: request.tabId, wcId: request.wcId },
    response: entry.response ? { requestId: response.requestId, url: redactUrl(response.url), status: response.status, statusText: response.statusText, mimeType: response.mimeType, size: response.size, timestamp: response.timestamp } : undefined,
    failed: entry.failed,
    errorText: entry.errorText,
    duration: entry.duration,
  };
}

function localRequestUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || !localUrl(value)) return undefined;
  try { const parsed = new URL(value); return `${parsed.origin}${parsed.pathname}`; } catch { return undefined; }
}

function locator(by: string | undefined, value: string | undefined): AnyRecord {
  if (!by || !value || !['role', 'text', 'label', 'placeholder'].includes(by)) throw new Error('Provide exactly one supported semantic locator (role, text, label, or placeholder).');
  return { by, value };
}

export function registerCuratedAdapters(server: McpServer): void {
  const tabId = z.string().optional().describe('Optional tab ID; defaults to the active tab');
  const locatorFields = {
    tabId,
    ref: z.string().optional(), role: z.string().optional(), text: z.string().optional(), label: z.string().optional(),
  };

  server.tool('localhost_discover_tabs', 'Discover localhost tabs and stable IDs before reading or interacting. Live classification filters LOCAL tabs; REMOTE tabs return metadata only when includeRemote is true.', { includeRemote: z.boolean().optional() }, async ({ includeRemote }) => {
    const data = await apiCall('GET', `/curated/discover-tabs?includeRemote=${includeRemote === true ? 'true' : 'false'}`) as AnyRecord;
    return text(data);
  });

  server.tool('localhost_discover_active', 'Discover the active tab and its LOCAL eligibility. Use this before read/snapshot/diagnose/interact.', {}, async () => {
    const data = await apiCall('GET', '/curated/discover-tabs?includeRemote=true') as AnyRecord;
    const tabs = Array.isArray(data.tabs) ? data.tabs as AnyRecord[] : [];
    const active = tabs.find(tab => tab.active) ?? null;
    return text({ ok: true, ready: active !== null, activeTab: active });
  });

  server.tool(
    'localhost_interact_open',
    'Open an explicit localhost URL in a new tab. Capture the returned tab ID, reuse it with tabId for later operations, and close temporary tabs explicitly when finished.',
    {
      url: z.string(),
      workspaceId: z.string().optional().describe('Optional workspace ID for the new tab'),
      focus: z.boolean().optional().default(false).describe('Whether to focus the new tab (default: false)'),
    },
    async ({ url, workspaceId, focus = false }) => {
      const body: AnyRecord = { url, source: getMcpSource(), focus };
      if (workspaceId !== undefined) body.workspaceId = workspaceId;
      return text({ ok: true, ...(await apiCall('POST', '/tabs/open', body)) });
    },
  );
  server.tool(
    'localhost_interact_close',
    'Close one explicitly selected tab by its tab ID. Do not close by URL or active-tab state.',
    { tabId: z.string().describe('The explicit tab ID to close') },
    async ({ tabId: id }) => text({ ok: true, ...(await apiCall('POST', '/tabs/close', { tabId: id })) }),
  );
  server.tool('localhost_interact_navigate', 'Navigate a selected localhost tab. Follow with read/snapshot and verify; the route rechecks the live origin.', { tabId, url: z.string() }, async ({ tabId: id, url }) => text({ ok: true, ...(await apiCall('POST', '/navigate', { url }, tabHeaders(id))) }));

  server.tool('localhost_read_page', 'Read visible localhost text (default 1000 words, hard cap 2000). Scanner warnings/blocks are returned as security metadata; stop on blocked.', { tabId, maxWords: z.number().optional() }, async ({ tabId: id, maxWords }) => {
    const data = await apiCall('GET', `/page-content?timeout=10000`, undefined, tabHeaders(id)) as AnyRecord;
    const blocked = data.blocked === true;
    const result: AnyRecord = { ok: !blocked, security: security(data) };
    if (!blocked) result.page = { title: data.title, url: data.url, description: data.description, text: capWords(String(data.text ?? ''), bounded(maxWords, DEFAULT_PAGE_WORDS, MAX_PAGE_WORDS)) };
    await logActivity('localhost_read_page', blocked ? 'blocked by injection scanner' : String(data.url ?? ''));
    return text(result);
  });

  server.tool('localhost_read_snapshot', 'Inspect a compact interactive accessibility snapshot before interacting; use the returned @refs or semantic targets.', { tabId, compact: z.boolean().optional(), interactive: z.boolean().optional(), selector: z.string().optional(), depth: z.number().optional() }, async ({ tabId: id, compact, interactive, selector, depth }) => {
    const params = new URLSearchParams({ compact: String(compact ?? true), interactive: String(interactive ?? true) });
    if (selector) params.set('selector', selector); if (depth !== undefined) params.set('depth', String(bounded(depth, 4, MAX_SNAPSHOT_DEPTH)));
    const data = await apiCall('GET', `/snapshot?${params}`, undefined, tabHeaders(id)) as AnyRecord;
    const boundedSnapshot = capSnapshot(String(data.snapshot ?? ''));
    return text({ ok: data.blocked !== true, security: security(data), ...(data.blocked === true ? {} : { scope: data.scope, snapshot: boundedSnapshot.snapshot, truncated: boundedSnapshot.truncated, count: data.count, url: data.url }) });
  });

  server.tool('localhost_read_screenshot', 'Capture an explicit visual checkpoint only when text/snapshot diagnosis is insufficient.', { tabId, selector: z.string().optional() }, async ({ tabId: id, selector }) => {
    const base64 = await apiCall(selector ? 'POST' : 'GET', selector ? '/devtools/screenshot/element' : '/screenshot', selector ? { selector } : undefined, tabHeaders(id));
    return { content: [{ type: 'image', data: String(base64), mimeType: 'image/png' }] };
  });

  server.tool('localhost_diagnose_console', 'Diagnose recent console output after a read/interact step; default 20 entries, hard cap 100.', { tabId, level: z.enum(['error', 'warning', 'all']).optional(), limit: z.number().optional() }, async ({ tabId: id, level, limit }) => {
    const endpoint = level === 'error' ? `/devtools/console/errors?limit=${bounded(limit, DEFAULT_ITEMS, MAX_ITEMS)}` : `/devtools/console?limit=${bounded(limit, DEFAULT_ITEMS, MAX_ITEMS)}${level && level !== 'all' ? `&level=${level === 'warning' ? 'warn' : level}` : ''}`;
    const data = await apiCall('GET', endpoint, undefined, tabHeaders(id)) as AnyRecord;
    const raw = level === 'error' ? data.errors : data.entries;
    const entries = Array.isArray(raw) ? raw.slice(0, MAX_ITEMS).map((entry: AnyRecord) => ({ level: entry.level, text: entry.text, timestamp: entry.timestamp })) : [];
    return text({ ok: true, scope: data.scope, entries, total: entries.length });
  });

  server.tool('localhost_diagnose_network', 'Diagnose recent failed localhost requests; default 20, hard cap 100. Returns summaries only—never headers, bodies, HAR, or raw CDP.', { tabId, failedOnly: z.boolean().optional(), limit: z.number().optional() }, async ({ tabId: id, failedOnly, limit }) => {
    const params = new URLSearchParams({ limit: String(bounded(limit, DEFAULT_ITEMS, MAX_ITEMS)), failed: String(failedOnly ?? true) });
    const data = await apiCall('GET', `/devtools/network?${params}`, undefined, tabHeaders(id)) as AnyRecord; const entries = Array.isArray(data.entries) ? data.entries.filter((entry: AnyRecord) => localUrl((entry.request as AnyRecord)?.url)).slice(0, MAX_ITEMS).map(safeNetworkEntry) : [];
    return text({ ok: true, scope: data.scope, entries, total: entries.length });
  });

  server.tool('localhost_interact_click', 'Interact by exactly one @ref or semantic locator (role, text, or label); then use verify to confirm the effect.', locatorFields, async ({ tabId: id, ref, role, text: value, label }) => {
    const selected = [ref, role, value, label].filter(item => item !== undefined); if (selected.length !== 1) throw new Error('Provide exactly one locator: ref, role, text, or label.');
    const data = ref ? await apiCall('POST', '/snapshot/click', { ref }, tabHeaders(id)) : await apiCall('POST', '/find/click', locator(role ? 'role' : label ? 'label' : 'text', role || label || value), tabHeaders(id)); return text({ ok: true, result: data });
  });
  server.tool('localhost_interact_type', 'Fill by exactly one @ref or semantic locator (role, label, or placeholder), using trusted humanized input; then verify.', { tabId, ref: z.string().optional(), role: z.string().optional(), label: z.string().optional(), placeholder: z.string().optional(), text: z.string() }, async ({ tabId: id, ref, role, text: value, label, placeholder }) => {
    const selected = [ref, role, label, placeholder].filter(item => item !== undefined); if (selected.length !== 1) throw new Error('Provide exactly one locator: ref, role, label, or placeholder.');
    const data = ref ? await apiCall('POST', '/snapshot/fill', { ref, value }, tabHeaders(id)) : await apiCall('POST', '/find/fill', { ...locator(role ? 'role' : label ? 'label' : 'placeholder', role || label || placeholder), fillValue: value }, tabHeaders(id)); return text({ ok: true, result: data });
  });

  server.tool('localhost_verify', 'Perform one bounded post-action check: text, element (role/text/label/placeholder), no_console_errors, or request. Never executes arbitrary assertions or JavaScript.', { tabId, assertion: z.enum(['text', 'element', 'no_console_errors', 'request']), text: z.string().optional(), locator: z.object({ by: z.enum(['role', 'text', 'label', 'placeholder']), value: z.string() }).optional(), request: z.record(z.string(), z.unknown()).optional() }, async ({ tabId: id, assertion, text: expected, locator: query, request }) => {
    if (assertion === 'text') { const data = await apiCall('GET', '/page-content', undefined, tabHeaders(id)) as AnyRecord; return text({ ok: data.blocked !== true && String(data.text ?? '').includes(expected ?? ''), security: security(data), expected, observed: data.blocked === true ? undefined : capWords(String(data.text ?? ''), DEFAULT_PAGE_WORDS) }); }
    if (assertion === 'element') { const q = locator(String(query?.by ?? ''), String(query?.value ?? '')); const data = await apiCall('POST', '/find', q, tabHeaders(id)); return text({ ok: data.result?.found === true, result: data }); }
    if (assertion === 'no_console_errors') { const data = await apiCall('GET', '/devtools/console/errors?limit=100', undefined, tabHeaders(id)) as AnyRecord; return text({ ok: Array.isArray(data.errors) && data.errors.length === 0, scope: data.scope, errorCount: Array.isArray(data.errors) ? data.errors.length : 0 }); }
    if (!request || typeof request.url !== 'string' || !localRequestUrl(request.url)) throw new Error('request.url must be a localhost URL; optional request.status must be numeric.');
    if (request.status !== undefined && (typeof request.status !== 'number' || !Number.isInteger(request.status))) throw new Error('request.status must be an integer.');
    const expectedUrl = localRequestUrl(request.url);
    const data = await apiCall('GET', '/devtools/network?limit=100&failed=false', undefined, tabHeaders(id)) as AnyRecord;
    const entries = Array.isArray(data.entries) ? data.entries.filter((entry: AnyRecord) => localRequestUrl((entry.request as AnyRecord)?.url)).map(safeNetworkEntry) : [];
    const matches = entries.filter(entry => localRequestUrl((entry.request as AnyRecord)?.url) === expectedUrl && (request.status === undefined || (entry.response as AnyRecord | undefined)?.status === request.status)).map(entry => ({ url: (entry.request as AnyRecord)?.url, method: (entry.request as AnyRecord)?.method, status: (entry.response as AnyRecord | undefined)?.status, failed: entry.failed }));
    return text({ ok: matches.length > 0, matches: matches.slice(0, MAX_ITEMS), checked: Math.min(entries.length, MAX_ITEMS) });
  });
}
