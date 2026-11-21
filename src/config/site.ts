/**
 * Central site configuration.
 *
 * IMPORTANT: The `monetization` and `analytics` blocks below are intentionally
 * left unset. Do NOT commit placeholder/fake IDs — Amazon Associates treats
 * malformed tracking IDs as a policy problem, and a wrong GA4 ID silently
 * pollutes a stranger's property. Fill these in only with real values.
 */

export const site = {
  name: 'Moshakha',
  tagline: 'Ride Gear, Decoded',
  description:
    'Independent buying guides, how-tos and reviews for cars, bikes and motorcycles. We decode the headline spec and tell you which number actually matters.',
  url: 'https://www.moshakha.com',
  locale: 'en',
  author: 'Moshakha',
  email: 'moshakhaofficial@gmail.com',
} as const;

export const monetization = {
  /**
   * Amazon Associates store/tracking ID. While null, affiliate CTAs render as
   * disabled placeholders instead of broken links.
   */
  amazonTrackingId: 'moshakha20-20' as string | null,
  /** Amazon marketplace host to build links against. */
  amazonMarketplace: 'www.amazon.com',
} as const;

export const analytics = {
  /**
   * GA4 measurement ID. Carried over from the previous site so the property
   * keeps its historical data rather than starting from zero.
   */
  ga4MeasurementId: 'G-ZEP5BMKXNS' as string | null,
  /**
   * Google Search Console HTML-tag verification token. Stays null: the domain
   * was verified by DNS, which survives redeploys and needs no markup.
   */
  searchConsoleVerification: null as string | null,
  /** Pinterest domain-claim verification token (Pinterest Settings → Claim → Add a website). */
  pinterestVerification: '05fc36326b2f861026871107a56998d9' as string | null,
} as const;

export const nav = [
  { label: 'Guides', href: '/guides/' },
  { label: 'How-To', href: '/how-to/' },
  { label: 'Reviews', href: '/reviews/' },
  { label: 'Cycling', href: '/cycling/' },
  { label: 'Motorcycle', href: '/motorcycle/' },
  { label: 'Gear Finder', href: '/car-gear-finder/' },
  { label: 'Blog', href: '/blog/' },
] as const;

/** Shown wherever affiliate links appear, as Amazon Associates requires. */
export const AFFILIATE_DISCLOSURE =
  'Moshakha is reader-supported. When you buy through links on our site, we may earn an affiliate commission at no extra cost to you.';
