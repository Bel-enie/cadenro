import { Notice } from "@/components/ui";

/** Renders ?ok= / ?error= query messages produced by server actions. */
export function Flash({ ok, error }: { ok?: string; error?: string }) {
  if (error) return <Notice tone="danger" className="mb-4">{error}</Notice>;
  if (ok) return <Notice tone="success" className="mb-4">{ok}</Notice>;
  return null;
}
