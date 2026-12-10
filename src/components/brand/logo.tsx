import { BRAND } from "@/lib/brand";

/**
 * The Cadenro mark: a "C" of three connected stages (demand, preparation, collection) that closes on a dot,
 * the handover. Geometry comes from scripts/brand/build_brand.py (48-unit grid); the files in public/brand are
 * the editable masters. `solid` is the small-size variant (24px and below), where hairline cuts would blur.
 */
export const LOGO_RINGS = [
  "M41.321 34A20 20 0 0 1 11.871 39.902L17.329 32.746A11 11 0 0 0 33.526 29.5Z",
  "M10.791 39.018A20 20 0 0 1 10.791 8.982L16.735 15.74A11 11 0 0 0 16.735 32.26Z",
  "M11.871 8.098A20 20 0 0 1 41.321 14L33.526 18.5A11 11 0 0 0 17.329 15.254Z",
];
const SOLID =
  "M40.581 35.184A20 20 0 1 1 40.581 12.816L33.119 17.849A11 11 0 1 0 33.119 30.151Z";

type Tone = "color" | "reversed" | "mono";
const COLORS: Record<Tone, { ring: string; dot: string }> = {
  color: { ring: "var(--color-primary)", dot: "var(--color-accent)" },
  reversed: { ring: "var(--color-canvas)", dot: "var(--color-accent)" },
  mono: { ring: "currentColor", dot: "currentColor" },
};

export function LogoMark({
  className = "size-8",
  tone = "color",
  solid = false,
  title,
}: {
  className?: string;
  tone?: Tone;
  solid?: boolean;
  title?: string;
}) {
  const c = COLORS[tone];
  return (
    <svg
      viewBox="0 0 48 48"
      className={`logo-mark ${className}`}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <g className="logo-ring" fill={c.ring}>
        {solid ? (
          <path d={SOLID} />
        ) : (
          LOGO_RINGS.map((d) => <path key={d} d={d} />)
        )}
      </g>
      <circle className="logo-dot" cx="39.5" cy="24" r="5" fill={c.dot} />
    </svg>
  );
}

/** Horizontal lockup: mark + Geist Bold wordmark. The wordmark is live text so it stays crisp at any size. */
export function LogoLockup({
  tone = "color",
  size = "md",
  className = "",
}: {
  tone?: Tone;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const s = {
    sm: { mark: "size-7", text: "text-[19px]" },
    md: { mark: "size-8", text: "text-[22px]" },
    lg: { mark: "size-11", text: "text-[30px]" },
  }[size];
  const ink = tone === "reversed" ? "text-canvas" : "text-ink";
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark className={s.mark} tone={tone} />
      <span
        className={`font-sans font-bold leading-none tracking-[-0.035em] ${s.text} ${ink}`}
      >
        {BRAND.name}
      </span>
    </span>
  );
}
