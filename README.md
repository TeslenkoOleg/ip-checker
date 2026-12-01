# ip-checker

Free IP checker, live at https://ip.t-slen.com.

- Shows your public IP address (via [ipify](https://www.ipify.org/))
- Resolves a domain to its IPv4/IPv6 addresses (via [Google Public DNS](https://developers.google.com/speed/public-dns/docs/doh/json))
- Checks a domain's SSL certificate
- Finds the location of an IP address

The whole site is one Cloudflare Worker ([`worker/`](worker/)): it serves the
static page from [`public/`](public/) and the SSL check and Location lookup at
`https://ip.t-slen.com/api/*`.
Location data comes from the MaxMind GeoLite web service
([ADR 0001](docs/adr/0001-location-lookup-via-maxmind-web-service.md)).

## API

- `GET /api/ssl?domain=example.com` returns `{ domain, status, message? }`, where `status` is
  `valid`, `invalid` (the TLS handshake failed) or `unreachable` (DNS failure or timeout).
- `GET /api/location?ip=8.8.8.8` returns `{ country?, city?, latitude?, longitude? }`. Unknown
  fields are left out, and an IP with no data gets a 404 with `{ error }`.

## Run locally

Requires Node 24 (`worker/.nvmrc`). With [mise](https://mise.jdx.dev), `mise install` sets it up from `mise.toml`:

```bash
cd worker
npm ci
npm run dev      # page and API on http://localhost:8787
npm test
```

Location lookup needs MaxMind keys in `worker/.dev.vars`; see
[docs/setup-secrets.md](docs/setup-secrets.md).

## Deploy

The `Worker` GitHub Actions workflow tests every change under `worker/` or
`public/` and deploys the Worker, page included, on push to `main`. Cloudflare
serves the site and its certificate, so there is no separate origin. One-time
keys and access setup: [docs/setup-secrets.md](docs/setup-secrets.md).
