# Setting up keys and access

One-time setup for the Cloudflare Worker that serves `/api/*` on `ip.t-slen.com`.
Never commit any value from this guide. The repo is public.

| What | Where it lives | Used by |
|------|----------------|---------|
| MaxMind Account ID and License key | Worker secrets (`wrangler secret put`), `worker/.dev.vars` locally | Location lookup |
| Cloudflare login (OAuth) | your machine (`wrangler login`) | local dev and manual deploys |
| Cloudflare API token and Account ID | GitHub Actions secrets | deploys from CI |
| Rate limiting rule | Cloudflare dashboard | protects `/api/*` |

The R2 keys from `tslen-workhub` (`R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`) are not needed. They only work with R2 storage and can't deploy Workers.

---

## 1. MaxMind GeoLite (Location lookup)

1. Sign up for a free GeoLite account: https://www.maxmind.com/en/geolite2/signup
2. Log in and open **Account → Manage License Keys → Generate new license key**.
   Copy the key now, because it's shown only once.
3. Your **Account ID** is shown at the top of the account page (a number).
4. Check that the key works:

   ```bash
   curl -u 'ACCOUNT_ID:LICENSE_KEY' https://geolite.info/geoip/v2.1/city/8.8.8.8
   ```

   A JSON response with `country` and `location` means it works. HTTP 401 means the ID or key is wrong.

5. Store the values as Worker secrets (run from `worker/`, after the first deploy). Each command asks for the value interactively:

   ```bash
   npx wrangler secret put MAXMIND_ACCOUNT_ID
   npx wrangler secret put MAXMIND_LICENSE_KEY
   ```

   Secrets persist across deploys, so this is done once, not in CI.

6. For local `wrangler dev`, create `worker/.dev.vars` (it's in `.gitignore`):

   ```
   MAXMIND_ACCOUNT_ID=123456
   MAXMIND_LICENSE_KEY=xxxxxxxx
   ```

The free GeoLite web service allows 1000 lookups per day. Answers are cached, so that's plenty. See [ADR 0001](adr/0001-geolocation-via-maxmind-web-service.md).

## 2. Cloudflare login on your machine

```bash
npx wrangler login     # opens the browser, approve access
npx wrangler whoami    # shows the account name and Account ID
```

Note the **Account ID**. You'll need it in step 3.

## 3. Cloudflare API token for GitHub Actions

1. Cloudflare dashboard → **My Profile → API Tokens → Create Token**.
2. Pick the **Edit Cloudflare Workers** template.
3. Narrow it down:
   - **Account Resources**: Include → your account.
   - **Zone Resources**: Include → Specific zone → `t-slen.com`.
   - The template already has the permissions it needs: *Account · Workers Scripts · Edit* and *Zone · Workers Routes · Edit*.
4. **Continue to summary → Create Token**, then copy the token (it's shown once).
5. Check the token:

   ```bash
   curl -H "Authorization: Bearer TOKEN" https://api.cloudflare.com/client/v4/user/tokens/verify
   ```

   You should see `"status": "active"`.
6. Add both values as repository secrets. `gh secret set` asks for each value, so it doesn't end up in shell history:

   ```bash
   gh secret set CLOUDFLARE_API_TOKEN --repo TeslenkoOleg/ip-checker
   gh secret set CLOUDFLARE_ACCOUNT_ID --repo TeslenkoOleg/ip-checker
   ```

   Or use GitHub → repo **Settings → Secrets and variables → Actions → New repository secret**.

## 4. Rate limiting rule for `/api/*`

Cloudflare dashboard → zone `t-slen.com` → **Security → WAF → Rate limiting rules → Create rule**:

- **Name**: `ip-checker api`
- **If incoming requests match** (Edit expression):

  ```
  (http.host eq "ip.t-slen.com" and starts_with(http.request.uri.path, "/api/"))
  ```

- **With the same characteristics**: IP
- **When rate exceeds**: 10 requests per 10 seconds
- **Then take action**: Block, **for** 10 seconds
- **Deploy**

The Free plan allows one rate limiting rule and only a 10-second counting period.

## 5. Final check

After the first deploy:

```bash
curl 'https://ip.t-slen.com/api/location?ip=8.8.8.8'
curl 'https://ip.t-slen.com/api/ssl?domain=example.com'
```
