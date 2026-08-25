/**
 * Trust-boundary origin classifier — sole source of LOCAL/REMOTE truth.
 * LOCAL = localhost, *.localhost, 127.0.0.0/8, ::1
 * Everything else (incl. private LAN, file:, about:, data:, blob:, chrome:, devtools:, malformed) = REMOTE
 * @see context/CONTENT-POLICY.md, ARCHITECTURE.md
 */

export type Trust = 'local' | 'remote';

/**
 * Returns true if hostname is within 127.0.0.0/8 (exact IPv4 literal, each octet 0-255).
 */
export function isLocalIPv4(hostname: string): boolean {
  // hostname already lowercased & trailing-dot stripped before calling, but handle defensively
  const h = hostname.toLowerCase().trim();
  // Quick prefix check then strict octet validation to avoid matching 127.0.0.1.evil.com (not reached here)
  if (!h.startsWith('127.')) return false;
  const parts = h.split('.');
  if (parts.length !== 4) return false;
  for (const p of parts) {
    if (p.length === 0 || p.length > 3) return false;
    if (!/^\d+$/.test(p)) return false;
    const n = Number(p);
    if (n < 0 || n > 255) return false;
  }
  return parts[0] === '127';
}

/**
 * Returns true if normalized hostname is LOCAL.
 * Assumes hostname is already extracted from URL (no port/brackets), lowercased, trailing-dot removed.
 */
export function isLocalHostname(hostname: string): boolean {
  let h = hostname.toLowerCase().trim().replace(/\.$/, '');
  if (h.startsWith('[') && h.endsWith(']')) h = h.slice(1, -1);
  if (h === 'localhost') return true;
  if (h.endsWith('.localhost') && h.length > '.localhost'.length) return true;
  if (h === '::1') return true;
  // Full zero-compressed expansion is not required by spec — only `::1`
  if (h === '0:0:0:0:0:0:0:1') return true;
  if (isLocalIPv4(h)) return true;
  return false;
}

/**
 * Classify rawUrl as LOCAL or REMOTE.
 * Fail-closed: empty, malformed, scheme without meaningful LOCAL hostname, or non-http(s) with empty hostname → REMOTE.
 */
export function classifyOrigin(rawUrl: string): Trust {
  if (!rawUrl || typeof rawUrl !== 'string') return 'remote';
  const trimmed = rawUrl.trim();
  if (!trimmed) return 'remote';

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return 'remote';
  }

  // URL.hostname is empty for file:, data:, blob:, about: etc. — those are REMOTE
  // For chrome:/devtools:/ about: we may have hostname like 'settings' — classify those too (all REMOTE except LOCAL cases)
  const hostname = url.hostname;

  // Empty hostname → REMOTE (file:, data:, blob:, about:blank, malformed)
  if (!hostname) return 'remote';

  // URL.hostname for IPv6 like http://[::1]:3000 returns '::1' (without brackets); also handle bracketed form defensively
  let normalized = hostname.toLowerCase().trim();
  // Defensive: strip brackets if present (should not occur for URL.hostname but handles direct hostname inputs in tests)
  if (normalized.startsWith('[') && normalized.endsWith(']')) {
    normalized = normalized.slice(1, -1);
  }
  normalized = normalized.replace(/\.$/, '');

  if (!normalized) return 'remote';

  return isLocalHostname(normalized) ? 'local' : 'remote';
}
