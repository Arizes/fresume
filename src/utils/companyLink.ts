import { SectionEntry } from '../types/resume';

const HOST = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/;

/** Sites that would return their own logo instead of the company's. */
const PROFILE_SITES = /(?:^|\.)(?:linkedin|facebook|instagram|twitter|x|tiktok|youtube|indeed|glassdoor)\.com$/;

/** A bare public host name such as "acme.com", or null. IP addresses and local names are refused. */
export function cleanDomain(host: string): string | null {
  const domain = host.trim().toLowerCase().replace(/\.$/, '').replace(/^www\./, '');
  return HOST.test(domain) ? domain : null;
}

/** What someone typed as a full web address, or null when it isn't a normal website. */
export function websiteUrl(input: string | undefined): string | null {
  const text = (input ?? '').trim();
  if (!text || /\s/.test(text)) return null;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`);
    if (!/^https?:$/.test(url.protocol) || url.username || !cleanDomain(url.hostname)) return null;
    return url.pathname === '/' && !url.search && !url.hash ? url.origin : url.href;
  } catch {
    return null;
  }
}

/** The domain to look a logo up for. */
export function logoDomain(url: string): string | null {
  const domain = cleanDomain(new URL(url).hostname);
  return domain && !PROFILE_SITES.test(domain) ? domain : null;
}

/** The saved logo, ignoring anything that isn't a plain picture (imported files can hold any text). */
export function entryLogo(entry: SectionEntry): string | null {
  const data = entry.logoDataUrl;
  return data && /^data:image\/(?:png|jpeg|webp);base64,[a-z\d+/=]+$/i.test(data) ? data : null;
}
