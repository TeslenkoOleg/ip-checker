// Types `env` in tests with this Worker's bindings and secrets
declare namespace Cloudflare {
  interface Env {
    ASSETS: Fetcher;
    MAXMIND_ACCOUNT_ID: string;
    MAXMIND_LICENSE_KEY: string;
  }
}
