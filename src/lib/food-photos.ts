/**
 * Real food photos supplied by the owner, matched to dishes by name. A dish without a photo here keeps
 * its illustration. When a real kitchen joins, its own permitted photos should replace these.
 */
export type FoodPhoto = { src: string; alt: string; caption: string };

const PHOTOS: Array<FoodPhoto & { match: RegExp }> = [
  {
    match: /\bmoi[\s-]?moi\b|\bmoin[\s-]?moin\b/i,
    src: "/images/food/moi-moi.webp",
    alt: "Moi moi steamed in leaves",
    caption: "Moi moi, steamed in leaves",
  },
  {
    match: /\bjollof\b/i,
    src: "/images/food/jollof-rice-chicken.webp",
    alt: "Jollof rice with chicken and fried plantain",
    caption: "Jollof rice & chicken",
  },
];

export function foodPhotoFor(name: string): FoodPhoto | null {
  const hit = PHOTOS.find((p) => p.match.test(name));
  return hit ? { src: hit.src, alt: hit.alt, caption: hit.caption } : null;
}

/** The photo used in the home-page heroes. */
export const HERO_PHOTO: FoodPhoto | null = foodPhotoFor("moi moi");

/** The full-width photo behind the closing call to action on the landing page. */
export const CTA_PHOTO: FoodPhoto | null = foodPhotoFor("jollof");
