import { cn } from "@/components/ui";

/* Original drawings of ingredients from a Nigerian kitchen: scent leaves, ata rodo and tomato. */

function Leaf({ x, y, r, s = 1, tone = "#4f7a30" }: { x: number; y: number; r: number; s?: number; tone?: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <path d="M0 0 C18 -20 54 -18 70 0 C54 18 18 20 0 0 Z" fill={tone} />
      <path d="M4 0 C24 -2 44 -2 66 0" stroke="#86b05a" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M22 -1 L30 -9 M36 -1 L44 -9 M28 1 L36 9 M44 1 L52 8" stroke="#86b05a" strokeWidth="1.4" strokeLinecap="round" />
    </g>
  );
}

function Pepper({ x, y, r, s = 1 }: { x: number; y: number; r: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <path d="M-18 4 C-22 -14 -6 -22 2 -16 C10 -22 24 -14 20 4 C18 18 -16 18 -18 4 Z" fill="#d8321c" />
      <path d="M-10 -6 C-8 -12 -2 -14 2 -12" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.4" fill="none" />
      <path d="M0 -16 C0 -24 6 -28 10 -30" stroke="#4f7a30" strokeWidth="4" strokeLinecap="round" fill="none" />
    </g>
  );
}

function Tomato({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <circle r="20" fill="#e0452a" />
      <circle r="15" fill="#f26a4b" />
      <g fill="#f7b267">
        <ellipse cx="-6" cy="-5" rx="3" ry="4.5" transform="rotate(-30 -6 -5)" />
        <ellipse cx="6" cy="-5" rx="3" ry="4.5" transform="rotate(30 6 -5)" />
        <ellipse cx="0" cy="7" rx="4.5" ry="3" />
      </g>
      <circle r="2.5" fill="#fbe6dc" />
    </g>
  );
}

/** Ingredients spilling in from the page edge; shown only where the wide layout leaves margin. */
export function Garnish({ side, className }: { side: "left" | "right"; className?: string }) {
  return (
    <svg
      aria-hidden
      focusable="false"
      viewBox="0 0 200 260"
      className={cn("pointer-events-none absolute hidden w-[190px] xl:block", className)}
    >
      {side === "left" ? (
        <>
          <Leaf x={-20} y={120} r={-35} s={1.5} />
          <Leaf x={10} y={170} r={10} s={1.1} tone="#5f8a38" />
          <Tomato x={70} y={200} s={1.1} />
          <Pepper x={40} y={70} r={-20} s={1.15} />
        </>
      ) : (
        <>
          <Leaf x={210} y={60} r={200} s={1.4} />
          <Pepper x={150} y={130} r={25} s={1.2} />
          <Leaf x={200} y={190} r={160} s={1} tone="#5f8a38" />
          <Tomato x={120} y={220} s={0.9} />
        </>
      )}
    </svg>
  );
}
