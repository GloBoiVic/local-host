import path from 'path';
import fs from 'fs';
import os from 'os';
import { tandemDir } from '../utils/paths';
import { API_PORT, WEBHOOK_PORT } from '../utils/constants';
import { createLogger } from '../utils/logger';
import { ConfigValidationError, normalizeApiPort, parseApiPort } from './api-endpoints';

const LOOPBACK_API_LISTEN_HOST = '127.0.0.1';

function normalizeApiListenHost(_value: unknown): string {
  // The only supported value is loopback; all missing, legacy, and external
  // values converge on the same safe endpoint.
  return LOOPBACK_API_LISTEN_HOST;
}

import { detectOpenClaw } from '../utils/openclaw-detect';
const log = createLogger('ConfigManager');

// ─── Types ───

export interface QuickLinkConfig {
  id: string;
  label: string;
  url: string;
}

/**
 * TandemConfig — All configurable settings for Tandem Browser.
 * Stored in ~/.tandem/config.json
 */
export interface TandemConfig {
  // General
  general: {
    startPage: 'wingman' | 'duckduckgo' | 'custom';
    customStartUrl: string;
    language: string;
    wingmanPanelPosition: 'left' | 'right';
    wingmanPanelDefaultOpen: boolean;
    showBookmarksBar: boolean;
    activeBackend: 'tandem' | 'openclaw' | 'claude' | 'both';
    agentName: string;
    agentDisplayName: string;
    quickLinks: QuickLinkConfig[];
    apiListenHost: string;
    apiPort: number;
  };

  // Screenshots
  screenshots: {
    clipboard: true; // always on
    localFolder: boolean;
    localFolderPath: string;
    applePhotos: boolean;
    googlePhotos: boolean;
  };

  // Voice
  voice: {
    inputLanguage: string;
    autoSendOnSilence: boolean;
    silenceTimeoutSeconds: number;
  };

  // Stealth
  stealth: {
    userAgent: 'auto' | 'custom';
    customUserAgent: string;
    stealthLevel: 'low' | 'medium' | 'high';
    acceptLanguage: 'auto' | 'custom';
    customAcceptLanguage: string;
  };

  // Sync (Chrome bookmarks import)
  sync: {
    chromeBookmarks: boolean;
    chromeProfile: string; // 'Default', 'Profile 1', etc.
  };

  // Device Sync — cross-device sync via shared folder (Google Drive, iCloud, etc.)
  // Configure via POST /sync/config API. Settings UI is future work.
  deviceSync: {
    enabled: boolean;
    syncRoot: string;      // e.g. "/Users/robin/Google Drive/My Drive/Tandem"
    deviceName: string;    // e.g. "macbook-air" (default: os.hostname())
  };

  // Behavioral Learning
  behavior: {
    trackingEnabled: boolean;
  };

  // Appearance
  appearance: {
    theme: 'dark' | 'light' | 'system';
  };

  // AI Autonomy
  autonomy: {
    autoApproveRead: boolean;
    autoApproveNavigate: boolean;
    autoApproveClick: boolean;
    autoApproveType: boolean;
    autoApproveForms: boolean;
    trustedSites: string[];
  };

  // Webhook — notify external systems on chat events
  webhook: {
    enabled: boolean;
    url: string;          // e.g. "http://127.0.0.1:18789"
    secret: string;       // shared secret for auth (future use)
    notifyOnRobinChat: boolean;  // fire webhook when Robin sends a message
    notifyOnActivity: boolean;   // stream activity events to OpenClaw (Wingman Vision)
  };

  // Onboarding
  onboardingComplete: boolean;
}

