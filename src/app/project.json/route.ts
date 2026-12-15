/**
 * /project.json: PROJECT_MANIFEST.json as published, the same facts the /project page, PROJECT.md and the docs
 * are built from. Built once at deploy time; no database, no session.
 */
import { manifest } from "@/lib/project/manifest";

export const dynamic = "force-static";

export function GET(): Response {
  return new Response(`${JSON.stringify(manifest, null, 2)}\n`, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
