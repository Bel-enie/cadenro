"use client";

import Image from "next/image";
import { useEffect, useState, useSyncExternalStore } from "react";

const REDUCED = "(prefers-reduced-motion: reduce)";
const prefersReducedMotion = () => window.matchMedia(REDUCED).matches;
function subscribeReducedMotion(onChange: () => void) {
  const m = window.matchMedia(REDUCED);
  m.addEventListener("change", onChange);
  return () => m.removeEventListener("change", onChange);
}

export interface HeroSlide {
  src: string;
  alt: string;
}

/**
 * The hero's full-bleed background: the owner's photos crossfade every `seconds`, each with a slow push-in
 * (`hero-kenburns` in globals.css). Only the background moves; the words and buttons above it stay put.
 * The first photo is the loading image (priority) and the only one shown with reduced motion, which also stops
 * the rotation. Rotation pauses while the pointer or focus is on the controls' region and while the tab is
 * hidden. There is no pause button, at the owner's request: reduced motion shows one still photo, and hovering
 * or focusing the dots holds the current one.
 */
export function HeroCarousel({
  slides,
  seconds = 6,
  className = "",
  overlayClassName,
}: {
  slides: HeroSlide[];
  seconds?: number;
  className?: string;
  /** A shade between the photos and the words, to keep the text readable on every photo. */
  overlayClassName?: string;
}) {
  // `previous` keeps zooming while it fades out, so it never snaps back mid-fade.
  const [{ index, previous }, setPos] = useState<{ index: number; previous: number | null }>({ index: 0, previous: null });
  const go = (i: number) => setPos((p) => (p.index === i ? p : { index: i, previous: p.index }));
  const [held, setHeld] = useState(false);
  const reduced = useSyncExternalStore(subscribeReducedMotion, prefersReducedMotion, () => false);
  const paused = reduced;

  useEffect(() => {
    if (paused || held || slides.length < 2) return;
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") setPos((p) => ({ index: (p.index + 1) % slides.length, previous: p.index }));
    }, seconds * 1000);
    return () => window.clearInterval(t);
  }, [paused, held, seconds, slides.length]);

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Dishes from campus kitchens"
      className={`overflow-hidden ${className}`}
    >
      {slides.map((s, i) => (
        <div
          key={s.src}
          role="group"
          aria-roledescription="slide"
          aria-label={`${i + 1} of ${slides.length}`}
          aria-hidden={i !== index}
          className={`absolute inset-0 transition-opacity duration-[1400ms] ease-in-out motion-reduce:transition-none ${i === index ? "opacity-100" : "opacity-0"}`}
        >
          <Image
            src={s.src}
            alt={s.alt}
            fill
            priority={i === 0}
            loading={i === 0 ? undefined : "eager"}
            sizes="100vw"
            className={`object-cover object-[68%_50%] lg:object-[72%_50%] ${(i === index || i === previous) && !paused ? "hero-kenburns" : ""}`}
          />
        </div>
      ))}
      {overlayClassName && <div aria-hidden className={`absolute inset-0 ${overlayClassName}`} />}
      {slides.length > 1 && (
        <div
          className="absolute bottom-10 right-4 z-10 flex items-center gap-1 rounded-full bg-black/35 px-1.5 py-1 text-white ring-1 ring-white/15 backdrop-blur-sm sm:right-6 lg:bottom-12"
          onMouseEnter={() => setHeld(true)}
          onMouseLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
        >
          {slides.map((s, i) => (
            <button
              key={s.src}
              type="button"
              onClick={() => go(i)}
              aria-label={`Show photo ${i + 1} of ${slides.length}`}
              aria-current={i === index}
              className="grid size-6 place-items-center rounded-full"
            >
              <span
                aria-hidden
                className={`block h-1.5 rounded-full bg-white transition-[width,opacity] duration-300 ${i === index ? "w-4 opacity-100" : "w-1.5 opacity-55"}`}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
