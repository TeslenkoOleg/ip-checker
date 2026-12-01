import { error, json } from './http';
import { lookupLocation, type LocationEnv } from './location';
import { checkSsl } from './ssl';
import { isDomain, isIp } from './validate';

const DAY_SECONDS = 24 * 60 * 60;
const FOUND_CACHE_SECONDS = 7 * DAY_SECONDS;
// Shorter, so a range MaxMind starts covering shows up within a day
const NOT_FOUND_CACHE_SECONDS = DAY_SECONDS;

export default {
  async fetch(request: Request, env: LocationEnv, ctx: ExecutionContext): Promise<Response> {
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
} satisfies ExportedHandler<LocationEnv>;

async function handleSsl(url: URL): Promise<Response> {
  const domain = (url.searchParams.get('domain') ?? '').trim().toLowerCase();
  if (!isDomain(domain)) {
    return error('Please enter a valid domain name, e.g. example.com', 400);
  }
  return json(await checkSsl(domain));
}

async function handleLocation(url: URL, env: LocationEnv, ctx: ExecutionContext): Promise<Response> {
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

  const response = await locationResponse(ip, env);
  // An unavailable MaxMind (503) is not cached, so the next request retries
  if (response.status !== 503) {
    ctx.waitUntil(cache.put(cacheKey, response.clone()));
  }
  return response;
}

async function locationResponse(ip: string, env: LocationEnv): Promise<Response> {
  const result = await lookupLocation(ip, env);
  if (result.found) {
    return json(result.location, 200, { 'Cache-Control': `public, max-age=${FOUND_CACHE_SECONDS}` });
  }
  const notFoundCache = { 'Cache-Control': `public, max-age=${NOT_FOUND_CACHE_SECONDS}` };
  switch (result.reason) {
    case 'not-found':
      return error('Location not found for this IP address', 404, notFoundCache);
    case 'reserved':
      return error('This is a private or reserved IP address', 404, notFoundCache);
    default:
      return error('Location lookup is temporarily unavailable', 503);
  }
}
