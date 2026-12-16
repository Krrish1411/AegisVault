const PUBLIC_MULTI_TLDS = new Set([
  'co.uk',
  'org.uk',
  'ac.uk',
  'gov.uk',
  'co.in',
  'org.in',
  'net.in',
  'gov.in',
  'ac.in',
  'com.au',
  'net.au',
  'org.au',
  'co.jp',
  'ne.jp',
  'or.jp',
  'com.br',
  'com.sg',
  'co.nz',
  'github.io',
  'pages.dev',
  'vercel.app',
  'netlify.app',
]);

export function getRegistrableDomain(hostname: string): string {
  const clean = hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
  const parts = clean.split('.').filter(Boolean);
  if (parts.length <= 2) return clean;
  const lastTwo = `${parts[parts.length - 2]}.${parts[parts.length - 1]}`;
  if (PUBLIC_MULTI_TLDS.has(lastTwo) && parts.length >= 3) {
    return `${parts[parts.length - 3]}.${lastTwo}`;
  }
  return lastTwo;
}

export function isAllowedAutofillOrigin(originUrl: string): URL | null {
  try {
    const parsed = new URL(originUrl);
    if (parsed.protocol === 'https:') {
      return parsed;
    }
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function doesUrlMatchOrigin(savedUrl: string, tabOriginUrl: string): boolean {
  const tabUrl = isAllowedAutofillOrigin(tabOriginUrl);
  if (!tabUrl) return false;

  const trimmed = savedUrl.trim();
  if (!trimmed) return false;

  let savedHost = '';
  try {
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(normalized);
    if (parsed.protocol === 'http:' && tabUrl.protocol === 'https:' && /^https?:\/\//i.test(trimmed)) {
      // Saved URL explicitly specified http:// while tab is https:// (or vice versa) -> still allow if host matches,
      // but if tab is http:// (non-localhost) isAllowedAutofillOrigin already rejected it above.
    }
    savedHost = parsed.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return false;
  }

  const tabHost = tabUrl.hostname.toLowerCase().replace(/^www\./, '');
  if (!savedHost || !tabHost) return false;

  if (savedHost === tabHost) return true;

  const savedReg = getRegistrableDomain(savedHost);
  const tabReg = getRegistrableDomain(tabHost);

  // Only allow subdomain match if the saved entry is the apex/registrable domain itself
  if (savedHost === savedReg && tabReg === savedReg) {
    return true;
  }

  return false;
}