const DEFAULT_QUICK_LINKS: QuickLinkConfig[] = [
  { id: 'duckduckgo', label: 'DuckDuckGo', url: 'https://duckduckgo.com' },
  { id: 'google', label: 'Google', url: 'https://google.com' },
  { id: 'github', label: 'GitHub', url: 'https://github.com/hydro13' },
  { id: 'x', label: 'X', url: 'https://x.com/Robin_waslander' },
  { id: 'linkedin', label: 'LinkedIn', url: 'https://linkedin.com/in/robinwaslander' },
  { id: 'youtube', label: 'YouTube', url: 'https://youtube.com' },
];

function normalizeQuickLinkUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  const parsed = new URL(trimmed);
  parsed.hash = '';
  return parsed.toString();
}

const DEFAULT_CONFIG: TandemConfig = {
  general: {
    startPage: 'wingman',
    customStartUrl: '',
    language: 'en-US',
    wingmanPanelPosition: 'right',
    wingmanPanelDefaultOpen: false,
    showBookmarksBar: true,
    activeBackend: 'tandem',
    agentName: 'Wingman',
    agentDisplayName: 'AI Wingman',
    quickLinks: DEFAULT_QUICK_LINKS,
    apiListenHost: LOOPBACK_API_LISTEN_HOST,
    apiPort: API_PORT,
  },
  screenshots: {
    clipboard: true,
    localFolder: true,
    localFolderPath: path.join(os.homedir(), 'Pictures', 'Tandem'),
    applePhotos: false,
    googlePhotos: false,
  },
  voice: {
    inputLanguage: 'nl-BE',
    autoSendOnSilence: true,
    silenceTimeoutSeconds: 2,
  },
  stealth: {
    userAgent: 'auto',
    customUserAgent: '',
    stealthLevel: 'medium',
    acceptLanguage: 'auto',
    customAcceptLanguage: '',
  },
  sync: {
    chromeBookmarks: false,
    chromeProfile: 'Default',
  },
  deviceSync: {
    enabled: false,
    syncRoot: '',
    deviceName: os.hostname().toLowerCase().replace(/\s+/g, '-'),
  },
  behavior: {
    trackingEnabled: true,
  },
  appearance: {
    theme: 'dark',
  },
  autonomy: {
    autoApproveRead: true,
    autoApproveNavigate: true,
    autoApproveClick: false,
    autoApproveType: false,
    autoApproveForms: false,
    trustedSites: ['google.com', 'wikipedia.org', 'duckduckgo.com'],
  },
  webhook: {
    enabled: true,
    url: `http://127.0.0.1:${WEBHOOK_PORT}`,
    secret: '',
    notifyOnRobinChat: true,
    notifyOnActivity: true,
  },
  onboardingComplete: false,
};

// ─── Manager ───

/**
 * ConfigManager — Manages Tandem's configuration.
 *
 * Loads from ~/.tandem/config.json on startup.
 * Supports partial updates via PATCH semantics.
 * Emits change callbacks for live application of settings.
 */
export class ConfigManager {
  // === 1. Private state ===
  private config: TandemConfig;
  private configPath: string;
  private changeListeners: Array<(config: TandemConfig, changed: Partial<TandemConfig>) => void> = [];

  // === 2. Constructor ===
  constructor() {
    const baseDir = tandemDir();
    if (!fs.existsSync(baseDir)) {
      fs.mkdirSync(baseDir, { recursive: true });
    }
    this.configPath = path.join(baseDir, 'config.json');
    this.config = this.load();

    // Auto-sync webhook.secret with OpenClaw hooks.token if empty
    void this.autoSyncWebhookSecret();
  }

  // === 4. Public methods ===

  /** Get the full config */
  getConfig(): TandemConfig {
    return JSON.parse(JSON.stringify(this.config));
  }

  /** Partial update — deep merges the patch into config */
  updateConfig(patch: Record<string, unknown>): TandemConfig {
    const normalizedPatch = this.normalizePatch(patch);
    const merged = this.deepMerge(this.config as unknown as Record<string, unknown>, normalizedPatch) as unknown as TandemConfig;
    // Enforce clipboard always true
    merged.screenshots.clipboard = true;
    this.config = this.normalizeConfig(merged);
    this.save();
    this.notifyListeners(normalizedPatch as Partial<TandemConfig>);
    return this.getConfig();
  }

