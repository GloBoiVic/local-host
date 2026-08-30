import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createMockContext, createMockWebContents, createTestApp } from '../helpers';
import { registerSnapshotRoutes } from '../../routes/snapshots';
import { registerBrowserRoutes } from '../../routes/browser';
import { registerDevtoolsRoutes } from '../../routes/devtools';
import { registerTabRoutes } from '../../routes/tabs';
import { registerContentRoutes } from '../../routes/content';

vi.mock('electron', () => ({
  webContents: {
    fromId: vi.fn().mockReturnValue(null),
    getAllWebContents: vi.fn().mockReturnValue([]),
  },
}));

function mockLocalWc(url = 'http://localhost:3000/page') {
  const wc = createMockWebContents(100);
  wc.getURL = vi.fn().mockReturnValue(url);
  wc.isDestroyed = vi.fn().mockReturnValue(false);
  return wc;
}
function mockRemoteWc(url = 'https://example.com') {
  const wc = createMockWebContents(100);
  wc.getURL = vi.fn().mockReturnValue(url);
  wc.isDestroyed = vi.fn().mockReturnValue(false);
  return wc;
}

function setupLocalCtx(url = 'http://localhost:3000/page') {
  const ctx = createMockContext();
  const wc = mockLocalWc(url);
  const tab = { id: 'tab-1', webContentsId: 100, url, title: 'Test', active: true, source: 'user', partition: 'persist:tandem' } as any;
  ctx.tabManager.getWebContents = vi.fn().mockReturnValue(wc);
  ctx.tabManager.getActiveTab = vi.fn().mockReturnValue(tab);
  ctx.tabManager.getTab = vi.fn().mockImplementation((id: string) => (id === 'tab-1' ? tab : null));
  ctx.tabManager.listTabs = vi.fn().mockReturnValue([tab]);
  return { ctx, wc, tab };
}
function setupRemoteCtx(url = 'https://example.com') {
  const ctx = createMockContext();
  const wc = mockRemoteWc(url);
  const tab = { id: 'tab-1', webContentsId: 100, url, title: 'Remote', active: true, source: 'user', partition: 'persist:tandem' } as any;
  ctx.tabManager.getWebContents = vi.fn().mockReturnValue(wc);
  ctx.tabManager.getActiveTab = vi.fn().mockReturnValue(tab);
  ctx.tabManager.getTab = vi.fn().mockImplementation((id: string) => (id === 'tab-1' ? tab : null));
  ctx.tabManager.listTabs = vi.fn().mockReturnValue([tab]);
  return { ctx, wc, tab };
}

