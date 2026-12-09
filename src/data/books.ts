/**
 * Moshakha's own books. Fill in the ASINs once Amazon finishes review.
 * Find them in KDP Bookshelf (next to each format), or as the 10-character
 * code after /dp/ in the Amazon product URL once the book is live.
 * Leave as null until then — the page shows "coming soon" instead of a link.
 */
export const vroom = {
  title: 'VROOM! Cars, Trucks & Motorcycles Coloring Book',
  ageRange: { min: 4, max: 8 },
  vehicleCount: 32,
  asins: {
    paperback: null as string | null,
    hardcover: null as string | null,
  },
  formats: [
    { key: 'paperback', name: 'Paperback', size: '8.5 × 11 in', pages: 70, cover: 'Soft cover', note: '' },
    { key: 'hardcover', name: 'Hardcover', size: '8.25 × 11 in', pages: 76, cover: 'Rigid laminated cover, title on spine', note: 'adds three "Draw your own" pages' },
  ],
};
