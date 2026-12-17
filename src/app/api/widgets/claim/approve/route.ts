import { z } from "zod";
import { requireSession } from "@/lib/auth";
import { HttpError, errorJson, handle, json, readJson } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";
import { approveClaim } from "@/lib/widget-claims";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const input = z.object({ code: z.string().min(4).max(40), name: z.string().max(60).optional().default("") }).strict();

/** The owner types the code a Claude widget shows. Its key goes to the widget on its next refresh. */
export const POST = handle(async (req: Request) => {
  await requireSession(req);
  if (!(await rateLimit("claim:approve", 20, 600))) return errorJson(429, "Too many tries. Wait a few minutes.");
  const parsed = input.safeParse(await readJson(req, 512));
  if (!parsed.success) throw new HttpError(400, "Type the 8-character code the widget shows.");
  if (!(await approveClaim(parsed.data.code, parsed.data.name))) {
    throw new HttpError(400, "That code didn't work. Check it on the widget; it changes after 30 minutes.");
  }
  return json({ ok: true, message: "Done. The widget connects on its next refresh, or when you tap Check on it." });
});
