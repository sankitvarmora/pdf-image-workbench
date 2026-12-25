// The security headers of every page, for next.config.ts. The Content-Security-Policy also keeps
// our promise about files: the browser itself refuses to send anything to an address that isn't
// listed here.

export type Settings = Partial<Record<string, string>>;

const localApi = 'http://localhost:8080';
const localFiles = 'http://localhost:8333';
const turnstile = 'https://challenges.cloudflare.com';

/** Only scheme and host, because a path in a policy would refuse the addresses under it. */
function originOf(name: string, address: string): string {
  if (!URL.canParse(address)) throw new Error(`${name} must be a full address, such as https://…`);
  return new URL(address).origin;
}

/** A path is on our own site, which `'self'` allows already, also for WebSockets. */
function converterSources(address: string): string[] {
  if (address.startsWith('/')) return [];
  const origin = originOf('NEXT_PUBLIC_CONVERTER_URL', address);
  return [origin, origin.replace('http', 'ws')];
}

export function contentSecurityPolicy(settings: Settings, isDevelopment: boolean): string {
  const optional = (name: string) => {
    const address = settings[name];
    return address ? [originOf(name, address)] : [];
  };
  // The live site converts with its own server, so it needs no job API and no storage.
  const converter = settings.NEXT_PUBLIC_CONVERTER_URL;
  const api = originOf('NEXT_PUBLIC_API_URL', settings.NEXT_PUBLIC_API_URL || localApi);
  if (!converter && api !== localApi && !settings.STORAGE_URL) {
    throw new Error(
      'Set STORAGE_URL to the address that download links of the API start with. Without it, browsers refuse the results of every server tool.',
    );
  }
  const storage = originOf('STORAGE_URL', settings.STORAGE_URL || localFiles);
  const servers = converter ? converterSources(converter) : [api, storage];
  const assets = optional('NEXT_PUBLIC_ASSETS_URL');
  const botCheck = settings.NEXT_PUBLIC_TURNSTILE_SITE_KEY ? [turnstile] : [];

  const rules: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': [
      "'self'",
      // Next.js writes scripts into its static pages, and they differ on each page. A nonce would
      // need a server to make every page again for every visitor.
      "'unsafe-inline'",
      // PDF.js has parts in WASM. This doesn't allow `eval`.
      "'wasm-unsafe-eval'",
      ...(isDevelopment ? ["'unsafe-eval'"] : []),
      ...assets,
      ...botCheck,
    ],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'blob:', 'data:'],
    'font-src': ["'self'", 'data:'],
    'connect-src': [
      "'self'",
      'blob:',
      ...servers,
      ...assets,
      ...optional('NEXT_PUBLIC_UMAMI_URL'),
      ...(isDevelopment ? ['ws:'] : []),
    ],
    // `blob:` is for PDF.js, which starts its worker that way from another address.
    'worker-src': ["'self'", 'blob:'],
    'frame-src': botCheck.length > 0 ? botCheck : ["'none'"],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
  };
  return Object.entries(rules)
    .map(([name, sources]) => `${name} ${sources.join(' ')}`)
    .join('; ');
}

export function securityHeaders(settings: Settings, isDevelopment: boolean) {
  return [
    { key: 'Content-Security-Policy', value: contentSecurityPolicy(settings, isDevelopment) },
    // Browsers ignore this over plain HTTP, such as on localhost.
    { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    // For browsers that don't know `frame-ancestors`.
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
    // The scanner tool will need the camera. Then change it to `camera=(self)`.
    {
      key: 'Permissions-Policy',
      value:
        'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), browsing-topics=()',
    },
  ];
}
