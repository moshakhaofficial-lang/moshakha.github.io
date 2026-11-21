/** Non-car site sections. Car content keeps its per-collection hubs (/guides/ etc.). */
export const SECTIONS = {
  cycling: { label: 'Cycling', href: '/cycling/' },
  motorcycle: { label: 'Motorcycle', href: '/motorcycle/' },
} as const;

/** Section hub for a category, or null for car (which uses the collection index). */
export function sectionFor(category: string | undefined) {
  return category && category in SECTIONS ? SECTIONS[category as keyof typeof SECTIONS] : null;
}
