import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

/** Public pages, /project.json and /llms.txt are open; accounts, workspaces, the API and the payment simulator are not. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/app", "/vendor", "/admin", "/api", "/auth", "/mock-checkout"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
