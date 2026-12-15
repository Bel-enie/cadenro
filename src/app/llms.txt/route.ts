/** /llms.txt: a short, linked summary of Cadenro for language-model tools, built from PROJECT_MANIFEST.json. */
import { manifest } from "@/lib/project/manifest";
import { renderLlmsTxt } from "@/lib/project/render";

export const dynamic = "force-static";

export function GET(): Response {
  return new Response(renderLlmsTxt(manifest), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Access-Control-Allow-Origin": "*" },
  });
}
