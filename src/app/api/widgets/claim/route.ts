import { errorJson, handle, json } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { phoneUrl } from "@/lib/paired-devices";
import { collectClaim, looksLikeClaimSecret, newClaim } from "@/lib/widget-claims";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Pairing for a Claude app widget (see lib/widget-claims). No cookies, no session.
 *
 * POST (or GET /api/widgets/claim/new): a new claim. The widget keeps `claim` (its secret) and shows `code`, which
 * the owner types in Mizan. A claim on its own can do nothing: it only waits for the owner.
 * GET with `Authorization: Bearer <claim>`: { status: "waiting" } until the owner typed the code, then once
 * { status: "connected", token, widget } with the widget's own key, which works like a Scriptable widget's key.
 */
export const POST = handle(newClaim);


export const GET = handle(async (req: Request) => {
  const ip = clientIp(req);
  if (!(await rateLimit(`claim:poll:${ip}`, 60, 600))) return errorJson(429, "Too many requests. Try again in a few minutes.");
  const m = /^Bearer\s+(\S{1,200})$/.exec(req.headers.get("authorization") ?? "");
  if (!m || !looksLikeClaimSecret(m[1])) return errorJson(401, "Send the widget's claim.");
  const s = await collectClaim(m[1]);
  if (s.status === "connected") {
    const server = phoneUrl(req);
    return json({ ok: true, status: s.status, token: s.token, widget: `${server}/api/widgets/monthly` });
  }
  if (s.status === "limit") return json({ ok: false, status: s.status, error: "Mizan already has 5 widgets connected. Remove one in Mizan › Widgets first." }, 409);
  return json({ ok: true, ...s });
});
