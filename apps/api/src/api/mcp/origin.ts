function normalizeOrigin(url: string): string {
  return url.replace(/\/$/, '');
}

function isLocalDevOrigin(origin: string): boolean {
  try {
    const { protocol, hostname } = new URL(origin);
    if (protocol !== 'http:' && protocol !== 'https:') return false;
    return hostname === 'localhost' || hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

/**
 * Guards against DNS-rebinding / drive-by browser requests. Missing Origin (desktop
 * MCP clients, CLIs) is allowed. In development any localhost origin is allowed so
 * MCP Inspector can connect.
 */
export function isAllowedMcpOrigin(
  origin: string | undefined,
  allowedOrigins: string[],
  isProduction: boolean,
): boolean {
  if (!origin) return true;
  const normalized = normalizeOrigin(origin);
  if (allowedOrigins.map(normalizeOrigin).includes(normalized)) return true;
  return !isProduction && isLocalDevOrigin(normalized);
}
