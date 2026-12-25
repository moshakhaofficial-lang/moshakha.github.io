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

/**
 * Christmas-ordering content shows only on pages built from 1 November to
 * 24 December, so any later rebuild drops it until next year.
 */
export const isGiftSeason = (d = new Date()) =>
  d.getMonth() === 10 || (d.getMonth() === 11 && d.getDate() <= 24);

const bountyHref = (landing: string) =>
  monetization.amazonTrackingId ? `${landing}?tag=${monetization.amazonTrackingId}` : landing;

/** Amazon Associates bounty (flat-fee sign-up) offers. Articles opt in via `bounties` frontmatter. */
export const bounties = {
  prime: {
    href: bountyHref('https://www.amazon.com/prime'),
    heading: 'Ordering close to Christmas?',
    text: 'Prime members get faster shipping on eligible items, and Amazon offers a free Prime trial to eligible customers. Either way, check the delivery date on the listing before you order.',
    button: 'Try Prime free',
  },
  'audible-trial': {
    href: bountyHref('https://www.amazon.com/hz/audible/mlp'),
    heading: 'Long drive ahead?',
    text: 'Audiobooks make long drives go faster. Audible offers a free trial to eligible new members, and you can cancel before it ends.',
    button: 'Try Audible free',
  },
  'audible-gift': {
    href: bountyHref('https://www.amazon.com/hz/audible/gift-membership-detail'),
    heading: 'For the driver who has everything',
    text: 'An Audible gift membership works in any car with a phone connection, and there is nothing to fit or return.',
    button: 'See Audible gift memberships',
  },
} as const;
