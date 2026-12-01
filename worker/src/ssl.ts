export type SslStatus = 'valid' | 'invalid' | 'unreachable';

export interface SslResult {
  domain: string;
  status: SslStatus;
  message?: string;
}

const TIMEOUT_MS = 5000;
const DOH = 'https://cloudflare-dns.com/dns-query';

// Any HTTP response means the TLS handshake succeeded, so the certificate is trusted.
// Only a failed handshake makes it invalid; DNS failures and timeouts mean we couldn't tell.
export async function checkSsl(domain: string): Promise<SslResult> {
  if (!(await resolves(domain))) {
    return { domain, status: 'unreachable', message: 'Domain does not resolve to an IP address' };
  }
  try {
    const response = await fetch(`https://${domain}/`, {
      method: 'HEAD',
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // On Cloudflare's edge a bad certificate comes back as a 525/526 response, not a thrown
    // error, and without the reason. Proxied sites with a broken origin answer the same way.
    if (response.status === 525 || response.status === 526) {
      return { domain, status: 'invalid', message: 'The server presented a certificate that could not be verified' };
    }
    return { domain, status: 'valid' };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (/certificate|tls|ssl|handshake/i.test(message)) {
      return { domain, status: 'invalid', message: describeTlsError(message) };
    }
    const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    return { domain, status: 'unreachable', message: timedOut ? 'The site did not respond in time' : 'Could not connect to the site' };
  }
}

function describeTlsError(message: string): string {
  if (/expired/i.test(message)) {
    return 'The certificate has expired';
  }
  if (/NotValidForName|hostname|name mismatch/i.test(message)) {
    return 'The certificate does not match the domain';
  }
  if (/not trusted|self.signed|unknown.?(issuer|ca)/i.test(message)) {
    return 'The certificate is not trusted';
  }
  return 'The TLS handshake failed';
}

async function resolves(domain: string): Promise<boolean> {
  const lookups = ['A', 'AAAA'].map(async (type) => {
    const response = await fetch(`${DOH}?name=${encodeURIComponent(domain)}&type=${type}`, {
      headers: { Accept: 'application/dns-json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const data = (await response.json()) as { Answer?: { type: number }[] };
    return (data.Answer ?? []).some((answer) => answer.type === 1 || answer.type === 28);
  });
  const results = await Promise.allSettled(lookups);
  // If DoH itself fails, don't claim the domain is unreachable; let the fetch decide
  if (results.every((r) => r.status === 'rejected')) {
    return true;
  }
  return results.some((r) => r.status === 'fulfilled' && r.value);
}
