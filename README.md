# ip-checker

Free IP checker, live at https://ip.t-slen.com.

- Shows your public IP address (via [ipify](https://www.ipify.org/))
- Resolves a domain to its IPv4/IPv6 addresses (via [Google Public DNS](https://developers.google.com/speed/public-dns/docs/doh/json))
- Checks a domain's SSL certificate
- Finds the location of an IP address

SSL and location checks are served by Firebase Functions from
[firebase-functions-ip.t-slen.com](https://github.com/TeslenkoOleg/firebase-functions-ip.t-slen.com).
Their CORS settings only allow `https://ip.t-slen.com`, so those two checks
fail when the page is opened from any other origin (including `localhost`).

## Run locally

It's a static site with no build step:

```bash
npx serve .
```

## Deploy (GitHub Pages)

The site is served by GitHub Pages from the `main` branch root; `CNAME`
sets the custom domain. Pushing to `main` publishes it.
