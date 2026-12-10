import { ok, route } from "@/lib/api";
import { listPublishedVendors } from "@/modules/catalog";

export const dynamic = "force-dynamic";

export const GET = route(async () => ok(await listPublishedVendors()));
