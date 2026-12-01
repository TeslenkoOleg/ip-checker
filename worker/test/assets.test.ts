import { SELF } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

describe('static page', () => {
  it('bundles index.html as the site root', async () => {
    const response = await env.ASSETS.fetch('https://ip.t-slen.com/');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/html');
    expect(await response.text()).toContain('<script src="app.js"></script>');
  });

  it('bundles the script and stylesheet', async () => {
    for (const path of ['/app.js', '/styles.css']) {
      expect((await env.ASSETS.fetch(`https://ip.t-slen.com${path}`)).status).toBe(200);
    }
  });

  it('routes /api/* to the Worker', async () => {
    const response = await SELF.fetch('https://ip.t-slen.com/api/nope');
    expect(response.status).toBe(404);
    expect(await response.json()).toHaveProperty('error');
  });
});
