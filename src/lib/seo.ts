import type { Locale } from "../i18n";
import { localized } from "./i18n-content";
import type { Org } from "./orgs";

/**
 * Absolute-URL origin for SEO tags. The Wix proxy terminates TLS upstream,
 * so Astro.url reports http:// on the live host — force https everywhere
 * except local dev.
 */
export function canonicalOrigin(url: URL): string {
  const isLocal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  return isLocal ? url.origin : `https://${url.host}`;
}

/** Strip trailing slash except locale roots ("/en/" stays; "/en/orgs/" → "/en/orgs"). */
export function normalizePathname(pathname: string): string {
  if (/^\/(en|uk|he)\/$/.test(pathname) || pathname === "/") return pathname;
  return pathname.replace(/\/+$/, "");
}

export function absUrl(origin: string, path: string): string {
  return `${origin}${normalizePathname(path)}`;
}

export const OG_LOCALE: Record<Locale, string> = {
  en: "en_US",
  uk: "uk_UA",
  he: "he_IL",
};

export const OG_IMAGE_PATH = "/og/og-default.png";

const SITE_NAME = "Take my money!";

function organizationRef(origin: string) {
  return {
    "@type": "Organization",
    name: SITE_NAME,
    url: `${origin}/en/`,
    logo: `${origin}${OG_IMAGE_PATH}`,
  };
}

export function organizationJsonLd(origin: string): object {
  return { "@context": "https://schema.org", ...organizationRef(origin) };
}

export function websiteJsonLd(origin: string): object {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: `${origin}/en/`,
    inLanguage: ["en", "uk", "he"],
    publisher: organizationRef(origin),
    potentialAction: {
      "@type": "SearchAction",
      target: `${origin}/en/orgs?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}

export function ngoJsonLd(org: Org, origin: string, locale: Locale): object {
  const sameAs = [org.websiteUrl, ...Object.values(org.socialLinks)].filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@type": "NGO",
    name: org.name,
    url: absUrl(origin, `/${locale}/orgs/${org.slug}`),
    description: localized(org, "tagline", locale) || undefined,
    sameAs: sameAs.length ? sameAs : undefined,
    foundingDate: org.foundedYear ? String(org.foundedYear) : undefined,
    email: org.contactEmail || undefined,
    location: {
      "@type": "Place",
      address: { "@type": "PostalAddress", addressCountry: org.country },
    },
  };
}

export function breadcrumbJsonLd(items: { name: string; url: string }[]): object {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function collectionPageJsonLd(opts: {
  url: string;
  name: string;
  description: string;
  items: { name: string; url: string }[];
}): object {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: opts.name,
    description: opts.description,
    url: opts.url,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: opts.items.map((item, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: item.name,
        url: item.url,
      })),
    },
  };
}

export function blogPostingJsonLd(opts: {
  headline: string;
  description?: string;
  url: string;
  datePublished?: string;
  dateModified?: string;
  origin: string;
}): object {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: opts.headline,
    description: opts.description || undefined,
    url: opts.url,
    mainEntityOfPage: opts.url,
    datePublished: opts.datePublished || undefined,
    dateModified: opts.dateModified || opts.datePublished || undefined,
    inLanguage: "en",
    image: `${opts.origin}${OG_IMAGE_PATH}`,
    publisher: organizationRef(opts.origin),
    author: organizationRef(opts.origin),
  };
}

export function webPageJsonLd(opts: {
  url: string;
  name: string;
  description: string;
  inLanguage: string;
}): object {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: opts.name,
    description: opts.description,
    url: opts.url,
    inLanguage: opts.inLanguage,
  };
}
