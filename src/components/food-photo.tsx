import Image from "next/image";
import { cn } from "@/components/ui";
import type { FoodPhoto } from "@/lib/food-photos";

/** A real food photo cropped to a round plate, with an optional caption chip. */
export function FoodPhotoCircle({
  photo,
  sizes,
  priority = false,
  caption = true,
  className,
}: {
  photo: FoodPhoto;
  sizes: string;
  priority?: boolean;
  caption?: boolean;
  className?: string;
}) {
  return (
    // Positioning classes (absolute, margins, width) belong to the figure; the inner wrapper anchors the
    // caption, so a caller's `absolute` never fights a built-in `relative` (cn() is a plain join).
    <figure className={cn(className)}>
      <div className="relative">
        <div className="relative aspect-square overflow-hidden rounded-full shadow-showcase ring-[10px] ring-surface/70">
          <Image
            src={photo.src}
            alt={photo.alt}
            fill
            sizes={sizes}
            priority={priority}
            className="object-cover"
          />
        </div>
        {caption && (
          <figcaption className="absolute bottom-[6%] left-0 rounded-full bg-surface/95 px-3 py-1 text-xs font-semibold text-cocoa shadow-card">
            {photo.caption}
          </figcaption>
        )}
      </div>
    </figure>
  );
}