  isQuickLink(url: string): boolean {
    try {
      const normalizedUrl = normalizeQuickLinkUrl(url);
      return this.config.general.quickLinks.some((link) => {
        try {
          return normalizeQuickLinkUrl(link.url) === normalizedUrl;
        } catch {
          return false;
        }
      });
    } catch {
      return false;
    }
  }

  addQuickLink(label: string, url: string): TandemConfig {
    const normalizedLabel = label.trim();
    const normalizedUrl = normalizeQuickLinkUrl(url);
    const existing = this.config.general.quickLinks.filter((link) => {
      try {
        return normalizeQuickLinkUrl(link.url) !== normalizedUrl;
      } catch {
        return true;
      }
    });

    return this.updateConfig({
      general: {
        quickLinks: [
          ...existing,
          {
            label: normalizedLabel,
            url: normalizedUrl,
          },
        ],
      },
    });
  }

  removeQuickLink(url: string): TandemConfig {
    const normalizedUrl = normalizeQuickLinkUrl(url);
    return this.updateConfig({
      general: {
        quickLinks: this.config.general.quickLinks.filter((link) => {
          try {
            return normalizeQuickLinkUrl(link.url) !== normalizedUrl;
          } catch {
            return true;
          }
        }),
      },
    });
  }

  /** Register a change listener */
  onChange(listener: (config: TandemConfig, changed: Partial<TandemConfig>) => void): void {
    this.changeListeners.push(listener);
  }

  // === 7. Private helpers ===

  /**
   * Auto-sync webhook.secret with OpenClaw hooks.token.
   * Runs async during startup, does not block config load.
   * Always syncs — not just when empty — so token rotations are picked up automatically.
   */
  private async autoSyncWebhookSecret(): Promise<void> {
    const status = await detectOpenClaw();

    if (status.ok && status.hooksToken) {
      if (this.config.webhook.secret !== status.hooksToken) {
        log.info('✅ Auto-synced webhook.secret with OpenClaw hooks.token');
        this.config.webhook.secret = status.hooksToken;
        this.save();
      }
    } else if (!this.config.webhook.secret) {
      log.debug('OpenClaw not detected — webhook.secret remains empty');
    }
  }

  /** Load config from disk, merging with defaults */
  private load(): TandemConfig {
    try {
      if (fs.existsSync(this.configPath)) {
        const raw = JSON.parse(fs.readFileSync(this.configPath, 'utf-8'));
        let apiListenHostMigrated = false;
        // Backward compat: migrate old kees* config keys
        if (raw.general) {
          if (raw.general.keesPanelPosition && !raw.general.wingmanPanelPosition) {
            raw.general.wingmanPanelPosition = raw.general.keesPanelPosition;
          }
          if (raw.general.keesPanelDefaultOpen !== undefined && raw.general.wingmanPanelDefaultOpen === undefined) {
            raw.general.wingmanPanelDefaultOpen = raw.general.keesPanelDefaultOpen;
          }
          if (raw.general.startPage === 'kees') {
            raw.general.startPage = 'wingman';
          }
          // Normalize the listen host to the loopback-only security boundary.
          if (!Object.prototype.hasOwnProperty.call(raw.general, 'apiListenHost') || raw.general.apiListenHost !== LOOPBACK_API_LISTEN_HOST) {
            raw.general.apiListenHost = LOOPBACK_API_LISTEN_HOST;
            apiListenHostMigrated = true;
          }
          delete raw.general.keesPanelPosition;
          delete raw.general.keesPanelDefaultOpen;
        }
        const merged = this.deepMerge(DEFAULT_CONFIG as unknown as Record<string, unknown>, raw) as unknown as TandemConfig;
        const normalized = this.normalizeConfig(merged);
        if (apiListenHostMigrated) {
          fs.writeFileSync(this.configPath, JSON.stringify(normalized, null, 2));
        }
        return normalized;
      }
    } catch (e) {
      log.warn('Config file corrupted, using defaults:', e instanceof Error ? e.message : String(e));
    }
    return this.normalizeConfig(JSON.parse(JSON.stringify(DEFAULT_CONFIG)) as TandemConfig);
  }

