/** /llms-full.txt: everything in PROJECT_MANIFEST.json as one plain-text document, with links that work on the web. */
import { manifest } from "@/lib/project/manifest";
import { renderLlmsFullTxt } from "@/lib/project/render";

export const dynamic = "force-static";

export function GET(): Response {
  return new Response(renderLlmsFullTxt(manifest), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Access-Control-Allow-Origin": "*" },
  });
}
