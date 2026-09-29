'use strict';

const API = {
  myIp: 'https://api.ipify.org?format=json',
  dns: 'https://dns.google/resolve',
  ssl: 'https://quickcheckssl-g2dxjhdf6a-uc.a.run.app',
  location: 'https://checklocation-g2dxjhdf6a-uc.a.run.app',
};

const DNS_TYPES = { A: 1, AAAA: 28 };
const REQUEST_TIMEOUT_MS = 10000;

const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const IPV6 = /^[0-9a-f:.]+$/i;
const HOSTNAME = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,62}$/i;

const $ = (id) => document.getElementById(id);

// Accepts "example.com", "https://example.com/path", "example.com:8080" and returns "example.com"
function normalizeDomain(value) {
  const input = value.trim();
  if (!input) {
    return '';
  }
  try {
    const url = new URL(input.includes('://') ? input : `https://${input}`);
    return url.hostname.replace(/\.$/, '').toLowerCase();
  } catch {
    return '';
  }
}

function isIp(value) {
  return IPV4.test(value) || (value.includes(':') && IPV6.test(value));
}

async function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    const data = await response.json().catch(() => ({}));
    if (!response.ok && !data.error) {
      data.error = `Request failed (HTTP ${response.status})`;
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) {
    node.textContent = text;
  }
  if (className) {
    node.className = className;
  }
  return node;
}

function show(container, ...nodes) {
  container.replaceChildren(...nodes);
}

// Disables the form's buttons while a request runs
async function withBusy(form, task) {
  const buttons = form.querySelectorAll('button');
  buttons.forEach(b => b.disabled = true);
  try {
    await task();
  } finally {
    buttons.forEach(b => b.disabled = false);
  }
}

async function loadMyIp() {
  const display = $('ip-display');
  try {
    const data = await fetchJson(API.myIp);
    if (!data.ip) {
      throw new Error(data.error || 'No IP in response');
    }
    display.textContent = `Your IP address: ${data.ip}`;
    const useMyIp = $('use-my-ip');
    useMyIp.hidden = false;
    useMyIp.addEventListener('click', () => {
      $('ip-input').value = data.ip;
      $('location-form').requestSubmit();
    });
  } catch (error) {
    display.textContent = 'Unable to fetch your IP address.';
    console.error('Error fetching IP:', error);
  }
}

async function resolveDomain(domain, result) {
  show(result, el('span', `Resolving ${domain}...`, 'muted'));
  try {
    const responses = await Promise.all(
      Object.keys(DNS_TYPES).map(type => fetchJson(`${API.dns}?name=${encodeURIComponent(domain)}&type=${type}`))
    );
    const addresses = responses
      .flatMap(r => r.Answer || [])
      .filter(answer => Object.values(DNS_TYPES).includes(answer.type))
      .map(answer => answer.data);

    if (!addresses.length) {
      show(result, el('span', `No IP addresses found for ${domain}.`, 'error'));
      return;
    }
    const list = el('ul');
    [...new Set(addresses)].forEach(address => list.append(el('li', address)));
    show(result, el('div', `IP addresses of ${domain}:`), list);
  } catch (error) {
    show(result, el('span', 'Error resolving the domain. Please try again.', 'error'));
    console.error(error);
  }
}

async function checkSsl(domain, result) {
  show(result, el('span', `Checking SSL for ${domain}...`, 'muted'));
  try {
    const data = await fetchJson(`${API.ssl}?domain=${encodeURIComponent(domain)}`);
    if (data.error) {
      show(result, el('span', data.error, 'error'));
      return;
    }
    if (!data.isValid) {
      const reason = (data.message || '').replace(/^SSL certificate is not valid:?\s*/i, '');
      show(result, el('div', 'SSL certificate is not valid.', 'error'), el('div', reason, 'muted'));
      return;
    }
    const details = [];
    if (typeof data.daysLeft === 'number') {
      const expiry = data.validTo ? ` (${new Date(data.validTo).toLocaleDateString()})` : '';
      details.push(`Expires in ${data.daysLeft} day${data.daysLeft === 1 ? '' : 's'}${expiry}`);
    }
    if (data.issuer) {
      details.push(`Issued by ${data.issuer}`);
    }
    show(result, el('div', 'SSL certificate is valid.', 'ok'), el('div', details.join(' · '), 'muted'));
  } catch (error) {
    show(result, el('span', 'Error checking the SSL certificate. Please try again.', 'error'));
    console.error(error);
  }
}

async function checkLocation(ip, result) {
  show(result, el('span', `Looking up ${ip}...`, 'muted'));
  try {
    const data = await fetchJson(`${API.location}?ip=${encodeURIComponent(ip)}`);
    if (data.error) {
      show(result, el('span', data.error, 'error'));
      return;
    }
    const table = el('table');
    [['Country', data.country], ['City', data.city], ['Latitude', data.latitude], ['Longitude', data.longitude]]
      .forEach(([label, value]) => {
        const row = el('tr');
        row.append(el('th', label), el('td', String(value ?? 'Unknown')));
        table.append(row);
      });
    show(result, table);
  } catch (error) {
    show(result, el('span', 'Error fetching location data. Please try again.', 'error'));
    console.error(error);
  }
}

$('domain-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const result = $('domain-result');
  const domain = normalizeDomain($('domain-input').value);
  if (!HOSTNAME.test(domain)) {
    show(result, el('span', 'Please enter a valid domain name, e.g. example.com', 'error'));
    return;
  }
  // Enter key submits without a submitter, so default to the IP lookup
  const action = event.submitter?.dataset.action || 'ip';
  withBusy(form, () => action === 'ssl' ? checkSsl(domain, result) : resolveDomain(domain, result));
});

$('location-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const result = $('location-result');
  const ip = $('ip-input').value.trim();
  if (!isIp(ip)) {
    show(result, el('span', 'Please enter a valid IPv4 or IPv6 address, e.g. 8.8.8.8', 'error'));
    return;
  }
  withBusy(form, () => checkLocation(ip, result));
});

loadMyIp();
