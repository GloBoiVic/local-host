import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockServer } from './mcp-test-helper';
import { registerCuratedTools } from '../register-curated';
import { apiCall } from '../api-client';

vi.mock('../api-client', () => ({
  apiCall: vi.fn(),
  tabHeaders: (tabId?: string) => tabId ? { 'X-Tab-Id': tabId } : undefined,
  getMcpSource: () => 'wingman',
  logActivity: vi.fn(),
  truncateToWords: (value: string, max: number) => value.split(/\s+/).slice(0, max).join(' '),
}));

describe('curated MCP registration', () => {
  beforeEach(() => vi.mocked(apiCall).mockReset());

  it('registers exactly the localhost allowlist', () => {
    const { server, tools } = createMockServer();
    registerCuratedTools(server);

    expect([...tools.keys()]).toEqual([
      'localhost_discover_tabs',
      'localhost_discover_active',
      'localhost_interact_open',
      'localhost_interact_close',
      'localhost_interact_navigate',
      'localhost_read_page',
      'localhost_read_snapshot',
      'localhost_read_screenshot',
      'localhost_diagnose_console',
      'localhost_diagnose_network',
      'localhost_interact_click',
      'localhost_interact_type',
      'localhost_verify',
    ]);
    expect([...tools.keys()].every((name) => name.startsWith('localhost_'))).toBe(true);
  });

  it('opens a new non-focused tab and preserves the returned tab handle', async () => {
    const { server, tools } = createMockServer();
    registerCuratedTools(server);
    vi.mocked(apiCall).mockResolvedValueOnce({ ok: true, tab: { id: 'tab-agent-1' } });

    const result = await tools.get('localhost_interact_open')!.handler({ url: 'http://localhost:3000/app' });
    const payload = JSON.parse(result.content[0].text!);

    expect(payload.tab.id).toBe('tab-agent-1');
    expect(apiCall).toHaveBeenCalledWith('POST', '/tabs/open', {
      url: 'http://localhost:3000/app',
      source: 'wingman',
      focus: false,
    });
  });

  it('passes explicit workspace and focus options to the new-tab operation', async () => {
    const { server, tools } = createMockServer();
    registerCuratedTools(server);
    vi.mocked(apiCall).mockResolvedValueOnce({ ok: true, tab: { id: 'tab-agent-2' } });

    await tools.get('localhost_interact_open')!.handler({
      url: 'http://localhost:3000/app',
      workspaceId: 'workspace-agent',
      focus: true,
    });

    expect(apiCall).toHaveBeenCalledWith('POST', '/tabs/open', {
      url: 'http://localhost:3000/app',
      source: 'wingman',
      workspaceId: 'workspace-agent',
      focus: true,
    });
  });

  it('closes only the explicitly supplied tab ID', async () => {
    const { server, tools } = createMockServer();
    registerCuratedTools(server);
    vi.mocked(apiCall).mockResolvedValueOnce({ ok: true });

    const result = await tools.get('localhost_interact_close')!.handler({ tabId: 'tab-agent-1' });

    expect(JSON.parse(result.content[0].text!)).toEqual({ ok: true });
    expect(apiCall).toHaveBeenCalledWith('POST', '/tabs/close', { tabId: 'tab-agent-1' });
  });

  it('preserves the API not-found result for an unknown tab ID', async () => {
    const { server, tools } = createMockServer();
    registerCuratedTools(server);
    vi.mocked(apiCall).mockResolvedValueOnce({ ok: false });

    const result = await tools.get('localhost_interact_close')!.handler({ tabId: 'tab-missing' });

    expect(JSON.parse(result.content[0].text!)).toEqual({ ok: false });
  });

  it('targets navigation, reading, and interaction at the retained tab ID', async () => {
    const { server, tools } = createMockServer();
    registerCuratedTools(server);
    vi.mocked(apiCall).mockResolvedValue({ ok: true, text: 'content', url: 'http://localhost:3000/app' });

    await tools.get('localhost_interact_navigate')!.handler({ tabId: 'tab-agent-3', url: 'http://localhost:3000/next' });
    await tools.get('localhost_read_page')!.handler({ tabId: 'tab-agent-3' });
    await tools.get('localhost_interact_click')!.handler({ tabId: 'tab-agent-3', ref: '@e1' });
    await tools.get('localhost_interact_type')!.handler({ tabId: 'tab-agent-3', ref: '@e2', text: 'value' });

    expect(apiCall).toHaveBeenCalledWith('POST', '/navigate', { url: 'http://localhost:3000/next' }, { 'X-Tab-Id': 'tab-agent-3' });
    expect(apiCall).toHaveBeenCalledWith('GET', '/page-content?timeout=10000', undefined, { 'X-Tab-Id': 'tab-agent-3' });
    expect(apiCall).toHaveBeenCalledWith('POST', '/snapshot/click', { ref: '@e1' }, { 'X-Tab-Id': 'tab-agent-3' });
    expect(apiCall).toHaveBeenCalledWith('POST', '/snapshot/fill', { ref: '@e2', value: 'value' }, { 'X-Tab-Id': 'tab-agent-3' });
  });

  it('returns bounded structured page data and scanner stop metadata', async () => {
    const { server, tools } = createMockServer();
    registerCuratedTools(server);
    vi.mocked(apiCall).mockResolvedValueOnce({
      title: 'App', url: 'http://localhost:3000', text: Array.from({ length: 2500 }, (_, i) => `word${i}`).join(' '),
      injectionWarnings: { riskScore: 22, summary: 'tainted' },
    });
    const result = await tools.get('localhost_read_page')!.handler({});
    const payload = JSON.parse(result.content[0].text!);
    expect(payload.ok).toBe(true);
    expect(payload.security.injectionWarnings.riskScore).toBe(22);
    expect(payload.page.text.split(/\s+/)).toHaveLength(1000);
    expect(JSON.stringify(payload)).not.toContain('headers');

    vi.mocked(apiCall).mockResolvedValueOnce({ blocked: true, riskScore: 90, reason: 'injection', findings: [] });
    const blocked = JSON.parse((await tools.get('localhost_read_page')!.handler({})).content[0].text!);
    expect(blocked.ok).toBe(false);
    expect(blocked.security.blocked).toBe(true);
    expect(blocked.page).toBeUndefined();
  });

  it('sanitizes network diagnostics and defaults to failed-only bounded output', async () => {
    const { server, tools } = createMockServer();
    registerCuratedTools(server);
    vi.mocked(apiCall).mockResolvedValueOnce({ scope: { tabId: 'tab-1' }, entries: [{
      request: { id: '1', url: 'http://localhost/api', method: 'GET', headers: { Authorization: 'secret' }, postData: 'secret' },
      response: { status: 500, headers: { Cookie: 'secret' }, body: 'secret' }, failed: true,
    }] });
    const result = await tools.get('localhost_diagnose_network')!.handler({});
    const payload = JSON.parse(result.content[0].text!);
    expect(apiCall).toHaveBeenCalledWith('GET', expect.stringContaining('failed=true'), undefined, undefined);
    expect(payload.entries[0].request.headers).toBeUndefined();
    expect(payload.entries[0].request.postData).toBeUndefined();
    expect(payload.entries[0].response.headers).toBeUndefined();
    expect(payload.entries[0].response.body).toBeUndefined();
  });

  it('keeps discovery eligibility unknown and hard-bounds snapshots', async () => {
    const { server, tools } = createMockServer();
    registerCuratedTools(server);
    vi.mocked(apiCall).mockResolvedValueOnce({ tabs: [{ id: 't1', url: 'http://localhost:3000', local: true }, { id: 't2', url: 'https://example.test', local: false }] });
    const discovered = JSON.parse((await tools.get('localhost_discover_tabs')!.handler({})).content[0].text!);
    expect(discovered.tabs).toHaveLength(2);
    expect(apiCall).toHaveBeenCalledWith('GET', '/curated/discover-tabs?includeRemote=false');
    expect(discovered.tabs[0].local).toBe(true);

    vi.mocked(apiCall).mockResolvedValueOnce({ snapshot: 'x'.repeat(20000), count: 500, scope: { tabId: 't1' } });
    const snapshot = JSON.parse((await tools.get('localhost_read_snapshot')!.handler({})).content[0].text!);
    expect(snapshot.truncated).toBe(true);
    expect(snapshot.snapshot.endsWith('\n...[snapshot truncated]')).toBe(true);
    expect(snapshot.snapshot.length).toBeLessThanOrEqual(12000);
  });

  it('fails closed for every page-level adapter when the live route denies REMOTE', async () => {
    const { server, tools } = createMockServer();
    registerCuratedTools(server);
    const denied = new Error('403 REMOTE page denied');
    const cases: Array<[string, Record<string, unknown>]> = [
      ['localhost_interact_navigate', { tabId: 't1', url: 'http://localhost:3000' }],
      ['localhost_read_page', { tabId: 't1' }],
      ['localhost_read_snapshot', { tabId: 't1' }],
      ['localhost_read_screenshot', { tabId: 't1' }],
      ['localhost_diagnose_console', { tabId: 't1' }],
      ['localhost_diagnose_network', { tabId: 't1' }],
      ['localhost_interact_click', { tabId: 't1', ref: '@e1' }],
      ['localhost_interact_type', { tabId: 't1', ref: '@e1', text: 'value' }],
      ['localhost_verify', { tabId: 't1', assertion: 'text', text: 'expected' }],
    ];
    for (const [name, args] of cases) {
      vi.mocked(apiCall).mockRejectedValueOnce(denied);
      await expect(tools.get(name)!.handler(args)).rejects.toThrow('403 REMOTE');
    }
  });

  it('rejects ambiguous locators and arbitrary verification locator kinds', async () => {
    const { server, tools } = createMockServer();
    registerCuratedTools(server);
    await expect(tools.get('localhost_interact_click')!.handler({ ref: '@e1', role: 'button' })).rejects.toThrow('exactly one');
    await expect(tools.get('localhost_interact_type')!.handler({ ref: '@e1', text: 'value', role: 'textbox' })).rejects.toThrow('exactly one');
    // The schema enumerates verification locator kinds; this also ensures the
    // adapter never forwards an arbitrary `by` value to /find.
    await expect(tools.get('localhost_verify')!.handler({ assertion: 'element', locator: { by: 'css', value: '.x' } })).rejects.toThrow();
  });

  it('keeps console evidence minimal and requires a scoped request URL', async () => {
    const { server, tools } = createMockServer();
    registerCuratedTools(server);
    vi.mocked(apiCall).mockResolvedValueOnce({ scope: {}, entries: [{ level: 'error', text: 'boom', timestamp: 1, args: ['secret'], url: 'remote', stackTrace: 'secret' }] });
    const consolePayload = JSON.parse((await tools.get('localhost_diagnose_console')!.handler({})).content[0].text!);
    expect(consolePayload.entries).toEqual([{ level: 'error', text: 'boom', timestamp: 1 }]);
    vi.mocked(apiCall).mockResolvedValueOnce({ entries: [] });
    await expect(tools.get('localhost_verify')!.handler({ assertion: 'request', request: {} })).rejects.toThrow('request.url');
    await expect(tools.get('localhost_verify')!.handler({ assertion: 'request', request: { url: 'https://example.test/api' } })).rejects.toThrow('request.url');
  });
});
