import fs from 'fs';
import os from 'os';
import path from 'path';
import { NotImplementedError, type PlatformId } from '../errors';
import type { PathsAdapter } from '../types';

const PRODUCT_DATA_DIR = 'Local Host';

// Phase 0: Local Host uses independent data root. Do NOT fall back to ~/.tandem.
// Tandem data at ~/.tandem / ~/Library/Application Support/Tandem Browser remains untouched.
// Final public bundle ID is a release decision — dev ID is dev.local-host.browser.
const LOCAL_HOST_DATA_DIR = '.local-host';

function createNodePathsAdapter(resolveRoot: () => string): PathsAdapter {
  return {
    tandemDir: (...subpath) => path.join(resolveRoot(), ...subpath),
    ensureDir: (dir) => {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      return dir;
    },
  };
}

function localHostRoot(): string {
  return path.join(os.homedir(), LOCAL_HOST_DATA_DIR);
}

function windowsLocalHostRoot(): string {
  const appData = process.env.APPDATA?.trim() || path.join(os.homedir(), 'AppData', 'Roaming');
  return path.join(appData, PRODUCT_DATA_DIR);
}

export function createDarwinPathsAdapter(): PathsAdapter {
  return createNodePathsAdapter(localHostRoot);
}

export function createLinuxPathsAdapter(): PathsAdapter {
  return createNodePathsAdapter(localHostRoot);
}

export function createWindowsPathsAdapter(): PathsAdapter {
  return createNodePathsAdapter(windowsLocalHostRoot);
}

export function createUnsupportedPathsAdapter(platform: PlatformId): PathsAdapter {
  return {
    tandemDir: () => {
      throw new NotImplementedError('User data paths', platform, 'phase-4');
    },
    ensureDir: () => {
      throw new NotImplementedError('User data paths', platform, 'phase-4');
    },
  };
}
