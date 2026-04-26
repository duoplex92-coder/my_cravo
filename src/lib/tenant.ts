export function getTenantFromHost(hostname: string): string | null {
  const cleanHost = hostname.split(":")[0].toLowerCase();
  const localHosts = new Set(["localhost", "127.0.0.1"]);

  if (localHosts.has(cleanHost)) {
    return null;
  }

  const segments = cleanHost.split(".");
  if (segments.length < 3) {
    return null;
  }

  return segments[0] || null;
}
