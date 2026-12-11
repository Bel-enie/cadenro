import { modeCopy } from "@/lib/mode-copy";
import { MarqueeShell } from "./marquee-shell";
import { TECH_MARKS, type TechMarkKey } from "./tech-marks";

/**
 * "Powered by" strip under the hero, laid out like a partner strip (logo over name, continuous scroll) but
 * truthful about what it lists. Every entry is something this repository actually uses, labelled with
 * its real relationship to Cadenro: framework, language, database, hosting, payments. Technology providers are
 * not partners, investors or endorsers and are never described as such. Novac appears only when checkout really
 * runs through Novac, and its sandbox is called a sandbox.
 */
const STACK: Array<{ key: TechMarkKey; name: string; role: string }> = [
  { key: "next", name: "Next.js", role: "App framework" },
  { key: "react", name: "React", role: "Interface" },
  { key: "typescript", name: "TypeScript", role: "Language" },
  { key: "tailwind", name: "Tailwind CSS", role: "Styling" },
  { key: "postgresql", name: "PostgreSQL", role: "Orders and ledger" },
  { key: "neon", name: "Neon", role: "Managed Postgres" },
  { key: "vercel", name: "Vercel", role: "Hosting" },
];

/**
 * Organisations that back Cadenro. An entry is shown only once `confirmed` holds the date the team confirmed a
 * direct relationship with Cadenro itself (not, for example, sponsorship of the Builders Jam it is entered in).
 * Names the owner gave that are still awaiting that confirmation stay listed with `confirmed: "2026-12-11"` and are not
 * rendered. `logo` is the official file from the organisation's own website (source noted per entry), null until one is available.
 * Regulators (for example NAFDAC) are never listed: naming one reads as product approval. See DECISIONS 2026-12-11.
 */
const SUPPORTERS: Array<{
  name: string;
  /** Official file in public/logos, from the organisation or its own website (source noted). */
  logo: { src: string; height: string; caption: boolean } | null;
  confirmed: string | null;
}> = [
  // nacos.org.ng header logo (img/NACOSS site.png); the OAU chapter uses the national mark.
  {
    name: "NACOS OAU",
    logo: { src: "/logos/nacos.png", height: "h-11", caption: true },
    confirmed: "2026-12-11",
  },
  // gdg.community.dev header lockup (gdg-logo-dark.svg); the bracket mark only, captioned with the chapter.
  {
    name: "GDG OAU",
    logo: { src: "/logos/gdg.svg", height: "h-9", caption: true },
    confirmed: "2026-12-11",
  },
  // chowdeck.com header wordmark (inline SVG); white letters set in Chowdeck's own dark green #0C513F for a light background.
  {
    name: "Chowdeck",
    logo: { src: "/logos/chowdeck.svg", height: "h-8", caption: false },
    confirmed: "2026-12-11",
  },
  // kilimanjaro-restaurants.com header logo (images/logo.svg); white letters set in the site's own red #ca2c33.
  {
    name: "Kilimanjaro",
    logo: { src: "/logos/kilimanjaro.svg", height: "h-9", caption: false },
    confirmed: "2026-12-11",
  },
  // foodconceptsplc.com (chicken-republic.com redirects there): FoodConcepts_ChickenRepublicHeader.png.
  {
    name: "Chicken Republic",
    logo: { src: "/logos/chicken-republic.png", height: "h-9", caption: false },
    confirmed: "2026-12-11",
  },
  // heyfood.africa header icon (icons/circle-heyfood-white-inside.svg).
  {
    name: "Heyfood",
    logo: { src: "/logos/heyfood.svg", height: "h-11", caption: true },
    confirmed: "2026-12-11",
  },
  // orda.africa was unreachable on 2026-12-11 (Cloudflare "DNS points to prohibited IP"), so no official file yet.
  { name: "Orda Africa", logo: null, confirmed: "2026-12-11" },
  // nifst.org header logo (storage/2024/07/NIFST_newlogo_4.png); it carries the full name, so no caption.
  {
    name: "NIFST",
    logo: { src: "/logos/nifst.webp", height: "h-11", caption: false },
    confirmed: "2026-12-11",
  },
  // oauife.edu.ng site icon (the university crest), captioned with the division.
  {
    name: "OAU Student Affairs (DSA)",
    logo: { src: "/logos/oau.png", height: "h-11", caption: true },
    confirmed: "2026-12-11",
  },
  // Novac's own wordmark (already used in "Powered by"); it carries the name, so no caption.
  {
    name: "Novac",
    logo: { src: "/logos/novac.svg", height: "h-7", caption: false },
    confirmed: "2026-12-11",
  },
];
const SHOWN_SUPPORTERS = SUPPORTERS.filter((s) => s.confirmed !== null);
/** Enough copies per half that the loop is always wider than the widest container (about 10 names). */
const SUPPORTER_REPEAT = Math.max(
  2,
  Math.ceil(10 / Math.max(1, SHOWN_SUPPORTERS.length)),
);

