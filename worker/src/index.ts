import { error, json } from './http';
import { lookupLocation, type LocationEnv } from './location';
import { checkSsl } from './ssl';
import { isDomain, isIp } from './validate';

export type Env = LocationEnv;

const LOCATION_CACHE_SECONDS = 7 * 24 * 60 * 60;

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    if (request.method !== 'GET') {
      return error('Method not allowed', 405);
    }
    const url = new URL(request.url);
    switch (url.pathname) {
      case '/api/ssl':
        return handleSsl(url);
      case '/api/location':
        return handleLocation(url, env, ctx);
      default:
        return error('Not found', 404);
    }
  },
} satisfies ExportedHandler<Env>;

async function handleSsl(url: URL): Promise<Response> {
  const domain = (url.searchParams.get('domain') ?? '').trim().toLowerCase();
  if (!isDomain(domain)) {
    return error('Please enter a valid domain name, e.g. example.com', 400);
  }
  return json(await checkSsl(domain));
}

async function handleLocation(url: URL, env: Env, ctx: ExecutionContext): Promise<Response> {
  const ip = (url.searchParams.get('ip') ?? '').trim().toLowerCase();
  if (!isIp(ip)) {
    return error('Please enter a valid IPv4 or IPv6 address, e.g. 8.8.8.8', 400);
  }

  // Cached per IP so repeat lookups don't spend the MaxMind daily quota
  const cacheKey = new Request(`${url.origin}/api/location?ip=${encodeURIComponent(ip)}`);
  const cache = caches.default;
  const cached = await cache.match(cacheKey);
  if (cached) {
    return cached;
  }

  const result = await lookupLocation(ip, env);
  if (!result.found) {
    switch (result.reason) {
      case 'not-found':
        return error('Location not found for this IP address', 404);
      case 'reserved':
        return error('This is a private or reserved IP address', 404);
      default:
        return error('Location lookup is temporarily unavailable', 503);
    }
  }

  const response = json(result.location, 200, { 'Cache-Control': `public, max-age=${LOCATION_CACHE_SECONDS}` });
  ctx.waitUntil(cache.put(cacheKey, response.clone()));
  return response;
}
