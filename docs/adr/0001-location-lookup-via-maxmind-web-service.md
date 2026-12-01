# Location lookup calls the MaxMind web service instead of bundling the database

When the API moved from Firebase Functions to a Cloudflare Worker, the GeoLite2-City database (~60 MB) could no longer ship with the code: the Worker bundle limit is 3 MB on the Free plan and 10 MB on Paid. So the Worker calls the MaxMind GeoLite2 web service and caches each answer in the Cache API. It returns the same data as before, and caching keeps us well under the free 1000 lookups per day.

## Considered Options

- **`.mmdb` in R2, read by the Worker**: rejected. Loading the database risks the 128 MB memory limit and makes cold starts slow.
- **ipinfo Lite**: rejected because it gives no city or coordinates.
- **ip-api.com and similar keyless services**: rejected because they are non-commercial only, and HTTPS is paid.

## Consequences

- The Worker needs a MaxMind account ID and license key, stored as Worker secrets.
- If the free quota runs out, Location lookup fails until the next day. The other Checks are not affected.
