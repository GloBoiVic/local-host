# Local Host — Content Policy

## Authority

This is the sole authority for LOCAL vs REMOTE media behavior. Security is in `SECURITY.md`; agent access is in `AGENT-POLICY.md`.

## Origin Classes

- **LOCAL:** `localhost`, `*.localhost`, `127.0.0.0/8`, `::1`
- **REMOTE:** Everything else. Private LAN addresses remain REMOTE for V1.

## Capability Matrix

| Capability             | REMOTE | LOCAL |
| ---------------------- | -----: | ----: |
| HTML / Text / CSS / JS |  Allow | Allow |
| SVG / Fonts / Forms    |  Allow | Allow |
| Fetch/XHR / WebSockets |  Allow | Allow |
| Canvas / WebGL / CSS animations | Allow | Allow |
| Raster images (incl. animated) | Block | Allow |
| Video / Audio          |  Block | Allow |

## Rules

- **Raster images:** Block all REMOTE raster regardless of format (JPEG, PNG, WebP, AVIF, GIF, BMP, TIFF). Use browser resource-type classification, not extensions. CSS background rasters are also blocked; gradients remain allowed.
- **SVG:** `image/svg+xml` is never blocked as raster.
- **Video/audio:** Block conventional REMOTE resources; LOCAL unrestricted.
- **Data/blob:** `data:`/`blob:` does not bypass policy; enforce on actual content type where practical.
- **Favicons:** Allowed as a narrow browser-chrome exception to the remote raster-image policy.
- **PDFs:** Supported without rewriting imagery.
- **Downloads:** Explicit user downloads are allowed; restriction governs rendered content only.

## Observability

Track blocked raster count, blocked media count, and total blocked. V1 may surface compatibility info but must not auto-reject sites on thresholds.

## No Remote Exceptions

No show-image, play-media, or per-domain temporary allowances.

## Adversarial Scope

V1 blocks conventional media resources. It is not responsible for defeating canvas/WebGL/JS-generated pixels or unconventional synthesis.
