import { handle } from "@/lib/http";
import { newClaim } from "@/lib/widget-claims";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** A new claim for a Claude app widget. GET too, because the widget's first refresh asks for its code this way. */
export const GET = handle(newClaim);
export const POST = handle(newClaim);
