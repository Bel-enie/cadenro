import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import { cn } from "@/components/ui";
import { foodPhotoFor } from "@/lib/food-photos";

/**
 * Original, hand-drawn SVG food illustrations, chosen from a dish's name and category so menus read as
 * food at a glance. A dish with a real photo in lib/food-photos shows that photo instead.
 */

export type DishVariant =
  "rice" | "grill" | "swallow" | "drink" | "side" | "snack" | "plate";

export function dishVariant(name: string, category = ""): DishVariant {
  const s = `${name} ${category}`.toLowerCase();
  if (
    /zobo|drink|juice|water|chapman|smoothie|tea|coffee|kunu|yoghurt|soda/.test(
      s,
    )
  )
    return "drink";
  if (/rice|jollof|ofada|spaghetti|pasta|noodle|indomie/.test(s)) return "rice";
  if (
    /amala|eba|fufu|semo|pounded|swallow|ewedu|egusi|efo|ogbono|afang|soup|gbegiri/.test(
      s,
    )
  )
    return "swallow";
  if (/fish|grill|suya|chicken|turkey|barbecue|bbq|asun|goat|beef/.test(s))
    return "grill";
  if (/moi|moin|beans|plantain|yam|side|ewa|akara|porridge/.test(s))
    return "side";
  if (
    /puff|chops|snack|chin|buns|pie|roll|shawarma|burger|sandwich|doughnut/.test(
      s,
    )
  )
    return "snack";
  return "plate";
}

const TINTS = ["#fdf0cf", "#fbe6dc", "#fde7d2", "#f5ebdb", "#fbe9e4"] as const;

function tintFor(key: string): string {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return TINTS[h % TINTS.length] ?? TINTS[0];
}

/* Every drawing lives in a 120×120 box so the hero can compose them with transforms. */

const Plate = () => (
  <>
    <ellipse cx="60" cy="100" rx="40" ry="6" fill="#2b1a10" opacity="0.1" />
    <circle
      cx="60"
      cy="66"
      r="44"
      fill="#fffaf1"
      stroke="#e6d4b8"
      strokeWidth="2"
    />
    <circle cx="60" cy="66" r="34" fill="#f7ecd8" />
  </>
);

const Plantain = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <ellipse
    cx={x}
    cy={y}
    rx="10"
    ry="4.8"
    fill="#f4c050"
    stroke="#c9891c"
    strokeWidth="1.5"
    transform={`rotate(${r} ${x} ${y})`}
  />
);

