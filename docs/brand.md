# Cadenro brand assets

## The mark

A "C" built from three segments separated by hairline cuts, closing on an amber dot.

- **The three segments are the three stages Cadenro connects:** demand (a paid order), preparation (the kitchen's batch), collection (the pickup window).
- **The dot is the handover:** the moment a student collects the food.

The mouth of the C opens 30° to the right, toward the dot.

It is original geometry on a 48-unit grid (outer radius 20, inner radius 11, dot at 39.5,24 with radius 5). It borrows no shape, colour or type from Travidox or any other product.

- **Colours:** tomato `#c8441c` (ring) and saffron `#f3b628` (dot) on cream `#fbf5ea`. Reversed: cream ring on espresso `#2b1a10`.
- **Wordmark:** "Cadenro" in Geist Bold, tracking −0.035em, rendered as live text in the app so it stays sharp.
- **Small sizes:** at 24 px and below the hairline cuts blur, so `cadenro-mark-solid.svg` (one continuous C plus the dot) is used. The favicon and app icons are the app tile: a tomato square with the solid C in cream and the amber dot.

## Files

| File | Use |
|---|---|
| `public/brand/cadenro-mark.svg` | Primary mark (colour, transparent) |
| `public/brand/cadenro-mark-solid.svg` | Small-size mark (≤ 24 px) |
| `public/brand/cadenro-mark-reversed.svg` | On dark backgrounds |
| `public/brand/cadenro-mark-mono.svg`, `cadenro-mark-mono-white.svg` | One-colour print and stamps |
| `public/brand/cadenro-logo.svg`, `-reversed`, `-mono` | Horizontal lockup (mark + wordmark outlined as paths) |
| `public/brand/cadenro-app-tile.svg`, `-maskable` | App tile masters |
| `public/brand/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | Web app manifest icons (`src/app/manifest.ts`) |
| `src/app/icon.svg`, `favicon.ico` (16/32/48), `apple-icon.png` (180) | Browser and home-screen icons |
| `src/app/opengraph-image.png`, `twitter-image.png` (1200×630) | Link previews |
| `src/components/brand/logo.tsx` | `LogoMark` and `LogoLockup` React components (same geometry) |

## Regenerating

All files come from one script, so geometry changes happen in one place:

```
pip install fonttools brotli pillow
python scripts/brand/build_brand.py <path-to-Geist-Bold.woff2>
```

The Geist font file is the one Next.js downloads for `next/font` (SIL Open Font License).

## Technology strip

The landing page strip shows the stack Cadenro actually runs on. Each mark is labelled with its role, and none is presented as a partner, investor or endorser.

| Mark | Source |
|---|---|
| Next.js, React, TypeScript, Tailwind CSS, PostgreSQL, Vercel | Simple Icons v15 (CC0) |
| Neon | Neon's official brand kit |
| Novac | Novac's own logo, unmodified, labelled "Payments · sandbox" (omitted in simulated-payment mode) |

The strip pauses on hover or focus, has a pause button, stops when off screen, and is static under reduced motion.
