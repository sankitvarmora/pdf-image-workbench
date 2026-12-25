import { describe, expect, it } from 'vitest';
import nextConfig from '../next.config';
import { contentSecurityPolicy, type Settings } from './security-headers';

function rule(name: string, settings: Settings = {}, isDevelopment = false): string[] {
  const rules = contentSecurityPolicy(settings, isDevelopment).split('; ');
  return rules.find((text) => text.startsWith(`${name} `))?.split(' ') ?? [];
}

const live = {
  NEXT_PUBLIC_API_URL: 'https://api.example.com/',
  STORAGE_URL: 'https://files.example.com/bucket',
};

describe('contentSecurityPolicy', () => {
  it('lets the page talk to our own services only', () => {
    expect(rule('connect-src', live)).toEqual([
      'connect-src',
      "'self'",
      'blob:',
      'https://api.example.com',
      'https://files.example.com',
    ]);
  });

  it('adds the CDN, the analytics and Turnstile only when they are set', () => {
    const settings = {
      ...live,
      NEXT_PUBLIC_ASSETS_URL: 'https://assets.example.com',
      NEXT_PUBLIC_UMAMI_URL: 'https://stats.example.com',
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: 'key',
    };
    expect(rule('connect-src', settings)).toContain('https://stats.example.com');
    expect(rule('script-src', settings)).toContain('https://assets.example.com');
    expect(rule('frame-src', settings)).toEqual(['frame-src', 'https://challenges.cloudflare.com']);
    expect(rule('frame-src')).toEqual(['frame-src', "'none'"]);
    expect(rule('script-src').join(' ')).not.toContain('https:');
  });

  it('allows eval in development only', () => {
    expect(rule('script-src')).not.toContain("'unsafe-eval'");
    expect(rule('script-src', {}, true)).toContain("'unsafe-eval'");
  });

  it('lets the page talk to the converter instead of the job API', () => {
    const at = (address: string) =>
      rule('connect-src', { NEXT_PUBLIC_CONVERTER_URL: address }).slice(3);
    expect(at('/convert')).toEqual([]);
    expect(at('https://c.example.com/convert')).toEqual([
      'https://c.example.com',
      'wss://c.example.com',
    ]);
  });

  it('stops a build that would break every download', () => {
    expect(() => rule('connect-src', { ...live, STORAGE_URL: '' })).toThrow('STORAGE_URL');
    expect(() => rule('connect-src', { NEXT_PUBLIC_API_URL: 'api.example.com' })).toThrow('full');
  });
});

it('puts the headers on every address', async () => {
  const rules = (await nextConfig.headers?.()) ?? [];
  const everywhere = rules.find(({ source }) => source === '/:path*')?.headers ?? [];
  expect(everywhere.map(({ key }) => key)).toEqual(
    expect.arrayContaining([
      'Content-Security-Policy',
      'Strict-Transport-Security',
      'X-Content-Type-Options',
      'X-Frame-Options',
      'Permissions-Policy',
    ]),
  );
});
