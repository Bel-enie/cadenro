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
  {
    // The photo shows chicken and prawns, so it only goes on a fried rice that has them.
    match: /\bfried rice\b.*\b(chicken|prawns?)\b/i,
    src: "/images/food/fried-rice-chicken.webp",
    alt: "Fried rice with chicken and prawns",
    caption: "Fried rice & chicken",
  },
  {
    match: /\bgrilled fish\b/i,
    src: "/images/food/grilled-fish-plantain.webp",
    alt: "Whole grilled fish in pepper sauce with plantain",
    caption: "Grilled fish & plantain",
  },
  {
    match: /\bparty tray\b/i,
    src: "/images/food/small-chops-tray.webp",
    alt: "Party tray of rice, grilled chicken, plantain and small chops",
    caption: "Small chops party tray",
  },
  {
    match: /\bcoleslaw\b/i,
    src: "/images/food/coleslaw.webp",
    alt: "A bowl of coleslaw with cabbage and carrot",
    caption: "Coleslaw",
  },
  {
    match: /\bewa agoyin\b|\bagoyin\b/i,
    src: "/images/food/ewa-agoyin.webp",
    alt: "Ewa agoyin in pepper sauce with fried plantain, packed with bread",
    caption: "Ewa agoyin & bread",
  },
  {
    match: /\bpounded yam\b.*\begusi\b/i,
    src: "/images/food/pounded-yam-egusi.webp",
    alt: "Pounded yam beside a bowl of egusi soup with meat",
    caption: "Pounded yam & egusi",
  },
  {
    match: /\bzobo\b/i,
    src: "/images/food/zobo.webp",
    alt: "A glass of chilled zobo with ice",
    caption: "Zobo, chilled",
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
