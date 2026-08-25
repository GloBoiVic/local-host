import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('electron', () => ({
  webContents: { fromId: vi.fn() },
}));

import { authorizeAgentNavigation, authorizePageOperation } from '../guard';
import type { RouteContext } from '../../api/context';

function makeCtx(wcByTabId: Record<string, { getURL: () => string; isDestroyed: () => boolean } | null>) {
  return {
    tabManager: {
      getWebContents: vi.fn((tabId: string) => (wcByTabId[tabId] ?? null) as unknown as Electron.WebContents),
    },
  } as unknown as RouteContext;
}

describe('authorizePageOperation — live-only', () => {
  beforeEach(() => vi.clearAllMocks());

  it('allows LOCAL live URL', () => {
    const wc = { getURL: () => 'http://localhost:3000/page', isDestroyed: () => false };
    const ctx = makeCtx({ t1: wc });
    const result = authorizePageOperation(ctx, { tab: { id: 't1', webContentsId: 1 } });
    expect(result.allowed).toBe(true);
    expect(result.code).toBe('ok');
    expect(result.trust).toBe('local');
  });

  it('denies REMOTE live URL', () => {
    const wc = { getURL: () => 'https://example.com', isDestroyed: () => false };
    const ctx = makeCtx({ t1: wc });
    const result = authorizePageOperation(ctx, { tab: { id: 't1', webContentsId: 1 } });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('origin_not_local');
    expect(result.trust).toBe('remote');
  });

  it('denies when webContents missing even if cached LOCAL url exists (no fallback)', () => {
    const ctx = makeCtx({}); // getWebContents returns null
    // Even though a stale Tab.url might be 'http://localhost:3000', guard must not use it
    const result = authorizePageOperation(ctx, { tab: { id: 't1', webContentsId: 1 } });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('origin_unknown');
  });

  it('denies when webContents destroyed even if cached LOCAL url exists', () => {
    const wc = { getURL: () => 'http://localhost:3000', isDestroyed: () => true };
    const ctx = makeCtx({ t1: wc });
    const result = authorizePageOperation(ctx, { tab: { id: 't1', webContentsId: 1 } });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('origin_unknown');
  });

  it('denies when getURL returns empty/about:blank', () => {
    const wcEmpty = { getURL: () => '', isDestroyed: () => false };
    const wcBlank = { getURL: () => 'about:blank', isDestroyed: () => false };
    const ctxEmpty = makeCtx({ t1: wcEmpty });
    const ctxBlank = makeCtx({ t1: wcBlank });
    expect(authorizePageOperation(ctxEmpty, { tab: { id: 't1', webContentsId: 1 } }).allowed).toBe(false);
    expect(authorizePageOperation(ctxBlank, { tab: { id: 't1', webContentsId: 1 } }).allowed).toBe(false);
  });

  it('denies when no target tab', () => {
    const ctx = makeCtx({});
    const result = authorizePageOperation(ctx, { tab: null });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('origin_unknown');
  });

  it('classifies data: and file: as REMOTE', () => {
    for (const url of ['file:///shell/newtab.html', 'data:text/html,hi', 'blob:http://localhost/x', 'chrome://settings']) {
      const wc = { getURL: () => url, isDestroyed: () => false };
      const ctx = makeCtx({ t1: wc });
      const r = authorizePageOperation(ctx, { tab: { id: 't1', webContentsId: 1 } });
      expect(r.allowed).toBe(false);
    }
  });
});

describe('authorizeAgentNavigation', () => {
  it('allows LOCAL target', () => {
    expect(authorizeAgentNavigation('http://localhost:3000')).toEqual(expect.objectContaining({ allowed: true, code: 'ok' }));
    expect(authorizeAgentNavigation('http://app.localhost')).toEqual(expect.objectContaining({ allowed: true }));
    expect(authorizeAgentNavigation('http://127.0.0.1')).toEqual(expect.objectContaining({ allowed: true }));
    expect(authorizeAgentNavigation('http://[::1]:3000')).toEqual(expect.objectContaining({ allowed: true }));
  });

  it('denies REMOTE target', () => {
    expect(authorizeAgentNavigation('https://example.com')).toEqual(expect.objectContaining({ allowed: false, code: 'origin_not_local' }));
    expect(authorizeAgentNavigation('http://192.168.1.1')).toEqual(expect.objectContaining({ allowed: false }));
    expect(authorizeAgentNavigation('file:///shell/newtab.html')).toEqual(expect.objectContaining({ allowed: false }));
  });

  it('denies missing/empty target', () => {
    expect(authorizeAgentNavigation('')).toEqual(expect.objectContaining({ allowed: false, code: 'origin_unknown' }));
    expect(authorizeAgentNavigation('   ')).toEqual(expect.objectContaining({ allowed: false }));
  });
});