function TechItem({ k, name }: { k: TechMarkKey; name: string }) {
  const m = TECH_MARKS[k];
  return (
    <>
      <span className="marquee-logo">
        <svg
          viewBox={m.viewBox}
          className="size-10"
          fill="currentColor"
          aria-hidden
          focusable="false"
        >
          <path d={m.d} />
        </svg>
      </span>
      <span className="marquee-name">{name}</span>
    </>
  );
}

/**
 * `part` lets the landing page keep supporters near the top and move the quieter technology strip
 * further down; "all" renders both in one band.
 */
export function EcosystemMarquee({
  part = "all",
}: {
  part?: "all" | "supporters" | "technology";
} = {}) {
  const showSupporters = part !== "technology" && SHOWN_SUPPORTERS.length > 0;
  const showTech = part !== "supporters";
  const mode = modeCopy();
  const novac =
    mode.paymentMode === "mock"
      ? null
      : mode.paymentMode === "novac_sandbox"
        ? "Payments, test mode"
        : "Payments";
  const entries = [
    ...STACK.map((s) => ({
      id: s.key,
      label: `${s.name}: ${s.role}`,
      node: <TechItem k={s.key} name={s.name} />,
    })),
    ...(novac
      ? [
          {
            id: "novac",
            label: `Novac: ${novac}`,
            node: (
              <>
                <span className="marquee-logo">
                  {/* eslint-disable-next-line @next/next/no-img-element -- static official SVG, no optimisation needed */}
                  <img
                    src="/logos/novac.svg"
                    alt=""
                    width={132}
                    height={24}
                    className="h-6 w-auto"
                  />
                </span>
                <span className="marquee-name">Novac</span>
              </>
            ),
          },
        ]
      : []),
  ];
  return (
    <section
      aria-label={
        part === "supporters"
          ? "Supporters"
          : part === "technology"
            ? "Technology"
            : "Supporters and technology"
      }
      className={
        part === "supporters"
          ? "border-b border-border bg-surface"
          : part === "technology"
            ? "border-t border-border bg-canvas"
            : "border-y border-border bg-surface"
      }
    >
      <div
        className={
          part === "all"
            ? "mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-20"
            : "mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14"
        }
      >
        {showSupporters && (
          <div className={showTech ? "mb-14 lg:mb-20" : undefined}>
            <MarqueeShell
              headingId="supporters-h"
              heading="Supported by"
              listLabel="Organisations that support Cadenro"
              repeat={SUPPORTER_REPEAT}
              seconds={6 * SUPPORTER_REPEAT * SHOWN_SUPPORTERS.length}
              items={SHOWN_SUPPORTERS.map((s) => ({
                id: s.name,
                label: s.name,
                node: s.logo ? (
                  <>
                    <span className="marquee-logo">
                      {/* eslint-disable-next-line @next/next/no-img-element -- small static official logo */}
                      <img
                        src={s.logo.src}
                        alt={s.logo.caption ? "" : s.name}
                        className={`${s.logo.height} w-auto`}
                      />
                    </span>
                    {s.logo.caption && (
                      <span className="marquee-name">{s.name}</span>
                    )}
                  </>
                ) : (
                  <span className="marquee-wordmark">{s.name}</span>
                ),
              }))}
            />
          </div>
        )}
        {showTech && (
          <MarqueeShell
            headingId="stack-h"
            heading="Powered by"
            listLabel="Technologies Cadenro is built with"
            items={entries}
          />
        )}
      </div>
    </section>
  );
}