  /** Save config to disk */
  private save(): void {
    try {
      fs.writeFileSync(this.configPath, JSON.stringify(this.config, null, 2));
    } catch (e) {
      log.warn('Config save failed:', e instanceof Error ? e.message : String(e));
    }
  }

  /** Deep merge source into target (returns new object) */
  private deepMerge(target: Record<string, unknown>, source: Record<string, unknown>): Record<string, unknown> {
    const result = { ...target };
    for (const key of Object.keys(source)) {
      const sourceVal = source[key];
      const targetVal = target[key];
      if (
        sourceVal &&
        typeof sourceVal === 'object' &&
        !Array.isArray(sourceVal) &&
        targetVal &&
        typeof targetVal === 'object' &&
        !Array.isArray(targetVal)
      ) {
        result[key] = this.deepMerge(targetVal as Record<string, unknown>, sourceVal as Record<string, unknown>);
      } else {
        result[key] = sourceVal;
      }
    }
    return result;
  }

  private normalizeConfig(config: TandemConfig): TandemConfig {
    return {
      ...config,
      general: {
        ...config.general,
        apiListenHost: normalizeApiListenHost(config.general.apiListenHost),
        apiPort: normalizeApiPort(config.general.apiPort),
        quickLinks: this.normalizeQuickLinks(config.general.quickLinks),
      },
    };
  }

  private normalizePatch(patch: Record<string, unknown>): Record<string, unknown> {
    const normalized = { ...patch };
    const general = normalized.general;
    if (general && typeof general === 'object' && !Array.isArray(general)) {
      const normalizedGeneral = { ...(general as Record<string, unknown>) };
      if (Object.prototype.hasOwnProperty.call(normalizedGeneral, 'apiPort')) {
        normalizedGeneral.apiPort = parseApiPort(normalizedGeneral.apiPort);
      }
      normalized.general = normalizedGeneral;
    } else if (Object.prototype.hasOwnProperty.call(normalized, 'general') && general !== undefined) {
      throw new ConfigValidationError('general config must be an object.');
    }
    return normalized;
  }

  private normalizeQuickLinks(rawLinks: unknown): QuickLinkConfig[] {
    if (!Array.isArray(rawLinks)) {
      return DEFAULT_QUICK_LINKS.map((link) => ({ ...link }));
    }

    return rawLinks
      .map((link, index) => this.normalizeQuickLink(link, index))
      .filter((link): link is QuickLinkConfig => link !== null);
  }

  private normalizeQuickLink(rawLink: unknown, index: number): QuickLinkConfig | null {
    if (!rawLink || typeof rawLink !== 'object') {
      return null;
    }

    const candidate = rawLink as Partial<QuickLinkConfig>;
    const label = typeof candidate.label === 'string' ? candidate.label.trim() : '';
    const url = typeof candidate.url === 'string' ? candidate.url.trim() : '';

    if (!label || !url) {
      return null;
    }

    const id = typeof candidate.id === 'string' && candidate.id.trim()
      ? candidate.id.trim()
      : `quick-link-${index + 1}`;

    try {
      return { id, label, url: normalizeQuickLinkUrl(url) };
    } catch {
      return null;
    }
  }

  /** Notify all change listeners */
  private notifyListeners(changed: Partial<TandemConfig>): void {
    for (const listener of this.changeListeners) {
      try {
        listener(this.config, changed);
      } catch (e) {
        log.warn('Config change listener error:', e instanceof Error ? e.message : String(e));
      }
    }
  }
}