const DRAWINGS: Record<DishVariant, () => ReactNode> = {
  rice: () => (
    <>
      <Plate />
      <path d="M30 70 C34 50 86 50 90 70 C84 80 36 80 30 70 Z" fill="#d85a26" />
      <path
        d="M37 66 C45 55 75 55 83 66"
        stroke="#f0893f"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
        opacity="0.8"
      />
      <g fill="#f7b267">
        <circle cx="44" cy="68" r="1.7" />
        <circle cx="52" cy="72" r="1.7" />
        <circle cx="61" cy="66" r="1.7" />
        <circle cx="70" cy="72" r="1.7" />
        <circle cx="78" cy="68" r="1.7" />
        <circle cx="56" cy="62" r="1.5" />
      </g>
      <g fill="#9e2a12">
        <circle cx="48" cy="63" r="1.4" />
        <circle cx="66" cy="70" r="1.4" />
        <circle cx="74" cy="64" r="1.4" />
      </g>
      <path
        d="M70 48 C78 40 92 44 92 56 C92 64 82 68 74 62 C70 58 66 54 70 48 Z"
        fill="#9a4f1f"
      />
      <path
        d="M74 50 C80 46 88 50 88 56"
        stroke="#c97a3a"
        strokeWidth="2.5"
        fill="none"
        strokeLinecap="round"
      />
      <Plantain x={38} y={54} r={-20} />
      <Plantain x={47} y={47} r={-8} />
    </>
  ),
  grill: () => (
    <>
      <Plate />
      <path d="M30 64 C40 48 76 48 86 64 C76 80 40 80 30 64 Z" fill="#b9772f" />
      <path d="M86 64 L101 54 L98 64 L101 74 Z" fill="#a2641f" />
      <g stroke="#6b3a12" strokeWidth="2.5" strokeLinecap="round">
        <path d="M44 56 L48 72" />
        <path d="M56 53 L60 75" />
        <path d="M68 54 L72 73" />
      </g>
      <circle cx="38" cy="62" r="2.2" fill="#2b1a10" />
      <circle
        cx="88"
        cy="84"
        r="8"
        fill="#f6d35c"
        stroke="#d9a81c"
        strokeWidth="1.5"
      />
      <path d="M88 76 V92 M80 84 H96" stroke="#fff6c8" strokeWidth="1.5" />
      <Plantain x={34} y={86} r={15} />
    </>
  ),
  swallow: () => (
    <>
      <Plate />
      <path
        d="M22 70 C23 83 61 83 62 70 Z"
        fill="#f1e2c6"
        stroke="#dcc8a6"
        strokeWidth="1.5"
      />
      <ellipse cx="42" cy="70" rx="20" ry="8" fill="#5b7a2b" />
      <ellipse
        cx="42"
        cy="70"
        rx="20"
        ry="8"
        fill="none"
        stroke="#dcc8a6"
        strokeWidth="1.5"
      />
      <path
        d="M30 70 C36 66 48 66 54 70"
        stroke="#d9a441"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
        opacity="0.9"
      />
      <path d="M64 76 C64 56 96 56 96 76 Z" fill="#4a2c1a" />
      <path
        d="M70 68 C76 59 86 59 92 68"
        stroke="#6b4530"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
  drink: () => (
    <>
      <ellipse cx="60" cy="106" rx="26" ry="5" fill="#2b1a10" opacity="0.1" />
      <path
        d="M36 30 L44 102 L76 102 L84 30 Z"
        fill="#ffffff"
        fillOpacity="0.55"
        stroke="#e6d4b8"
        strokeWidth="2"
      />
      <path d="M39 48 L45 100 L75 100 L81 48 Z" fill="#8e1a3a" />
      <path d="M39 48 L81 48" stroke="#b7405e" strokeWidth="3" />
      <rect
        x="48"
        y="56"
        width="12"
        height="12"
        rx="3"
        fill="#ffffff"
        fillOpacity="0.35"
        transform="rotate(12 54 62)"
      />
      <rect
        x="62"
        y="70"
        width="11"
        height="11"
        rx="3"
        fill="#ffffff"
        fillOpacity="0.3"
        transform="rotate(-10 67 75)"
      />
      <path
        d="M66 18 L72 96"
        stroke="#f3b628"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M66 18 L72 96"
        stroke="#ffffff"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.6"
      />
      <rect
        x="32"
        y="26"
        width="56"
        height="8"
        rx="4"
        fill="#f5ebdb"
        stroke="#e6d4b8"
        strokeWidth="1.5"
      />
    </>
  ),
  side: () => (
    <>
      <Plate />
      <path d="M26 74 C30 50 90 50 94 74 C80 86 40 86 26 74 Z" fill="#4f7a30" />
      <path d="M38 70 C38 54 82 54 82 70 C82 78 38 78 38 70 Z" fill="#dd8f3a" />
      <path
        d="M44 64 C52 56 68 56 76 64"
        stroke="#f2b36b"
        strokeWidth="2.5"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="56" cy="68" r="2.5" fill="#fff3d6" />
      <circle cx="64" cy="66" r="1.8" fill="#9e2a12" />
    </>
  ),
  snack: () => (
    <>
      <Plate />
      <circle cx="46" cy="64" r="11" fill="#d9842f" />
      <circle cx="66" cy="60" r="11" fill="#e0913a" />
      <circle cx="58" cy="75" r="11" fill="#cf7a2a" />
      <g stroke="#f4b971" strokeWidth="2" strokeLinecap="round" fill="none">
        <path d="M40 60 C42 56 46 55 49 56" />
        <path d="M60 56 C62 52 66 51 69 52" />
        <path d="M52 71 C54 67 58 66 61 67" />
      </g>
      <circle cx="80" cy="78" r="6" fill="#9e2a12" />
    </>
  ),
  plate: () => (
    <>
      <ellipse cx="60" cy="100" rx="42" ry="6" fill="#2b1a10" opacity="0.1" />
      <path
        d="M22 84 C22 58 98 58 98 84 Z"
        fill="#f5ebdb"
        stroke="#e6d4b8"
        strokeWidth="2"
      />
      <rect
        x="14"
        y="84"
        width="92"
        height="8"
        rx="4"
        fill="#fffaf1"
        stroke="#e6d4b8"
        strokeWidth="2"
      />
      <circle cx="60" cy="56" r="5" fill="#c8441c" />
      <path
        d="M36 76 C40 66 56 62 60 62"
        stroke="#ffffff"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.7"
      />
    </>
  ),
};

export function DishArt({
  name,
  category,
  className,
  size = "md",
  style,
}: {
  name: string;
  category?: string;
  className?: string;
  size?: "sm" | "md" | "lg" | "fill";
  style?: CSSProperties;
}) {
  const variant = dishVariant(name, category);
  const tint = tintFor(category || name);
  const dims =
    size === "sm"
      ? "size-14"
      : size === "md"
        ? "size-20"
        : size === "lg"
          ? "size-28"
          : "h-full w-full";
  const photo = foodPhotoFor(name);
  if (photo) {
    return (
      <span
        aria-hidden
        className={cn(
          "relative inline-block shrink-0 overflow-hidden rounded-card bg-surface-2",
          dims,
          className,
        )}
        style={style}
      >
        <Image
          src={photo.src}
          alt=""
          fill
          sizes={
            size === "sm"
              ? "56px"
              : size === "md"
                ? "80px"
                : size === "lg"
                  ? "112px"
                  : "160px"
          }
          className="object-cover"
        />
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        "inline-grid shrink-0 place-items-center overflow-hidden rounded-card",
        dims,
        className,
      )}
      style={{
        background: `radial-gradient(circle at 30% 20%, #fffdf8 0%, ${tint} 70%)`,
        ...style,
      }}
    >
      <svg viewBox="0 0 120 120" className="h-[84%] w-[84%]" focusable="false">
        {DRAWINGS[variant]()}
      </svg>
    </span>
  );
}

