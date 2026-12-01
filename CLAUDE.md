# ip-checker

## Secrets

The keys are in `mise.local.toml` in the repo root. It's gitignored, and the repo is public.
Your shell doesn't load them, so run each call through `mise exec` from a folder inside this
repo. Put the command in single quotes, so that mise sets the variables before the shell
expands them:

```bash
mise exec -- sh -c 'curl -s -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" "https://api.cloudflare.com/client/v4/zones/$CLOUDFLARE_ZONE_ID/dns_records"'
```

Don't use `mise exec -C <dir>`, because it also runs the command in `<dir>`.

Variables: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_ZONE_ID` (zone `t-slen.com`),
`MAXMIND_ACCOUNT_ID` and `MAXMIND_LICENSE_KEY`. Wrangler picks up `CLOUDFLARE_API_TOKEN`
when it's set, in place of the `wrangler login` session.

Rules:

- Don't read `mise.local.toml`. Don't print token values.
- Before you delete or change DNS records in zone `t-slen.com`, show me the records and get my
  approval. Mail (MX) and Google verification (TXT) depend on them.
