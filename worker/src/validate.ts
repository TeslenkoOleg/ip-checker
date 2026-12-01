// Same rules as the page (app.js), so the API rejects what the form would reject
const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const IPV6 = /^[0-9a-f:.]+$/i;
const HOSTNAME = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,62}$/i;

export function isIp(value: string): boolean {
  return IPV4.test(value) || (value.includes(':') && value.length <= 45 && IPV6.test(value));
}

export function isDomain(value: string): boolean {
  return HOSTNAME.test(value);
}
