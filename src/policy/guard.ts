import type { RouteContext } from '../api/context';
import { classifyOrigin, type Trust } from './origin';

export type AuthCode = 'ok' | 'origin_not_local' | 'origin_unknown';

export interface AuthorizationResult {
  allowed: boolean;
  trust: Trust;
  url: string | null;
  reason: string;
  code: AuthCode;
}

/**
 * Authorize a page-level operation based on the target's CURRENT live top-level URL.
 * Live-only: resolves live webContents, denies if missing/destroyed, reads live getURL(),
 * denies if URL cannot be established, classifies that live URL. Never falls back to cached Tab.url.
 */
export function authorizePageOperation(
  ctx: RouteContext,
  target: { tab: { id: string; webContentsId: number } | null; requestedTabId?: string | null },
): AuthorizationResult {
  // No target tab (no active tab, or tab not found already handled as 404 before this) → fail-closed
  if (!target.tab) {
    return {
      allowed: false,
      trust: 'remote',
      url: null,
      reason: 'No active tab',
      code: 'origin_unknown',
    };
  }

  // Resolve live webContents — never use cached Tab.url
  // eslint-disable-next-line no-useless-assignment
  let wc: Electron.WebContents | null = null;
  try {
    // Prefer TabManager helper (mockable in tests), fall back to electron
    const maybe = (ctx.tabManager as unknown as { getWebContents?: (id: string) => Electron.WebContents | null })
      .getWebContents?.(target.tab.id) ?? null;
    if (maybe) {
      wc = maybe;
    } else {
      // Fallback to electron.webContents.fromId via dynamic require to avoid hard import cycles in tests
      try {
        const electron = require('electron') as unknown as { webContents: { fromId: (id: number) => Electron.WebContents | null } };
        wc = electron.webContents.fromId(
          target.tab.webContentsId,
        );
      } catch {
        wc = null;
      }
    }
  } catch {
    wc = null;
  }

  if (!wc) {
    return {
      allowed: false,
      trust: 'remote',
      url: null,
      reason: 'No active tab',
      code: 'origin_unknown',
    };
  }

  if (typeof (wc as unknown as { isDestroyed: () => boolean }).isDestroyed === 'function' && wc.isDestroyed()) {
    return {
      allowed: false,
      trust: 'remote',
      url: null,
      reason: 'No active tab',
      code: 'origin_unknown',
    };
  }

  // eslint-disable-next-line no-useless-assignment
  let url: string | null = null;
  try {
    url = typeof wc.getURL === 'function' ? wc.getURL() : null;
  } catch {
    url = null;
  }

  if (!url || typeof url !== 'string' || url.trim() === '') {
    return {
      allowed: false,
      trust: 'remote',
      url: url ?? null,
      reason: 'Current page URL cannot be established — denying page operation.',
      code: 'origin_unknown',
    };
  }

  const trust = classifyOrigin(url);
  if (trust === 'local') {
    return {
      allowed: true,
      trust: 'local',
      url,
      reason: 'LOCAL origin — operation allowed.',
      code: 'ok',
    };
  }

  return {
    allowed: false,
    trust: 'remote',
    url,
    reason:
      'Agent page operations are allowed only on LOCAL origins (localhost, *.localhost, 127.0.0.0/8, ::1). Current origin is REMOTE.',
    code: 'origin_not_local',
  };
}

/**
 * Authorize an agent/API-initiated navigation/open to targetUrl BEFORE it happens.
 * Classifies the intended target URL. Human shell IPC must not call this.
 */
export function authorizeAgentNavigation(targetUrl: string): AuthorizationResult {
  if (!targetUrl || typeof targetUrl !== 'string' || targetUrl.trim() === '') {
    return {
      allowed: false,
      trust: 'remote',
      url: targetUrl ?? null,
      reason: 'Target URL is missing or empty — navigation denied.',
      code: 'origin_unknown',
    };
  }

  const trust = classifyOrigin(targetUrl);
  if (trust === 'local') {
    return {
      allowed: true,
      trust: 'local',
      url: targetUrl,
      reason: 'LOCAL target — navigation allowed.',
      code: 'ok',
    };
  }

  return {
    allowed: false,
    trust: 'remote',
    url: targetUrl,
    reason:
      'Agent navigation is allowed only to LOCAL origins (localhost, *.localhost, 127.0.0.0/8, ::1). Target is REMOTE.',
    code: 'origin_not_local',
  };
}
