export const ENV = {
  APP_NAME: import.meta.env.VITE_APP_NAME || 'VitalSync',
  API_BASE_URL: (import.meta.env.VITE_API_BASE_URL || 'http://localhost/vitalsync_background').replace(/\/+$/, ''),
  API_PROXY_PREFIX: (import.meta.env.VITE_API_PROXY_PREFIX || '/vs-api').replace(/\/+$/, ''),
  USE_PROXY: import.meta.env.VITE_USE_PROXY !== 'false',
} as const;

export function isTunnelHost(url: string): boolean {
  return /(loca\.lt|ngrok|trycloudflare\.com)/i.test(url);
}

function alignHostToBrowserOrigin(configuredUrl: string): string {
  if (typeof window === 'undefined') return configuredUrl;
  try {
    const parsed = new URL(configuredUrl, window.location.origin);
    const browserHost = window.location.hostname;
    const isLocalTarget = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    const isBrowserLocal = browserHost === 'localhost' || browserHost === '127.0.0.1';
    if (browserHost && (isLocalTarget || isBrowserLocal) && parsed.hostname !== browserHost) {
      parsed.hostname = browserHost;
      return parsed.toString().replace(/\/+$/, '');
    }
  } catch {
    // keep configuredUrl if relative or unparseable
  }
  return configuredUrl;
}

export function resolveApiBaseUrl(): string {
  if (!ENV.USE_PROXY) {
    return alignHostToBrowserOrigin(ENV.API_BASE_URL);
  }

  // If built static bundle is served directly under Apache (not Vite dev/preview), bypass /vs-api proxy cleanly
  if (typeof window !== 'undefined' && !import.meta.env.DEV) {
    const isApacheSubpath = window.location.pathname.includes('/vitalsync_background');
    const isStandardWebPort = window.location.port === '' || window.location.port === '80' || window.location.port === '443';
    if (isApacheSubpath || (isStandardWebPort && window.location.port !== '4173')) {
      return alignHostToBrowserOrigin(ENV.API_BASE_URL);
    }
  }

  return ENV.API_PROXY_PREFIX;
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
