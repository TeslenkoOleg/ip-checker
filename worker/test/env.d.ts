// Types `env` in tests with this Worker's secrets
declare namespace Cloudflare {
  interface Env {
    MAXMIND_ACCOUNT_ID: string;
    MAXMIND_LICENSE_KEY: string;
  }
}
