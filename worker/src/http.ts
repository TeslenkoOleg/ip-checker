// How long the Worker waits for any outbound request (DNS, target site, MaxMind)
export const UPSTREAM_TIMEOUT_MS = 5000;

export function json(body: unknown, status = 200, headers: HeadersInit = {}): Response {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', ...headers },
  });
}

export function error(message: string, status: number, headers: HeadersInit = {}): Response {
  return json({ error: message }, status, headers);
}
