import type { MetadataRoute } from "next";
import { manifest } from "@/lib/project/manifest";
import { SITE_URL } from "@/lib/site-url";

/** The public pages. Kitchen storefronts are reached from /marketplace; the apps behind sign-in are not listed. */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages: Array<[path: string, priority: number]> = [
    ["/", 1],
    ["/project", 0.9],
    ["/marketplace", 0.8],
    ["/how-it-works", 0.8],
    ["/for-vendors", 0.7],
    ["/help", 0.5],
    ["/feedback", 0.5],
    ["/privacy", 0.2],
    ["/terms", 0.2],
  ];
  return pages.map(([path, priority]) => ({
    url: `${SITE_URL}${path === "/" ? "/" : path}`,
    priority,
    ...(path === "/project" ? { lastModified: manifest.lastVerified.date } : {}),
  }));
}