/** Steam curls for hot dishes. Decorative only, honours reduced motion through the global CSS rule. */
function Steam({ x, y, delay }: { x: number; y: number; delay: string }) {
  return (
    <path
      d={`M${x} ${y} c -6 -8 6 -14 0 -22 c -6 -8 6 -14 0 -22`}
      stroke="#ffffff"
      strokeWidth="4"
      strokeLinecap="round"
      fill="none"
      opacity="0.85"
      className="animate-steam"
      style={{ animationDelay: delay, transformOrigin: `${x}px ${y}px` }}
    />
  );
}

/** The landing-page hero illustration: a spread of campus dishes on a saffron table. */
export function HeroSpread({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 520 440"
      className={cn("h-auto w-full", className)}
      role="img"
      aria-label="Illustration of a plate of jollof rice with chicken and plantain, a bowl of amala and ewedu, and a cup of zobo"
    >
      <defs>
        <radialGradient id="hero-glow" cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#fde7b4" />
          <stop offset="100%" stopColor="#f3b628" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path
        d="M60 220 C40 120 180 40 300 60 C420 80 500 160 480 270 C460 380 320 430 200 400 C100 376 76 300 60 220 Z"
        fill="#f3b628"
        opacity="0.28"
      />
      <circle cx="268" cy="206" r="190" fill="url(#hero-glow)" />
      <path
        d="M0 372 H520"
        stroke="#e6d4b8"
        strokeWidth="2"
        strokeDasharray="6 10"
        opacity="0.7"
      />

      {/* Ingredients scattered on the table */}
      <g>
        <circle cx="62" cy="96" r="14" fill="#d8321c" />
        <circle cx="57" cy="90" r="4" fill="#ffffff" opacity="0.35" />
        <path
          d="M62 82 C60 76 66 74 68 70"
          stroke="#4f7a30"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />
      </g>
      <path
        d="M440 92 C470 70 500 96 486 130 C480 144 466 150 456 142 C446 134 452 118 440 92 Z"
        fill="#c8441c"
      />
      <path
        d="M442 90 C438 84 432 84 428 88"
        stroke="#4f7a30"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
      <circle
        cx="104"
        cy="386"
        r="16"
        fill="none"
        stroke="#c7a1d8"
        strokeWidth="5"
      />
      <circle
        cx="104"
        cy="386"
        r="16"
        fill="none"
        stroke="#ffffff"
        strokeWidth="1.5"
        opacity="0.7"
      />
      <g fill="#f7b267">
        <circle cx="430" cy="396" r="3" />
        <circle cx="444" cy="388" r="3" />
        <circle cx="452" cy="402" r="3" />
      </g>

      {/* Main plate: jollof, chicken, plantain */}
      <g transform="translate(118 44) scale(2.45)">{DRAWINGS.rice()}</g>
      <Steam x={240} y={92} delay="0s" />
      <Steam x={268} y={84} delay="0.9s" />
      <Steam x={296} y={94} delay="1.7s" />

      {/* Amala and ewedu */}
      <g transform="translate(6 236) scale(1.3)">{DRAWINGS.swallow()}</g>

      {/* Zobo */}
      <g transform="translate(372 196) scale(1.15)">{DRAWINGS.drink()}</g>
    </svg>
  );
}

/** Compact row of dish tiles for a vendor's categories, used on marketplace cards. */
export function CategoryStrip({
  categories,
  vendorName,
}: {
  categories: string[];
  vendorName: string;
}) {
  const shown = categories.length ? categories.slice(0, 4) : ["Meals"];
  return (
    <div className="flex items-end gap-2" aria-hidden>
      {shown.map((c, i) => (
        <DishArt
          key={`${c}-${i}`}
          name={c}
          category={c}
          size="sm"
          className={cn("rounded-control shadow-card", i > 0 && "-ml-4")}
          style={{ zIndex: shown.length - i }}
        />
      ))}
      <span className="sr-only">{vendorName} categories</span>
    </div>
  );
}