describe('Policy — trust boundary (Phase 1)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('GET /snapshot: LOCAL allowed, REMOTE denied', async () => {
    const { ctx: ctxLocal } = setupLocalCtx('http://localhost:3000');
    ctxLocal.snapshotManager.getSnapshot = vi.fn().mockResolvedValue({ text: 'hi', count: 1, url: 'http://localhost:3000' });
    const appLocal = createTestApp(registerSnapshotRoutes, ctxLocal);
    const resLocal = await request(appLocal).get('/snapshot').set('X-Tab-Id', 'tab-1');
    expect(resLocal.status).toBe(200);
    expect(resLocal.body.ok).toBe(true);

    const { ctx: ctxRemote } = setupRemoteCtx('https://example.com');
    const appRemote = createTestApp(registerSnapshotRoutes, ctxRemote);
    const resRemote = await request(appRemote).get('/snapshot').set('X-Tab-Id', 'tab-1');
    expect(resRemote.status).toBe(403);
    expect(resRemote.body.code).toBe('origin_not_local');
    expect(resRemote.body.trust).toBe('remote');
  });

  it('GET /page-content: REMOTE denied, file: denied', async () => {
    const { ctx } = setupRemoteCtx('https://example.com');
    const app = createTestApp(registerBrowserRoutes, ctx);
    const r1 = await request(app).get('/page-content').set('X-Tab-Id', 'tab-1');
    expect(r1.status).toBe(403);

    const { ctx: ctxFile } = setupRemoteCtx('file:///shell/newtab.html');
    const appFile = createTestApp(registerBrowserRoutes, ctxFile);
    const r2 = await request(appFile).get('/page-content').set('X-Tab-Id', 'tab-1');
    expect(r2.status).toBe(403);
  });

  it('POST /click: REMOTE denied, LOCAL allowed (not 403)', async () => {
    const { ctx: ctxRemote } = setupRemoteCtx('https://example.com');
    const appRemote = createTestApp(registerBrowserRoutes, ctxRemote);
    const rRemote = await request(appRemote).post('/click').set('X-Tab-Id', 'tab-1').send({ selector: '#btn' });
    expect(rRemote.status).toBe(403);

    const { ctx: ctxLocal } = setupLocalCtx('http://127.0.0.1:3000');
    const appLocal = createTestApp(registerBrowserRoutes, ctxLocal);
    const rLocal = await request(appLocal).post('/click').set('X-Tab-Id', 'tab-1').send({ selector: '#btn' });
    expect(rLocal.status).not.toBe(403);
  });

  it('POST /execute-js: REMOTE denied', async () => {
    const { ctx } = setupRemoteCtx('https://evil.com');
    const app = createTestApp(registerBrowserRoutes, ctx);
    const r = await request(app).post('/execute-js').set('X-Tab-Id', 'tab-1').send({ code: '1+1' });
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('origin_not_local');
  });

  it('GET /screenshot: REMOTE denied', async () => {
    const { ctx } = setupRemoteCtx('https://example.com');
    const app = createTestApp(registerBrowserRoutes, ctx);
    const r = await request(app).get('/screenshot').set('X-Tab-Id', 'tab-1');
    expect(r.status).toBe(403);
  });

  it('GET /devtools/status: REMOTE denied', async () => {
    const { ctx } = setupRemoteCtx('https://example.com');
    const app = createTestApp(registerDevtoolsRoutes, ctx);
    const r = await request(app).get('/devtools/status').set('X-Tab-Id', 'tab-1');
    expect(r.status).toBe(403);
  });

  it('LOCAL → REMOTE revokes, REMOTE → LOCAL restores (revalidation per op)', async () => {
    const { ctx } = setupLocalCtx('http://localhost:3000');
    ctx.snapshotManager.getSnapshot = vi.fn().mockResolvedValue({ text: 'local', count: 1, url: 'http://localhost:3000' });
    const app = createTestApp(registerSnapshotRoutes, ctx);
    const rLocal1 = await request(app).get('/snapshot').set('X-Tab-Id', 'tab-1');
    expect(rLocal1.status).toBe(200);
    // switch to REMOTE
    const wcRemote = mockRemoteWc('https://example.com');
    const tabRemote = { id: 'tab-1', webContentsId: 100, url: 'https://example.com', title: 'Remote', active: true, source: 'user', partition: 'persist:tandem' } as any;
    ctx.tabManager.getWebContents = vi.fn().mockReturnValue(wcRemote);
    ctx.tabManager.getActiveTab = vi.fn().mockReturnValue(tabRemote);
    ctx.tabManager.getTab = vi.fn().mockReturnValue(tabRemote);
    ctx.tabManager.listTabs = vi.fn().mockReturnValue([tabRemote]);
    const rRemote = await request(app).get('/snapshot').set('X-Tab-Id', 'tab-1');
    expect(rRemote.status).toBe(403);
    // back to LOCAL
    const wcLocal = mockLocalWc('http://localhost:3000');
    const tabLocal = { id: 'tab-1', webContentsId: 100, url: 'http://localhost:3000', title: 'Local', active: true, source: 'user', partition: 'persist:tandem' } as any;
    ctx.tabManager.getWebContents = vi.fn().mockReturnValue(wcLocal);
    ctx.tabManager.getActiveTab = vi.fn().mockReturnValue(tabLocal);
    ctx.tabManager.getTab = vi.fn().mockReturnValue(tabLocal);
    ctx.tabManager.listTabs = vi.fn().mockReturnValue([tabLocal]);
    const rLocal2 = await request(app).get('/snapshot').set('X-Tab-Id', 'tab-1');
    expect(rLocal2.status).toBe(200);
  });

  it('missing webContents + stale LOCAL cache → denied (no fallback)', async () => {
    const ctx = createMockContext();
    const staleTab = { id: 'tab-1', webContentsId: 100, url: 'http://localhost:3000/stale', title: 'stale', active: true, source: 'user', partition: 'persist:tandem' } as any;
    ctx.tabManager.getWebContents = vi.fn().mockReturnValue(null);
    ctx.tabManager.getActiveTab = vi.fn().mockReturnValue(staleTab);
    ctx.tabManager.getTab = vi.fn().mockReturnValue(staleTab);
    ctx.tabManager.listTabs = vi.fn().mockReturnValue([staleTab]);
    const app = createTestApp(registerSnapshotRoutes, ctx);
    const r = await request(app).get('/snapshot').set('X-Tab-Id', 'tab-1');
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('origin_unknown');
  });

  it('destroyed webContents + stale LOCAL cache → denied', async () => {
    const ctx = createMockContext();
    const staleTab = { id: 'tab-1', webContentsId: 100, url: 'http://localhost:3000', title: 'stale', active: true, source: 'user', partition: 'persist:tandem' } as any;
    const wcDestroyed = { getURL: () => 'http://localhost:3000', isDestroyed: () => true } as any;
    ctx.tabManager.getWebContents = vi.fn().mockReturnValue(wcDestroyed);
    ctx.tabManager.getActiveTab = vi.fn().mockReturnValue(staleTab);
    ctx.tabManager.getTab = vi.fn().mockReturnValue(staleTab);
    ctx.tabManager.listTabs = vi.fn().mockReturnValue([staleTab]);
    const app = createTestApp(registerSnapshotRoutes, ctx);
    const r = await request(app).get('/snapshot').set('X-Tab-Id', 'tab-1');
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('origin_unknown');
  });

  it('POST /tabs/open to REMOTE → denied before navigation, LOCAL allowed', async () => {
    const ctx = createMockContext();
    const app = createTestApp(registerTabRoutes, ctx);
    const rRemote = await request(app).post('/tabs/open').send({ url: 'https://example.com' });
    expect(rRemote.status).toBe(403);
    expect(rRemote.body.code).toBe('origin_not_local');
    const rLocal = await request(app).post('/tabs/open').send({ url: 'http://localhost:3000/page' });
    expect(rLocal.status).toBe(200);
    expect(rLocal.body.ok).toBe(true);
  });

  it('POST /navigate allows policy-approved LOCAL URLs and denies REMOTE URLs', async () => {
    const { ctx } = setupLocalCtx('http://localhost:3000');
    const wcLocal = mockLocalWc('http://localhost:3000');
    ctx.tabManager.getActiveWebContents = vi.fn().mockResolvedValue(wcLocal);
    const app = createTestApp(registerBrowserRoutes, ctx);
    const rRemote = await request(app).post('/navigate').send({ url: 'https://example.com' });
    expect(rRemote.status).toBe(403);
    expect(rRemote.body.code).toBe('origin_not_local');
    const rLocal = await request(app).post('/navigate').send({ url: 'http://localhost:3000/next' });
    expect(rLocal.status).toBe(200);
  });

  it('private LAN and file: for navigation → denied (except about:blank default allowed)', async () => {
    const ctx = createMockContext();
    const app = createTestApp(registerTabRoutes, ctx);
    for (const url of ['http://192.168.1.1', 'http://10.0.0.5', 'file:///shell/newtab.html']) {
      const r = await request(app).post('/tabs/open').send({ url });
      expect(r.status).toBe(403);
    }
    // about:blank is special default for empty tab — allowed to preserve shell newtab flow (fail-closed would block but not for default)
    const rBlank = await request(app).post('/tabs/open').send({ url: 'about:blank' });
    expect(rBlank.status).toBe(200);
  });

  it('127.0.0.0/8 and *.localhost navigation → allowed', async () => {
    const ctx = createMockContext();
    const app = createTestApp(registerTabRoutes, ctx);
    for (const url of ['http://127.0.0.1:3000', 'http://127.12.34.56', 'http://app.localhost', 'http://a.b.localhost:5173']) {
      const r = await request(app).post('/tabs/open').send({ url });
      expect(r.status).toBe(200);
    }
  });

  it('GET /content/extract on REMOTE → denied', async () => {
    const { ctx } = setupRemoteCtx('https://example.com');
    const app = createTestApp(registerContentRoutes, ctx);
    const r = await request(app).post('/content/extract');
    expect(r.status).toBe(403);
  });

  it('human browsing (tabs/list) remains allowed on REMOTE', async () => {
    const { ctx } = setupRemoteCtx('https://example.com');
    const app = createTestApp(registerTabRoutes, ctx);
    const r = await request(app).get('/tabs/list');
    expect(r.status).toBe(200);
  });
});
