import { createExecutionContext, waitOnExecutionContext } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from '../src/index';

type Route = (url: URL, init?: RequestInit) => Response | Promise<Response>;

// Replaces outbound fetch; DoH answers A records by default so only the site request needs a route
function mockFetch(site: Route, extra: Record<string, Route> = {}) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (extra[url.host]) {
      return extra[url.host](url, init);
    }
    if (url.host === 'cloudflare-dns.com') {
      return Response.json({ Answer: [{ type: 1, data: '93.184.216.34' }] });
    }
    return site(url, init);
  });
}

async function call(path: string, method = 'GET') {
  const ctx = createExecutionContext();
  const response = await worker.fetch(new Request(`https://ip.t-slen.com${path}`, { method }), env, ctx);
  await waitOnExecutionContext(ctx);
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('routing', () => {
  it('rejects non-GET requests', async () => {
    expect((await call('/api/ssl?domain=example.com', 'POST')).status).toBe(405);
  });

  it('returns 404 for unknown paths', async () => {
    expect((await call('/api/nope')).status).toBe(404);
  });
});

describe('SSL check', () => {
  it.each(['', 'not a domain', '127.0.0.1', 'localhost', 'a..com'])('rejects invalid domain %j', async (domain) => {
    const fetch = mockFetch(() => new Response(null));
    const { status, body } = await call(`/api/ssl?domain=${encodeURIComponent(domain)}`);
    expect(status).toBe(400);
    expect(body.error).toBeTypeOf('string');
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([200, 301, 403, 500])('is valid when the site answers HTTP %i', async (code) => {
    mockFetch(() => new Response(null, { status: code }));
    const { body } = await call('/api/ssl?domain=example.com');
    expect(body).toEqual({ domain: 'example.com', status: 'valid' });
  });

  it.each([
    ['TLS handshake failed: invalid peer certificate: "x" certificate is expired', 'The certificate has expired'],
    ['TLS handshake failed: invalid peer certificate: NotValidForName', 'The certificate does not match the domain'],
    ['TLS handshake failed: certificate is not trusted', 'The certificate is not trusted'],
    ['SSL handshake error', 'The TLS handshake failed'],
  ])('is invalid on TLS error %j', async (message, reason) => {
    mockFetch(() => Promise.reject(new Error(`Network connection failed: ${message}`)));
    const { body } = await call('/api/ssl?domain=example.com');
    expect(body).toEqual({ domain: 'example.com', status: 'invalid', message: reason });
  });

  it.each([525, 526])('is invalid when the edge answers HTTP %i for a bad certificate', async (code) => {
    mockFetch(() => new Response(null, { status: code }));
    expect((await call('/api/ssl?domain=example.com')).body.status).toBe('invalid');
  });

  it('is unreachable when the domain does not resolve', async () => {
    const site = vi.fn(() => new Response(null));
    mockFetch(site, { 'cloudflare-dns.com': () => Response.json({ Status: 3 }) });
    const { body } = await call('/api/ssl?domain=nonexistent.example');
    expect(body.status).toBe('unreachable');
    expect(site).not.toHaveBeenCalled();
  });

  it('is unreachable on timeout', async () => {
    mockFetch(() => Promise.reject(new DOMException('timed out', 'TimeoutError')));
    const { body } = await call('/api/ssl?domain=example.com');
    expect(body).toMatchObject({ status: 'unreachable', message: 'The site did not respond in time' });
  });

  it('is unreachable when the connection fails for another reason', async () => {
    mockFetch(() => Promise.reject(new Error('Network connection lost.')));
    expect((await call('/api/ssl?domain=example.com')).body.status).toBe('unreachable');
  });

  it('still checks the site when DNS-over-HTTPS is down', async () => {
    mockFetch(() => new Response(null), { 'cloudflare-dns.com': () => Promise.reject(new Error('down')) });
    expect((await call('/api/ssl?domain=example.com')).body.status).toBe('valid');
  });
});

describe('Location lookup', () => {
  const maxmind = (route: Route) => mockFetch(() => new Response(null, { status: 599 }), { 'geolite.info': route });

  it.each(['', '1.2.3', '999.1.1.1', 'example.com'])('rejects invalid IP %j', async (ip) => {
    const fetch = maxmind(() => Response.json({}));
    expect((await call(`/api/location?ip=${encodeURIComponent(ip)}`)).status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('returns country, city and coordinates, sending MaxMind credentials', async () => {
    const fetch = maxmind(() =>
      Response.json({
        country: { names: { en: 'Germany' } },
        city: { names: { en: 'Berlin' } },
        location: { latitude: 52.52, longitude: 13.405 },
      }),
    );
    const { status, body } = await call('/api/location?ip=1.1.1.1');
    expect(status).toBe(200);
    expect(body).toEqual({ country: 'Germany', city: 'Berlin', latitude: 52.52, longitude: 13.405 });
    const [, init] = fetch.mock.calls[0];
    expect(new Headers(init?.headers).get('Authorization')).toBe('Basic ' + btoa('test-account:test-key'));
  });

  it('leaves out unknown fields instead of filling them with placeholders', async () => {
    maxmind(() => Response.json({ registered_country: { names: { en: 'United States' } } }));
    expect((await call('/api/location?ip=8.8.4.4')).body).toEqual({ country: 'United States' });
  });

  it('serves repeat lookups from cache', async () => {
    const fetch = maxmind(() => Response.json({ country: { names: { en: 'France' } } }));
    await call('/api/location?ip=2.2.2.2');
    const { body } = await call('/api/location?ip=2.2.2.2');
    expect(body).toEqual({ country: 'France' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('returns 404 when MaxMind has no data for the IP, and caches that answer', async () => {
    const fetch = maxmind(() => Response.json({ code: 'IP_ADDRESS_NOT_FOUND' }, { status: 404 }));
    expect((await call('/api/location?ip=3.3.3.3')).status).toBe(404);
    expect((await call('/api/location?ip=3.3.3.3')).status).toBe(404);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('returns 404 for private addresses', async () => {
    maxmind(() => Response.json({ code: 'IP_ADDRESS_RESERVED' }, { status: 400 }));
    const { status, body } = await call('/api/location?ip=10.0.0.1');
    expect(status).toBe(404);
    expect(body.error).toMatch(/private/);
  });

  it('returns 503 without caching when MaxMind refuses the credentials', async () => {
    const fetch = maxmind(() => Response.json({ code: 'AUTHORIZATION_INVALID' }, { status: 401 }));
    expect((await call('/api/location?ip=4.4.4.4')).status).toBe(503);
    expect((await call('/api/location?ip=4.4.4.4')).status).toBe(503);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('accepts IPv6 addresses', async () => {
    maxmind(() => Response.json({ country: { names: { en: 'Japan' } } }));
    expect((await call('/api/location?ip=2001:db8::1')).body).toEqual({ country: 'Japan' });
  });
});
