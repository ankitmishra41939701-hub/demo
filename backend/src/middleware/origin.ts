import type { Config } from '../config';

// localhost and private LAN addresses, so phones on your Wi-Fi work in development.
const PRIVATE_ORIGIN =
  /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|10(\.\d+){3}|192\.168(\.\d+){2}|172\.(1[6-9]|2\d|3[01])(\.\d+){2})(:\d+)?$/;

/**
 * Accepts requests without an Origin, pages served by this same server, and
 * configured origins. With nothing configured outside production, private
 * network origins are accepted too.
 */
export function isOriginAllowed(
  config: Config,
  origin: string | undefined,
  host: string | undefined,
): boolean {
  if (!origin) return true;
  if (config.corsOrigins.includes(origin)) return true;
  try {
    if (host && new URL(origin).host === host) return true;
  } catch {
    return false;
  }
  return !config.production && config.corsOrigins.length === 0 && PRIVATE_ORIGIN.test(origin);
}
