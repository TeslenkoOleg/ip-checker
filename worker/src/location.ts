import { UPSTREAM_TIMEOUT_MS } from './http';

export interface Location {
  country?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
}

export interface LocationEnv {
  MAXMIND_ACCOUNT_ID: string;
  MAXMIND_LICENSE_KEY: string;
}

export type LocationResult =
  | { found: true; location: Location }
  | { found: false; reason: 'not-found' | 'reserved' | 'unavailable' };

interface MaxMindCity {
  country?: { names?: { en?: string } };
  registered_country?: { names?: { en?: string } };
  city?: { names?: { en?: string } };
  location?: { latitude?: number; longitude?: number };
}

const ENDPOINT = 'https://geolite.info/geoip/v2.1/city/';

// Looks the IP up in the MaxMind GeoLite web service (see docs/adr/0001)
export async function lookupLocation(ip: string, env: LocationEnv): Promise<LocationResult> {
  if (!env.MAXMIND_ACCOUNT_ID || !env.MAXMIND_LICENSE_KEY) {
    console.error('MaxMind credentials are not configured');
    return { found: false, reason: 'unavailable' };
  }
  let response: Response;
  try {
    response = await fetch(ENDPOINT + encodeURIComponent(ip), {
      headers: {
        Authorization: 'Basic ' + btoa(`${env.MAXMIND_ACCOUNT_ID}:${env.MAXMIND_LICENSE_KEY}`),
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch (err) {
    console.error('MaxMind request failed', err);
    return { found: false, reason: 'unavailable' };
  }

  if (response.ok) {
    return { found: true, location: toLocation((await response.json()) as MaxMindCity) };
  }
  const body = (await response.json().catch(() => ({}))) as { code?: string };
  if (body.code === 'IP_ADDRESS_NOT_FOUND') {
    return { found: false, reason: 'not-found' };
  }
  if (body.code === 'IP_ADDRESS_RESERVED') {
    return { found: false, reason: 'reserved' };
  }
  // Bad credentials, exhausted quota or MaxMind outage
  console.error('MaxMind error', response.status, body.code);
  return { found: false, reason: 'unavailable' };
}

// Unknown fields are left out instead of being filled with placeholders
function toLocation(data: MaxMindCity): Location {
  const location: Location = {};
  const country = data.country?.names?.en ?? data.registered_country?.names?.en;
  if (country) {
    location.country = country;
  }
  if (data.city?.names?.en) {
    location.city = data.city.names.en;
  }
  if (typeof data.location?.latitude === 'number') {
    location.latitude = data.location.latitude;
  }
  if (typeof data.location?.longitude === 'number') {
    location.longitude = data.location.longitude;
  }
  return location;
}
